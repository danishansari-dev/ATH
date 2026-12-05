/**
 * Primary MV3 content script coordinator for ATH.
 * Orchestrates initial analysis, idle-scheduled incremental updates, SPA route resets,
 * zero-mutation highlight rendering, feedback learning, and popup/background messaging.
 */

import { analyzeDocument, type PipelineAnalysisResult } from '../engine/pipeline.ts';
import { HighlightRenderer, type AppliedHighlightItem } from '../engine/highlighter.ts';
import { isLlmChatSite, isLlmStreaming } from '../engine/llm-chat.ts';
import { scoreAndSelectHighlights } from '../engine/scorer.ts';
import { countWords, segmentContentBlocks } from '../engine/segmenter.ts';
import { buildLexicalModel, extractSegmentSignals } from '../engine/signals.ts';
import { extractContentBlocks, extractPageMetadata } from '../engine/dom-extractor.ts';
import { DEFAULT_SETTINGS, STORAGE_KEY_SETTINGS } from '../shared/constants.ts';
import { loadSettings, recordFeedback, sanitizeSettings } from '../shared/storage.ts';
import type {
  CategoryDetectionResult,
  ContentBlock,
  ExtensionSettings,
  PageStatusSnapshot,
  PerformanceMetrics,
  RuntimeMessage
} from '../shared/types.ts';
import { extractHostname, isHostPaused, isSupportedWebUrl, isUrlExcluded } from '../shared/url-matcher.ts';
import { FeedbackOverlayController } from './feedback-ui.ts';
import { PageLifecycleManager } from './observer-manager.ts';
import { IdleChunkScheduler } from './scheduler.ts';

declare global {
  interface Window {
    __ATH_CONTENT_SCRIPT_LOADED__?: boolean;
  }
}

const MAX_FINGERPRINT_CACHE = 1500;

/**
 * Encapsulates extension execution state on a single browser tab/frame.
 */
class AthContentRuntime {
  private settings: ExtensionSettings = structuredClone(DEFAULT_SETTINGS);
  private readonly renderer = new HighlightRenderer(document);
  private readonly scheduler = new IdleChunkScheduler();
  private readonly lifecycle: PageLifecycleManager;
  private readonly feedbackUi: FeedbackOverlayController;
  private processedElements = new WeakSet<Element>();
  private seenFingerprints = new Set<string>();
  private lastAnalysis: PipelineAnalysisResult | null = null;
  private manualCleared = false;
  private pendingFullAnalysis = false;
  private activeAnalysisPromise: Promise<void> | null = null;
  private cachedLlmSiteUrl: string | null = null;
  private cachedLlmSiteValue = false;
  private llmRefreshTimer: number | null = null;
  private llmStreamingRetries = 0;
  private metrics: PerformanceMetrics = {
    initialProcessingMs: 0,
    domTraversalMs: 0,
    classificationMs: 0,
    scoringMs: 0,
    renderMs: 0,
    processedNodes: 0,
    extractedBlocks: 0,
    candidateSentences: 0,
    highlightedCount: 0,
    usedHeapMB: null,
    lastUpdatedAt: Date.now()
  };

  /**
   * Constructs the runtime controller and binds lifecycle and feedback components.
   */
  constructor() {
    this.lifecycle = new PageLifecycleManager(window, document, {
      onIncrementalNodes: (roots) => this.queueIncrementalBatch(roots),
      onSpaNavigate: () => this.handleSpaNavigation()
    });

    this.feedbackUi = new FeedbackOverlayController(window, document, this.renderer, {
      onRateHighlight: (item, kind) => this.handleHighlightRating(item, kind)
    });
  }

  /**
   * Initializes storage preferences, observers, message handlers, and initial webpage scan.
   */
  public async init(): Promise<void> {
    if (!isSupportedWebUrl(location.href)) return;

    this.settings = await loadSettings();
    const state = this.getSiteActivityState();
    this.feedbackUi.setEnabled(state.shouldHighlight && this.settings.showFeedbackControls);
    this.feedbackUi.start();
    this.lifecycle.start();
    if (!state.shouldHighlight) {
      this.lifecycle.pauseObserver();
    }
    this.registerListeners();

    if (!state.shouldHighlight) {
      this.notifyBadge(0, state.paused, state.excluded);
      return;
    }

    // Defer initial full-page scan to an idle frame so page load & hydration stay snappy.
    this.pendingFullAnalysis = true;
    this.scheduler.enqueue(() => {
      this.pendingFullAnalysis = false;
      void this.runFullAnalysis();
    });
  }

