/**
 * Local storage persistence and privacy-preserving personalization updates.
 * All preferences and learning adjustments remain exclusively in chrome.storage.local
 * (with an in-memory fallback for non-extension unit testing).
 */

import {
  createDefaultSignalMultipliers,
  DEFAULT_LEARNING_PROFILE,
  DEFAULT_SETTINGS,
  SIGNAL_KEYS,
  STOPWORDS,
  STORAGE_KEY_SETTINGS
} from './constants.ts';
import type {
  ExtensionSettings,
  FeedbackSubmission,
  LearningProfile,
  PageCategory,
  SignalKey,
  SignalWeights
} from './types.ts';

let memoryFallbackSettings: ExtensionSettings = structuredClone(DEFAULT_SETTINGS);

const MIN_MULTIPLIER = 0.65;
const MAX_MULTIPLIER = 1.5;
const MAX_TRACKED_TERMS = 120;

/**
 * Clamps a numeric value to an inclusive [min, max] range.
 * @param value - Input value
 * @param min - Minimum bound
 * @param max - Maximum bound
 * @returns Clamped value
 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Merges persisted partial settings safely with defaults so schema upgrades never crash.
 * @param raw - Untrusted stored settings object
 * @returns Complete validated ExtensionSettings
 */
export function sanitizeSettings(raw: unknown): ExtensionSettings {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_SETTINGS);
  }
  const input = raw as Partial<ExtensionSettings>;
  const defaults = structuredClone(DEFAULT_SETTINGS);

  const rawProfile = input.learningProfile;
  const safeMultipliers = createDefaultSignalMultipliers();
  if (rawProfile?.signalMultipliers) {
    for (const key of SIGNAL_KEYS) {
      const val = rawProfile.signalMultipliers[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        safeMultipliers[key] = clamp(val, MIN_MULTIPLIER, MAX_MULTIPLIER);
      }
    }
  }

  return {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : defaults.enabled,
    readingMode:
      input.readingMode === 'minimal' ||
      input.readingMode === 'balanced' ||
      input.readingMode === 'detailed'
        ? input.readingMode
        : defaults.readingMode,
    intensity:
      input.intensity === 'subtle' ||
      input.intensity === 'standard' ||
      input.intensity === 'vivid'
        ? input.intensity
        : defaults.intensity,
    color:
      input.color === 'amber' ||
      input.color === 'mint' ||
      input.color === 'sky' ||
      input.color === 'rose' ||
      input.color === 'violet'
        ? input.color
        : defaults.color,
    pausedHosts: Array.isArray(input.pausedHosts)
      ? Array.from(new Set(input.pausedHosts.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)))
      : [],
    excludedPatterns: Array.isArray(input.excludedPatterns)
      ? Array.from(new Set(input.excludedPatterns.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)))
      : [],
    showFeedbackControls:
      typeof input.showFeedbackControls === 'boolean'
        ? input.showFeedbackControls
        : defaults.showFeedbackControls,
    learningProfile: {
      signalMultipliers: safeMultipliers,
      categorySignalMultipliers: rawProfile?.categorySignalMultipliers ?? {},
      boostedTerms: rawProfile?.boostedTerms ?? {},
      suppressedTerms: rawProfile?.suppressedTerms ?? {},
      stats: {
        usefulCount: rawProfile?.stats?.usefulCount ?? 0,
        irrelevantCount: rawProfile?.stats?.irrelevantCount ?? 0,
        missedCount: rawProfile?.stats?.missedCount ?? 0
      }
    }
  };
}

/**
 * Loads settings from chrome.storage.local (or in-memory test store outside Chrome).
 * @returns Validated ExtensionSettings
 */
export async function loadSettings(): Promise<ExtensionSettings> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const result = await chrome.storage.local.get(STORAGE_KEY_SETTINGS);
    return sanitizeSettings(result[STORAGE_KEY_SETTINGS]);
  }
  return sanitizeSettings(memoryFallbackSettings);
}

/**
 * Saves settings into chrome.storage.local and returns the sanitized persisted object.
 * @param settings - Updated settings object
 * @returns Sanitized saved ExtensionSettings
 */
export async function saveSettings(settings: ExtensionSettings): Promise<ExtensionSettings> {
  const clean = sanitizeSettings(settings);
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.set({ [STORAGE_KEY_SETTINGS]: clean });
  } else {
    memoryFallbackSettings = structuredClone(clean);
  }
  return clean;
}

/**
 * Applies a partial settings update atomically against currently saved local preferences.
 * @param patch - Partial settings fields to update
 * @returns Newly persisted ExtensionSettings
 */
export async function updateSettings(patch: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const current = await loadSettings();
  return saveSettings({ ...current, ...patch });
}

/**
 * Resets all user settings and optionally clears learned personalization weights.
 * @param resetLearning - Whether to clear feedback learning profile as well
 * @returns Fresh default ExtensionSettings
 */
export async function resetSettings(resetLearning = true): Promise<ExtensionSettings> {
  const current = await loadSettings();
  const next: ExtensionSettings = {
    ...structuredClone(DEFAULT_SETTINGS),
    learningProfile: resetLearning ? structuredClone(DEFAULT_LEARNING_PROFILE) : current.learningProfile
  };
  return saveSettings(next);
}

/**
 * Toggles pause state for a single hostname without affecting other domains.
 * @param hostname - Hostname to pause or resume
 * @returns Updated ExtensionSettings
 */
