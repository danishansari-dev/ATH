/**
 * Shared configuration constants, stopword vocabulary, color palettes,
 * reading-mode budgets, and category-specific scoring weight matrices.
 */

import type {
  ExtensionSettings,
  HighlightColor,
  HighlightIntensity,
  LearningProfile,
  PageCategory,
  ReadingMode,
  SignalKey,
  SignalWeights
} from './types.ts';

export const STORAGE_KEY_SETTINGS = 'ath_extension_settings_v1';

export const SIGNAL_KEYS: readonly SignalKey[] = [
  'semanticCentrality',
  'headingRelevance',
  'keywordImportance',
  'entityDensity',
  'numericStats',
  'datesDeadlines',
  'pricesDiscounts',
  'claimsEvidence',
  'definitions',
  'conclusionsVerdicts',
  'instructionsSteps',
  'warningsNotices',
  'prosCons',
  'structuralSalience',
  'positionSignal'
];

export const CATEGORY_LABELS: Record<PageCategory, string> = {
  news: 'News & Journalism',
  blog: 'Blog & Opinion',
  education: 'Educational & Study',
  tutorial: 'Tutorial & Guide',
  documentation: 'Technical Docs',
  ecommerce: 'E-Commerce Product',
  comparison: 'Product Comparison',
  wiki: 'Knowledge & Wiki',
  government: 'Government & Civic',
  finance: 'Finance & Business',
  jobs: 'Jobs & Careers',
  forum: 'Forum & Q&A',
  social: 'Social & Feed',
  recipe: 'Recipe & Cooking',
  research: 'Research & Academic',
  reviews: 'Travel & Reviews',
  general: 'General Webpage'
};

export interface ModeBudgetConfig {
  targetRatio: number;
  maxHighlights: number;
  minScore: number;
  maxConsecutiveInBlock: number;
  supportingRatio: number;
  refineLongSentences: boolean;
}

export const READING_MODE_CONFIG: Record<ReadingMode, ModeBudgetConfig> = {
  minimal: {
    targetRatio: 0.08,
    maxHighlights: 16,
    minScore: 0.36,
    maxConsecutiveInBlock: 1,
    supportingRatio: 0.2,
    refineLongSentences: true
  },
  balanced: {
    targetRatio: 0.16,
    maxHighlights: 34,
    minScore: 0.27,
    maxConsecutiveInBlock: 2,
    supportingRatio: 0.45,
    refineLongSentences: true
  },
  detailed: {
    targetRatio: 0.26,
    maxHighlights: 62,
    minScore: 0.2,
    maxConsecutiveInBlock: 2,
    supportingRatio: 0.55,
    refineLongSentences: false
  }
};

export interface ColorPaletteTokens {
  label: string;
  swatchHex: string;
  lightPrimaryBg: (alpha: number) => string;
  lightSupportingBg: (alpha: number) => string;
  darkPrimaryBg: (alpha: number) => string;
  darkSupportingBg: (alpha: number) => string;
  underlineColor: string;
}

export const HIGHLIGHT_PALETTES: Record<HighlightColor, ColorPaletteTokens> = {
  amber: {
    label: 'Warm Amber',
    swatchHex: '#f59e0b',
    lightPrimaryBg: (a) => `rgba(250, 204, 21, ${a.toFixed(2)})`,
    lightSupportingBg: (a) => `rgba(253, 224, 71, ${(a * 0.62).toFixed(2)})`,
    darkPrimaryBg: (a) => `rgba(245, 158, 11, ${(a * 0.85).toFixed(2)})`,
    darkSupportingBg: (a) => `rgba(217, 119, 6, ${(a * 0.52).toFixed(2)})`,
    underlineColor: 'rgba(217, 119, 6, 0.58)'
  },
  mint: {
    label: 'Fresh Mint',
    swatchHex: '#10b981',
    lightPrimaryBg: (a) => `rgba(52, 211, 153, ${(a * 0.88).toFixed(2)})`,
    lightSupportingBg: (a) => `rgba(110, 231, 183, ${(a * 0.56).toFixed(2)})`,
    darkPrimaryBg: (a) => `rgba(16, 185, 129, ${(a * 0.78).toFixed(2)})`,
    darkSupportingBg: (a) => `rgba(5, 150, 105, ${(a * 0.48).toFixed(2)})`,
    underlineColor: 'rgba(5, 150, 105, 0.55)'
  },
  sky: {
    label: 'Clear Sky',
    swatchHex: '#0ea5e9',
    lightPrimaryBg: (a) => `rgba(56, 189, 248, ${(a * 0.86).toFixed(2)})`,
    lightSupportingBg: (a) => `rgba(125, 211, 252, ${(a * 0.55).toFixed(2)})`,
    darkPrimaryBg: (a) => `rgba(14, 165, 233, ${(a * 0.78).toFixed(2)})`,
    darkSupportingBg: (a) => `rgba(2, 132, 199, ${(a * 0.48).toFixed(2)})`,
    underlineColor: 'rgba(2, 132, 199, 0.55)'
  },
  rose: {
    label: 'Soft Coral',
    swatchHex: '#f43f5e',
    lightPrimaryBg: (a) => `rgba(251, 113, 133, ${(a * 0.80).toFixed(2)})`,
    lightSupportingBg: (a) => `rgba(253, 164, 175, ${(a * 0.52).toFixed(2)})`,
    darkPrimaryBg: (a) => `rgba(244, 63, 94, ${(a * 0.75).toFixed(2)})`,
    darkSupportingBg: (a) => `rgba(225, 29, 72, ${(a * 0.45).toFixed(2)})`,
    underlineColor: 'rgba(225, 29, 72, 0.52)'
  },
  violet: {
    label: 'Focus Violet',
    swatchHex: '#8b5cf6',
    lightPrimaryBg: (a) => `rgba(167, 139, 250, ${(a * 0.82).toFixed(2)})`,
    lightSupportingBg: (a) => `rgba(196, 181, 253, ${(a * 0.52).toFixed(2)})`,
    darkPrimaryBg: (a) => `rgba(139, 92, 246, ${(a * 0.82).toFixed(2)})`,
    darkSupportingBg: (a) => `rgba(124, 58, 237, ${(a * 0.50).toFixed(2)})`,
    underlineColor: 'rgba(124, 58, 237, 0.55)'
  }
};

