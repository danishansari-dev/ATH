/**
 * Popup controller syncing user settings, active tab analysis state,
 * reading modes, pause/exclusion toggles, and live performance telemetry.
 */

import { CATEGORY_LABELS } from '../shared/constants.ts';
import {
  loadSettings,
  resetSettings,
  saveSettings,
  togglePauseHost,
  updateSettings
} from '../shared/storage.ts';
import type {
  ExtensionSettings,
  HighlightColor,
  HighlightIntensity,
  PageStatusSnapshot,
  ReadingMode,
  RuntimeMessage
} from '../shared/types.ts';
import { extractHostname, isSupportedWebUrl } from '../shared/url-matcher.ts';

const elToggleEnabled = document.getElementById('toggle-enabled') as HTMLInputElement;
const elSiteHost = document.getElementById('site-host') as HTMLElement;
const elCategoryName = document.getElementById('category-name') as HTMLElement;
const elSecondaryCats = document.getElementById('secondary-categories') as HTMLElement;
const elHighlightCount = document.getElementById('highlight-count') as HTMLElement;
const elPerfSummary = document.getElementById('perf-summary') as HTMLElement;
const elReasonChips = document.getElementById('reason-chips') as HTMLElement;
const elBanner = document.getElementById('status-banner') as HTMLElement;
const elPauseBtn = document.getElementById('btn-pause-site') as HTMLButtonElement;
const elExcludeBtn = document.getElementById('btn-exclude-site') as HTMLButtonElement;
const elResetBtn = document.getElementById('btn-reset') as HTMLButtonElement;

let activeTabId: number | null = null;
let activeHostname = '';
let currentSettings: ExtensionSettings;
let confirmResetArmed = false;

/**
 * Displays a concise status notice banner inside the popup.
 * @param message - Message text or null to hide
 */
function setBanner(message: string | null): void {
  if (!message) {
    elBanner.classList.add('hidden');
    elBanner.textContent = '';
    return;
  }
  elBanner.textContent = message;
  elBanner.classList.remove('hidden');
}

/**
 * Sends a typed runtime message to the active browser tab safely.
 * @param message - RuntimeMessage payload
 * @returns Optional PageStatusSnapshot response
 */
async function sendToActiveTab<T = PageStatusSnapshot>(message: RuntimeMessage): Promise<T | null> {
  if (activeTabId === null) return null;
  try {
    return (await chrome.tabs.sendMessage(activeTabId, message)) as T;
  } catch {
    return null;
  }
}

/**
 * Synchronizes UI controls with persisted ExtensionSettings.
 * @param settings - Active ExtensionSettings
 */
function renderSettingsUi(settings: ExtensionSettings): void {
  elToggleEnabled.checked = settings.enabled;

  document.querySelectorAll<HTMLButtonElement>('#mode-selector .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === settings.readingMode);
  });

  document.querySelectorAll<HTMLButtonElement>('#intensity-selector .pill-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.intensity === settings.intensity);
  });

  document.querySelectorAll<HTMLButtonElement>('#color-selector .swatch').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.color === settings.color);
  });
}

/**
 * Updates popup page-analysis telemetry, category badge, and site pause button from content snapshot.
 * @param snapshot - PageStatusSnapshot from active tab
 */
function renderPageStatus(snapshot: PageStatusSnapshot | null): void {
  if (!snapshot) {
    elCategoryName.textContent = activeHostname ? 'Reload page to analyze' : 'Unsupported page';
    elSecondaryCats.textContent = '';
    elHighlightCount.textContent = '0';
    elPerfSummary.textContent = '–';
    elReasonChips.innerHTML = '';
    return;
  }

  activeHostname = snapshot.hostname || activeHostname;
  elSiteHost.textContent = activeHostname || 'Current tab';
  elCategoryName.textContent = CATEGORY_LABELS[snapshot.categoryResult.primary] ?? 'General Webpage';

  const secondary = snapshot.categoryResult.scores
    .slice(1)
    .filter((s) => s.confidence >= 0.35)
    .map((s) => CATEGORY_LABELS[s.category])
    .slice(0, 2);
  elSecondaryCats.textContent = secondary.length > 0 ? `+ ${secondary.join(', ')}` : '';

  elHighlightCount.textContent = String(snapshot.highlightCount);
  elPerfSummary.textContent = `${snapshot.metrics.initialProcessingMs.toFixed(1)} ms · ${snapshot.metrics.processedNodes} nodes`;

  elReasonChips.innerHTML = '';
  for (const reason of snapshot.topReasons) {
    const chip = document.createElement('span');
    chip.className = 'reason-chip';
    chip.textContent = reason;
    elReasonChips.appendChild(chip);
  }

  elPauseBtn.textContent = snapshot.isPausedOnSite ? 'Resume on Site' : 'Pause on Site';
  elPauseBtn.classList.toggle('paused', snapshot.isPausedOnSite);

  if (!snapshot.enabled) {
    setBanner('Highlighting is globally disabled.');
  } else if (snapshot.isExcludedSite) {
    setBanner('This site matches your Global Exclusion List.');
  } else if (snapshot.isPausedOnSite) {
    setBanner(`Paused on ${activeHostname}.`);
  } else {
    setBanner(null);
  }
}

