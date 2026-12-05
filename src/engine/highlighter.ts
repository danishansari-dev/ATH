/**
 * Zero-mutation HighlightRenderer powered by the W3C CSS Custom Highlight API (CSS.highlights)
 * with safe split-text <mark> fallback for environments without CSS.highlights.
 * Enforces non-overlapping ranges, duplicate suppression, and light/dark contrast safety.
 */

import { HIGHLIGHT_PALETTES, INTENSITY_ALPHA } from '../shared/constants.ts';
import type { ExtensionSettings, ScoredHighlight } from '../shared/types.ts';
import { computeFingerprint } from './dom-extractor.ts';

const STYLE_ELEMENT_ID = 'ath-dynamic-theme-styles';

const REGISTRY_NAMES = {
  primaryLight: 'ath-primary-light',
  primaryDark: 'ath-primary-dark',
  supportingLight: 'ath-supporting-light',
  supportingDark: 'ath-supporting-dark'
} as const;

const MEDIA_SELECTOR = 'img, picture, svg, video, canvas, iframe';

export interface AppliedHighlightItem {
  id: string;
  fingerprint: string;
  highlight: ScoredHighlight;
  range: Range;
  ranges: Range[];
  registryName: string;
}

/**
 * Resolves exact DOM Range start/end boundaries inside a block's TextRunSpan table.
 * Handles inline formatting (`<a>`, `<strong>`, `<code>`) without mutating text nodes.
 * @param doc - Owning Document
 * @param item - ScoredHighlight containing block TextRunSpans and character offsets
 * @returns Valid DOM Range or null when underlying nodes detached or offsets mismatch
 */
export function resolveDomRangeForHighlight(
  doc: Document,
  item: ScoredHighlight
): Range | null {
  const runs = item.segment.block.runs;
  if (runs.length === 0) return null;

  const targetStart = item.highlightStartChar;
  const targetEnd = item.highlightEndChar;
  if (targetEnd <= targetStart) return null;

  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;

  for (const run of runs) {
    if (!run.node.isConnected) continue;

    if (!startNode && run.textEnd > targetStart && run.textStart <= targetStart) {
      startNode = run.node;
      const rawOffset = run.startOffset + (targetStart - run.textStart);
      startOffset = Math.max(0, Math.min(run.node.data.length, rawOffset));
    }

    if (run.textEnd >= targetEnd && run.textStart < targetEnd) {
      endNode = run.node;
      const rawOffset = run.startOffset + (targetEnd - run.textStart);
      endOffset = Math.max(0, Math.min(run.node.data.length, rawOffset));
      break;
    }
  }

  if (!startNode || !endNode) return null;

  try {
    const range = doc.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    if (range.collapsed) return null;
    return range;
  } catch {
    return null;
  }
}

/**
 * Checks whether a DOM Range spans across any replaced/media element (`img`, `svg`, etc.)
 * which Chromium's CSS Custom Highlight API would otherwise paint over.
 * @param range - Candidate DOM Range
 * @returns True if any media element intersects the range
 */
function rangeIntersectsMedia(range: Range): boolean {
  const ancestor = range.commonAncestorContainer;
  if (ancestor.nodeType !== 1 /* Node.ELEMENT_NODE */) return false;
  const mediaNodes = (ancestor as Element).querySelectorAll(MEDIA_SELECTOR);
  for (let i = 0; i < mediaNodes.length; i++) {
    try {
      if (range.intersectsNode(mediaNodes[i])) {
        return true;
      }
    } catch {
      // Ignore detached or cross-document nodes.
    }
  }
  return false;
}

/**
 * Resolves one or more pure-text DOM Ranges for a highlight, splitting around any
 * inline/block media elements (`<img>`, `<svg>`, `<video>`, etc.) so photos are never tinted.
 * @param doc - Owning Document
 * @param item - ScoredHighlight containing block TextRunSpans and character offsets
 * @returns Non-empty array of valid DOM Ranges
 */