export const INTENSITY_ALPHA: Record<HighlightIntensity, number> = {
  subtle: 0.28,
  standard: 0.44,
  vivid: 0.62
};

/**
 * Creates a neutral 1.0 baseline signal multiplier map for local personalization.
 * @returns Default signal weight multipliers
 */
export function createDefaultSignalMultipliers(): SignalWeights {
  return {
    semanticCentrality: 1,
    headingRelevance: 1,
    keywordImportance: 1,
    entityDensity: 1,
    numericStats: 1,
    datesDeadlines: 1,
    pricesDiscounts: 1,
    claimsEvidence: 1,
    definitions: 1,
    conclusionsVerdicts: 1,
    instructionsSteps: 1,
    warningsNotices: 1,
    prosCons: 1,
    structuralSalience: 1,
    positionSignal: 1
  };
}

export const DEFAULT_LEARNING_PROFILE: LearningProfile = {
  signalMultipliers: createDefaultSignalMultipliers(),
  categorySignalMultipliers: {},
  boostedTerms: {},
  suppressedTerms: {},
  stats: {
    usefulCount: 0,
    irrelevantCount: 0,
    missedCount: 0
  }
};

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  readingMode: 'balanced',
  intensity: 'subtle',
  color: 'amber',
  pausedHosts: [],
  excludedPatterns: [],
  showFeedbackControls: true,
  learningProfile: DEFAULT_LEARNING_PROFILE
};

/**
 * Helper to build a category weight vector from sparse domain priorities
 * while maintaining sensible baselines for centrality, heading relevance, and structure.
 * @param overrides - Partial signal weights tailored to a website archetype
 * @returns Full 15-signal weight vector
 */
function buildProfile(overrides: Partial<SignalWeights>): SignalWeights {
  return {
    semanticCentrality: 0.16,
    headingRelevance: 0.12,
    keywordImportance: 0.10,
    entityDensity: 0.06,
    numericStats: 0.06,
    datesDeadlines: 0.04,
    pricesDiscounts: 0.02,
    claimsEvidence: 0.08,
    definitions: 0.05,
    conclusionsVerdicts: 0.09,
    instructionsSteps: 0.04,
    warningsNotices: 0.06,
    prosCons: 0.03,
    structuralSalience: 0.06,
    positionSignal: 0.03,
    ...overrides
  };
}

/**
 * Empirical weight profiles matching the reader targets identified in Phase 1 research.
 * Note that positionSignal remains deliberately small across all categories so lead
 * sentences never win solely by appearing first in a paragraph.
 */