/**
 * Persists a settings patch and pushes it straight to the active tab without reloading.
 * @param patch - Partial settings update
 */
async function applySettingsPatch(patch: Partial<ExtensionSettings>): Promise<void> {
  currentSettings = await updateSettings(patch);
  renderSettingsUi(currentSettings);
  const snapshot = await sendToActiveTab({ type: 'ATH_SETTINGS_UPDATED', settings: currentSettings });
  if (snapshot) renderPageStatus(snapshot);
}

/**
 * Queries the active tab and populates popup state on open.
 */
async function initPopup(): Promise<void> {
  currentSettings = await loadSettings();
  renderSettingsUi(currentSettings);

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== undefined) {
    activeTabId = tab.id;
    const url = tab.url ?? '';
    activeHostname = extractHostname(url);
    elSiteHost.textContent = activeHostname || 'Browser page';

    if (!isSupportedWebUrl(url)) {
      elPauseBtn.disabled = true;
      elExcludeBtn.disabled = true;
      setBanner('Chrome internal pages cannot be analyzed.');
      renderPageStatus(null);
      return;
    }

    let snapshot = await sendToActiveTab({ type: 'ATH_ENSURE_HIGHLIGHTED' });
    if (!snapshot && chrome.scripting) {
      try {
        await chrome.scripting.insertCSS({
          target: { tabId: activeTabId },
          files: ['content/highlighter.css']
        });
        await chrome.scripting.executeScript({
          target: { tabId: activeTabId },
          files: ['content/content-script.js']
        });
        // Poll briefly while the newly injected content script finishes its initial scan.
        for (let attempt = 0; attempt < 5; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 120));
          snapshot = await sendToActiveTab({ type: 'ATH_ENSURE_HIGHLIGHTED' });
          if (snapshot) break;
        }
      } catch {
        // Restricted pages (e.g., Chrome Web Store) cannot be scripted.
      }
    }
    renderPageStatus(snapshot);
  }
}

elToggleEnabled.addEventListener('change', () => {
  void applySettingsPatch({ enabled: elToggleEnabled.checked });
});

document.querySelectorAll<HTMLButtonElement>('#mode-selector .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode as ReadingMode | undefined;
    if (mode) void applySettingsPatch({ readingMode: mode });
  });
});

document.querySelectorAll<HTMLButtonElement>('#intensity-selector .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const intensity = btn.dataset.intensity as HighlightIntensity | undefined;
    if (intensity) void applySettingsPatch({ intensity });
  });
});

document.querySelectorAll<HTMLButtonElement>('#color-selector .swatch').forEach((btn) => {
  btn.addEventListener('click', () => {
    const color = btn.dataset.color as HighlightColor | undefined;
    if (color) void applySettingsPatch({ color });
  });
});

document.getElementById('btn-reanalyze')?.addEventListener('click', async () => {
  const snapshot = await sendToActiveTab({ type: 'ATH_REANALYZE' });
  renderPageStatus(snapshot);
});

document.getElementById('btn-clear')?.addEventListener('click', async () => {
  const snapshot = await sendToActiveTab({ type: 'ATH_CLEAR_HIGHLIGHTS' });
  if (snapshot) renderPageStatus(snapshot);
});

elPauseBtn.addEventListener('click', async () => {
  if (!activeHostname) return;
  currentSettings = await togglePauseHost(activeHostname);
  renderSettingsUi(currentSettings);
  const snapshot = await sendToActiveTab({ type: 'ATH_SETTINGS_UPDATED', settings: currentSettings });
  renderPageStatus(snapshot);
});

elExcludeBtn.addEventListener('click', async () => {
  if (!activeHostname) return;
  if (!currentSettings.excludedPatterns.includes(activeHostname)) {
    const excludedPatterns = [...currentSettings.excludedPatterns, activeHostname];
    currentSettings = await saveSettings({ ...currentSettings, excludedPatterns });
    const snapshot = await sendToActiveTab({ type: 'ATH_SETTINGS_UPDATED', settings: currentSettings });
    renderPageStatus(snapshot);
  }
});

document.getElementById('btn-teach-missed')?.addEventListener('click', async () => {
  const res = await sendToActiveTab<{ ok: boolean }>({ type: 'ATH_MARK_MISSED_SELECTION' });
  if (res?.ok) {
    setBanner('Checked current page selection for learning.');
  } else {
    setBanner('Select text on the page first, then click Teach Selection.');
  }
});

document.getElementById('btn-open-options')?.addEventListener('click', () => {
  void chrome.runtime.openOptionsPage();
});

elResetBtn.addEventListener('click', async () => {
  if (!confirmResetArmed) {
    confirmResetArmed = true;
    elResetBtn.textContent = 'Confirm Reset?';
    setTimeout(() => {
      confirmResetArmed = false;
      elResetBtn.textContent = 'Reset';
    }, 3000);
    return;
  }

  confirmResetArmed = false;
  elResetBtn.textContent = 'Reset';
  currentSettings = await resetSettings(true);
  renderSettingsUi(currentSettings);
  const snapshot = await sendToActiveTab({ type: 'ATH_SETTINGS_UPDATED', settings: currentSettings });
  renderPageStatus(snapshot);
  setBanner('Settings and learned profile reset to defaults.');
});

void initPopup();
