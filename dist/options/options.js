// src/shared/constants.ts
var STORAGE_KEY_SETTINGS = "ath_extension_settings_v1";
var SIGNAL_KEYS = [
  "semanticCentrality",
  "headingRelevance",
  "keywordImportance",
  "entityDensity",
  "numericStats",
  "datesDeadlines",
  "pricesDiscounts",
  "claimsEvidence",
  "definitions",
  "conclusionsVerdicts",
  "instructionsSteps",
  "warningsNotices",
  "prosCons",
  "structuralSalience",
  "positionSignal"
];
function createDefaultSignalMultipliers() {
  return {
    semanticCentrality: 1,
    headingRelevance: 1,
    keywordImportance: 1,
    entityDensity: 1,
    numericStats: 1,
    datesDeadlines: 1,
    pricesDiscounts: 1,
    claimsEvidence: 1,
    definitions: 1,
    conclusionsVerdicts: 1,
    instructionsSteps: 1,
    warningsNotices: 1,
    prosCons: 1,
    structuralSalience: 1,
    positionSignal: 1
  };
}
var DEFAULT_LEARNING_PROFILE = {
  signalMultipliers: createDefaultSignalMultipliers(),
  categorySignalMultipliers: {},
  boostedTerms: {},
  suppressedTerms: {},
  stats: {
    usefulCount: 0,
    irrelevantCount: 0,
    missedCount: 0
  }
};
var DEFAULT_SETTINGS = {
  enabled: true,
  readingMode: "balanced",
  intensity: "subtle",
  color: "amber",
  pausedHosts: [],
  excludedPatterns: [],
  showFeedbackControls: true,
  learningProfile: DEFAULT_LEARNING_PROFILE
};
function buildProfile(overrides) {
  return {
    semanticCentrality: 0.16,
    headingRelevance: 0.12,
    keywordImportance: 0.1,
    entityDensity: 0.06,
    numericStats: 0.06,
    datesDeadlines: 0.04,
    pricesDiscounts: 0.02,
    claimsEvidence: 0.08,
    definitions: 0.05,
    conclusionsVerdicts: 0.09,
    instructionsSteps: 0.04,
    warningsNotices: 0.06,
    prosCons: 0.03,
    structuralSalience: 0.06,
    positionSignal: 0.03,
    ...overrides
  };
}
var CATEGORY_WEIGHT_PROFILES = {
  general: buildProfile({}),
  news: buildProfile({
    semanticCentrality: 0.18,
    headingRelevance: 0.14,
    entityDensity: 0.12,
    numericStats: 0.11,
    datesDeadlines: 0.09,
    claimsEvidence: 0.13,
    conclusionsVerdicts: 0.08,
    warningsNotices: 0.05,
    positionSignal: 0.04
  }),
  blog: buildProfile({
    semanticCentrality: 0.19,
    headingRelevance: 0.13,
    claimsEvidence: 0.14,
    conclusionsVerdicts: 0.16,
    definitions: 0.07,
    prosCons: 0.07,
    warningsNotices: 0.06,
    positionSignal: 0.02
  }),
  education: buildProfile({
    definitions: 0.22,
    semanticCentrality: 0.17,
    headingRelevance: 0.13,
    conclusionsVerdicts: 0.12,
    claimsEvidence: 0.1,
    numericStats: 0.06,
    warningsNotices: 0.06,
    structuralSalience: 0.07,
    positionSignal: 0.02
  }),
  tutorial: buildProfile({
    instructionsSteps: 0.24,
    warningsNotices: 0.17,
    headingRelevance: 0.12,
    conclusionsVerdicts: 0.1,
    definitions: 0.08,
    semanticCentrality: 0.11,
    structuralSalience: 0.09,
    positionSignal: 0.01
  }),
  documentation: buildProfile({
    warningsNotices: 0.2,
    instructionsSteps: 0.2,
    definitions: 0.14,
    entityDensity: 0.11,
    headingRelevance: 0.11,
    semanticCentrality: 0.09,
    structuralSalience: 0.09,
    positionSignal: 0.01
  }),
  ecommerce: buildProfile({
    pricesDiscounts: 0.25,
    prosCons: 0.14,
    numericStats: 0.14,
    warningsNotices: 0.11,
    conclusionsVerdicts: 0.1,
    entityDensity: 0.08,
    structuralSalience: 0.08,
    semanticCentrality: 0.06,
    positionSignal: 0.01
  }),
  comparison: buildProfile({
    conclusionsVerdicts: 0.21,
    prosCons: 0.2,
    pricesDiscounts: 0.15,
    numericStats: 0.13,
    claimsEvidence: 0.1,
    headingRelevance: 0.08,
    structuralSalience: 0.07,
    positionSignal: 0.01
  }),
  wiki: buildProfile({
    definitions: 0.21,
    semanticCentrality: 0.18,
    datesDeadlines: 0.11,
    entityDensity: 0.12,
    numericStats: 0.1,
    headingRelevance: 0.1,
    claimsEvidence: 0.09,
    positionSignal: 0.03
  }),
  government: buildProfile({
    warningsNotices: 0.2,
    datesDeadlines: 0.18,
    instructionsSteps: 0.16,
    pricesDiscounts: 0.11,
    definitions: 0.09,
    headingRelevance: 0.09,
    semanticCentrality: 0.09,
    positionSignal: 0.01
  }),
  finance: buildProfile({
    numericStats: 0.2,
    pricesDiscounts: 0.2,
    warningsNotices: 0.18,
    datesDeadlines: 0.11,
    claimsEvidence: 0.1,
    conclusionsVerdicts: 0.08,
    semanticCentrality: 0.07,
    positionSignal: 0.01
  }),
  jobs: buildProfile({
    pricesDiscounts: 0.19,
    datesDeadlines: 0.16,
    instructionsSteps: 0.14,
    warningsNotices: 0.13,
    entityDensity: 0.12,
    numericStats: 0.1,
    headingRelevance: 0.08,
    structuralSalience: 0.06,
    positionSignal: 0.01
  }),
  forum: buildProfile({
    conclusionsVerdicts: 0.19,
    instructionsSteps: 0.16,
    warningsNotices: 0.14,
    claimsEvidence: 0.14,
    structuralSalience: 0.14,
    semanticCentrality: 0.11,
    prosCons: 0.07,
    positionSignal: 0.01
  }),
  social: buildProfile({
    claimsEvidence: 0.18,
    numericStats: 0.14,
    conclusionsVerdicts: 0.14,
    entityDensity: 0.13,
    datesDeadlines: 0.1,
    semanticCentrality: 0.14,
    warningsNotices: 0.09,
    positionSignal: 0.02
  }),
  recipe: buildProfile({
    instructionsSteps: 0.25,
    numericStats: 0.21,
    warningsNotices: 0.16,
    datesDeadlines: 0.12,
    structuralSalience: 0.11,
    headingRelevance: 0.07,
    semanticCentrality: 0.05,
    positionSignal: 0.01
  }),
  research: buildProfile({
    claimsEvidence: 0.21,
    conclusionsVerdicts: 0.19,
    numericStats: 0.16,
    definitions: 0.12,
    semanticCentrality: 0.13,
    headingRelevance: 0.08,
    warningsNotices: 0.06,
    positionSignal: 0.01
  }),
  reviews: buildProfile({
    conclusionsVerdicts: 0.22,
    prosCons: 0.21,
    pricesDiscounts: 0.13,
    numericStats: 0.12,
    warningsNotices: 0.11,
    claimsEvidence: 0.09,
    semanticCentrality: 0.07,
    positionSignal: 0.01
  })
};