  /**
   * Returns cached LLM chat site detection for the current URL to avoid repeated DOM queries.
   */
  private checkIsLlmSite(): boolean {
    const href = location.href;
    if (this.cachedLlmSiteUrl !== href) {
      this.cachedLlmSiteUrl = href;
      this.cachedLlmSiteValue = isLlmChatSite(document);
    }
    return this.cachedLlmSiteValue;
  }

  /**
   * Evaluates whether highlighting is currently allowed on this URL under user settings.
   * @returns Activity flags for current page
   */
  private getSiteActivityState(): {
    hostname: string;
    paused: boolean;
    excluded: boolean;
    shouldHighlight: boolean;
  } {
    const url = location.href;
    const hostname = extractHostname(url);
    const paused = isHostPaused(hostname, this.settings.pausedHosts);
    const excluded = isUrlExcluded(url, this.settings.excludedPatterns);
    const shouldHighlight = this.settings.enabled && !paused && !excluded && !this.manualCleared;
    return { hostname, paused, excluded, shouldHighlight };
  }

  /**
   * Performs a clean full-document extraction, classification, scoring, and render pass,
   * coalescing concurrent triggers (e.g., tab switch + visibilitychange).
   */
  private async runFullAnalysis(): Promise<void> {
    if (this.activeAnalysisPromise) {
      return this.activeAnalysisPromise;
    }

    const task = (async () => {
      this.pendingFullAnalysis = false;
      this.scheduler.clearPending();
      this.processedElements = new WeakSet<Element>();
      this.seenFingerprints.clear();

      const state = this.getSiteActivityState();
      if (!state.shouldHighlight) {
        this.lifecycle.pauseObserver();
        this.feedbackUi.setEnabled(false);
        this.renderer.clearAll();
        this.metrics.highlightedCount = 0;
        this.metrics.lastUpdatedAt = Date.now();
        this.notifyBadge(0, state.paused, state.excluded);
        return;
      }

      this.lifecycle.resumeObserver();
      this.feedbackUi.setEnabled(this.settings.showFeedbackControls);

      const analysis = analyzeDocument(document, this.settings);
      this.lastAnalysis = analysis;

      for (const b of analysis.blocks) {
        this.processedElements.add(b.element);
        this.rememberFingerprint(b.fingerprint);
      }

      const renderStart = performance.now();
      const appliedCount = this.renderer.apply(analysis.highlights, this.settings, true);
      const renderMs = Number((performance.now() - renderStart).toFixed(2));

      this.metrics = {
        ...analysis.metrics,
        renderMs,
        highlightedCount: this.renderer.getCount(),
        lastUpdatedAt: Date.now()
      };

      this.notifyBadge(appliedCount, state.paused, state.excluded);
    })();

    this.activeAnalysisPromise = task;
    try {
      await task;
    } finally {
      if (this.activeAnalysisPromise === task) {
        this.activeAnalysisPromise = null;
      }
    }
  }

  /**
   * Queues newly added infinite-scroll or dynamic DOM subtrees into bounded idle frames.
   * On conversational LLM sites, waits for streaming to settle and re-highlights only the
   * latest 2-3 assistant turns from the bottom.
   * @param roots - Mutated root elements from MutationObserver
   */
  private queueIncrementalBatch(roots: Element[]): void {
    const state = this.getSiteActivityState();
    if (!state.shouldHighlight) return;

    if (this.checkIsLlmSite()) {
      this.scheduleLlmRefresh();
      return;
    }

    // If initial scan at document_idle saw an empty SPA shell, run a full analysis once content mounts.
    if (!this.lastAnalysis || this.lastAnalysis.blocks.length === 0) {
      if (!this.pendingFullAnalysis) {
        this.pendingFullAnalysis = true;
        this.scheduler.enqueue(() => {
          this.pendingFullAnalysis = false;
          void this.runFullAnalysis();
        });
      }
      return;
    }

    for (const root of roots) {
      if (!root.isConnected || this.processedElements.has(root)) continue;
      this.scheduler.enqueue(() => {
        this.processIncrementalSubtree(root);
      });
    }
  }

  /**
   * Debounces LLM streaming mutations and refreshes highlights on the latest bottom turns
   * once generation settles.
   */
  private scheduleLlmRefresh(delayMs = 750): void {
    if (this.llmRefreshTimer !== null) {
      window.clearTimeout(this.llmRefreshTimer);
      this.llmRefreshTimer = null;
    }

    this.llmRefreshTimer = window.setTimeout(() => {
      this.llmRefreshTimer = null;
      const state = this.getSiteActivityState();
      if (!state.shouldHighlight) return;

      if (isLlmStreaming(document) && this.llmStreamingRetries < 20) {
        this.llmStreamingRetries += 1;
        this.scheduleLlmRefresh(650);
        return;
      }

      this.llmStreamingRetries = 0;
      void this.runFullAnalysis();
    }, delayMs);
  }

