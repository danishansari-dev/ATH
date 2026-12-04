/**
 * Non-invasive, closed-Shadow-DOM floating feedback pill that lets readers mark any
 * highlight as useful or irrelevant without polluting page styles or MutationObservers.
 */

import type { FeedbackKind } from '../shared/types.ts';
import type { AppliedHighlightItem, HighlightRenderer } from '../engine/highlighter.ts';

export interface FeedbackCallbacks {
  onRateHighlight: (item: AppliedHighlightItem, kind: Extract<FeedbackKind, 'useful' | 'irrelevant'>) => void;
}

/**
 * Manages the isolated Shadow DOM feedback pill anchored to the hovered/active highlight.
 */
export class FeedbackOverlayController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly renderer: HighlightRenderer;
  private readonly callbacks: FeedbackCallbacks;
  private host: HTMLElement | null = null;
  private pillEl: HTMLElement | null = null;
  private badgeEl: HTMLElement | null = null;
  private toastEl: HTMLElement | null = null;
  private currentItem: AppliedHighlightItem | null = null;
  private hoverTimer: ReturnType<typeof setTimeout> | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMoveCheck = 0;
  private enabled = true;
  private pointerOverPill = false;

  /**
   * Initializes the feedback overlay controller.
   * @param win - Target Window
   * @param doc - Target Document
   * @param renderer - Active HighlightRenderer for hit-testing
   * @param callbacks - Feedback handler callbacks
   */
  constructor(
    win: Window,
    doc: Document,
    renderer: HighlightRenderer,
    callbacks: FeedbackCallbacks
  ) {
    this.win = win;
    this.doc = doc;
    this.renderer = renderer;
    this.callbacks = callbacks;
  }

  /**
   * Attaches global throttled mouse listeners and mounts the Shadow DOM host lazily.
   */
  public start(): void {
    this.doc.addEventListener('mousemove', this.onMouseMove, { passive: true });
    this.win.addEventListener('scroll', this.onViewportChange, { passive: true });
  }

  /**
   * Enables or disables hover pill visibility dynamically when settings change.
   * @param active - Whether feedback controls should appear
   */
  public setEnabled(active: boolean): void {
    this.enabled = active;
    if (!active) {
      this.hidePill();
    }
  }

  /**
   * Displays a concise ephemeral toast notification inside the isolated Shadow UI.
   * @param message - Toast message text
   */
  public showToast(message: string): void {
    this.ensureMounted();
    if (!this.toastEl) return;
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    setTimeout(() => {
      this.toastEl?.classList.remove('visible');
    }, 2200);
  }

  /**
   * Cleans up all listeners, timers, and the Shadow DOM host node.
   */
  public destroy(): void {
    this.doc.removeEventListener('mousemove', this.onMouseMove);
    this.win.removeEventListener('scroll', this.onViewportChange);
    if (this.hoverTimer) clearTimeout(this.hoverTimer);
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.host?.remove();
    this.host = null;
    this.pillEl = null;
  }

  /**
   * Creates the isolated closed Shadow DOM host once on demand.
   */
  private ensureMounted(): void {
    if (this.host && this.host.isConnected) return;

    const host = this.doc.createElement('div');
    host.id = 'ath-extension-root';
    host.className = 'ath-ignore';
    host.style.cssText = 'all: initial; position: fixed; z-index: 2147483646; pointer-events: none; top: 0; left: 0;';

    const shadow = host.attachShadow({ mode: 'closed' });
    const style = this.doc.createElement('style');
    style.textContent = `
      .ath-pill {
        position: fixed;
        display: none;
        align-items: center;
        gap: 6px;
        padding: 4px 8px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.94);
        color: #f8fafc;
        border: 1px solid rgba(148, 163, 184, 0.28);
        box-shadow: 0 8px 24px rgba(2, 6, 23, 0.35);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 11px;
        line-height: 1;
        pointer-events: auto;
        backdrop-filter: blur(8px);
        user-select: none;
      }
      .ath-pill.visible { display: inline-flex; }
      .ath-badge {
        color: #fde047;
        font-weight: 600;
        padding-right: 4px;
        border-right: 1px solid rgba(148, 163, 184, 0.25);
        white-space: nowrap;
      }
      .ath-btn {
        border: none;
        background: rgba(255, 255, 255, 0.08);
        color: #e2e8f0;
        border-radius: 999px;
        padding: 3px 7px;
        font-size: 11px;
        cursor: pointer;
        transition: background 120ms ease, color 120ms ease;
      }
      .ath-btn:hover { background: rgba(255, 255, 255, 0.18); color: #ffffff; }
      .ath-btn.good:hover { background: rgba(16, 185, 129, 0.3); color: #6ee7b7; }
      .ath-btn.bad:hover { background: rgba(244, 63, 94, 0.3); color: #fda4af; }
      .ath-toast {
        position: fixed;
        right: 18px;
        bottom: 18px;
        padding: 8px 13px;
        border-radius: 10px;
        background: rgba(15, 23, 42, 0.94);
        color: #f8fafc;
        border: 1px solid rgba(250, 204, 21, 0.35);
        box-shadow: 0 10px 25px rgba(2, 6, 23, 0.35);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        opacity: 0;
        transform: translateY(6px);
        transition: opacity 150ms ease, transform 150ms ease;
        pointer-events: none;
      }
      .ath-toast.visible { opacity: 1; transform: translateY(0); }
    `;

    const pill = this.doc.createElement('div');
    pill.className = 'ath-pill';
    pill.setAttribute('role', 'toolbar');
    pill.setAttribute('aria-label', 'ATH highlight feedback');

    const badge = this.doc.createElement('span');
    badge.className = 'ath-badge';

    const usefulBtn = this.doc.createElement('button');
    usefulBtn.type = 'button';
    usefulBtn.className = 'ath-btn good';
    usefulBtn.textContent = 'Useful';
    usefulBtn.title = 'Mark this highlight as useful';
    usefulBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.currentItem) return;
      this.callbacks.onRateHighlight(this.currentItem, 'useful');
      this.hidePill();
      this.showToast('Saved: useful highlight preference');
    });

    const badBtn = this.doc.createElement('button');
    badBtn.type = 'button';
    badBtn.className = 'ath-btn bad';
    badBtn.textContent = 'Irrelevant';
    badBtn.title = 'Hide this highlight and tune future scoring';
    badBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.currentItem) return;
      this.callbacks.onRateHighlight(this.currentItem, 'irrelevant');
      this.hidePill();
      this.showToast('Removed & learned from feedback');
    });

    pill.addEventListener('mouseenter', () => {
      this.pointerOverPill = true;
      if (this.hideTimer) clearTimeout(this.hideTimer);
    });
    pill.addEventListener('mouseleave', () => {
      this.pointerOverPill = false;
      this.scheduleHide();
    });

    pill.append(badge, usefulBtn, badBtn);

    const toast = this.doc.createElement('div');
    toast.className = 'ath-toast';

    shadow.append(style, pill, toast);
    (this.doc.documentElement ?? this.doc.body)?.appendChild(host);

    this.host = host;
    this.pillEl = pill;
    this.badgeEl = badge;
    this.toastEl = toast;
  }

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.enabled || this.pointerOverPill || this.renderer.getCount() === 0) return;
    const now = performance.now();
    if (now - this.lastMoveCheck < 120) return;
    this.lastMoveCheck = now;

    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }

    const hit = this.renderer.findHighlightAtPoint(event.clientX, event.clientY);
    if (!hit) {
      this.scheduleHide();
      return;
    }

    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }

    // Small hover delay prevents flickering while the user merely sweeps their cursor past text.
    this.hoverTimer = setTimeout(() => {
      this.showPillForItem(hit, event.clientX);
    }, 260);
  };

  private readonly onViewportChange = (): void => {
    this.hidePill();
  };

  /**
   * Positions and displays the feedback pill just above the hovered highlighted phrase.
   * @param item - Hit highlight item
   * @param cursorX - Pointer viewport X coordinate
   */
  private showPillForItem(item: AppliedHighlightItem, cursorX: number): void {
    this.ensureMounted();
    if (!this.pillEl || !this.badgeEl || !item.range.startContainer.isConnected) return;

    this.currentItem = item;
    const reasonText = item.highlight.reasons[0] ?? 'Key Insight';
    const pct = Math.round(item.highlight.score * 100);
    this.badgeEl.textContent = `${reasonText} · ${pct}%`;

    const rect = item.range.getBoundingClientRect();
    const topPos = rect.top > 40 ? rect.top - 32 : rect.bottom + 6;
    const leftPos = Math.max(12, Math.min(this.win.innerWidth - 230, cursorX - 95));

    this.pillEl.style.top = `${Math.round(topPos)}px`;
    this.pillEl.style.left = `${Math.round(leftPos)}px`;
    this.pillEl.classList.add('visible');
  }

  /**
   * Schedules a delayed hide so the user can move the pointer from the text onto the pill.
   */
  private scheduleHide(): void {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      if (!this.pointerOverPill) {
        this.hidePill();
      }
    }, 280);
  }

  /**
   * Immediately hides the floating feedback pill.
   */
  private hidePill(): void {
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
    this.pillEl?.classList.remove('visible');
    this.currentItem = null;
  }
}
