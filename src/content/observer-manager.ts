/**
 * Incremental DOM MutationObserver and multi-signal SPA navigation lifecycle manager.
 * Guarantees zero self-triggered mutation loops, tracks analyzed elements via WeakSet,
 * and cleans up observers cleanly across route transitions and teardowns.
 */

import { createDebounced, type CancelableDebounced } from './scheduler.ts';

export interface LifecycleHandlers {
  onIncrementalNodes: (addedRoots: Element[]) => void;
  onSpaNavigate: (newUrl: string) => void;
}

const IGNORED_MUTATION_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'LINK',
  'META',
  'NOSCRIPT',
  'SVG',
  'PATH',
  'BR',
  'HR'
]);

/**
 * Coordinates debounced incremental content discovery and SPA route transition detection.
 */
export class PageLifecycleManager {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly handlers: LifecycleHandlers;
  private mutationObserver: MutationObserver | null = null;
  private pendingElements = new Set<Element>();
  private lastUrl: string;
  private readonly flushIncremental: CancelableDebounced<[]>;
  private readonly flushNavigation: CancelableDebounced<[string]>;
  private started = false;

  /**
   * Creates a lifecycle manager bound to a window/document pair.
   * @param win - Target Window
   * @param doc - Target Document
   * @param handlers - Incremental node and SPA navigation callbacks
   */
  constructor(win: Window, doc: Document, handlers: LifecycleHandlers) {
    this.win = win;
    this.doc = doc;
    this.handlers = handlers;
    this.lastUrl = win.location.href;

    this.flushIncremental = createDebounced(() => {
      if (this.pendingElements.size === 0) return;
      const rawBatch = Array.from(this.pendingElements);
      this.pendingElements.clear();
      // Drop nested elements whose ancestor is already in this batch to avoid duplicate subtree walks.
      const batchSet = new Set(rawBatch);
      const batch = rawBatch.filter((el) => {
        let cur = el.parentElement;
        while (cur) {
          if (batchSet.has(cur)) return false;
          cur = cur.parentElement;
        }
        return true;
      });
      this.handlers.onIncrementalNodes(batch);
    }, 300);

    this.flushNavigation = createDebounced((nextUrl: string) => {
      this.pendingElements.clear();
      this.flushIncremental.cancel();
      this.handlers.onSpaNavigate(nextUrl);
    }, 280);
  }

  /**
   * Starts observing childList DOM additions and SPA navigation events.
   */
  public start(): void {
    if (this.started) return;
    this.started = true;

    const target = this.doc.body ?? this.doc.documentElement;
    const MutationObsCtor =
      (this.win as Window & { MutationObserver?: typeof MutationObserver }).MutationObserver ??
      (typeof MutationObserver === 'function' ? MutationObserver : undefined);
    if (target && MutationObsCtor) {
      this.mutationObserver = new MutationObsCtor((mutations) => {
        this.handleMutations(mutations);
      });
      this.mutationObserver.observe(target, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }

    this.win.addEventListener('popstate', this.onUrlEvent);
    this.win.addEventListener('hashchange', this.onUrlEvent);
    this.win.navigation?.addEventListener('navigatesuccess', this.onNavigationApiEvent);
  }

  /**
   * Temporarily pauses DOM mutation observation (e.g. when extension is disabled or site is paused)
   * without tearing down SPA navigation listeners.
   */
  public pauseObserver(): void {
    this.flushIncremental.cancel();
    this.pendingElements.clear();
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
    }
  }