  /**
   * Analyzes and highlights only newly injected elements without re-scanning the entire page.
   * @param root - Newly mounted DOM subtree root
   */
  private processIncrementalSubtree(root: Element): void {
    const state = this.getSiteActivityState();
    if (!state.shouldHighlight || !root.isConnected) return;

    const extraction = extractContentBlocks(document, {
      root,
      skipElements: this.processedElements,
      maxBlocks: 220
    });

    const freshBlocks: ContentBlock[] = [];
    for (const b of extraction.blocks) {
      this.processedElements.add(b.element);
      if (!this.seenFingerprints.has(b.fingerprint)) {
        this.rememberFingerprint(b.fingerprint);
        freshBlocks.push(b);
      }
    }

    if (freshBlocks.length === 0) return;

    const metadata = this.lastAnalysis?.metadata ?? extractPageMetadata(document);
    const categoryResult: CategoryDetectionResult = this.lastAnalysis?.categoryResult ?? {
      primary: 'general',
      scores: [{ category: 'general', confidence: 1 }],
      matchedSignals: []
    };

    const segments = segmentContentBlocks(freshBlocks);
    if (segments.length === 0) return;

    const { highlights } = scoreAndSelectHighlights(
      freshBlocks,
      segments,
      metadata,
      categoryResult,
      this.settings
    );
    if (highlights.length === 0) return;

    const renderStart = performance.now();
    this.renderer.apply(highlights, this.settings, false);
    const renderMs = Number((performance.now() - renderStart).toFixed(2));

    this.metrics = {
      ...this.metrics,
      processedNodes: this.metrics.processedNodes + extraction.processedNodes,
      extractedBlocks: this.metrics.extractedBlocks + freshBlocks.length,
      candidateSentences: this.metrics.candidateSentences + segments.length,
      renderMs: Number((this.metrics.renderMs + renderMs).toFixed(2)),
      highlightedCount: this.renderer.getCount(),
      lastUpdatedAt: Date.now()
    };

    this.notifyBadge(this.renderer.getCount(), state.paused, state.excluded);
  }

  /**
   * Resets stale route state cleanly when an SPA client-side route change completes.
   */
  private async handleSpaNavigation(): Promise<void> {
    if (this.llmRefreshTimer !== null) {
      window.clearTimeout(this.llmRefreshTimer);
      this.llmRefreshTimer = null;
    }
    this.cachedLlmSiteUrl = null;
    this.llmStreamingRetries = 0;
    this.manualCleared = false;
    this.renderer.clearAll();
    this.lastAnalysis = null;
    await this.runFullAnalysis();
  }

  /**
   * Stores user rating ("useful" / "irrelevant") locally and updates active highlights immediately.
   * @param item - Highlight item rated by the user
   * @param kind - Rating polarity
   */
  private async handleHighlightRating(
    item: AppliedHighlightItem,
    kind: 'useful' | 'irrelevant'
  ): Promise<void> {
    const category = this.lastAnalysis?.categoryResult.primary ?? 'general';
    this.settings = await recordFeedback({
      kind,
      category,
      text: item.highlight.highlightedText,
      signals: item.highlight.signals
    });

    if (kind === 'irrelevant') {
      this.renderer.dismissHighlight(item.id);
      const state = this.getSiteActivityState();
      this.metrics.highlightedCount = this.renderer.getCount();
      this.notifyBadge(this.renderer.getCount(), state.paused, state.excluded);
    }
  }

