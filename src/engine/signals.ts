/**
 * 15-signal linguistic, statistical, structural, and entity extraction engine.
 * Runs 100% locally in milliseconds using deterministic lexical/BM25/discourse signals.
 */

import { STOPWORDS } from '../shared/constants.ts';
import type {
  CandidateSegment,
  ContentBlock,
  SignalScores
} from '../shared/types.ts';

export interface DocumentLexicalModel {
  idf: Map<string, number>;
  centroid: Map<string, number>;
  titleTokens: Set<string>;
  termBlockCoverage: Map<string, number>;
}

const DEFINITION_RE =
  /\b(is defined as|refers to|means that|stands for|denotes|is a type of|is an? [a-z]+ (?:that|which)|consists of|represents)\b/i;

const CONCLUSION_RE =
  /\b(in conclusion|overall|bottom line|our verdict|key takeaway|to summarize|in summary|ultimately|therefore|thus|we recommend|winner|best overall|results show|findings demonstrate)\b/i;

const CLAIM_EVIDENCE_G_RE =
  /\b(found that|demonstrates?|indicates?|revealed?|according to|confirms?|confirmed|showed that|shows that|proves?|proved|outperforms?|reduces?|increases?|improves?|causes?|leads to|associated with|p\s*[<≤=]\s*0\.\d+)\b/gi;

const WARNING_G_RE =
  /\b(warning|caution|important|critical|danger|deprecated|do not|must not|must\b|never|avoid|required|mandatory|breaking change|side effect|risk|penalty|non-refundable|expires?|fails? if|limitation)\b/gi;

const INSTRUCTION_RE =
  /^(?:step\s*\d+[:.)]?|\d+[.)]\s+|first,\s+|next,\s+|finally,\s+|before you|prerequisite[s]?:|to \w+,|run |install |configure |set |enable |disable |verify |check |apply |submit |preheat |bake |simmer |add |use )/i;

const PRO_CON_G_RE =
  /\b(pros?:|cons?:|advantage|disadvantage|drawback|downside|trade-?off|limitation|weakness|strength|however|unfortunately|downside is|upside is)\b/gi;

const PRICE_CURRENCY_G_RE =
  /(?:[$€£¥]\s?\d[\d,]*(?:\.\d{1,2})?|\b\d[\d,]*(?:\.\d{1,2})?\s?(?:USD|EUR|GBP|CAD)\b|\b(?:save \d+%|save [$€£]\d+|\d+%\s?off|free shipping|free returns|annual fee|apr|apy|salary|compensation|tuition|application fee)\b)/gi;

const DATE_DEADLINE_G_RE =
  /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?|\d{4}-\d{2}-\d{2}|(?:deadline|due by|apply by|expires?|effective|starting|until|(?:within|every) \d+ (?:days?|weeks?|months?|hours?))|Q[1-4]\s+20\d{2})\b/gi;

const NUMERIC_STAT_G_RE =
  /(?:\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b|\b\d[\d,]*\s*(?:ms|s|sec|seconds?|min|minutes?|hours?|hrs?|days?|years?|km|mi|gb|mb|tb|kg|g|mg|kcal|°[cf]|bps|million|billion|users?|trials?|samples?)\b|\bn\s*=\s*\d[\d,]*|\b\d(?:\.\d+)?\s*\/\s*(?:5|10|100)\b|\b\d+\+\s+years?\b)/gi;

