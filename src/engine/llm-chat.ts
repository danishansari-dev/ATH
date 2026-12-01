/**
 * Specialized detection and bottom-up turn extraction for conversational LLM websites
 * (ChatGPT, Claude, Gemini, Perplexity, DeepSeek, Grok, Poe, Copilot, Mistral, etc.).
 * Ensures only the latest 2-3 assistant responses at the bottom of the chat are highlighted,
 * rather than re-highlighting the entire conversation history from the top.
 */

import type { ExtensionSettings } from '../shared/types.ts';
import { extractContentBlocks, extractPageMetadata } from './dom-extractor.ts';
import type { PipelineAnalysisResult } from './pipeline.ts';
import { scoreAndSelectHighlights } from './scorer.ts';
import { segmentContentBlocks } from './segmenter.ts';
import { detectPageCategory } from './category-detector.ts';

const KNOWN_LLM_HOSTS = new Set([
  'chatgpt.com',
  'chat.openai.com',
  'claude.ai',
  'gemini.google.com',
  'aistudio.google.com',
  'notebooklm.google.com',
  'perplexity.ai',
  'www.perplexity.ai',
  'poe.com',
  'chat.deepseek.com',
  'copilot.microsoft.com',
  'chat.mistral.ai',
  'grok.com'
]);

const ASSISTANT_TURN_SELECTOR_GROUPS: readonly string[] = [
  '[data-message-author-role="assistant"]',
  'article[data-testid^="conversation-turn-"] .markdown',
  'model-response',
  'message-content.model-response-text, .model-response-text, [data-message-author-role="model"]',
  '[data-testid="assistant-message"], .font-claude-response, .font-claude-message',
  '.ds-markdown, [data-testid="assistant-response"], [data-role="assistant"], .assistant-message, .message-assistant',
  '[data-attrid*="ai_overview" i]',
  'main .markdown.prose, main .prose, main .markdown'
];

const STREAMING_INDICATOR_SELECTOR = [
  '[data-is-streaming="true"]',
  '.result-streaming',
  'button[data-testid="stop-button"]',
  'button[aria-label*="Stop generating" i]',
  'button[aria-label*="Stop streaming" i]',
  'button[aria-label*="Stop response" i]'
].join(', ');

/**
 * Determines whether the current document is a conversational LLM web interface.
 * @param doc - Target Document
 * @returns True on known LLM chat hosts or pages with explicit assistant-turn markers + composer
 */
export function isLlmChatSite(doc: Document): boolean {
  const url = doc.location?.href ?? '';
  let hostname = '';
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    // Ignore invalid URLs in synthetic test documents.
  }

  if (hostname && KNOWN_LLM_HOSTS.has(hostname)) {
    return true;
  }

  for (const selector of ASSISTANT_TURN_SELECTOR_GROUPS) {
    // Avoid treating generic blog/docs `main .prose` as an LLM chat unless host is known or chat composer exists.
    if (selector.startsWith('main .') && !doc.querySelector('textarea, [contenteditable="true"][role="textbox"]')) {
      continue;
    }
    if (doc.querySelector(selector)) {
      return true;
    }
  }

  return false;
}

/**
 * Checks if the LLM interface is actively streaming a response right now.
 * @param doc - Target Document
 * @returns True when a streaming indicator or visible Stop button is present
 */
export function isLlmStreaming(doc: Document): boolean {
  const nodes = doc.querySelectorAll(STREAMING_INDICATOR_SELECTOR);
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i] as HTMLElement;
    if (
      el.hasAttribute('hidden') ||
      el.hasAttribute('disabled') ||
      el.getAttribute('aria-hidden') === 'true' ||
      el.getAttribute('aria-disabled') === 'true'
    ) {
      continue;
    }
    if (el.style?.display === 'none' || el.style?.visibility === 'hidden' || el.style?.opacity === '0') {
      continue;
    }
    const maybeCheck = (el as Element & { checkVisibility?: (opts?: object) => boolean }).checkVisibility;
    if (typeof maybeCheck === 'function') {
      try {
        if (!maybeCheck.call(el, { checkOpacity: true, checkVisibilityCSS: true })) continue;
      } catch {
        // Ignore in synthetic DOMs.
      }
    }
    return true;
  }
  return false;
}

