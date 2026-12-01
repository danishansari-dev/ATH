/**
 * Category-blended importance scoring engine with peak-domain-signal fusion,
 * MMR redundancy filtering, anti-paragraph-flood protection, and clause refinement.
 */

import {
  CATEGORY_WEIGHT_PROFILES,
  READING_MODE_CONFIG,
  SIGNAL_KEYS
} from '../shared/constants.ts';
import { getEffectiveSignalMultiplier } from '../shared/storage.ts';
import type {
  CandidateSegment,
  CategoryDetectionResult,
  ContentBlock,
  ExtensionSettings,
  PageMetadata,
  ScoredHighlight,
  SignalKey,
  SignalScores,
  SignalWeights
} from '../shared/types.ts';
import { splitLongSentenceIntoClauses } from './segmenter.ts';
import {
  buildLexicalModel,
  extractSegmentSignals,
  tokenizeContent
} from './signals.ts';

interface EvaluatedCandidate {
  segment: CandidateSegment;
  score: number;
  signals: SignalScores;
  reasons: string[];
  tokens: string[];
  tokenSet: Set<string>;
}

const FOUNDATION_KEYS: readonly SignalKey[] = [
  'semanticCentrality',
  'headingRelevance',
  'keywordImportance',
  'structuralSalience',
  'positionSignal'
];

const SPECIALIZED_KEYS: readonly SignalKey[] = [
  'entityDensity',
  'numericStats',
  'datesDeadlines',
  'pricesDiscounts',
  'claimsEvidence',
  'definitions',
  'conclusionsVerdicts',
  'instructionsSteps',
  'warningsNotices',
  'prosCons'
];

/**
 * Computes Jaccard similarity [0..1] between two token sets for MMR diversity filtering.
 * @param a - First token set
 * @param b - Second token set
 * @returns Jaccard similarity coefficient
 */
function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Blends category signal weight vectors across all detected categories weighted by confidence.
 * @param categoryResult - Multi-label category classification result
 * @returns Normalized blended SignalWeights vector
 */
export function blendCategoryWeights(categoryResult: CategoryDetectionResult): SignalWeights {
  const blended = {} as SignalWeights;
  for (const key of SIGNAL_KEYS) blended[key] = 0;

  let totalConfidence = 0;
  for (const entry of categoryResult.scores) {
    if (entry.confidence < 0.15) continue;
    const profile = CATEGORY_WEIGHT_PROFILES[entry.category] ?? CATEGORY_WEIGHT_PROFILES.general;
    totalConfidence += entry.confidence;
    for (const key of SIGNAL_KEYS) {
      blended[key] += profile[key] * entry.confidence;
    }
  }

  const norm = totalConfidence > 0 ? totalConfidence : 1;
  for (const key of SIGNAL_KEYS) {
    blended[key] = blended[key] / norm;
  }
  return blended;
}

/**
 * Computes the personalized weighted importance score [0..1] by combining foundational
 * semantic/structural relevance with peak category-calibrated specialized signals.
 * Using top-k specialized fusion prevents high-value facts (such as a concise salary
 * or price) from being diluted by zero-valued unrelated domain signals.
 * @param signals - Extracted SignalScores
 * @param tokens - Stemmed segment tokens
 * @param weights - Category-blended weights
 * @param settings - User ExtensionSettings including local LearningProfile
 * @param categoryResult - Page category result
 * @returns Final normalized score [0..1]
 */
