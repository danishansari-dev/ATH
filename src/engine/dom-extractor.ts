/**
 * High-performance, Readability-inspired DOM extraction engine with exact
 * character-to-TextNode mapping for zero-mutation Range highlighting.
 */

import type {
  BlockRole,
  ContentBlock,
  PageMetadata,
  TextRunSpan
} from '../shared/types.ts';

const SKIP_SUBTREE_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'SVG',
  'CANVAS',
  'TEMPLATE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'VIDEO',
  'AUDIO',
  'PICTURE',
  'MAP',
  'SELECT',
  'OPTION',
  'DATALIST',
  'INPUT',
  'TEXTAREA',
  'BUTTON',
  'MENU',
  'METER',
  'PROGRESS',
  'NAV',
  'FOOTER',
  'HEADER'
]);

const INTERACTIVE_SKIP_TAGS = new Set([
  'BUTTON',
  'INPUT',
  'SELECT',
  'TEXTAREA',
  'OPTION',
  'LABEL',
  'IMG',
  'SVG',
  'SCRIPT',
  'STYLE',
  'NOSCRIPT'
]);

const BLOCK_CONTAINER_TAGS = new Set([
  'P',
  'LI',
  'BLOCKQUOTE',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'DT',
  'DD',
  'TR',
  'FIGCAPTION',
  'SUMMARY'
]);

const BOILERPLATE_CLASS_RE =
  /\b(cookie|gdpr|consent|newsletter|subscribe|promo|advert|ad-slot|adsense|breadcrumb|pagination|pager|share-bar|social-share|related-links|related-posts|footer|navbar|nav-menu|sidebar|sidenav|side-nav|left-rail|right-rail|modal|popup|dialog|toc|toc-list|vector-toc|table-of-contents|vector-appearance|vector-menu|vector-dropdown|vector-page-toolbar|vector-pinnable|vector-sticky-header|mw-portlet|mw-editsection|mw-jump-link|catlinks|navbox|infobox-image|cdx-radio|cdx-checkbox|cdx-menu|dropdown-menu|toolbar|menubar|sr-only|visually-hidden|skip-link|mw-references|reflist)\b/i;

const PRUNED_ARIA_ROLES = new Set([
  'navigation',
  'banner',
  'contentinfo',
  'dialog',
  'alertdialog',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'tablist',
  'tab',
  'tree',
  'treeitem',
  'toolbar',
  'complementary',
  'search',
  'listbox',
  'radiogroup',
  'combobox'
]);

const POSITIVE_CONTENT_RE =
  /\b(article|post-content|entry-content|story-body|main-content|content-body|markdown-body|prose|callout|admonition|warning|notice|alert|tip|product|price|offer|spec|job|salary|qualification|recipe|ingredient|instruction|abstract|verdict|pros|cons|review|answer|comment-body|thread)\b/i;

const CALLOUT_RE =
  /\b(callout|admonition|warning|caution|danger|alert|notice|note|tip|important|verdict|tldr|summary-box|key-takeaway)\b/i;

const PRODUCT_OR_JOB_CARD_RE =
  /\b(product|buy-box|pricing|price-box|offer|salary|compensation|job-meta|spec|ingredients|recipe-meta|review-verdict|pros-cons)\b/i;

export interface ExtractionOptions {
  root?: Element;
  skipElements?: WeakSet<Element>;
  maxBlocks?: number;
  skipAncestorPrune?: boolean;
}

export interface ExtractionResult {
  blocks: ContentBlock[];
  processedNodes: number;
  domTraversalMs: number;
}

/**
 * Parses a CSS rgb()/rgba() string into relative luminance [0, 1], or null if fully transparent.
 * @param cssColor - Computed backgroundColor string
 * @returns Relative luminance in [0, 1] or null for transparent backgrounds
 */
function parseBackgroundLuminance(cssColor: string): number | null {
  const match = cssColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!match) return null;
  const alpha = match[4] !== undefined ? Number.parseFloat(match[4]) : 1;
  if (Number.isFinite(alpha) && alpha < 0.15) return null;

  const r = Number(match[1]) / 255;
  const g = Number(match[2]) / 255;
  const b = Number(match[3]) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const INLINE_SKIP_VISIBILITY_TAGS = new Set([
  'SPAN',
  'A',
  'STRONG',
  'EM',
  'B',
  'I',
  'U',
  'S',
  'CODE',
  'SMALL',
  'ABBR',
  'TIME',
  'SUP',
  'SUB',
  'FONT',
  'MARK',
  'BR',
  'WBR'
]);

