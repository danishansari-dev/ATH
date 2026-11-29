/**
 * Linguistically aware sentence and coherent-clause segmenter with exact offset tracking.
 * Uses native Intl.Segmenter when available and merges false abbreviation/version splits.
 */

import type { CandidateSegment, ContentBlock } from '../shared/types.ts';

const ABBREVIATION_END_RE =
  /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|Sr|Jr|St|vs|etc|Fig|No|Inc|Ltd|Corp|Co|Jan|Feb|Mar|Apr|Aug|Sept|Sep|Oct|Nov|Dec|e\.g|i\.e|U\.S|U\.K|al|approx|est|vol|pp|ed|v\d+)|\b[A-Z]\.|\b\d+)\.$/i;

const CLAUSE_SPLIT_RE = /(?:;\s+|(?:\s+[—–-]{1,2}\s+)|:\s+|,\s+(?:however|whereas|though|although|which|meaning)\s+|\s+because\s+)/i;

let cachedSegmenter: Intl.Segmenter | null | undefined;

/**
 * Lazily initializes a shared English Intl.Segmenter instance for sentence boundaries.
 * @returns Intl.Segmenter or null if unavailable in current runtime
 */
function getSentenceSegmenter(): Intl.Segmenter | null {
  if (cachedSegmenter !== undefined) return cachedSegmenter;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    cachedSegmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  } else {
    cachedSegmenter = null;
  }
  return cachedSegmenter;
}

/**
 * Counts alphanumeric word tokens in a text slice.
 * @param text - Text segment
 * @returns Word count
 */