  /**
   * Learns from user-selected text marked as "missed something important".
   * @param selectionText - Explicitly selected webpage phrase
   */
  private async handleMissedSelectionFeedback(selectionText: string): Promise<void> {
    const clean = selectionText.replace(/\s+/g, ' ').trim();
    if (clean.length < 10) {
      this.feedbackUi.showToast('Select a full phrase or sentence first.');
      return;
    }

    const meta = this.lastAnalysis?.metadata ?? extractPageMetadata(document);
    const category = this.lastAnalysis?.categoryResult.primary ?? 'general';
    const blocks = extractContentBlocks(document, { maxBlocks: 300 }).blocks;
    const model = buildLexicalModel(blocks, meta.title, meta.h1);

    const syntheticBlock: ContentBlock = blocks[0] ?? {
      id: 'ath-missed-synth',
      element: document.body,
      role: 'paragraph',
      tagName: 'P',
      text: clean,
      runs: [],
      headingContext: meta.h1 || meta.title,
      headingLevel: 1,
      inMainContent: true,
      linkDensity: 0,
      isAboveFold: true,
      surfaceTheme: 'light',
      semanticHints: [],
      blockIndex: 0,
      totalBlocks: 1,
      fingerprint: 'missed'
    };

    const { signals } = extractSegmentSignals(
      {
        id: 'ath-missed-seg',
        blockId: syntheticBlock.id,
        block: syntheticBlock,
        text: clean,
        startChar: 0,
        endChar: clean.length,
        sentenceIndexInBlock: 0,
        totalSentencesInBlock: 1,
        wordCount: countWords(clean)
      },
      model
    );

    this.settings = await recordFeedback({
      kind: 'missed',
      category,
      text: clean,
      signals
    });

    this.feedbackUi.showToast('Learned missed highlight preference locally');
  }

  /**
   * Keeps fingerprint cache bounded so infinite-scroll sessions never leak memory.
   * @param fp - Fingerprint string
   */
  private rememberFingerprint(fp: string): void {
    if (this.seenFingerprints.size >= MAX_FINGERPRINT_CACHE) {
      const oldest = this.seenFingerprints.values().next().value;
      if (oldest !== undefined) this.seenFingerprints.delete(oldest);
    }
    this.seenFingerprints.add(fp);
  }

  /**
   * Builds current page status snapshot for the Popup UI.
   * @returns Complete PageStatusSnapshot
   */
  private buildStatusSnapshot(): PageStatusSnapshot {
    const state = this.getSiteActivityState();
    const categoryResult: CategoryDetectionResult = this.lastAnalysis?.categoryResult ?? {
      primary: 'general',
      scores: [{ category: 'general', confidence: 1 }],
      matchedSignals: []
    };

    const topReasons = Array.from(
      new Set(
        this.renderer
          .getAppliedItems()
          .flatMap((i) => i.highlight.reasons)
      )
    ).slice(0, 4);

    return {
      url: location.href,
      hostname: state.hostname,
      isPausedOnSite: state.paused,
      isExcludedSite: state.excluded,
      enabled: this.settings.enabled,
      categoryResult,
      highlightCount: this.renderer.getCount(),
      topReasons,
      metrics: { ...this.metrics, highlightedCount: this.renderer.getCount() }
    };
  }