/**
 * Checks if an element is visibly rendered while avoiding unnecessary style recalculations.
 * @param el - Element to check
 * @param doc - Owning document
 * @returns True when the element is visible to a human reader
 */
function isElementVisible(el: Element, doc: Document): boolean {
  if (el.hasAttribute('hidden') || el.hasAttribute('inert')) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;

  const htmlEl = el as HTMLElement;
  if (htmlEl.style) {
    if (
      htmlEl.style.display === 'none' ||
      htmlEl.style.visibility === 'hidden' ||
      htmlEl.style.opacity === '0'
    ) {
      return false;
    }
  }

  // Avoid expensive checkVisibility/getComputedStyle calls on pure inline formatting tags.
  if (INLINE_SKIP_VISIBILITY_TAGS.has(el.tagName.toUpperCase())) {
    return true;
  }

  // Native checkVisibility (Chrome 105+) is faster than raw getComputedStyle where supported.
  const maybeCheck = (el as Element & { checkVisibility?: (opts?: object) => boolean })
    .checkVisibility;
  if (typeof maybeCheck === 'function') {
    try {
      return maybeCheck.call(el, { checkOpacity: false, checkVisibilityCSS: true });
    } catch {
      // Fall through to getComputedStyle in partial DOM shims.
    }
  }

  const win = doc.defaultView;
  if (win && typeof win.getComputedStyle === 'function' && (el.hasAttribute('style') || doc.styleSheets.length > 0)) {
    const style = win.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
  }

  return true;
}

/**
 * Determines whether an element should have its entire DOM subtree pruned during extraction.
 * @param el - Candidate element
 * @param doc - Owning document
 * @returns True if the element and its children represent non-content chrome or hidden UI
 */
function shouldPruneSubtree(el: Element, doc: Document): boolean {
  if (el.id === 'ath-extension-root' || el.classList?.contains('ath-ignore')) {
    return true;
  }

  const tag = el.tagName.toUpperCase();
  if (SKIP_SUBTREE_TAGS.has(tag)) {
    // Allow semantic <header> only if it literally wraps the main <h1> inside an <article>.
    if (tag === 'HEADER' && el.closest('article') && el.querySelector('h1')) {
      return false;
    }
    return true;
  }

  if (!isElementVisible(el, doc)) {
    return true;
  }

  const roleAttr = (el.getAttribute('role') ?? '').toLowerCase();
  if (PRUNED_ARIA_ROLES.has(roleAttr)) {
    return true;
  }

  if (tag === 'BODY' || tag === 'HTML') {
    return false;
  }

  const descriptor = `${el.id} ${typeof el.className === 'string' ? el.className : ''}`;
  if (tag === 'ASIDE' && !POSITIVE_CONTENT_RE.test(descriptor)) {
    return true;
  }

  if (BOILERPLATE_CLASS_RE.test(descriptor) && !POSITIVE_CONTENT_RE.test(descriptor)) {
    // Angular Material's <mat-sidenav-content> wraps the main page body on apps like Gemini.
    if (tag === 'MAT-SIDENAV-CONTENT' || /\bmat-sidenav-content\b/i.test(descriptor)) {
      return false;
    }
    // Never prune layout wrappers (e.g., "with-sidebar", "modal-open") that enclose the main article.
    if (el.querySelector('main, article, [role="main"]')) {
      return false;
    }
    return true;
  }

  return false;
}

/**
 * Checks whether an element or any of its ancestors should be pruned (used when
 * incremental extraction starts at a nested subtree root).
 * @param el - Starting element
 * @param doc - Owning document
 * @returns True if any ancestor up to body is non-content chrome
 */
