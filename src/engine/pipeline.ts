/**
 * End-to-end analysis pipeline coordinating DOM extraction, multi-label category
 * classification, segmentation, importance scoring, and performance telemetry.
 */

import type {
  CategoryDetectionResult,
  ContentBlock,
  ExtensionSettings,
  PageMetadata,
  PerformanceMetrics,
  ScoredHighlight
} from '../shared/types.ts';
import { detectPageCategory } from './category-detector.ts';
import { extractContentBlocks, extractPageMetadata, type ExtractionOptions } from './dom-extractor.ts';
import { analyzeLlmRecentTurns, isLlmChatSite } from './llm-chat.ts';
import { scoreAndSelectHighlights } from './scorer.ts';
import { segmentContentBlocks } from './segmenter.ts';

export interface PipelineAnalysisResult {
  metadata: PageMetadata;
  blocks: ContentBlock[];
  categoryResult: CategoryDetectionResult;
  highlights: ScoredHighlight[];
  metrics: PerformanceMetrics;
}

/**
 * Executes the complete local reading analysis pipeline against a Document or subtree.
 * @param doc - Target Document
 * @param settings - Current ExtensionSettings
 * @param options - Optional incremental extraction options and precomputed category override
 * @returns Classification, selected highlights, and granular timing/node telemetry
 */
export function analyzeDocument(
  doc: Document,
  settings: ExtensionSettings,
  options: ExtractionOptions & { categoryOverride?: CategoryDetectionResult } = {}
): PipelineAnalysisResult {
  if (!options.root && isLlmChatSite(doc)) {
    return analyzeLlmRecentTurns(doc, settings);
  }

  const totalStartMs = performance.now();

  const metadata = extractPageMetadata(doc);
  const extraction = extractContentBlocks(doc, options);

  const classStartMs = performance.now();
  const categoryResult =
    options.categoryOverride ?? detectPageCategory(metadata, extraction.blocks);
  const classificationMs = Number((performance.now() - classStartMs).toFixed(2));

  const segments = segmentContentBlocks(extraction.blocks);
  const { highlights, scoringMs } = scoreAndSelectHighlights(
    extraction.blocks,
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
    blocks: extraction.blocks,
    categoryResult,
    highlights,
    metrics: {
      initialProcessingMs,
      domTraversalMs: extraction.domTraversalMs,
      classificationMs,
      scoringMs,
      renderMs: 0,
      processedNodes: extraction.processedNodes,
      extractedBlocks: extraction.blocks.length,
      candidateSentences: segments.length,
      highlightedCount: highlights.length,
      usedHeapMB,
      lastUpdatedAt: Date.now()
    }
  };
}
