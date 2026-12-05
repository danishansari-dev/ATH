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
var CATEGORY_LABELS = {
  news: "News & Journalism",
  blog: "Blog & Opinion",
  education: "Educational & Study",
  tutorial: "Tutorial & Guide",
  documentation: "Technical Docs",
  ecommerce: "E-Commerce Product",
  comparison: "Product Comparison",
  wiki: "Knowledge & Wiki",
  government: "Government & Civic",
  finance: "Finance & Business",
  jobs: "Jobs & Careers",
  forum: "Forum & Q&A",
  social: "Social & Feed",
  recipe: "Recipe & Cooking",
  research: "Research & Academic",
  reviews: "Travel & Reviews",
  general: "General Webpage"
};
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
async function togglePauseHost(hostname) {
  const cleanHost = hostname.trim().toLowerCase();
  const current = await loadSettings();
  if (!cleanHost) return current;
  const exists = current.pausedHosts.some((h) => h.toLowerCase() === cleanHost);
  const pausedHosts = exists ? current.pausedHosts.filter((h) => h.toLowerCase() !== cleanHost) : [...current.pausedHosts, cleanHost];
  return saveSettings({ ...current, pausedHosts });
}

// src/shared/url-matcher.ts
function extractHostname(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.hostname.toLowerCase();
  } catch {
    return "";
  }
}
function isSupportedWebUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// src/popup/popup.ts
var elToggleEnabled = document.getElementById("toggle-enabled");
var elSiteHost = document.getElementById("site-host");
var elCategoryName = document.getElementById("category-name");
var elSecondaryCats = document.getElementById("secondary-categories");
var elHighlightCount = document.getElementById("highlight-count");
var elPerfSummary = document.getElementById("perf-summary");
var elReasonChips = document.getElementById("reason-chips");
var elBanner = document.getElementById("status-banner");
var elPauseBtn = document.getElementById("btn-pause-site");
var elExcludeBtn = document.getElementById("btn-exclude-site");
var elResetBtn = document.getElementById("btn-reset");
var activeTabId = null;
var activeHostname = "";
var currentSettings;
var confirmResetArmed = false;
function setBanner(message) {
  if (!message) {
    elBanner.classList.add("hidden");
    elBanner.textContent = "";
    return;
  }
  elBanner.textContent = message;
  elBanner.classList.remove("hidden");
}
async function sendToActiveTab(message) {
  if (activeTabId === null) return null;
  try {
    return await chrome.tabs.sendMessage(activeTabId, message);
  } catch {
    return null;
  }
}
function renderSettingsUi(settings) {
  elToggleEnabled.checked = settings.enabled;
  document.querySelectorAll("#mode-selector .seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === settings.readingMode);
  });
  document.querySelectorAll("#intensity-selector .pill-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.intensity === settings.intensity);
  });
  document.querySelectorAll("#color-selector .swatch").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.color === settings.color);
  });
}
function renderPageStatus(snapshot) {
  if (!snapshot) {
    elCategoryName.textContent = activeHostname ? "Reload page to analyze" : "Unsupported page";
    elSecondaryCats.textContent = "";
    elHighlightCount.textContent = "0";
    elPerfSummary.textContent = "\u2013";
    elReasonChips.innerHTML = "";
    return;
  }
  activeHostname = snapshot.hostname || activeHostname;
  elSiteHost.textContent = activeHostname || "Current tab";
  elCategoryName.textContent = CATEGORY_LABELS[snapshot.categoryResult.primary] ?? "General Webpage";
  const secondary = snapshot.categoryResult.scores.slice(1).filter((s) => s.confidence >= 0.35).map((s) => CATEGORY_LABELS[s.category]).slice(0, 2);
  elSecondaryCats.textContent = secondary.length > 0 ? `+ ${secondary.join(", ")}` : "";
  elHighlightCount.textContent = String(snapshot.highlightCount);
  elPerfSummary.textContent = `${snapshot.metrics.initialProcessingMs.toFixed(1)} ms \xB7 ${snapshot.metrics.processedNodes} nodes`;
  elReasonChips.innerHTML = "";
  for (const reason of snapshot.topReasons) {
    const chip = document.createElement("span");
    chip.className = "reason-chip";
    chip.textContent = reason;
    elReasonChips.appendChild(chip);
  }
  elPauseBtn.textContent = snapshot.isPausedOnSite ? "Resume on Site" : "Pause on Site";
  elPauseBtn.classList.toggle("paused", snapshot.isPausedOnSite);
  if (!snapshot.enabled) {
    setBanner("Highlighting is globally disabled.");
  } else if (snapshot.isExcludedSite) {
    setBanner("This site matches your Global Exclusion List.");
  } else if (snapshot.isPausedOnSite) {
    setBanner(`Paused on ${activeHostname}.`);
  } else {
    setBanner(null);
  }
}
async function applySettingsPatch(patch) {
  currentSettings = await updateSettings(patch);
  renderSettingsUi(currentSettings);
  const snapshot = await sendToActiveTab({ type: "ATH_SETTINGS_UPDATED", settings: currentSettings });
  if (snapshot) renderPageStatus(snapshot);
}
async function initPopup() {
  currentSettings = await loadSettings();
  renderSettingsUi(currentSettings);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== void 0) {
    activeTabId = tab.id;
    const url = tab.url ?? "";
    activeHostname = extractHostname(url);
    elSiteHost.textContent = activeHostname || "Browser page";
    if (!isSupportedWebUrl(url)) {
      elPauseBtn.disabled = true;
      elExcludeBtn.disabled = true;
      setBanner("Chrome internal pages cannot be analyzed.");
      renderPageStatus(null);
      return;
    }
    let snapshot = await sendToActiveTab({ type: "ATH_ENSURE_HIGHLIGHTED" });
    if (!snapshot && chrome.scripting) {
      try {
        await chrome.scripting.insertCSS({
          target: { tabId: activeTabId },
          files: ["content/highlighter.css"]
        });
        await chrome.scripting.executeScript({
          target: { tabId: activeTabId },
          files: ["content/content-script.js"]
        });
        for (let attempt = 0; attempt < 5; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 120));
          snapshot = await sendToActiveTab({ type: "ATH_ENSURE_HIGHLIGHTED" });
          if (snapshot) break;
        }
      } catch {
      }
    }
    renderPageStatus(snapshot);
  }
}
elToggleEnabled.addEventListener("change", () => {
  void applySettingsPatch({ enabled: elToggleEnabled.checked });
});
document.querySelectorAll("#mode-selector .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    if (mode) void applySettingsPatch({ readingMode: mode });
  });
});
document.querySelectorAll("#intensity-selector .pill-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const intensity = btn.dataset.intensity;
    if (intensity) void applySettingsPatch({ intensity });
  });
});
document.querySelectorAll("#color-selector .swatch").forEach((btn) => {
  btn.addEventListener("click", () => {
    const color = btn.dataset.color;
    if (color) void applySettingsPatch({ color });
  });
});
document.getElementById("btn-reanalyze")?.addEventListener("click", async () => {
  const snapshot = await sendToActiveTab({ type: "ATH_REANALYZE" });
  renderPageStatus(snapshot);
});
document.getElementById("btn-clear")?.addEventListener("click", async () => {
  const snapshot = await sendToActiveTab({ type: "ATH_CLEAR_HIGHLIGHTS" });
  if (snapshot) renderPageStatus(snapshot);
});
elPauseBtn.addEventListener("click", async () => {
  if (!activeHostname) return;
  currentSettings = await togglePauseHost(activeHostname);
  renderSettingsUi(currentSettings);
  const snapshot = await sendToActiveTab({ type: "ATH_SETTINGS_UPDATED", settings: currentSettings });
  renderPageStatus(snapshot);
});
elExcludeBtn.addEventListener("click", async () => {
  if (!activeHostname) return;
  if (!currentSettings.excludedPatterns.includes(activeHostname)) {
    const excludedPatterns = [...currentSettings.excludedPatterns, activeHostname];
    currentSettings = await saveSettings({ ...currentSettings, excludedPatterns });
    const snapshot = await sendToActiveTab({ type: "ATH_SETTINGS_UPDATED", settings: currentSettings });
    renderPageStatus(snapshot);
  }
});
document.getElementById("btn-teach-missed")?.addEventListener("click", async () => {
  const res = await sendToActiveTab({ type: "ATH_MARK_MISSED_SELECTION" });
  if (res?.ok) {
    setBanner("Checked current page selection for learning.");
  } else {
    setBanner("Select text on the page first, then click Teach Selection.");
  }
});
document.getElementById("btn-open-options")?.addEventListener("click", () => {
  void chrome.runtime.openOptionsPage();
});
elResetBtn.addEventListener("click", async () => {
  if (!confirmResetArmed) {
    confirmResetArmed = true;
    elResetBtn.textContent = "Confirm Reset?";
    setTimeout(() => {
      confirmResetArmed = false;
      elResetBtn.textContent = "Reset";
    }, 3e3);
    return;
  }
  confirmResetArmed = false;
  elResetBtn.textContent = "Reset";
  currentSettings = await resetSettings(true);
  renderSettingsUi(currentSettings);
  const snapshot = await sendToActiveTab({ type: "ATH_SETTINGS_UPDATED", settings: currentSettings });
  renderPageStatus(snapshot);
  setBanner("Settings and learned profile reset to defaults.");
});
void initPopup();