/**
 * Finds the most recent assistant/model response turn elements from the bottom of the chat.
 * Filters out nested duplicates and tiny empty placeholders.
 * @param doc - Target Document
 * @param maxTurns - Maximum number of recent assistant turns to keep (default 2)
 * @returns Ordered array of the latest assistant turn Elements (oldest -> newest)
 */
export function findLlmAssistantTurns(doc: Document, maxTurns = 2): Element[] {
  let matched: Element[] = [];

  for (const selector of ASSISTANT_TURN_SELECTOR_GROUPS) {
    const found = Array.from(doc.querySelectorAll(selector));
    const nonEmpty = found.filter((el) => {
      if (el.closest('#ath-extension-root, nav, aside, header, footer')) return false;
      return (el.textContent?.trim().length ?? 0) >= 24;
    });
    if (nonEmpty.length > 0) {
      matched = nonEmpty;
      break;
    }
  }

  if (matched.length === 0) return [];

  // Deduplicate nested matches (e.g., if a wrapper and inner node both matched).
  const outermost = matched.filter(
    (el) => !matched.some((other) => other !== el && other.contains(el))
  );

  return outermost.slice(-Math.max(1, maxTurns));
}

/**
 * Runs the ATH extraction and scoring pipeline exclusively on the latest 2-3 assistant
 * responses at the bottom of an LLM chat, keeping older turns unhighlighted.
 * @param doc - Target Document
 * @param settings - Current ExtensionSettings
 * @returns PipelineAnalysisResult scoped to recent assistant turns
 */
export function analyzeLlmRecentTurns(
  doc: Document,
  settings: ExtensionSettings
): PipelineAnalysisResult {
  const totalStartMs = performance.now();
  const metadata = extractPageMetadata(doc);
  const maxTurns = settings.readingMode === 'detailed' ? 3 : 2;
  const recentTurns = findLlmAssistantTurns(doc, maxTurns);

  const combinedBlocks: PipelineAnalysisResult['blocks'] = [];
  let totalProcessedNodes = 0;
  let totalTraversalMs = 0;

  for (const turnEl of recentTurns) {
    const extraction = extractContentBlocks(doc, {
      root: turnEl,
      maxBlocks: 400,
      skipAncestorPrune: true
    });
    totalProcessedNodes += extraction.processedNodes;
    totalTraversalMs += extraction.domTraversalMs;

    for (const block of extraction.blocks) {
      block.inMainContent = true;
      block.blockIndex = combinedBlocks.length;
      combinedBlocks.push(block);
    }
  }

  for (const block of combinedBlocks) {
    block.totalBlocks = combinedBlocks.length;
  }

  const classStartMs = performance.now();
  const categoryResult = detectPageCategory(metadata, combinedBlocks);
  const classificationMs = Number((performance.now() - classStartMs).toFixed(2));

  const segments = segmentContentBlocks(combinedBlocks);
  const { highlights, scoringMs } = scoreAndSelectHighlights(
    combinedBlocks,
    segments,
    metadata,
    categoryResult,
    settings
  );

  const usedHeapBytes = doc.defaultView?.performance?.memory?.usedJSHeapSize;
  const usedHeapMB =
    typeof usedHeapBytes === 'number'
      ? Number((usedHeapBytes / (1024 * 1024)).toFixed(2))
      : null;

  const initialProcessingMs = Number((performance.now() - totalStartMs).toFixed(2));

  return {
    metadata,
    blocks: combinedBlocks,
    categoryResult,
    highlights,
    metrics: {
      initialProcessingMs,
      domTraversalMs: Number(totalTraversalMs.toFixed(2)),
      classificationMs,
      scoringMs,
      renderMs: 0,
      processedNodes: totalProcessedNodes,
      extractedBlocks: combinedBlocks.length,
      candidateSentences: segments.length,
      highlightedCount: highlights.length,
      usedHeapMB,
      lastUpdatedAt: Date.now()
    }
  };
}