export function countWords(text: string): number {
  const matches = text.match(/[A-Za-z0-9$€£%]+(?:['’-][A-Za-z0-9]+)*/g);
  return matches ? matches.length : 0;
}

/**
 * Splits a single block's normalized text into sentence spans while guarding abbreviations,
 * decimals, semantic version numbers, and URLs against premature breaks.
 * @param text - Block normalized text
 * @returns Array of trimmed sentence substrings with exact [startChar, endChar] offsets
 */
export function splitIntoSentencesWithOffsets(
  text: string
): Array<{ text: string; startChar: number; endChar: number }> {
  const rawChunks: Array<{ start: number; end: number }> = [];
  const segmenter = getSentenceSegmenter();

  if (segmenter) {
    for (const part of segmenter.segment(text)) {
      rawChunks.push({
        start: part.index,
        end: part.index + part.segment.length
      });
    }
  } else {
    const regex = /[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g;
    let m: RegExpExecArray | null = regex.exec(text);
    while (m) {
      rawChunks.push({ start: m.index, end: m.index + m[0].length });
      m = regex.exec(text);
    }
  }

  // Merge segments falsely broken after abbreviations (e.g., "Dr.", "U.S.", "Jan.", "v2.4").
  const merged: Array<{ start: number; end: number }> = [];
  for (const chunk of rawChunks) {
    const prev = merged[merged.length - 1];
    if (prev) {
      const prevTrimmed = text.slice(prev.start, prev.end).trimEnd();
      const nextTrimmed = text.slice(chunk.start, chunk.end).trimStart();
      const startsLowerOrDigit = /^[a-z0-9(]/.test(nextTrimmed);
      if (ABBREVIATION_END_RE.test(prevTrimmed) && (startsLowerOrDigit || /\b(?:Jan|Feb|Mar|Apr|Aug|Sep|Sept|Oct|Nov|Dec)\.$/.test(prevTrimmed) || /\b(?:Dr|Mr|Mrs|Ms|Prof)\.$/.test(prevTrimmed) || /U\.S\.$|U\.K\.$/.test(prevTrimmed))) {
        prev.end = chunk.end;
        continue;
      }
      // Prevent breaking inside domain names or semantic versions like v2.4.1
      if (/[A-Za-z0-9]\.$/.test(prevTrimmed) && /^[a-z0-9]/.test(nextTrimmed)) {
        prev.end = chunk.end;
        continue;
      }
    }
    merged.push({ ...chunk });
  }

  const results: Array<{ text: string; startChar: number; endChar: number }> = [];
  for (const span of merged) {
    let startChar = span.start;
    let endChar = span.end;
    while (startChar < endChar && /\s/.test(text[startChar])) startChar += 1;
    while (endChar > startChar && /\s/.test(text[endChar - 1])) endChar -= 1;
    if (endChar > startChar) {
      results.push({
        text: text.slice(startChar, endChar),
        startChar,
        endChar
      });
    }
  }

  return results;
}

/**
 * Segments extracted ContentBlocks into CandidateSegments ready for multi-signal scoring.
 * @param blocks - Extracted DOM blocks
 * @returns Candidate segments with block references and exact character offsets
 */
export function segmentContentBlocks(blocks: ContentBlock[]): CandidateSegment[] {
  const segments: CandidateSegment[] = [];

  for (const block of blocks) {
    const sentences = splitIntoSentencesWithOffsets(block.text);
    const totalSentencesInBlock = sentences.length;

    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i];
      const wordCount = countWords(s.text);

      // Filter pure single-word noise while preserving structured data rows and price/date lines.
      const hasStructuredData =
        /[$€£%]|\d{2,4}|:\s*\S+/.test(s.text) &&
        (block.role === 'productCard' ||
          block.role === 'tableRow' ||
          block.role === 'definition' ||
          block.role === 'callout' ||
          block.role === 'listItem');

      if (wordCount < 4 && !hasStructuredData) {
        continue;
      }
      if (wordCount < 2) {
        continue;
      }

      segments.push({
        id: `${block.id}-s${i}`,
        blockId: block.id,
        block,
        text: s.text,
        startChar: s.startChar,
        endChar: s.endChar,
        sentenceIndexInBlock: i,
        totalSentencesInBlock,
        wordCount
      });
    }
  }

  return segments;
}

/**
 * Extracts coherent sub-clauses from an overly long sentence (>34 words) so highlights
 * remain crisp, scannable, and syntactically self-contained rather than painting huge blocks.
 * @param segment - Candidate sentence segment
 * @returns Array of clause slices with offsets relative to block.text
 */
export function splitLongSentenceIntoClauses(
  segment: CandidateSegment
): Array<{ text: string; startChar: number; endChar: number }> {
  const text = segment.text;
  const clauses: Array<{ text: string; startChar: number; endChar: number }> = [];

  let lastIndex = 0;
  const re = new RegExp(CLAUSE_SPLIT_RE.source, 'gi');
  let match: RegExpExecArray | null = re.exec(text);

  while (match) {
    const splitPoint = match.index;
    const rawPart = text.slice(lastIndex, splitPoint);
    const leadingTrim = rawPart.length - rawPart.trimStart().length;
    const trimmed = rawPart.trim();
    if (countWords(trimmed) >= 6) {
      const localStart = lastIndex + leadingTrim;
      const localEnd = localStart + trimmed.length;
      clauses.push({
        text: trimmed,
        startChar: segment.startChar + localStart,
        endChar: segment.startChar + localEnd
      });
    }
    lastIndex = match.index + match[0].length;
    match = re.exec(text);
  }

  const tailRaw = text.slice(lastIndex);
  const tailLead = tailRaw.length - tailRaw.trimStart().length;
  const tailTrimmed = tailRaw.trim();
  if (countWords(tailTrimmed) >= 6) {
    const localStart = lastIndex + tailLead;
    clauses.push({
      text: tailTrimmed,
      startChar: segment.startChar + localStart,
      endChar: segment.startChar + localStart + tailTrimmed.length
    });
  }

  return clauses.length >= 2 ? clauses : [{ text, startChar: segment.startChar, endChar: segment.endChar }];
}