export function resolveDomRangesForHighlight(
  doc: Document,
  item: ScoredHighlight
): Range[] {
  const single = resolveDomRangeForHighlight(doc, item);
  if (!single) return [];
  if (!rangeIntersectsMedia(single)) return [single];

  const targetStart = item.highlightStartChar;
  const targetEnd = item.highlightEndChar;
  const nodeBounds = new Map<Text, { start: number; end: number }>();

  for (const run of item.segment.block.runs) {
    if (!run.node.isConnected) continue;
    if (run.textEnd <= targetStart || run.textStart >= targetEnd) continue;

    const s = Math.max(0, run.startOffset + Math.max(0, targetStart - run.textStart));
    const e = Math.min(
      run.node.data.length,
      run.startOffset + Math.min(run.textEnd - run.textStart, targetEnd - run.textStart)
    );
    if (e <= s) continue;

    const prev = nodeBounds.get(run.node);
    if (prev) {
      prev.start = Math.min(prev.start, s);
      prev.end = Math.max(prev.end, e);
    } else {
      nodeBounds.set(run.node, { start: s, end: e });
    }
  }

  const subRanges: Range[] = [];
  for (const [textNode, bounds] of nodeBounds.entries()) {
    try {
      const r = doc.createRange();
      r.setStart(textNode, bounds.start);
      r.setEnd(textNode, bounds.end);
      if (!r.collapsed) subRanges.push(r);
    } catch {
      // Skip invalid text slice.
    }
  }

  return subRanges;
}

/**
 * Checks whether two live DOM Ranges intersect each other.
 * @param a - Candidate Range
 * @param b - Existing Range
 * @returns True if ranges overlap
 */
function rangesOverlap(a: Range, b: Range): boolean {
  try {
    // Range.END_TO_START = 3, Range.START_TO_END = 1 in W3C DOM Level 2.
    return a.compareBoundaryPoints(3, b) < 0 && a.compareBoundaryPoints(1, b) > 0;
  } catch {
    return false;
  }
}

/**
 * Builds dynamic CSS rules for both CSS Custom Highlights (`::highlight(...)`)
 * and fallback `<mark>` nodes matching the user's chosen color and intensity.
 * @param settings - Current user ExtensionSettings
 * @returns CSS stylesheet text
 */
export function buildThemeStylesheet(settings: ExtensionSettings): string {
  const palette = HIGHLIGHT_PALETTES[settings.color];
  const alpha = INTENSITY_ALPHA[settings.intensity];

  const primaryLight = palette.lightPrimaryBg(alpha);
  const supportingLight = palette.lightSupportingBg(alpha);
  const primaryDark = palette.darkPrimaryBg(alpha);
  const supportingDark = palette.darkSupportingBg(alpha);

  return `
    ::highlight(${REGISTRY_NAMES.primaryLight}) {
      background-color: ${primaryLight};
      text-decoration: underline;
      text-decoration-color: ${palette.underlineColor};
      text-decoration-thickness: 1.5px;
      text-underline-offset: 2px;
    }
    ::highlight(${REGISTRY_NAMES.supportingLight}) {
      background-color: ${supportingLight};
    }
    ::highlight(${REGISTRY_NAMES.primaryDark}) {
      background-color: ${primaryDark};
      color: #f8fafc;
      text-decoration: underline;
      text-decoration-color: ${palette.underlineColor};
      text-decoration-thickness: 1.5px;
      text-underline-offset: 2px;
    }
    ::highlight(${REGISTRY_NAMES.supportingDark}) {
      background-color: ${supportingDark};
      color: #f8fafc;
    }
    mark.ath-highlight-mark[data-tier="primary"] {
      background-color: ${primaryLight};
      color: inherit;
      border-radius: 2px;
      text-decoration: underline;
      text-decoration-color: ${palette.underlineColor};
    }
    mark.ath-highlight-mark[data-tier="supporting"] {
      background-color: ${supportingLight};
      color: inherit;
      border-radius: 2px;
    }
  `;
}

/**
 * Checks whether the current browser runtime supports the CSS Custom Highlight API.
 * @returns True if CSS.highlights and Highlight constructor are available
 */
function supportsCssHighlightApi(): boolean {
  return (
    typeof CSS !== 'undefined' &&
    'highlights' in CSS &&
    typeof Highlight === 'function'
  );
}

/**
 * Stateful per-document renderer managing non-overlapping highlights, incremental updates,
 * theme updates, point hit-testing, and complete cleanup.
 */
export class HighlightRenderer {
  private readonly doc: Document;
  private readonly activeItems = new Map<string, AppliedHighlightItem>();
  private readonly seenFingerprints = new Set<string>();
  private readonly rangeToId = new WeakMap<AbstractRange, string>();
  private readonly fallbackMarks: HTMLElement[] = [];
  private dynamicSheet: CSSStyleSheet | null = null;
  private lastThemeKey: string | null = null;