export async function togglePauseHost(hostname: string): Promise<ExtensionSettings> {
  const cleanHost = hostname.trim().toLowerCase();
  const current = await loadSettings();
  if (!cleanHost) return current;

  const exists = current.pausedHosts.some((h) => h.toLowerCase() === cleanHost);
  const pausedHosts = exists
    ? current.pausedHosts.filter((h) => h.toLowerCase() !== cleanHost)
    : [...current.pausedHosts, cleanHost];

  return saveSettings({ ...current, pausedHosts });
}

/**
 * Extracts informative content tokens from user-rated text while capping memory growth.
 * @param text - Sentence or phrase rated by the user
 * @returns Up to 8 meaningful normalized keywords
 */
function extractFeedbackKeywords(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) ?? [];
  const unique: string[] = [];
  for (const token of matches) {
    if (!STOPWORDS.has(token) && !unique.includes(token)) {
      unique.push(token);
      if (unique.length >= 8) break;
    }
  }
  return unique;
}

/**
 * Bounds term-weight dictionaries to MAX_TRACKED_TERMS using lowest-magnitude eviction.
 * @param map - Mutable term preference map
 */
function pruneTermDictionary(map: Record<string, number>): void {
  const entries = Object.entries(map);
  if (entries.length <= MAX_TRACKED_TERMS) return;
  entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const kept = entries.slice(0, MAX_TRACKED_TERMS);
  for (const key of Object.keys(map)) {
    delete map[key];
  }
  for (const [k, v] of kept) {
    map[k] = v;
  }
}

/**
 * Updates local personalization weights from explicit user feedback ("useful", "irrelevant", "missed").
 * Uses bounded gradient-like steps so single clicks subtly tune preferences without overfitting.
 * @param profile - Current learning profile
 * @param feedback - User feedback payload
 * @returns Updated LearningProfile
 */
export function applyFeedbackToProfile(
  profile: LearningProfile,
  feedback: FeedbackSubmission
): LearningProfile {
  const next: LearningProfile = structuredClone(profile);
  const keywords = extractFeedbackKeywords(feedback.text);

  if (feedback.kind === 'useful') {
    next.stats.usefulCount += 1;
  } else if (feedback.kind === 'irrelevant') {
    next.stats.irrelevantCount += 1;
  } else {
    next.stats.missedCount += 1;
  }

  // Adjust global + per-category signal multipliers when signal breakdown is available.
  if (feedback.signals) {
    const direction = feedback.kind === 'irrelevant' ? -1 : 1;
    const step = feedback.kind === 'missed' ? 0.08 : 0.05;
    const catOverrides: Partial<SignalWeights> =
      next.categorySignalMultipliers[feedback.category] ?? {};

    for (const key of SIGNAL_KEYS) {
      const strength = feedback.signals[key];
      if (strength < 0.25) continue;

      const delta = direction * step * strength;
      next.signalMultipliers[key] = clamp(
        Number((next.signalMultipliers[key] + delta).toFixed(4)),
        MIN_MULTIPLIER,
        MAX_MULTIPLIER
      );

      const prevCatVal = catOverrides[key] ?? 1;
      catOverrides[key] = clamp(
        Number((prevCatVal + delta * 1.15).toFixed(4)),
        MIN_MULTIPLIER,
        MAX_MULTIPLIER
      );
    }

    next.categorySignalMultipliers[feedback.category] = catOverrides;
  }

  // Update local keyword affinity maps without storing original sentences or URLs.
  for (const kw of keywords) {
    if (feedback.kind === 'irrelevant') {
      next.suppressedTerms[kw] = clamp((next.suppressedTerms[kw] ?? 0) + 0.03, 0, 0.14);
      if (next.boostedTerms[kw]) {
        next.boostedTerms[kw] = Math.max(0, next.boostedTerms[kw] - 0.03);
        if (next.boostedTerms[kw] === 0) delete next.boostedTerms[kw];
      }
    } else {
      const boostStep = feedback.kind === 'missed' ? 0.045 : 0.03;
      next.boostedTerms[kw] = clamp((next.boostedTerms[kw] ?? 0) + boostStep, 0, 0.16);
      if (next.suppressedTerms[kw]) {
        next.suppressedTerms[kw] = Math.max(0, next.suppressedTerms[kw] - boostStep);
        if (next.suppressedTerms[kw] === 0) delete next.suppressedTerms[kw];
      }
    }
  }

  pruneTermDictionary(next.boostedTerms);
  pruneTermDictionary(next.suppressedTerms);

  return next;
}

/**
 * Persists user feedback directly into local settings storage.
 * @param feedback - User feedback submission
 * @returns Updated ExtensionSettings
 */
export async function recordFeedback(feedback: FeedbackSubmission): Promise<ExtensionSettings> {
  const current = await loadSettings();
  const updatedProfile = applyFeedbackToProfile(current.learningProfile, feedback);
  return saveSettings({ ...current, learningProfile: updatedProfile });
}

/**
 * Resolves effective per-signal multiplier combining global and category-specific tuning.
 * @param profile - Saved learning profile
 * @param category - Primary page category
 * @param signalKey - Signal key to inspect
 * @returns Effective multiplier clamped to [MIN_MULTIPLIER, MAX_MULTIPLIER]
 */
export function getEffectiveSignalMultiplier(
  profile: LearningProfile,
  category: PageCategory,
  signalKey: SignalKey
): number {
  const globalVal = profile.signalMultipliers[signalKey] ?? 1;
  const catVal = profile.categorySignalMultipliers[category]?.[signalKey] ?? 1;
  return clamp(globalVal * 0.55 + catVal * 0.45, MIN_MULTIPLIER, MAX_MULTIPLIER);
}
