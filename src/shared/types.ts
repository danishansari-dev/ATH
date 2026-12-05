/**
 * Core shared type definitions across the ATH Chrome Extension engine,
 * content scripts, background service worker, popup, and options interfaces.
 */

export type PageCategory =
  | 'news'
  | 'blog'
  | 'education'
  | 'tutorial'
  | 'documentation'
  | 'ecommerce'
  | 'comparison'
  | 'wiki'
  | 'government'
  | 'finance'
  | 'jobs'
  | 'forum'
  | 'social'
  | 'recipe'
  | 'research'
  | 'reviews'
  | 'general';

export type ReadingMode = 'minimal' | 'balanced' | 'detailed';
export type HighlightIntensity = 'subtle' | 'standard' | 'vivid';
export type HighlightColor = 'amber' | 'mint' | 'sky' | 'rose' | 'violet';

export type SignalKey =
  | 'semanticCentrality'
  | 'headingRelevance'
  | 'keywordImportance'
  | 'entityDensity'
  | 'numericStats'
  | 'datesDeadlines'
  | 'pricesDiscounts'
  | 'claimsEvidence'
  | 'definitions'
  | 'conclusionsVerdicts'
  | 'instructionsSteps'
  | 'warningsNotices'
  | 'prosCons'
  | 'structuralSalience'
  | 'positionSignal';

export type SignalScores = Record<SignalKey, number>;
export type SignalWeights = Record<SignalKey, number>;

export interface CategoryScoreEntry {
  category: PageCategory;
  confidence: number;
}

export interface CategoryDetectionResult {
  primary: PageCategory;
  scores: CategoryScoreEntry[];
  matchedSignals: string[];
}

export interface TextRunSpan {
  node: Text;
  startOffset: number;
  endOffset: number;
  textStart: number;
  textEnd: number;
  insideLink: boolean;
}

export type BlockRole =
  | 'heading'
  | 'paragraph'
  | 'listItem'
  | 'blockquote'
  | 'callout'
  | 'tableRow'
  | 'definition'
  | 'productCard'
  | 'forumPost'
  | 'caption';

export interface ContentBlock {
  id: string;
  element: Element;
  role: BlockRole;
  tagName: string;
  text: string;
  runs: TextRunSpan[];
  headingContext: string;
  headingLevel: number;
  inMainContent: boolean;
  linkDensity: number;
  isAboveFold: boolean;
  surfaceTheme: 'light' | 'dark';
  semanticHints: string[];
  blockIndex: number;
  totalBlocks: number;
  fingerprint: string;
}

export interface PageMetadata {
  url: string;
  hostname: string;
  pathname: string;
  title: string;
  h1: string;
  description: string;
  ogType: string;
  siteName: string;
  schemaTypes: string[];
  citationMetaCount: number;
  preCodeCount: number;
  tableCount: number;
  feedContainerCount: number;
}

export interface CandidateSegment {
  id: string;
  blockId: string;
  block: ContentBlock;
  text: string;
  startChar: number;
  endChar: number;
  sentenceIndexInBlock: number;
  totalSentencesInBlock: number;
  wordCount: number;
}

export interface ScoredHighlight {
  id: string;
  segment: CandidateSegment;
  score: number;
  tier: 'primary' | 'supporting';
  signals: SignalScores;
  reasons: string[];
  highlightStartChar: number;
  highlightEndChar: number;
  highlightedText: string;
  surfaceTheme: 'light' | 'dark';
}

export interface PerformanceMetrics {
  initialProcessingMs: number;
  domTraversalMs: number;
  classificationMs: number;
  scoringMs: number;
  renderMs: number;
  processedNodes: number;
  extractedBlocks: number;
  candidateSentences: number;
  highlightedCount: number;
  usedHeapMB: number | null;
  lastUpdatedAt: number;
}

export interface LearningProfile {
  signalMultipliers: SignalWeights;
  categorySignalMultipliers: Partial<Record<PageCategory, Partial<SignalWeights>>>;
  boostedTerms: Record<string, number>;
  suppressedTerms: Record<string, number>;
  stats: {
    usefulCount: number;
    irrelevantCount: number;
    missedCount: number;
  };
}

export interface ExtensionSettings {
  enabled: boolean;
  readingMode: ReadingMode;
  intensity: HighlightIntensity;
  color: HighlightColor;
  pausedHosts: string[];
  excludedPatterns: string[];
  showFeedbackControls: boolean;
  learningProfile: LearningProfile;
}

export interface PageStatusSnapshot {
  url: string;
  hostname: string;
  isPausedOnSite: boolean;
  isExcludedSite: boolean;
  enabled: boolean;
  categoryResult: CategoryDetectionResult;
  highlightCount: number;
  topReasons: string[];
  metrics: PerformanceMetrics;
}

export type FeedbackKind = 'useful' | 'irrelevant' | 'missed';

export interface FeedbackSubmission {
  kind: FeedbackKind;
  category: PageCategory;
  text: string;
  signals?: SignalScores;
}

export type RuntimeMessage =
  | { type: 'ATH_GET_STATUS' }
  | { type: 'ATH_REANALYZE' }
  | { type: 'ATH_CLEAR_HIGHLIGHTS' }
  | { type: 'ATH_SETTINGS_UPDATED'; settings: ExtensionSettings }
  | { type: 'ATH_SPA_NAVIGATED'; url: string }
  | { type: 'ATH_ENSURE_HIGHLIGHTED' }
  | { type: 'ATH_MARK_MISSED_SELECTION'; selectionText?: string }
  | { type: 'ATH_UPDATE_BADGE'; count: number; paused: boolean; excluded: boolean };
