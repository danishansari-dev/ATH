/**
 * Options page controller managing global preferences, website exclusion rules,
 * paused domains, local learning telemetry, and privacy/reset actions.
 */

import { DEFAULT_LEARNING_PROFILE } from '../shared/constants.ts';
import { loadSettings, resetSettings, saveSettings, updateSettings } from '../shared/storage.ts';
import type {
  ExtensionSettings,
  HighlightColor,
  HighlightIntensity,
  ReadingMode
} from '../shared/types.ts';

const optEnabled = document.getElementById('opt-enabled') as HTMLInputElement;
const optFeedback = document.getElementById('opt-feedback') as HTMLInputElement;
const optMode = document.getElementById('opt-mode') as HTMLSelectElement;
const optIntensity = document.getElementById('opt-intensity') as HTMLSelectElement;
const optColor = document.getElementById('opt-color') as HTMLSelectElement;
const excludeForm = document.getElementById('exclude-form') as HTMLFormElement;
const excludeInput = document.getElementById('exclude-input') as HTMLInputElement;
const excludedList = document.getElementById('excluded-list') as HTMLUListElement;
const pausedList = document.getElementById('paused-list') as HTMLUListElement;
const statUseful = document.getElementById('stat-useful') as HTMLElement;
const statIrrelevant = document.getElementById('stat-irrelevant') as HTMLElement;
const statMissed = document.getElementById('stat-missed') as HTMLElement;
const boostedTermsList = document.getElementById('boosted-terms-list') as HTMLElement;
const suppressedTermsList = document.getElementById('suppressed-terms-list') as HTMLElement;
const saveToast = document.getElementById('save-toast') as HTMLElement;

let currentSettings: ExtensionSettings;

/**
 * Briefly flashes a confirmation toast when settings persist locally.
 * @param text - Status message
 */
function flashToast(text: string): void {
  saveToast.textContent = text;
  saveToast.classList.add('visible');
  setTimeout(() => {
    saveToast.classList.remove('visible');
  }, 1800);
}

/**
 * Renders a tag list of domain/pattern entries with accessible remove buttons.
 * @param container - Target UL element
 * @param items - List of rules or hostnames
 * @param emptyText - Placeholder shown when empty
 * @param onRemove - Removal callback
 */
function renderTagList(
  container: HTMLUListElement,
  items: string[],
  emptyText: string,
  onRemove: (item: string) => void
): void {
  container.innerHTML = '';
  if (items.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-note';
    li.textContent = emptyText;
    container.appendChild(li);
    return;
  }

  for (const item of items) {
    const li = document.createElement('li');
    li.className = 'tag-item';

    const span = document.createElement('span');
    span.textContent = item;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'tag-remove';
    removeBtn.textContent = '×';
    removeBtn.title = `Remove ${item}`;
    removeBtn.addEventListener('click', () => onRemove(item));

    li.append(span, removeBtn);
    container.appendChild(li);
  }
}

/**
 * Formats top N learned keyword weights for transparent user inspection.
 * @param dict - Keyword weight dictionary
 * @returns Comma-separated readout
 */
function formatTermMap(dict: Record<string, number>): string {
  const top = Object.entries(dict)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([k]) => k);
  return top.length > 0 ? top.join(', ') : 'None yet';
}

/**
 * Populates all Options page sections from persisted ExtensionSettings.
 * @param settings - Loaded ExtensionSettings
 */
function renderAll(settings: ExtensionSettings): void {
  currentSettings = settings;
  optEnabled.checked = settings.enabled;
  optFeedback.checked = settings.showFeedbackControls;
  optMode.value = settings.readingMode;
  optIntensity.value = settings.intensity;
  optColor.value = settings.color;

  renderTagList(
    excludedList,
    settings.excludedPatterns,
    'No excluded websites added.',
    async (pattern) => {
      const next = await updateSettings({
        excludedPatterns: currentSettings.excludedPatterns.filter((p) => p !== pattern)
      });
      renderAll(next);
      flashToast('Exclusion removed');
    }
  );

  renderTagList(
    pausedList,
    settings.pausedHosts,
    'No temporarily paused websites.',
    async (host) => {
      const next = await updateSettings({
        pausedHosts: currentSettings.pausedHosts.filter((h) => h !== host)
      });
      renderAll(next);
      flashToast('Site resumed');
    }
  );

  const stats = settings.learningProfile.stats;
  statUseful.textContent = String(stats.usefulCount);
  statIrrelevant.textContent = String(stats.irrelevantCount);
  statMissed.textContent = String(stats.missedCount);
  boostedTermsList.textContent = formatTermMap(settings.learningProfile.boostedTerms);
  suppressedTermsList.textContent = formatTermMap(settings.learningProfile.suppressedTerms);
}

/**
 * Loads persisted settings and binds all form listeners.
 */
async function initOptions(): Promise<void> {
  renderAll(await loadSettings());

  const persistPatch = async (patch: Partial<ExtensionSettings>, label = 'Saved') => {
    const next = await updateSettings(patch);
    renderAll(next);
    flashToast(label);
  };

  optEnabled.addEventListener('change', () => void persistPatch({ enabled: optEnabled.checked }));
  optFeedback.addEventListener('change', () =>
    void persistPatch({ showFeedbackControls: optFeedback.checked })
  );
  optMode.addEventListener('change', () =>
    void persistPatch({ readingMode: optMode.value as ReadingMode })
  );
  optIntensity.addEventListener('change', () =>
    void persistPatch({ intensity: optIntensity.value as HighlightIntensity })
  );
  optColor.addEventListener('change', () =>
    void persistPatch({ color: optColor.value as HighlightColor })
  );

  excludeForm.addEventListener('submit', async (e) => {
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
    excludeInput.value = '';
  });

  document.getElementById('btn-clear-learning')?.addEventListener('click', async () => {
    const next = await updateSettings({
      learningProfile: structuredClone(DEFAULT_LEARNING_PROFILE)
    });
    renderAll(next);
    flashToast('Learned preferences cleared');
  });

  document.getElementById('btn-reset-all')?.addEventListener('click', async () => {
    const next = await resetSettings(true);
    renderAll(next);
    flashToast('All settings reset to defaults');
  });
}

void initOptions();