function computeWeightedScore(
  signals: SignalScores,
  tokens: string[],
  weights: SignalWeights,
  settings: ExtensionSettings,
  categoryResult: CategoryDetectionResult
): number {
  let foundNum = 0;
  let foundDen = 0;

  for (const key of FOUNDATION_KEYS) {
    const mult = getEffectiveSignalMultiplier(
      settings.learningProfile,
      categoryResult.primary,
      key
    );
    const w = weights[key] * mult;
    foundNum += w * signals[key];
    foundDen += w;
  }
  const foundationScore = foundDen > 0 ? foundNum / foundDen : 0;

  // Normalize specialized signals against the category's strongest specialized weight so
  // the top priority signal in any domain can achieve full salience.
  let maxSpecWeight = 0.01;
  for (const key of SPECIALIZED_KEYS) {
    if (weights[key] > maxSpecWeight) maxSpecWeight = weights[key];
  }

  const activeSpecialized: number[] = [];
  for (const key of SPECIALIZED_KEYS) {
    const mult = getEffectiveSignalMultiplier(
      settings.learningProfile,
      categoryResult.primary,
      key
    );
    const relativeWeight = Math.min(1.35, (weights[key] / maxSpecWeight) * mult);
    const weightedVal = Math.min(1, signals[key] * (0.45 + 0.55 * relativeWeight));
    if (weightedVal > 0.04) {
      activeSpecialized.push(weightedVal);
    }
  }

  activeSpecialized.sort((a, b) => b - a);
  const top1 = activeSpecialized[0] ?? 0;
  const top2 = activeSpecialized[1] ?? 0;
  const top3 = activeSpecialized[2] ?? 0;
  const domainScore = Math.min(1, 0.78 * top1 + 0.22 * top2 + 0.1 * top3);

  // On pure prose / conversational / narrative text without specialized stats/prices/dates,
  // prevent zero-valued domain signals from crushing semantically central sentences below minScore.
  let combined = 0.36 * foundationScore + 0.64 * domainScore;
  if (domainScore < foundationScore) {
    combined = Math.max(combined, 0.72 * foundationScore + 0.28 * domainScore);
  }

  // Reward strong multi-signal corroboration (e.g., claim + metric, price + warning).
  if (top1 >= 0.45 && top2 >= 0.35) {
    combined += 0.08;
  }

  // Apply bounded local user keyword affinity adjustments.
  let termBias = 0;
  const unique = new Set(tokens);
  for (const t of unique) {
    termBias += settings.learningProfile.boostedTerms[t] ?? 0;
    termBias -= settings.learningProfile.suppressedTerms[t] ?? 0;
  }
  combined += Math.max(-0.12, Math.min(0.15, termBias));

  return Math.max(0, Math.min(1, Number(combined.toFixed(4))));
}

/**
 * Refines very long compound sentences (>34 words) into the highest-scoring coherent clause
 * when reading mode enables concise scanning refinement.
 * @param candidate - Selected high-scoring candidate
 * @param weights - Blended weights
 * @param settings - Current user settings
 * @param categoryResult - Page category result
 * @param model - Document lexical model
 * @param refineLongSentences - Whether mode enables clause trimming
 * @returns Highlight span [startChar, endChar] and refined text
 */
function resolveHighlightBounds(
  candidate: EvaluatedCandidate,
  weights: SignalWeights,
  settings: ExtensionSettings,
  categoryResult: CategoryDetectionResult,
  model: ReturnType<typeof buildLexicalModel>,
  refineLongSentences: boolean
): { startChar: number; endChar: number; text: string } {
  const seg = candidate.segment;
  if (!refineLongSentences || seg.wordCount <= 34) {
    return { startChar: seg.startChar, endChar: seg.endChar, text: seg.text };
  }

  const clauses = splitLongSentenceIntoClauses(seg);
  if (clauses.length <= 1) {
    return { startChar: seg.startChar, endChar: seg.endChar, text: seg.text };
  }

  let bestClause = clauses[0];
  let bestClauseScore = -1;

  for (const clause of clauses) {
    const pseudoSegment: CandidateSegment = {
      ...seg,
      text: clause.text,
      startChar: clause.startChar,
      endChar: clause.endChar,
      wordCount: tokenizeContent(clause.text).length
    };
    const { signals, tokens } = extractSegmentSignals(pseudoSegment, model);
    const clauseScore = computeWeightedScore(signals, tokens, weights, settings, categoryResult);
    if (clauseScore > bestClauseScore) {
      bestClauseScore = clauseScore;
      bestClause = clause;
    }
  }

  return {
    startChar: bestClause.startChar,
    endChar: bestClause.endChar,
    text: bestClause.text
  };
}