const ENTITY_ACRONYM_RE = /\b[A-Z]{2,6}\b/g;
const PROPER_MULTI_WORD_RE = /\b[A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})+\b/g;
const CODE_TOKEN_RE = /(?:`[^`]+`|--[a-z0-9-]+|\b[a-z]+[A-Z][A-Za-z0-9]+\b|\b[a-z_]+\.[a-z_]+\b)/g;

/**
 * Lightweight suffix normalizer mapping common English inflections onto shared lexical roots.
 * @param word - Lowercased alphabetic token
 * @returns Normalized stem string
 */
export function normalizeStem(word: string): string {
  if (word.length <= 4) return word;
  if (word.endsWith('ies') && word.length > 5) return `${word.slice(0, -3)}y`;
  if (word.endsWith('ing') && word.length > 6) return word.slice(0, -3);
  if (word.endsWith('ed') && word.length > 5) return word.slice(0, -2);
  if (word.endsWith('ly') && word.length > 5) return word.slice(0, -2);
  if (word.endsWith('es') && word.length > 5) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 4) return word.slice(0, -1);
  return word;
}

/**
 * Tokenizes plain text into stemmed non-stopword lexical terms for TF-IDF and Jaccard overlap.
 * @param text - Input text string
 * @returns Array of normalized tokens
 */
export function tokenizeContent(text: string): string[] {
  const raw = text.toLowerCase().match(/[a-z][a-z0-9-]{1,}/g);
  if (!raw) return [];
  const tokens: string[] = [];
  for (const w of raw) {
    if (STOPWORDS.has(w)) continue;
    const stem = normalizeStem(w);
    if (stem.length >= 2 && !STOPWORDS.has(stem)) {
      tokens.push(stem);
    }
  }
  return tokens;
}

/**
 * Computes cosine similarity between a token list and a weighted sparse term vector.
 * @param tokens - Candidate segment tokens
 * @param vector - Normalized sparse weight map
 * @param idf - Document IDF lookup
 * @returns Cosine similarity in [0, 1]
 */
function cosineToVector(
  tokens: string[],
  vector: Map<string, number>,
  idf: Map<string, number>
): number {
  if (tokens.length === 0 || vector.size === 0) return 0;

  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);

  let dot = 0;
  let normSq = 0;
  for (const [term, count] of tf.entries()) {
    const w = (1 + Math.log(count)) * (idf.get(term) ?? 1);
    normSq += w * w;
    const vecWeight = vector.get(term);
    if (vecWeight !== undefined) {
      dot += w * vecWeight;
    }
  }

  if (normSq === 0) return 0;
  return Math.min(1, dot / Math.sqrt(normSq));
}

/**
 * Builds document-wide BM25/IDF statistics, term repetition counts, and normalized centroid vector.
 * @param blocks - Extracted ContentBlocks
 * @param title - Page `<title>`
 * @param h1 - Page `<h1>`
 * @returns DocumentLexicalModel ready for O(N) segment scoring
 */
export function buildLexicalModel(
  blocks: ContentBlock[],
  title: string,
  h1: string
): DocumentLexicalModel {
  const df = new Map<string, number>();
  const totalTf = new Map<string, number>();
  const numBlocks = Math.max(1, blocks.length);

  for (const block of blocks) {
    const tokens = tokenizeContent(block.text);
    const uniqueInBlock = new Set<string>();
    for (const token of tokens) {
      totalTf.set(token, (totalTf.get(token) ?? 0) + 1);
      uniqueInBlock.add(token);
    }
    for (const token of uniqueInBlock) {
      df.set(token, (df.get(token) ?? 0) + 1);
    }
  }

  const titleTokensList = tokenizeContent(`${title} ${h1}`);
  const titleTokens = new Set<string>(titleTokensList);
  for (const t of titleTokensList) {
    totalTf.set(t, (totalTf.get(t) ?? 0) + 2.2);
  }

  const idf = new Map<string, number>();
  const rawCentroid = new Map<string, number>();
  let centroidNormSq = 0;

  for (const [term, tfVal] of totalTf.entries()) {
    const docFreq = df.get(term) ?? 1;
    // Smooth IDF keeps mid-frequency core domain concepts high while dampening ultra-rare noise.
    const termIdf = Math.log(1 + (numBlocks - docFreq + 0.5) / (docFreq + 0.5));
    idf.set(term, termIdf);

    const centroidWeight = (1 + Math.log(tfVal)) * termIdf * (titleTokens.has(term) ? 1.5 : 1);
    rawCentroid.set(term, centroidWeight);
    centroidNormSq += centroidWeight * centroidWeight;
  }

  const centroid = new Map<string, number>();
  const denom = Math.sqrt(centroidNormSq) || 1;
  for (const [term, w] of rawCentroid.entries()) {
    centroid.set(term, w / denom);
  }

  return {
    idf,
    centroid,
    titleTokens,
    termBlockCoverage: df
  };
}

/**
 * Computes all 15 normalized importance signals plus human-readable explanation tags
 * for a single candidate sentence/segment.
 * @param segment - Candidate segment
 * @param model - Precomputed DocumentLexicalModel
 * @returns SignalScores [0..1] and concise explanation badges
 */
export function extractSegmentSignals(
  segment: CandidateSegment,
  model: DocumentLexicalModel
): { signals: SignalScores; reasons: string[]; tokens: string[] } {
  const text = segment.text;
  const block = segment.block;
  const tokens = tokenizeContent(text);
  const reasons: string[] = [];

  // 1. Semantic Centrality (length-calibrated centroid similarity)
  const rawCent = cosineToVector(tokens, model.centroid, model.idf);
  let lengthFactor = 1;
  if (segment.wordCount < 6) lengthFactor = 0.72;
  else if (segment.wordCount > 45) lengthFactor = 0.85;
  const semanticCentrality = Math.min(1, rawCent * 1.45 * lengthFactor);

  // 2. Title & Heading Relevance (Layer-Cake structural alignment)
  const headingTokens = new Set<string>([
    ...model.titleTokens,
    ...tokenizeContent(block.headingContext)
  ]);
  let headingHits = 0;
  for (const t of new Set(tokens)) {
    if (headingTokens.has(t)) headingHits += 1;
  }
  const headingRelevance =
    headingTokens.size > 0 && tokens.length > 0
      ? Math.min(1, headingHits / Math.min(4, Math.max(1, headingTokens.size * 0.6)))
      : 0;

  // 3. Keyword Importance & Cross-Section Concept Repetition
  let idfSum = 0;
  let repeatedConceptHits = 0;
  const uniqueTokens = Array.from(new Set(tokens));
  for (const t of uniqueTokens) {
    idfSum += model.idf.get(t) ?? 0.5;
    if ((model.termBlockCoverage.get(t) ?? 0) >= 2) {
      repeatedConceptHits += 1;
    }
  }
  const meanIdf = uniqueTokens.length > 0 ? idfSum / uniqueTokens.length : 0;
  const repetitionRatio = uniqueTokens.length > 0 ? repeatedConceptHits / uniqueTokens.length : 0;
  const keywordImportance = Math.min(1, (meanIdf / 3.2) * 0.65 + repetitionRatio * 0.45);

  // 4. Named Entities, Acronyms & Technical Identifiers (skip first word to avoid capitalization bias)
  const afterFirstWord = text.replace(/^[A-Za-z0-9"'(]+\s+/, '');
  const multiWordEntities = (afterFirstWord.match(PROPER_MULTI_WORD_RE) ?? []).length;
  const acronyms = (text.match(ENTITY_ACRONYM_RE) ?? []).length;
  const codeTokens = (text.match(CODE_TOKEN_RE) ?? []).length;
  const entityDensity = Math.min(1, multiWordEntities * 0.35 + acronyms * 0.25 + codeTokens * 0.3);

  // 5. Numbers & Statistics
  const statMatches = text.match(NUMERIC_STAT_G_RE) ?? [];
  const numericStats = Math.min(1, statMatches.length * 0.45);
  if (numericStats >= 0.45) reasons.push('Key Metric');

  // 6. Dates & Deadlines
  const dateMatches = text.match(DATE_DEADLINE_G_RE) ?? [];
  const hasDeadlineWord = /\b(deadline|due by|apply by|expires?|effective|within \d+)\b/i.test(text);
  const datesDeadlines = Math.min(1, dateMatches.length * 0.45 + (hasDeadlineWord ? 0.35 : 0));
  if (datesDeadlines >= 0.45) reasons.push(hasDeadlineWord ? 'Deadline' : 'Key Date');

  // 7. Prices, Compensation & Discounts
  const priceMatches = text.match(PRICE_CURRENCY_G_RE) ?? [];
  const pricesDiscounts = Math.min(1, priceMatches.length * 0.52);
  if (pricesDiscounts >= 0.45) reasons.push('Price / Offer');

  // 8. Important Claims & Evidence
  const claimMatches = text.match(CLAIM_EVIDENCE_G_RE) ?? [];
  const hasQuote = /["“][^"”]{15,}["”]/.test(text);
  const claimsEvidence = Math.min(1, claimMatches.length * 0.45 + (hasQuote ? 0.25 : 0));
  if (claimsEvidence >= 0.4) reasons.push('Key Claim');

  // 9. Definitions
  const isDefList = block.role === 'definition';
  const defMatch = DEFINITION_RE.test(text);
  const definitions = Math.min(1, (defMatch ? 0.78 : 0) + (isDefList ? 0.45 : 0));
  if (definitions >= 0.45) reasons.push('Definition');

  // 10. Conclusions & Verdicts
  const conclusionHeading = /\b(abstract|summary|conclusion|verdict|tl;?dr|takeaway|bottom line)\b/i.test(
    block.headingContext
  );
  const conclusionPhrase = CONCLUSION_RE.test(text);
  const conclusionsVerdicts = Math.min(1, (conclusionPhrase ? 0.78 : 0) + (conclusionHeading ? 0.4 : 0));
  if (conclusionsVerdicts >= 0.45) reasons.push('Conclusion / Verdict');

  // 11. Instructions & Actionable Steps
  const isInstruction = INSTRUCTION_RE.test(text);
  const hasCliOrCode = /\b(npm|npx|pip|docker|git|curl|sudo|chmod|SELECT|GET|POST)\b/.test(text) || codeTokens > 0;
  const instructionsSteps = Math.min(
    1,
    (isInstruction ? 0.68 : 0) + (block.role === 'listItem' ? 0.18 : 0) + (hasCliOrCode ? 0.3 : 0)
  );
  if (instructionsSteps >= 0.5) reasons.push('Action Step');

  // 12. Warnings & Critical Notices
  const warnMatches = text.match(WARNING_G_RE) ?? [];
  const isCallout = block.role === 'callout';
  const warningsNotices = Math.min(1, warnMatches.length * 0.48 + (isCallout ? 0.35 : 0));
  if (warningsNotices >= 0.45) reasons.push('Critical Notice');

  // 13. Pros / Cons & Tradeoffs
  const proConMatches = text.match(PRO_CON_G_RE) ?? [];
  const prosCons = Math.min(1, proConMatches.length * 0.52);
  if (prosCons >= 0.45) reasons.push('Tradeoff');

  // 14. Structural Salience (main container, semantic roles, penalized by high link clutter)
  let structural = block.inMainContent ? 0.55 : 0.25;
  if (block.role === 'callout' || block.role === 'blockquote') structural += 0.3;
  if (block.semanticHints.includes('accepted-answer')) structural += 0.35;
  if (block.role === 'productCard' || block.role === 'definition') structural += 0.25;
  structural -= block.linkDensity * 0.65;
  const structuralSalience = Math.max(0, Math.min(1, structural));

  // 15. Contextual Position (kept deliberately weak so lead fluff never wins on position alone)
  let pos = 0.15;
  if (conclusionHeading) pos += 0.55;
  else if (segment.sentenceIndexInBlock === 0 && segment.totalSentencesInBlock > 1) pos += 0.2;
  if (block.blockIndex <= 2 && block.inMainContent) pos += 0.15;
  const positionSignal = Math.min(1, pos);

  if (reasons.length === 0 && semanticCentrality >= 0.55) {
    reasons.push('Core Topic');
  }

  return {
    signals: {
      semanticCentrality,
      headingRelevance,
      keywordImportance,
      entityDensity,
      numericStats,
      datesDeadlines,
      pricesDiscounts,
      claimsEvidence,
      definitions,
      conclusionsVerdicts,
      instructionsSteps,
      warningsNotices,
      prosCons,
      structuralSalience,
      positionSignal
    },
    reasons: reasons.slice(0, 2),
    tokens
  };
}