  /**
   * Registers MV3 message listeners and storage change listeners.
   */
  private registerListeners(): void {
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener(
        (message: RuntimeMessage, _sender, sendResponse): boolean | void => {
          void this.handleMessage(message).then(sendResponse);
          return true;
        }
      );
    }

    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local' || !changes[STORAGE_KEY_SETTINGS]) return;
        const nextSettings = sanitizeSettings(changes[STORAGE_KEY_SETTINGS].newValue);
        void this.applyUpdatedSettings(nextSettings);
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        void this.ensureHighlighted();
      }
    });

    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        void this.ensureHighlighted();
      }
    });

    window.addEventListener('pagehide', (event) => {
      if (this.llmRefreshTimer !== null) {
        window.clearTimeout(this.llmRefreshTimer);
        this.llmRefreshTimer = null;
      }
      // Preserve runtime across bfcache navigation; only tear down on true page unload.
      if (!event.persisted) {
        this.scheduler.destroy();
        this.lifecycle.destroy();
        this.feedbackUi.destroy();
      }
    });
  }

  /**
   * Ensures highlights and settings are synchronized when a tab becomes active/visible,
   * recovering from background throttling, missed storage events, or DOM re-renders.
   */
  private async ensureHighlighted(): Promise<void> {
    if (!isSupportedWebUrl(location.href)) return;

    this.lifecycle.notifyExternalNavigation(location.href);

    const latestSettings = await loadSettings();
    const settingsChanged =
      latestSettings.enabled !== this.settings.enabled ||
      latestSettings.readingMode !== this.settings.readingMode ||
      latestSettings.intensity !== this.settings.intensity ||
      latestSettings.color !== this.settings.color ||
      latestSettings.showFeedbackControls !== this.settings.showFeedbackControls ||
      latestSettings.pausedHosts.length !== this.settings.pausedHosts.length ||
      latestSettings.excludedPatterns.length !== this.settings.excludedPatterns.length ||
      latestSettings.pausedHosts.some((h, i) => h !== this.settings.pausedHosts[i]) ||
      latestSettings.excludedPatterns.some((p, i) => p !== this.settings.excludedPatterns[i]);

    if (settingsChanged) {
      await this.applyUpdatedSettings(latestSettings);
      return;
    }

    const state = this.getSiteActivityState();
    if (!state.shouldHighlight) {
      this.notifyBadge(0, state.paused, state.excluded);
      return;
    }

    const connectedCount = this.renderer.pruneDisconnected();
    if (
      this.pendingFullAnalysis ||
      this.lastAnalysis === null ||
      this.lastAnalysis.blocks.length === 0 ||
      connectedCount === 0
    ) {
      await this.runFullAnalysis();
      return;
    }

    this.notifyBadge(connectedCount, state.paused, state.excluded);
  }

  /**
   * Handles incoming popup or background messages safely.
   * @param message - Typed RuntimeMessage
   * @returns Response payload expected by caller
   */
  private async handleMessage(message: RuntimeMessage): Promise<unknown> {
    switch (message.type) {
      case 'ATH_GET_STATUS':
        return this.buildStatusSnapshot();
      case 'ATH_ENSURE_HIGHLIGHTED':
        await this.ensureHighlighted();
        return this.buildStatusSnapshot();
      case 'ATH_REANALYZE':
        this.manualCleared = false;
        this.settings = await loadSettings();
        await this.runFullAnalysis();
        return this.buildStatusSnapshot();
      case 'ATH_CLEAR_HIGHLIGHTS':
        this.manualCleared = true;
        if (this.llmRefreshTimer !== null) {
          window.clearTimeout(this.llmRefreshTimer);
          this.llmRefreshTimer = null;
        }
        this.scheduler.clearPending();
        this.renderer.clearAll();
        this.metrics.highlightedCount = 0;
        {
          const state = this.getSiteActivityState();
          this.notifyBadge(0, state.paused, state.excluded);
        }
        return this.buildStatusSnapshot();
      case 'ATH_SETTINGS_UPDATED':
        this.manualCleared = false;
        await this.applyUpdatedSettings(sanitizeSettings(message.settings));
        return this.buildStatusSnapshot();
      case 'ATH_SPA_NAVIGATED':
        this.lifecycle.notifyExternalNavigation(message.url);
        return { ok: true };
      case 'ATH_MARK_MISSED_SELECTION': {
        const text = message.selectionText || window.getSelection()?.toString() || '';
        await this.handleMissedSelectionFeedback(text);
        return { ok: true };
      }
      default:
        return { ok: false };
    }
  }

  /**
   * Applies updated settings with minimal work: visual-only changes sync CSS in <1ms without
   * re-running extraction/scoring; reading-mode or activation changes trigger a fresh pass.
   * @param next - Updated ExtensionSettings
   */
  private async applyUpdatedSettings(next: ExtensionSettings): Promise<void> {
    const prev = this.settings;
    this.settings = next;
    this.feedbackUi.setEnabled(next.showFeedbackControls);

    const state = this.getSiteActivityState();
    if (!state.shouldHighlight) {
      this.lifecycle.pauseObserver();
      this.feedbackUi.setEnabled(false);
      this.scheduler.clearPending();
      this.renderer.clearAll();
      this.metrics.highlightedCount = 0;
      this.notifyBadge(0, state.paused, state.excluded);
      return;
    }

    this.lifecycle.resumeObserver();

    const requiresRescore =
      prev.readingMode !== next.readingMode ||
      prev.enabled !== next.enabled ||
      prev.pausedHosts.length !== next.pausedHosts.length ||
      prev.excludedPatterns.length !== next.excludedPatterns.length ||
      this.renderer.getCount() === 0;

    if (requiresRescore) {
      await this.runFullAnalysis();
    } else if (prev.color !== next.color || prev.intensity !== next.intensity) {
      this.renderer.syncTheme(next);
    }
  }

  /**
   * Sends tab badge status to the background service worker without throwing outside extension context.
   * @param count - Active highlight count
   * @param paused - Site pause state
   * @param excluded - Global exclusion state
   */
  private notifyBadge(count: number, paused: boolean, excluded: boolean): void {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      chrome.runtime
        .sendMessage({ type: 'ATH_UPDATE_BADGE', count, paused, excluded })
        .catch(() => {
          // Ignore transient errors while service worker wakes or on extension unload.
        });
    }
  }
}

    if (typeof window !== 'undefined' && !window.__ATH_CONTENT_SCRIPT_LOADED__) {
  window.__ATH_CONTENT_SCRIPT_LOADED__ = true;
  const runtime = new AthContentRuntime();
  void runtime.init();
}