/**
 * Computes mode-scaled target highlight budget without starving short structured pages
 * or flooding long-form articles.
 * @param totalSegments - Total candidate sentences on the page
 * @param readingMode - Active reading mode
 * @returns Maximum number of highlights to select
 */
function computeTargetHighlightBudget(
  totalSegments: number,
  readingMode: ExtensionSettings['readingMode']
): number {
  const modeCfg = READING_MODE_CONFIG[readingMode];
  if (totalSegments <= 10) {
    const shortFloor = readingMode === 'minimal' ? 1 : readingMode === 'balanced' ? 3 : 4;
    return Math.min(totalSegments, Math.max(shortFloor, Math.ceil(totalSegments * modeCfg.targetRatio)));
  }
  return Math.max(
    1,
    Math.min(modeCfg.maxHighlights, Math.ceil(totalSegments * modeCfg.targetRatio))
  );
}

/**
 * Scores candidate segments, enforces diversity (MMR) and anti-paragraph-flood caps,
 * and returns final highlights ordered in natural DOM reading order.
 * @param blocks - Extracted content blocks
 * @param segments - Candidate sentences from blocks
 * @param meta - Page metadata
 * @param categoryResult - Multi-label category result
 * @param settings - User ExtensionSettings
 * @returns Ranked and reading-order-sorted ScoredHighlights plus scoring timing
 */