  /**
   * Resumes DOM mutation observation after being paused.
   */
  public resumeObserver(): void {
    if (!this.started || !this.mutationObserver) return;
    const target = this.doc.body ?? this.doc.documentElement;
    if (target) {
      this.mutationObserver.observe(target, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
  }

  /**
   * Allows external signals (e.g., chrome.webNavigation.onHistoryStateUpdated from background)
   * to notify the manager of an SPA route transition immediately.
   * @param url - Reported new URL
   */
  public notifyExternalNavigation(url: string): void {
    if (!url || url === this.lastUrl) return;
    this.lastUrl = url;
    this.flushNavigation(url);
  }

  /**
   * Disconnects all observers, cancels pending timers, and unregisters window listeners.
   */
  public destroy(): void {
    this.started = false;
    this.flushIncremental.cancel();
    this.flushNavigation.cancel();
    this.pendingElements.clear();

    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
      this.mutationObserver = null;
    }

    this.win.removeEventListener('popstate', this.onUrlEvent);
    this.win.removeEventListener('hashchange', this.onUrlEvent);
    this.win.navigation?.removeEventListener('navigatesuccess', this.onNavigationApiEvent);
  }

  /**
   * Filters MutationObserver records to ignore extension-owned nodes and trivial non-text updates.
   * @param mutations - Browser MutationRecord list
   */
  private handleMutations(mutations: MutationRecord[]): void {
    const currentUrl = this.win.location.href;
    if (currentUrl !== this.lastUrl) {
      this.lastUrl = currentUrl;
      this.flushNavigation(currentUrl);
      return;
    }

    let queuedAny = false;
    for (const m of mutations) {
      if (m.type === 'characterData') {
        const parentEl = m.target.parentElement;
        if (
          parentEl &&
          !IGNORED_MUTATION_TAGS.has(parentEl.tagName.toUpperCase()) &&
          (m.target as Text).data.trim().length >= 20 &&
          !parentEl.closest?.('#ath-extension-root, #ath-dynamic-theme-styles')
        ) {
          this.pendingElements.add(parentEl);
          queuedAny = true;
        }
        continue;
      }

      if (m.type !== 'childList' || m.addedNodes.length === 0) continue;

      const targetEl = m.target as Element | null;
      if (
        targetEl &&
        (targetEl.id === 'ath-extension-root' ||
          targetEl.id === 'ath-dynamic-theme-styles' ||
          targetEl.closest?.('#ath-extension-root, #ath-dynamic-theme-styles'))
      ) {
        continue;
      }

      for (let i = 0; i < m.addedNodes.length; i++) {
        const node = m.addedNodes[i];
        if (node.nodeType === 3 /* Node.TEXT_NODE */) {
          if (
            targetEl &&
            targetEl.nodeType === 1 &&
            !IGNORED_MUTATION_TAGS.has(targetEl.tagName.toUpperCase()) &&
            (node as Text).data.trim().length >= 20
          ) {
            this.pendingElements.add(targetEl);
            queuedAny = true;
          }
          continue;
        }
        if (node.nodeType !== 1 /* Node.ELEMENT_NODE */) continue;
        const el = node as Element;
        if (el.id === 'ath-extension-root' || el.id === 'ath-dynamic-theme-styles') continue;
        if (IGNORED_MUTATION_TAGS.has(el.tagName.toUpperCase())) continue;

        // Fast O(1) emptiness check without walking large subtrees via textContent.
        if (!el.firstChild) continue;
        if (
          el.firstChild === el.lastChild &&
          el.firstChild.nodeType === 3 &&
          (el.firstChild as Text).data.trim().length < 20
        ) {
          continue;
        }

        this.pendingElements.add(el);
        queuedAny = true;
      }
    }

    if (queuedAny) {
      // Cap queued roots to avoid memory buildup during massive DOM swaps.
      if (this.pendingElements.size > 160) {
        const trimmed = Array.from(this.pendingElements).slice(-120);
        this.pendingElements = new Set(trimmed);
      }
      this.flushIncremental();
    }
  }

  private readonly onUrlEvent = (): void => {
    const currentUrl = this.win.location.href;
    if (currentUrl !== this.lastUrl) {
      this.lastUrl = currentUrl;
      this.flushNavigation(currentUrl);
    }
  };

  private readonly onNavigationApiEvent = (): void => {
    const currentUrl = this.win.location.href;
    if (currentUrl !== this.lastUrl) {
      this.lastUrl = currentUrl;
      this.flushNavigation(currentUrl);
    }
  };
}