// src/shared/storage.ts
var memoryFallbackSettings = structuredClone(DEFAULT_SETTINGS);
var MIN_MULTIPLIER = 0.65;
var MAX_MULTIPLIER = 1.5;
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function sanitizeSettings(raw) {
  if (!raw || typeof raw !== "object") {
    return structuredClone(DEFAULT_SETTINGS);
  }
  const input = raw;
  const defaults = structuredClone(DEFAULT_SETTINGS);
  const rawProfile = input.learningProfile;
  const safeMultipliers = createDefaultSignalMultipliers();
  if (rawProfile?.signalMultipliers) {
    for (const key of SIGNAL_KEYS) {
      const val = rawProfile.signalMultipliers[key];
      if (typeof val === "number" && Number.isFinite(val)) {
        safeMultipliers[key] = clamp(val, MIN_MULTIPLIER, MAX_MULTIPLIER);
      }
    }
  }
  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : defaults.enabled,
    readingMode: input.readingMode === "minimal" || input.readingMode === "balanced" || input.readingMode === "detailed" ? input.readingMode : defaults.readingMode,
    intensity: input.intensity === "subtle" || input.intensity === "standard" || input.intensity === "vivid" ? input.intensity : defaults.intensity,
    color: input.color === "amber" || input.color === "mint" || input.color === "sky" || input.color === "rose" || input.color === "violet" ? input.color : defaults.color,
    pausedHosts: Array.isArray(input.pausedHosts) ? Array.from(new Set(input.pausedHosts.filter((x) => typeof x === "string" && x.trim().length > 0))) : [],
    excludedPatterns: Array.isArray(input.excludedPatterns) ? Array.from(new Set(input.excludedPatterns.filter((x) => typeof x === "string" && x.trim().length > 0))) : [],
    showFeedbackControls: typeof input.showFeedbackControls === "boolean" ? input.showFeedbackControls : defaults.showFeedbackControls,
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
async function loadSettings() {
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    const result = await chrome.storage.local.get(STORAGE_KEY_SETTINGS);
    return sanitizeSettings(result[STORAGE_KEY_SETTINGS]);
  }
  return sanitizeSettings(memoryFallbackSettings);
}
async function saveSettings(settings) {
  const clean = sanitizeSettings(settings);
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    await chrome.storage.local.set({ [STORAGE_KEY_SETTINGS]: clean });
  } else {
    memoryFallbackSettings = structuredClone(clean);
  }
  return clean;
}
async function updateSettings(patch) {
  const current = await loadSettings();
  return saveSettings({ ...current, ...patch });
}
async function resetSettings(resetLearning = true) {
  const current = await loadSettings();
  const next = {
    ...structuredClone(DEFAULT_SETTINGS),
    learningProfile: resetLearning ? structuredClone(DEFAULT_LEARNING_PROFILE) : current.learningProfile
  };
  return saveSettings(next);
}