export function scoreAndSelectHighlights(
  blocks: ContentBlock[],
  segments: CandidateSegment[],
  meta: PageMetadata,
  categoryResult: CategoryDetectionResult,
  settings: ExtensionSettings
): { highlights: ScoredHighlight[]; scoringMs: number } {
  const startMs = performance.now();
  if (segments.length === 0) {
    return { highlights: [], scoringMs: 0 };
  }

  const model = buildLexicalModel(blocks, meta.title, meta.h1);
  const weights = blendCategoryWeights(categoryResult);
  const modeCfg = READING_MODE_CONFIG[settings.readingMode];

  const isStructuredCategory = ['ecommerce', 'jobs', 'recipe', 'comparison', 'reviews', 'finance'].includes(
    categoryResult.primary
  );
  const mainContentSegmentCount = segments.filter((s) => s.block.inMainContent).length;
  const hasStrongMainContent = mainContentSegmentCount >= 5;

  const evaluated: EvaluatedCandidate[] = [];
  let bestFallbackCandidate: EvaluatedCandidate | null = null;
  for (const seg of segments) {
    const { signals, reasons, tokens } = extractSegmentSignals(seg, model);
    const score = computeWeightedScore(signals, tokens, weights, settings, categoryResult);

    // Strongly suppress peripheral sidebar/rail text on prose pages when a primary main region exists.
    const isPeripheral =
      !seg.block.inMainContent &&
      !isStructuredCategory &&
      signals.warningsNotices < 0.5 &&
      signals.pricesDiscounts < 0.5;
    const adjustedScore = isPeripheral
      ? score * (hasStrongMainContent ? 0.35 : 0.72)
      : score;

    const dedupeSet = new Set(tokens);
    const literals = seg.text.match(/[$€£]?\d[\d.,]*%?/g);
    if (literals) {
      for (const lit of literals) dedupeSet.add(lit);
    }

    const candidateObj: EvaluatedCandidate = {
      segment: seg,
      score: Number(adjustedScore.toFixed(4)),
      signals,
      reasons,
      tokens,
      tokenSet: dedupeSet
    };

    if (!bestFallbackCandidate || candidateObj.score > bestFallbackCandidate.score) {
      bestFallbackCandidate = candidateObj;
    }

    if (adjustedScore >= modeCfg.minScore) {
      evaluated.push(candidateObj);
    }
  }

  if (evaluated.length === 0) {
    if (
      bestFallbackCandidate &&
      bestFallbackCandidate.score >= 0.16 &&
      (segments.length >= 2 || (bestFallbackCandidate.segment.block.inMainContent && bestFallbackCandidate.segment.wordCount >= 5))
    ) {
      evaluated.push(bestFallbackCandidate);
    } else {
      return { highlights: [], scoringMs: Number((performance.now() - startMs).toFixed(2)) };
    }
  }

  const targetCount = computeTargetHighlightBudget(segments.length, settings.readingMode);

  // Incremental O(K * N) MMR selection: each remaining candidate caches its max similarity
  // against previously selected winners and updates only against the latest winner.
  const selected: EvaluatedCandidate[] = [];
  const remaining = [...evaluated].sort((a, b) => b.score - a.score);
  const maxSims = new Float64Array(remaining.length);
  const blockSelectedIndices = new Map<string, Set<number>>();
  let lastWinner: EvaluatedCandidate | null = null;

  while (selected.length < targetCount && remaining.length > 0) {
    let bestIdx = -1;
    let bestMmr = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const seg = cand.segment;

      if (lastWinner) {
        const simToLast = jaccardSimilarity(cand.tokenSet, lastWinner.tokenSet);
        if (simToLast > maxSims[i]) maxSims[i] = simToLast;
      }

      if (maxSims[i] > 0.68) continue;

      const existingInBlock = blockSelectedIndices.get(seg.blockId);
      if (existingInBlock) {
        if (seg.totalSentencesInBlock >= 3 && existingInBlock.size / seg.totalSentencesInBlock > 0.45) {
          continue;
        }
        let consecutive = 0;
        let offset = 1;
        while (existingInBlock.has(seg.sentenceIndexInBlock - offset)) {
          consecutive += 1;
          offset += 1;
        }
        offset = 1;
        while (existingInBlock.has(seg.sentenceIndexInBlock + offset)) {
          consecutive += 1;
          offset += 1;
        }
        if (consecutive >= modeCfg.maxConsecutiveInBlock) {
          continue;
        }
      }

      const mmr = 0.78 * cand.score - 0.22 * maxSims[i];
      if (mmr > bestMmr) {
        bestMmr = mmr;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) break;
    const winner = remaining.splice(bestIdx, 1)[0];
    // Shift maxSims element alignment when splicing remaining[bestIdx].
    for (let j = bestIdx; j < remaining.length; j++) {
      maxSims[j] = maxSims[j + 1];
    }
    selected.push(winner);
    lastWinner = winner;

    const idxSet = blockSelectedIndices.get(winner.segment.blockId) ?? new Set<number>();
    idxSet.add(winner.segment.sentenceIndexInBlock);
    blockSelectedIndices.set(winner.segment.blockId, idxSet);
  }

  selected.sort((a, b) => b.score - a.score);
  const supportingCount = Math.floor(selected.length * modeCfg.supportingRatio);
  const primaryCutoff = Math.max(1, selected.length - supportingCount);

  const highlights: ScoredHighlight[] = selected.map((item, rankIdx) => {
    const tier: 'primary' | 'supporting' = rankIdx < primaryCutoff ? 'primary' : 'supporting';
    const refined = resolveHighlightBounds(
      item,
      weights,
      settings,
      categoryResult,
      model,
      modeCfg.refineLongSentences
    );

    return {
      id: item.segment.id,
      segment: item.segment,
      score: item.score,
      tier,
      signals: item.signals,
      reasons: item.reasons.length > 0 ? item.reasons : ['High Relevance'],
      highlightStartChar: refined.startChar,
      highlightEndChar: refined.endChar,
      highlightedText: refined.text,
      surfaceTheme: item.segment.block.surfaceTheme
    };
  });

  highlights.sort((a, b) => {
    if (a.segment.block.blockIndex !== b.segment.block.blockIndex) {
      return a.segment.block.blockIndex - b.segment.block.blockIndex;
    }
    return a.highlightStartChar - b.highlightStartChar;
  });

  const scoringMs = Number((performance.now() - startMs).toFixed(2));
  return { highlights, scoringMs };
}