  /**
   * Constructs a renderer bound to a single Document.
   * @param doc - Target Document
   */
  constructor(doc: Document) {
    this.doc = doc;
  }

  /**
   * Injects or updates the dynamic `::highlight()` theme stylesheet using `adoptedStyleSheets`
   * (CSP-safe on strict sites like ChatGPT/Gemini) with `<style>` fallback for JSDOM/legacy DOMs.
   * @param settings - Active ExtensionSettings
   */
  public syncTheme(settings: ExtensionSettings): void {
    const themeKey = `${settings.color}:${settings.intensity}`;
    if (this.lastThemeKey === themeKey && (this.dynamicSheet || this.doc.getElementById(STYLE_ELEMENT_ID))) {
      return;
    }
    this.lastThemeKey = themeKey;

    const cssText = buildThemeStylesheet(settings);

    if (
      typeof CSSStyleSheet === 'function' &&
      'adoptedStyleSheets' in this.doc &&
      Array.isArray(this.doc.adoptedStyleSheets)
    ) {
      try {
        if (!this.dynamicSheet) {
          this.dynamicSheet = new CSSStyleSheet();
          this.dynamicSheet.replaceSync(cssText);
          this.doc.adoptedStyleSheets = [...this.doc.adoptedStyleSheets, this.dynamicSheet];
        } else {
          this.dynamicSheet.replaceSync(cssText);
        }
        return;
      } catch {
        // Fall through to <style> element fallback if adoptedStyleSheets is restricted.
      }
    }

    let styleEl = this.doc.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = this.doc.createElement('style');
      styleEl.id = STYLE_ELEMENT_ID;
      const targetParent = this.doc.head ?? this.doc.documentElement;
      targetParent?.appendChild(styleEl);
    }
    if (styleEl.textContent !== cssText) {
      styleEl.textContent = cssText;
    }
  }

  /**
   * Removes all highlights from CSS.highlights, removes fallback `<mark>` tags safely,
   * and clears internal tracking indices.
   */
  public clearAll(): void {
    if (supportsCssHighlightApi()) {
      for (const name of Object.values(REGISTRY_NAMES)) {
        CSS.highlights.delete(name);
      }
    }

    // Unwrap fallback <mark> elements without altering original DOM text content.
    for (const mark of this.fallbackMarks) {
      const parent = mark.parentNode;
      if (!parent) continue;
      while (mark.firstChild) {
        parent.insertBefore(mark.firstChild, mark);
      }
      parent.removeChild(mark);
      parent.normalize();
    }
    this.fallbackMarks.length = 0;

    this.activeItems.clear();
    this.seenFingerprints.clear();
  }

  /**
   * Applies scored highlights either cleanly replacing previous highlights or incrementally
   * appending new highlights (for infinite-scroll batches) without duplicates or overlaps.
   * @param highlights - Ranked highlights to apply
   * @param settings - Active ExtensionSettings
   * @param replaceExisting - When true, clears prior highlights first
   * @returns Number of newly applied highlights
   */
  public apply(
    highlights: ScoredHighlight[],
    settings: ExtensionSettings,
    replaceExisting: boolean
  ): number {
    if (replaceExisting) {
      this.clearAll();
    }

    this.syncTheme(settings);
    const useNativeHighlight = supportsCssHighlightApi();
    let newlyApplied = 0;

    const existingRanges: Range[] = [];
    for (const active of this.activeItems.values()) {
      existingRanges.push(...active.ranges);
    }

    for (const item of highlights) {
      const fp = computeFingerprint(item.highlightedText.toLowerCase());
      if (this.activeItems.has(item.id) || this.seenFingerprints.has(fp)) {
        continue;
      }

      const ranges = resolveDomRangesForHighlight(this.doc, item);
      if (ranges.length === 0) continue;

      let overlaps = false;
      for (const candidateRange of ranges) {
        for (const existing of existingRanges) {
          if (rangesOverlap(candidateRange, existing)) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) break;
      }
      if (overlaps) continue;

      const registryName =
        item.tier === 'primary'
          ? item.surfaceTheme === 'dark'
            ? REGISTRY_NAMES.primaryDark
            : REGISTRY_NAMES.primaryLight
          : item.surfaceTheme === 'dark'
            ? REGISTRY_NAMES.supportingDark
            : REGISTRY_NAMES.supportingLight;

      if (!useNativeHighlight) {
        for (const r of ranges) {
          this.wrapRangeWithSafeMarks(r, item);
        }
      }

      const record: AppliedHighlightItem = {
        id: item.id,
        fingerprint: fp,
        highlight: item,
        range: ranges[0],
        ranges,
        registryName
      };

      this.activeItems.set(item.id, record);
      this.seenFingerprints.add(fp);
      for (const r of ranges) {
        this.rangeToId.set(r, item.id);
        existingRanges.push(r);
        if (this.dynamicSheet) {
          const rootNode = r.startContainer.getRootNode?.();
          if (
            rootNode &&
            rootNode !== this.doc &&
            'adoptedStyleSheets' in rootNode &&
            Array.isArray((rootNode as ShadowRoot).adoptedStyleSheets) &&
            !(rootNode as ShadowRoot).adoptedStyleSheets.includes(this.dynamicSheet)
          ) {
            try {
              (rootNode as ShadowRoot).adoptedStyleSheets = [
                ...(rootNode as ShadowRoot).adoptedStyleSheets,
                this.dynamicSheet
              ];
            } catch {
              // Ignore closed/immutable shadow roots.
            }
          }
        }
      }
      newlyApplied += 1;
    }

    if (useNativeHighlight && newlyApplied > 0) {
      this.syncNativeRegistry();
    }

    return newlyApplied;
  }

  /**
   * Rebuilds the 4 luminance/tier Highlight buckets in `CSS.highlights` from active items.
   */
  private syncNativeRegistry(): void {
    const buckets: Record<string, Range[]> = {
      [REGISTRY_NAMES.primaryLight]: [],
      [REGISTRY_NAMES.primaryDark]: [],
      [REGISTRY_NAMES.supportingLight]: [],
      [REGISTRY_NAMES.supportingDark]: []
    };

    for (const [id, item] of this.activeItems.entries()) {
      const validRanges = item.ranges.filter((r) => r.startContainer.isConnected && !r.collapsed);
      if (validRanges.length === 0) {
        this.activeItems.delete(id);
        continue;
      }
      const bucket = buckets[item.registryName];
      if (bucket) {
        bucket.push(...validRanges);
      }
    }

    for (const [name, ranges] of Object.entries(buckets)) {
      if (ranges.length === 0) {
        CSS.highlights.delete(name);
      } else {
        CSS.highlights.set(name, new Highlight(...ranges));
      }
    }
  }

  /**
   * Safely wraps pure text-node slices inside a cross-element Range with `<mark>` tags
   * without breaking anchor links, emphasis tags, or button elements.
   * @param range - Target DOM Range
   * @param item - Highlight metadata
   */
  private wrapRangeWithSafeMarks(range: Range, item: ScoredHighlight): void {
    const ancestor = range.commonAncestorContainer;
    if (ancestor.nodeType === 3 /* Node.TEXT_NODE */) {
      this.wrapSingleTextSlice(ancestor as Text, range.startOffset, range.endOffset, item);
      return;
    }

    const walker = this.doc.createTreeWalker(ancestor, 4 /* NodeFilter.SHOW_TEXT */);
    const textSlices: Array<{ node: Text; start: number; end: number }> = [];
    let current = walker.nextNode();

    while (current) {
      const tNode = current as Text;
      if (tNode.data.length > 0 && range.intersectsNode(tNode)) {
        const s = tNode === range.startContainer ? range.startOffset : 0;
        const e = tNode === range.endContainer ? range.endOffset : tNode.data.length;
        if (e > s) {
          textSlices.push({ node: tNode, start: s, end: e });
        }
      }
      current = walker.nextNode();
    }

    for (const slice of textSlices) {
      this.wrapSingleTextSlice(slice.node, slice.start, slice.end, item);
    }
  }

  /**
   * Splits and wraps a single Text node slice `[start, end)` in a `<mark>` element.
   * @param textNode - DOM Text node
   * @param start - Start offset inside textNode
   * @param end - End offset inside textNode
   * @param item - Highlight metadata
   */
  private wrapSingleTextSlice(
    textNode: Text,
    start: number,
    end: number,
    item: ScoredHighlight
  ): void {
    const parent = textNode.parentNode;
    if (!parent || end <= start || start < 0 || end > textNode.data.length) return;

    let targetNode = textNode;
    if (start > 0) {
      targetNode = targetNode.splitText(start);
    }
    const targetLen = end - start;
    if (targetLen < targetNode.data.length) {
      targetNode.splitText(targetLen);
    }

    const mark = this.doc.createElement('mark');
    mark.className = 'ath-highlight-mark';
    mark.dataset.athId = item.id;
    mark.dataset.tier = item.tier;
    parent.replaceChild(mark, targetNode);
    mark.appendChild(targetNode);
    this.fallbackMarks.push(mark);
  }

  /**
   * Returns total number of currently rendered active highlights.
   * @returns Active highlight count
   */
  public getCount(): number {
    return this.activeItems.size;
  }

  /**
   * Prunes any active highlights whose underlying DOM nodes were detached (e.g. during
   * background SPA re-renders) and returns the remaining connected highlight count.
   * @returns Remaining active highlight count
   */
  public pruneDisconnected(): number {
    if (this.activeItems.size === 0) return 0;

    if (supportsCssHighlightApi()) {
      this.syncNativeRegistry();
      return this.activeItems.size;
    }

    const connectedIds = new Set<string>();
    for (let i = this.fallbackMarks.length - 1; i >= 0; i--) {
      const mark = this.fallbackMarks[i];
      if (!mark.isConnected) {
        this.fallbackMarks.splice(i, 1);
      } else if (mark.dataset.athId) {
        connectedIds.add(mark.dataset.athId);
      }
    }

    for (const id of this.activeItems.keys()) {
      if (!connectedIds.has(id)) {
        this.activeItems.delete(id);
      }
    }

    return this.activeItems.size;
  }

  /**
   * Returns snapshot array of active highlights (used by popup/telemetry).
   * @returns Active AppliedHighlightItem list
   */
  public getAppliedItems(): AppliedHighlightItem[] {
    return Array.from(this.activeItems.values());
  }

  /**
   * Removes a single highlight immediately (e.g., when user marks it irrelevant).
   * @param id - Highlight ID to dismiss
   */
  public dismissHighlight(id: string): void {
    const existing = this.activeItems.get(id);
    if (!existing) return;
    this.activeItems.delete(id);

    if (supportsCssHighlightApi()) {
      this.syncNativeRegistry();
      return;
    }

    for (let i = this.fallbackMarks.length - 1; i >= 0; i--) {
      const mark = this.fallbackMarks[i];
      if (mark.dataset.athId === id) {
        const parent = mark.parentNode;
        if (parent) {
          while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
          parent.removeChild(mark);
          parent.normalize();
        }
        this.fallbackMarks.splice(i, 1);
      }
    }
  }

  /**
   * Hit-tests active custom highlights at viewport coordinates `(clientX, clientY)` using native
   * `CSS.highlights.highlightsFromPoint()` (Chrome 140+) or bounding-rect fallback.
   * @param clientX - Viewport X coordinate
   * @param clientY - Viewport Y coordinate
   * @returns Matching AppliedHighlightItem or null
   */
  public findHighlightAtPoint(clientX: number, clientY: number): AppliedHighlightItem | null {
    if (this.activeItems.size === 0) return null;

    if (supportsCssHighlightApi() && typeof CSS.highlights.highlightsFromPoint === 'function') {
      try {
        const hits = CSS.highlights.highlightsFromPoint(clientX, clientY);
        for (const hit of hits) {
          for (const abstractRange of hit.ranges) {
            const matchedId = this.rangeToId.get(abstractRange);
            if (matchedId) {
              const found = this.activeItems.get(matchedId);
              if (found) return found;
            }
          }
        }
        // Native hit-test succeeded; avoid falling back to expensive getBoundingClientRect() scans.
        return null;
      } catch {
        // Fallback to rect hit-testing if host environment rejects coordinates.
      }
    }

    for (const item of this.activeItems.values()) {
      for (const range of item.ranges) {
        if (!range.startContainer.isConnected) continue;
        const bbox = range.getBoundingClientRect();
        if (
          clientX < bbox.left - 2 ||
          clientX > bbox.right + 2 ||
          clientY < bbox.top - 2 ||
          clientY > bbox.bottom + 2
        ) {
          continue;
        }

        const rects = range.getClientRects();
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
            return item;
          }
        }
      }
    }

    return null;
  }
}