// src/options/options.ts
var optEnabled = document.getElementById("opt-enabled");
var optFeedback = document.getElementById("opt-feedback");
var optMode = document.getElementById("opt-mode");
var optIntensity = document.getElementById("opt-intensity");
var optColor = document.getElementById("opt-color");
var excludeForm = document.getElementById("exclude-form");
var excludeInput = document.getElementById("exclude-input");
var excludedList = document.getElementById("excluded-list");
var pausedList = document.getElementById("paused-list");
var statUseful = document.getElementById("stat-useful");
var statIrrelevant = document.getElementById("stat-irrelevant");
var statMissed = document.getElementById("stat-missed");
var boostedTermsList = document.getElementById("boosted-terms-list");
var suppressedTermsList = document.getElementById("suppressed-terms-list");
var saveToast = document.getElementById("save-toast");
var currentSettings;
function flashToast(text) {
  saveToast.textContent = text;
  saveToast.classList.add("visible");
  setTimeout(() => {
    saveToast.classList.remove("visible");
  }, 1800);
}
function renderTagList(container, items, emptyText, onRemove) {
  container.innerHTML = "";
  if (items.length === 0) {
    const li = document.createElement("li");
    li.className = "empty-note";
    li.textContent = emptyText;
    container.appendChild(li);
    return;
  }
  for (const item of items) {
    const li = document.createElement("li");
    li.className = "tag-item";
    const span = document.createElement("span");
    span.textContent = item;
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "tag-remove";
    removeBtn.textContent = "\xD7";
    removeBtn.title = `Remove ${item}`;
    removeBtn.addEventListener("click", () => onRemove(item));
    li.append(span, removeBtn);
    container.appendChild(li);
  }
}
function formatTermMap(dict) {
  const top = Object.entries(dict).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k);
  return top.length > 0 ? top.join(", ") : "None yet";
}
function renderAll(settings) {
  currentSettings = settings;
  optEnabled.checked = settings.enabled;
  optFeedback.checked = settings.showFeedbackControls;
  optMode.value = settings.readingMode;
  optIntensity.value = settings.intensity;
  optColor.value = settings.color;
  renderTagList(
    excludedList,
    settings.excludedPatterns,
    "No excluded websites added.",
    async (pattern) => {
      const next = await updateSettings({
        excludedPatterns: currentSettings.excludedPatterns.filter((p) => p !== pattern)
      });
      renderAll(next);
      flashToast("Exclusion removed");
    }
  );
  renderTagList(
    pausedList,
    settings.pausedHosts,
    "No temporarily paused websites.",
    async (host) => {
      const next = await updateSettings({
        pausedHosts: currentSettings.pausedHosts.filter((h) => h !== host)
      });
      renderAll(next);
      flashToast("Site resumed");
    }
  );
  const stats = settings.learningProfile.stats;
  statUseful.textContent = String(stats.usefulCount);
  statIrrelevant.textContent = String(stats.irrelevantCount);
  statMissed.textContent = String(stats.missedCount);
  boostedTermsList.textContent = formatTermMap(settings.learningProfile.boostedTerms);
  suppressedTermsList.textContent = formatTermMap(settings.learningProfile.suppressedTerms);
}
async function initOptions() {
  renderAll(await loadSettings());
  const persistPatch = async (patch, label = "Saved") => {
    const next = await updateSettings(patch);
    renderAll(next);
    flashToast(label);
  };
  optEnabled.addEventListener("change", () => void persistPatch({ enabled: optEnabled.checked }));
  optFeedback.addEventListener(
    "change",
    () => void persistPatch({ showFeedbackControls: optFeedback.checked })
  );
  optMode.addEventListener(
    "change",
    () => void persistPatch({ readingMode: optMode.value })
  );
  optIntensity.addEventListener(
    "change",
    () => void persistPatch({ intensity: optIntensity.value })
  );
  optColor.addEventListener(
    "change",
    () => void persistPatch({ color: optColor.value })
  );
  excludeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const val = excludeInput.value.trim().toLowerCase();
    if (!val) return;
    if (!currentSettings.excludedPatterns.includes(val)) {
      const next = await saveSettings({
        ...currentSettings,
        excludedPatterns: [...currentSettings.excludedPatterns, val]
      });
      renderAll(next);
      flashToast(`Excluded ${val}`);
    }
    excludeInput.value = "";
  });
  document.getElementById("btn-clear-learning")?.addEventListener("click", async () => {
    const next = await updateSettings({
      learningProfile: structuredClone(DEFAULT_LEARNING_PROFILE)
    });
    renderAll(next);
    flashToast("Learned preferences cleared");
  });
  document.getElementById("btn-reset-all")?.addEventListener("click", async () => {
    const next = await resetSettings(true);
    renderAll(next);
    flashToast("All settings reset to defaults");
  });
}
void initOptions();