export const CATEGORY_WEIGHT_PROFILES: Record<PageCategory, SignalWeights> = {
  general: buildProfile({}),
  news: buildProfile({
    semanticCentrality: 0.18,
    headingRelevance: 0.14,
    entityDensity: 0.12,
    numericStats: 0.11,
    datesDeadlines: 0.09,
    claimsEvidence: 0.13,
    conclusionsVerdicts: 0.08,
    warningsNotices: 0.05,
    positionSignal: 0.04
  }),
  blog: buildProfile({
    semanticCentrality: 0.19,
    headingRelevance: 0.13,
    claimsEvidence: 0.14,
    conclusionsVerdicts: 0.16,
    definitions: 0.07,
    prosCons: 0.07,
    warningsNotices: 0.06,
    positionSignal: 0.02
  }),
  education: buildProfile({
    definitions: 0.22,
    semanticCentrality: 0.17,
    headingRelevance: 0.13,
    conclusionsVerdicts: 0.12,
    claimsEvidence: 0.10,
    numericStats: 0.06,
    warningsNotices: 0.06,
    structuralSalience: 0.07,
    positionSignal: 0.02
  }),
  tutorial: buildProfile({
    instructionsSteps: 0.24,
    warningsNotices: 0.17,
    headingRelevance: 0.12,
    conclusionsVerdicts: 0.10,
    definitions: 0.08,
    semanticCentrality: 0.11,
    structuralSalience: 0.09,
    positionSignal: 0.01
  }),
  documentation: buildProfile({
    warningsNotices: 0.20,
    instructionsSteps: 0.20,
    definitions: 0.14,
    entityDensity: 0.11,
    headingRelevance: 0.11,
    semanticCentrality: 0.09,
    structuralSalience: 0.09,
    positionSignal: 0.01
  }),
  ecommerce: buildProfile({
    pricesDiscounts: 0.25,
    prosCons: 0.14,
    numericStats: 0.14,
    warningsNotices: 0.11,
    conclusionsVerdicts: 0.10,
    entityDensity: 0.08,
    structuralSalience: 0.08,
    semanticCentrality: 0.06,
    positionSignal: 0.01
  }),
  comparison: buildProfile({
    conclusionsVerdicts: 0.21,
    prosCons: 0.20,
    pricesDiscounts: 0.15,
    numericStats: 0.13,
    claimsEvidence: 0.10,
    headingRelevance: 0.08,
    structuralSalience: 0.07,
    positionSignal: 0.01
  }),
  wiki: buildProfile({
    definitions: 0.21,
    semanticCentrality: 0.18,
    datesDeadlines: 0.11,
    entityDensity: 0.12,
    numericStats: 0.10,
    headingRelevance: 0.10,
    claimsEvidence: 0.09,
    positionSignal: 0.03
  }),
  government: buildProfile({
    warningsNotices: 0.20,
    datesDeadlines: 0.18,
    instructionsSteps: 0.16,
    pricesDiscounts: 0.11,
    definitions: 0.09,
    headingRelevance: 0.09,
    semanticCentrality: 0.09,
    positionSignal: 0.01
  }),
  finance: buildProfile({
    numericStats: 0.20,
    pricesDiscounts: 0.20,
    warningsNotices: 0.18,
    datesDeadlines: 0.11,
    claimsEvidence: 0.10,
    conclusionsVerdicts: 0.08,
    semanticCentrality: 0.07,
    positionSignal: 0.01
  }),
  jobs: buildProfile({
    pricesDiscounts: 0.19,
    datesDeadlines: 0.16,
    instructionsSteps: 0.14,
    warningsNotices: 0.13,
    entityDensity: 0.12,
    numericStats: 0.10,
    headingRelevance: 0.08,
    structuralSalience: 0.06,
    positionSignal: 0.01
  }),
  forum: buildProfile({
    conclusionsVerdicts: 0.19,
    instructionsSteps: 0.16,
    warningsNotices: 0.14,
    claimsEvidence: 0.14,
    structuralSalience: 0.14,
    semanticCentrality: 0.11,
    prosCons: 0.07,
    positionSignal: 0.01
  }),
  social: buildProfile({
    claimsEvidence: 0.18,
    numericStats: 0.14,
    conclusionsVerdicts: 0.14,
    entityDensity: 0.13,
    datesDeadlines: 0.10,
    semanticCentrality: 0.14,
    warningsNotices: 0.09,
    positionSignal: 0.02
  }),
  recipe: buildProfile({
    instructionsSteps: 0.25,
    numericStats: 0.21,
    warningsNotices: 0.16,
    datesDeadlines: 0.12,
    structuralSalience: 0.11,
    headingRelevance: 0.07,
    semanticCentrality: 0.05,
    positionSignal: 0.01
  }),
  research: buildProfile({
    claimsEvidence: 0.21,
    conclusionsVerdicts: 0.19,
    numericStats: 0.16,
    definitions: 0.12,
    semanticCentrality: 0.13,
    headingRelevance: 0.08,
    warningsNotices: 0.06,
    positionSignal: 0.01
  }),
  reviews: buildProfile({
    conclusionsVerdicts: 0.22,
    prosCons: 0.21,
    pricesDiscounts: 0.13,
    numericStats: 0.12,
    warningsNotices: 0.11,
    claimsEvidence: 0.09,
    semanticCentrality: 0.07,
    positionSignal: 0.01
  })
};

export const STOPWORDS = new Set<string>([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'also', 'am', 'an', 'and', 'any',
  'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both',
  'but', 'by', 'can', 'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few',
  'for', 'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers',
  'herself', 'him', 'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its',
  'itself', 'just', 'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of',
  'off', 'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out', 'over',
  'own', 'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their',
  'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they', 'this', 'those',
  'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what',
  'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'will', 'with', 'would', 'you',
  'your', 'yours', 'yourself', 'yourselves', 'one', 'two', 'many', 'well', 'much', 'even',
  'still', 'get', 'make', 'like', 'use', 'using', 'used', 'via', 'per', 'etc'
]);