function hasPrunedAncestor(el: Element, doc: Document): boolean {
  let cur: Element | null = el;
  while (cur && cur !== doc.body && cur !== doc.documentElement) {
    if (shouldPruneSubtree(cur, doc)) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

/**
 * Detects light vs. dark surface luminance around a block using a cached ancestor WeakMap.
 * @param el - Content block element
 * @param doc - Owning document
 * @param cache - WeakMap cache preventing repeated getComputedStyle walks
 * @returns 'dark' for low-luminance backgrounds, 'light' otherwise
 */
function resolveSurfaceTheme(
  el: Element,
  doc: Document,
  cache: WeakMap<Element, 'light' | 'dark'>
): 'light' | 'dark' {
  const cached = cache.get(el);
  if (cached) return cached;

  const win = doc.defaultView;
  if (!win || typeof win.getComputedStyle !== 'function') {
    return 'light';
  }
  if (!el.hasAttribute('style') && doc.styleSheets.length === 0) {
    cache.set(el, 'light');
    return 'light';
  }

  const visited: Element[] = [];
  let cur: Element | null = el;
  let depth = 0;
  let resolved: 'light' | 'dark' = 'light';

  while (cur && depth < 5) {
    const cachedParent = cache.get(cur);
    if (cachedParent) {
      resolved = cachedParent;
      break;
    }
    visited.push(cur);
    const bg = win.getComputedStyle(cur).backgroundColor;
    const lum = parseBackgroundLuminance(bg);
    if (lum !== null) {
      resolved = lum < 0.42 ? 'dark' : 'light';
      break;
    }
    cur = cur.parentElement;
    depth += 1;
  }

  if (cur === null || depth >= 5) {
    const bodyCached = doc.body ? cache.get(doc.body) : undefined;
    if (bodyCached) {
      resolved = bodyCached;
    } else if (doc.body) {
      const bodyLum = parseBackgroundLuminance(win.getComputedStyle(doc.body).backgroundColor);
      resolved = bodyLum !== null && bodyLum < 0.42 ? 'dark' : 'light';
      cache.set(doc.body, resolved);
    }
  }

  for (const node of visited) {
    cache.set(node, resolved);
  }
  return resolved;
}

/**
 * Computes a fast deterministic FNV-1a content fingerprint for incremental deduplication.
 * @param input - Normalized string input
 * @returns Hexadecimal hash string
 */
export function computeFingerprint(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

/**
 * Checks whether a text node sits inside an interactive control, hidden node, or citation marker
 * that must never be highlighted or merged into prose scoring.
 * @param textNode - DOM Text node
 * @param blockRoot - Owning content block element
 * @returns True if the text node should be skipped
 */
function isExcludedInlineText(textNode: Text, blockRoot: Element): { skip: boolean; insideLink: boolean } {
  let cur: Element | null = textNode.parentElement;
  let insideLink = false;

  while (cur && cur !== blockRoot) {
    const tag = cur.tagName.toUpperCase();
    if (INTERACTIVE_SKIP_TAGS.has(tag)) {
      return { skip: true, insideLink };
    }
    if (cur.hasAttribute('hidden') || cur.getAttribute('aria-hidden') === 'true') {
      return { skip: true, insideLink };
    }
    const roleAttr = (cur.getAttribute('role') ?? '').toLowerCase();
    if (roleAttr === 'button' || roleAttr === 'menuitem') {
      return { skip: true, insideLink };
    }
    const cls = typeof cur.className === 'string' ? cur.className : '';
    if (/\b(mw-editsection|reference|copy-code|badge-ignore|ath-ignore)\b/i.test(cls)) {
      return { skip: true, insideLink };
    }
    if (tag === 'SUP' && /^\s*\[[\d\w,\s-]+\]\s*$/.test(textNode.data)) {
      return { skip: true, insideLink };
    }
    if (tag === 'A') {
      insideLink = true;
    }
    cur = cur.parentElement;
  }

  if (blockRoot.tagName.toUpperCase() === 'A') {
    insideLink = true;
  }

  return { skip: false, insideLink };
}

/**
 * Collects normalized plain text and exact character-to-TextNode spans for a block element.
 * Collapses HTML formatting whitespace while recording every non-collapsed slice so Range
 * boundaries align with character-level precision across nested inline markup.
 * @param blockEl - Block element to extract
 * @param doc - Owning document
 * @returns Normalized text, exact TextRunSpan list, and link density ratio
 */
function collectBlockTextRuns(
  blockEl: Element,
  doc: Document
): { text: string; runs: TextRunSpan[]; linkDensity: number } {
  const walker = doc.createTreeWalker(blockEl, 4 /* NodeFilter.SHOW_TEXT */);
  const rawSegments: Array<{
    node: Text;
    startOffset: number;
    endOffset: number;
    chunk: string;
    insideLink: boolean;
    isSpace: boolean;
  }> = [];

  let currentNode = walker.nextNode();
  let lastWasSpace = true;

  while (currentNode) {
    const textNode = currentNode as Text;
    const data = textNode.data;
    if (data.length > 0) {
      const { skip, insideLink } = isExcludedInlineText(textNode, blockEl);
      if (!skip) {
        let i = 0;
        while (i < data.length) {
          const ch = data[i];
          const isWs = ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t' || ch === '\f';
          if (isWs) {
            let j = i + 1;
            while (j < data.length && /\s/.test(data[j])) {
              j += 1;
            }
            if (!lastWasSpace) {
              rawSegments.push({
                node: textNode,
                startOffset: i,
                endOffset: i + 1,
                chunk: ' ',
                insideLink,
                isSpace: true
              });
              lastWasSpace = true;
            }
            i = j;
          } else {
            let j = i + 1;
            while (j < data.length && !/\s/.test(data[j])) {
              j += 1;
            }
            rawSegments.push({
              node: textNode,
              startOffset: i,
              endOffset: j,
              chunk: data.slice(i, j),
              insideLink,
              isSpace: false
            });
            lastWasSpace = false;
            i = j;
          }
        }
      }
    }
    currentNode = walker.nextNode();
  }

  // Trim trailing collapsed space if block ended with whitespace.
  while (rawSegments.length > 0 && rawSegments[rawSegments.length - 1].isSpace) {
    rawSegments.pop();
  }

  let text = '';
  let linkChars = 0;
  const runs: TextRunSpan[] = [];

  for (const seg of rawSegments) {
    const textStart = text.length;
    text += seg.chunk;
    const textEnd = text.length;
    if (!seg.isSpace && seg.insideLink) {
      linkChars += seg.chunk.length;
    }

    // Merge contiguous spans in the same Text node when no whitespace was collapsed between them.
    const prev = runs[runs.length - 1];
    if (
      prev &&
      prev.node === seg.node &&
      prev.endOffset === seg.startOffset &&
      prev.insideLink === seg.insideLink
    ) {
      prev.endOffset = seg.endOffset;
      prev.textEnd = textEnd;
    } else {
      runs.push({
        node: seg.node,
        startOffset: seg.startOffset,
        endOffset: seg.endOffset,
        textStart,
        textEnd,
        insideLink: seg.insideLink
      });
    }
  }

  const nonSpaceLen = Math.max(1, text.replace(/\s+/g, '').length);
  const linkDensity = Math.min(1, linkChars / nonSpaceLen);

  return { text, runs, linkDensity };
}

const NON_LEAF_CHILD_TAGS = new Set([
  'DIV',
  'SECTION',
  'ARTICLE',
  'MAIN',
  'ASIDE',
  'NAV',
  'HEADER',
  'FOOTER',
  'UL',
  'OL',
  'DL',
  'TABLE',
  'PRE',
  'FORM',
  'FIELDSET',
  'FIGURE',
  'DETAILS',
  'DIALOG',
  'HR'
]);

/**
 * Determines whether a generic container (`DIV`/`SECTION`/`ARTICLE`) acts as a leaf text block
 * (contains substantial direct text or inline-only markup without nested block-level children).
 * @param el - Candidate container element
 * @returns True if this element should be extracted directly as a block
 */
function isLeafTextContainer(el: Element): boolean {
  const tag = el.tagName.toUpperCase();
  if (tag !== 'DIV' && tag !== 'SECTION' && tag !== 'ARTICLE' && tag !== 'DD' && tag !== 'ASIDE') {
    return false;
  }

  if (!el.firstChild) {
    return false;
  }

  const childCount = el.children.length;
  for (let i = 0; i < childCount; i++) {
    const childTag = el.children[i].tagName.toUpperCase();
    if (BLOCK_CONTAINER_TAGS.has(childTag) || NON_LEAF_CHILD_TAGS.has(childTag)) {
      return false;
    }
  }

  if ((el.textContent?.trim().length ?? 0) < 18) {
    return false;
  }

  // Avoid running querySelector when there are no child elements at all.
  if (
    childCount > 0 &&
    el.querySelector(
      'input, select, textarea, [role="radio"], [role="checkbox"], [role="menuitem"], [role="tab"]'
    )
  ) {
    return false;
  }

  return true;
}

/**
 * Classifies the semantic role of an extracted block from its tag, attributes, and ancestors.
 * @param el - Block element
 * @returns Semantic BlockRole plus hint tags
 */
function inferBlockRole(el: Element): { role: BlockRole; hints: string[] } {
  const tag = el.tagName.toUpperCase();
  const hints: string[] = [];
  const descriptor = `${el.id} ${typeof el.className === 'string' ? el.className : ''}`;
  const parentDesc = el.parentElement
    ? `${el.parentElement.id} ${typeof el.parentElement.className === 'string' ? el.parentElement.className : ''}`
    : '';
  const combinedDesc = `${descriptor} ${parentDesc}`;

  if (/^H[1-6]$/.test(tag)) return { role: 'heading', hints };
  if (tag === 'BLOCKQUOTE') return { role: 'blockquote', hints: ['quote'] };
  if (tag === 'DT' || tag === 'DD') return { role: 'definition', hints: ['definition-list'] };
  if (tag === 'TR') return { role: 'tableRow', hints: ['table-row'] };
  if (tag === 'FIGCAPTION') return { role: 'caption', hints: ['caption'] };

  if (CALLOUT_RE.test(combinedDesc) || el.getAttribute('role') === 'alert' || el.getAttribute('role') === 'note') {
    hints.push('callout');
    return { role: 'callout', hints };
  }

  if (PRODUCT_OR_JOB_CARD_RE.test(combinedDesc)) {
    hints.push('structured-card');
    return { role: 'productCard', hints };
  }

  if (/\b(accepted-answer|top-comment|comment-body|forum-post|answer)\b/i.test(combinedDesc)) {
    hints.push('forum-post');
    if (/\baccepted\b/i.test(combinedDesc)) hints.push('accepted-answer');
    return { role: 'forumPost', hints };
  }

  if (tag === 'LI') return { role: 'listItem', hints: ['list-item'] };
  return { role: 'paragraph', hints };
}

/**
 * Extracts structured page-level metadata (JSON-LD Schema.org, OpenGraph, meta citation tags,
 * structural element counts) used by the multi-label category classifier and heading relevance scorer.
 * @param doc - Target Document
 * @returns Structured PageMetadata snapshot
 */
export function extractPageMetadata(doc: Document): PageMetadata {
  const url = doc.location?.href ?? '';
  let hostname = '';
  let pathname = '';
  try {
    const parsed = new URL(url);
    hostname = parsed.hostname.toLowerCase();
    pathname = parsed.pathname.toLowerCase();
  } catch {
    // Fallback for synthetic documents without a full URL.
  }

  const metaContent = (selector: string): string =>
    doc.querySelector(selector)?.getAttribute('content')?.trim() ?? '';

  const schemaTypes: string[] = [];
  const jsonLdScripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (let i = 0; i < Math.min(jsonLdScripts.length, 12); i++) {
    const raw = jsonLdScripts[i].textContent?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const collectTypes = (node: unknown, depth: number): void => {
        if (!node || depth > 4) return;
        if (Array.isArray(node)) {
          for (const item of node) collectTypes(item, depth + 1);
          return;
        }
        if (typeof node === 'object') {
          const obj = node as Record<string, unknown>;
          const typeVal = obj['@type'];
          if (typeof typeVal === 'string') {
            schemaTypes.push(typeVal);
          } else if (Array.isArray(typeVal)) {
            for (const entry of typeVal) {
              if (typeof entry === 'string') schemaTypes.push(entry);
            }
          }
          if (obj['@graph']) collectTypes(obj['@graph'], depth + 1);
          if (obj.mainEntity) collectTypes(obj.mainEntity, depth + 1);
          if (obj.offers) collectTypes(obj.offers, depth + 1);
        }
      };
      collectTypes(parsed, 0);
    } catch {
      // Ignore invalid third-party JSON-LD blocks safely.
    }
  }

  const h1Text = doc.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  return {
    url,
    hostname,
    pathname,
    title: doc.title?.replace(/\s+/g, ' ').trim() ?? '',
    h1: h1Text,
    description: metaContent('meta[name="description"]') || metaContent('meta[property="og:description"]'),
    ogType: metaContent('meta[property="og:type"]').toLowerCase(),
    siteName: metaContent('meta[property="og:site_name"]'),
    schemaTypes: Array.from(new Set(schemaTypes)),
    citationMetaCount: doc.querySelectorAll('meta[name^="citation_"]').length,
    preCodeCount: doc.querySelectorAll('pre').length,
    tableCount: doc.querySelectorAll('table').length,
    feedContainerCount: doc.querySelectorAll('[role="feed"], [data-testid="tweet"], .feed').length
  };
}

/**
 * Scores layout container ancestors using Readability-style prose propagation to identify
 * the primary article/main region vs. peripheral sidebars.
 * @param blocks - Extracted candidate blocks
 * @param doc - Target Document
 * @returns Set of dominant main-content container elements
 */
function detectMainContainers(blocks: ContentBlock[], doc: Document): Set<Element> {
  const containerScores = new Map<Element, number>();
  const explicitMain = new Set<Element>();

  for (const selector of ['main', 'article', '[role="main"]', '#mw-content-text']) {
    const found = doc.querySelectorAll(selector);
    for (let i = 0; i < found.length; i++) {
      explicitMain.add(found[i]);
    }
  }

  for (const block of blocks) {
    if (block.role === 'heading' || block.text.length < 25) continue;
    const commas = (block.text.match(/,/g) ?? []).length;
    const baseScore = 1 + commas + Math.min(3, Math.floor(block.text.length / 100));
    const weighted = baseScore * (1 - block.linkDensity * 0.85);

    let parent: Element | null = block.element.parentElement;
    let level = 0;
    while (parent && parent !== doc.body && level < 4) {
      const divider = level === 0 ? 1 : level + 1;
      containerScores.set(parent, (containerScores.get(parent) ?? 0) + weighted / divider);
      parent = parent.parentElement;
      level += 1;
    }
  }

  let topContainer: Element | null = null;
  let topScore = 0;
  for (const [el, score] of containerScores.entries()) {
    const desc = `${el.id} ${typeof el.className === 'string' ? el.className : ''}`;
    let adjusted = score;
    if (POSITIVE_CONTENT_RE.test(desc)) adjusted *= 1.25;
    if (BOILERPLATE_CLASS_RE.test(desc)) adjusted *= 0.4;
    if (adjusted > topScore) {
      topScore = adjusted;
      topContainer = el;
    }
  }

  const winners = new Set<Element>(explicitMain);
  if (topContainer) winners.add(topContainer);
  return winners;
}

/**
 * Walks the visible DOM via TreeWalker with early subtree pruning, extracts clean content blocks,
 * maps exact character-to-TextNode offsets, and tags main-content vs. secondary structured blocks.
 * @param doc - Target Document
 * @param options - Optional incremental root, skip cache, and block cap
 * @returns Extracted blocks and traversal timing telemetry
 */
export function extractContentBlocks(
  doc: Document,
  options: ExtractionOptions = {}
): ExtractionResult {
  const startMs = performance.now();
  const root = options.root ?? doc.body ?? doc.documentElement;
  if (!root) {
    return { blocks: [], processedNodes: 0, domTraversalMs: 0 };
  }

  // If incremental extraction starts inside a pruned region (nav/header/sidebar), bail early.
  if (
    !options.skipAncestorPrune &&
    root !== doc.body &&
    root !== doc.documentElement &&
    hasPrunedAncestor(root, doc)
  ) {
    return { blocks: [], processedNodes: 0, domTraversalMs: 0 };
  }

  const maxBlocks = options.maxBlocks ?? 1800;
  const surfaceCache = new WeakMap<Element, 'light' | 'dark'>();
  const win = doc.defaultView;
  const viewportHeight = win?.innerHeight ?? 900;

  let processedNodes = 0;
  let activeHeading = doc.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  let activeHeadingLevel = activeHeading ? 1 : 0;

  const rawBlocks: ContentBlock[] = [];
  const candidateElements: Element[] = [];
  const shadowRoots: ShadowRoot[] = [];

  const collectFromRoot = (walkRoot: Node): void => {
    const walker = doc.createTreeWalker(walkRoot, 1 /* NodeFilter.SHOW_ELEMENT */, {
      acceptNode(node: Node): number {
        processedNodes += 1;
        const el = node as Element;
        if (options.skipElements?.has(el)) {
          return 2; // NodeFilter.FILTER_REJECT (skip subtree)
        }
        if (shouldPruneSubtree(el, doc)) {
          return 2; // NodeFilter.FILTER_REJECT
        }
        if (el.shadowRoot) {
          shadowRoots.push(el.shadowRoot);
        }
        const tag = el.tagName.toUpperCase();
        if (BLOCK_CONTAINER_TAGS.has(tag) || isLeafTextContainer(el)) {
          return 1; // NodeFilter.FILTER_ACCEPT
        }
        return 3; // NodeFilter.FILTER_SKIP (descend into children)
      }
    });

    let nextEl = walker.nextNode();
    while (nextEl && candidateElements.length < maxBlocks) {
      candidateElements.push(nextEl as Element);
      nextEl = walker.nextNode();
    }
  };

  // Check root itself if incremental observer passed a paragraph/block directly.
  if (
    root !== doc.body &&
    root !== doc.documentElement &&
    !shouldPruneSubtree(root, doc) &&
    (BLOCK_CONTAINER_TAGS.has(root.tagName.toUpperCase()) || isLeafTextContainer(root))
  ) {
    candidateElements.push(root);
  }

  collectFromRoot(root);

  // Pierce open Shadow DOM trees (e.g., Reddit shreddit-* web components).
  for (let i = 0; i < shadowRoots.length && candidateElements.length < maxBlocks; i++) {
    collectFromRoot(shadowRoots[i]);
  }

  for (const el of candidateElements) {
    const tag = el.tagName.toUpperCase();
    const { text, runs, linkDensity } = collectBlockTextRuns(el, doc);
    if (!text) continue;

    const headingMatch = tag.match(/^H([1-6])$/);
    if (headingMatch) {
      activeHeading = text;
      activeHeadingLevel = Number(headingMatch[1]);
      continue;
    }

    // Discard pure navigation link lists or tiny decorative fragments unless structured metadata.
    const { role, hints } = inferBlockRole(el);
    const isStructuredShort =
      role === 'productCard' ||
      role === 'definition' ||
      role === 'tableRow' ||
      role === 'callout' ||
      /[$€£%]|\d{4}|\b(salary|price|deadline|warning|rating)\b/i.test(text);

    if (text.length < 18 && !isStructuredShort) continue;
    if (linkDensity > 0.72 && text.length < 160 && role !== 'productCard') continue;

    const blockIndex = rawBlocks.length;
    const fingerprint = computeFingerprint(`${tag}|${text.slice(0, 120)}`);

    rawBlocks.push({
      id: `ath-b-${blockIndex}-${fingerprint}`,
      element: el,
      role,
      tagName: tag,
      text,
      runs,
      headingContext: activeHeading,
      headingLevel: activeHeadingLevel,
      inMainContent: false,
      linkDensity,
      isAboveFold: false,
      surfaceTheme: resolveSurfaceTheme(el, doc, surfaceCache),
      semanticHints: hints,
      blockIndex,
      totalBlocks: 0,
      fingerprint
    });
  }

  // Batch layout reads (getBoundingClientRect) together in one pass after style reads.
  if (win && rawBlocks.length > 0 && typeof rawBlocks[0].element.getBoundingClientRect === 'function') {
    for (const block of rawBlocks) {
      const rect = block.element.getBoundingClientRect();
      block.isAboveFold = rect.height > 0 && rect.top >= -40 && rect.top <= viewportHeight * 1.15;
    }
  }

  const mainContainers = detectMainContainers(rawBlocks, doc);
  const totalBlocks = rawBlocks.length;

  for (const block of rawBlocks) {
    block.totalBlocks = totalBlocks;
    let cur: Element | null = block.element;
    while (cur && cur !== doc.body) {
      if (mainContainers.has(cur)) {
        block.inMainContent = true;
        break;
      }
      if (cur.parentElement) {
        cur = cur.parentElement;
      } else {
        const rootNode = cur.getRootNode?.();
        cur = rootNode && 'host' in rootNode ? ((rootNode as ShadowRoot).host ?? null) : null;
      }
    }
    if (mainContainers.size === 0) {
      block.inMainContent = true;
    }
  }

  const domTraversalMs = Number((performance.now() - startMs).toFixed(2));
  return { blocks: rawBlocks, processedNodes, domTraversalMs };
}
