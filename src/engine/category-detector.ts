/**
 * Multi-label website category classifier covering all 15 research-backed webpage archetypes.
 * Combines Schema.org JSON-LD types, OpenGraph tags, hostname/URL structures, DOM signatures,
 * and lexical content clues so hybrid pages (e.g., technical tutorial blog) receive blended profiles.
 */

import type {
  CategoryDetectionResult,
  CategoryScoreEntry,
  ContentBlock,
  PageCategory,
  PageMetadata
} from '../shared/types.ts';

const ALL_CATEGORIES: readonly PageCategory[] = [
  'news',
  'blog',
  'education',
  'tutorial',
  'documentation',
  'ecommerce',
  'comparison',
  'wiki',
  'government',
  'finance',
  'jobs',
  'forum',
  'social',
  'recipe',
  'research',
  'reviews'
];

/**
 * Adds confidence weight to a category score accumulator and logs human-readable signal provenance.
 * @param map - Score accumulator map
 * @param signals - Signal description collector
 * @param category - Target category
 * @param points - Positive weight increment
 * @param reason - Short human-readable diagnostic tag
 */
function addScore(
  map: Map<PageCategory, number>,
  signals: string[],
  category: PageCategory,
  points: number,
  reason: string
): void {
  map.set(category, (map.get(category) ?? 0) + points);
  signals.push(`${category}:${reason}`);
}

/**
 * Evaluates Schema.org, OpenGraph, URL, DOM structural counts, and lexical distributions
 * to produce a normalized multi-label category classification for the current webpage.
 * @param meta - Extracted PageMetadata
 * @param blocks - Extracted ContentBlocks
 * @returns Ranked CategoryDetectionResult with primary category and multi-label confidences
 */
export function detectPageCategory(
  meta: PageMetadata,
  blocks: ContentBlock[]
): CategoryDetectionResult {
  const scores = new Map<PageCategory, number>();
  for (const cat of ALL_CATEGORIES) scores.set(cat, 0);
  const matchedSignals: string[] = [];

  const schemaJoined = meta.schemaTypes.join(' ').toLowerCase();
  const urlJoined = `${meta.hostname}${meta.pathname}`.toLowerCase();
  const titleHead = `${meta.title} ${meta.h1} ${meta.description}`.toLowerCase();
  const sampleText = blocks
    .slice(0, 40)
    .map((b) => `${b.headingContext} ${b.text}`)
    .join(' ')
    .toLowerCase();

  // 1. Schema.org & OpenGraph signals (highest precision structural declarations).
  if (/newsarticle|reportagenewsarticle/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'news', 0.72, 'schema:NewsArticle');
  }
  if (/blogposting/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'blog', 0.65, 'schema:BlogPosting');
  }
  if (/techarticle|apireference|softwareapplication/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'documentation', 0.6, 'schema:TechArticle');
  }
  if (/howto/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'tutorial', 0.65, 'schema:HowTo');
  }
  if (/course|learningresource|educational/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'education', 0.65, 'schema:LearningResource');
  }
  if (/product|offer/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'ecommerce', 0.72, 'schema:Product');
  }
  if (/jobposting/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'jobs', 0.8, 'schema:JobPosting');
  }
  if (/recipe/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'recipe', 0.82, 'schema:Recipe');
  }
  if (/scholarlyarticle|medicalscholarlyarticle/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'research', 0.75, 'schema:ScholarlyArticle');
  }
  if (/discussionforumposting|qapage|question|answer/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'forum', 0.72, 'schema:ForumOrQA');
  }
  if (/socialmediaposting/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'social', 0.72, 'schema:SocialPost');
  }
  if (/review|aggregaterating/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'reviews', 0.6, 'schema:Review');
  }
  if (/governmentservice/.test(schemaJoined)) {
    addScore(scores, matchedSignals, 'government', 0.78, 'schema:GovernmentService');
  }
  if (meta.ogType === 'article') {
    addScore(scores, matchedSignals, 'news', 0.16, 'og:article');
    addScore(scores, matchedSignals, 'blog', 0.18, 'og:article');
  } else if (meta.ogType === 'product') {
    addScore(scores, matchedSignals, 'ecommerce', 0.45, 'og:product');
  }

  // 2. Hostname & URL heuristics.
  if (/(wikipedia|wikimedia|wiktionary|britannica|fandom)\.org|\/wiki\//.test(urlJoined)) {
    addScore(scores, matchedSignals, 'wiki', 0.68, 'url:wiki');
  }
  if (/\.gov(\.[a-z]{2})?(\/|$)|\.mil(\/|$)/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'government', 0.74, 'url:gov');
  }
  if (/\.edu(\.[a-z]{2})?(\/|$)|coursera|khanacademy|edx|ocw\./.test(urlJoined)) {
    addScore(scores, matchedSignals, 'education', 0.45, 'url:edu');
  }
  if (/arxiv\.org|scholar\.google|pubmed|ncbi\.nlm|sciencedirect|acm\.org|ieee\.org|springer|nature\.com\/articles/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'research', 0.56, 'url:academic');
  }
  if (/\/docs\/|\/documentation\/|\/api\/|\/reference\/|readthedocs|developer\.|devdocs/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'documentation', 0.52, 'url:docs');
  }
  if (/\/tutorial|\/guide|\/how-to|\/quickstart|\/getting-started/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'tutorial', 0.42, 'url:tutorial');
  }
  if (/\/blog\/|medium\.com|substack\.com|dev\.to|hashnode/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'blog', 0.44, 'url:blog');
  }
  if (/\/jobs\/|\/careers\/|\/job\/|greenhouse\.io|lever\.co|linkedin\.com\/jobs|indeed\.com/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'jobs', 0.52, 'url:jobs');
  }
  if (/\/dp\/|\/product\/|\/shop\/|\/store\/|amazon\.|ebay\.|bestbuy\.|walmart\./.test(urlJoined)) {
    addScore(scores, matchedSignals, 'ecommerce', 0.46, 'url:shop');
  }
  if (/reddit\.com|stackoverflow\.com|stackexchange\.com|news\.ycombinator\.com|discourse|\/forum|\/questions\//.test(urlJoined)) {
    addScore(scores, matchedSignals, 'forum', 0.56, 'url:forum');
  }
  if (/x\.com|twitter\.com|mastodon|bsky\.app|threads\.net|linkedin\.com\/feed/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'social', 0.56, 'url:social');
  }
  if (/\/recipe|allrecipes|seriouseats|bonappetit|foodnetwork/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'recipe', 0.48, 'url:recipe');
  }
  if (/\/news\/|reuters\.|apnews\.|bbc\.|nytimes\.|theguardian\.|bloomberg\./.test(urlJoined)) {
    addScore(scores, matchedSignals, 'news', 0.46, 'url:news');
  }
  if (/tripadvisor|yelp|booking\.com|wirecutter|rtings|\/reviews?\/|\/best-/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'reviews', 0.44, 'url:reviews');
  }
  if (/sec\.gov|investopedia|morningstar|nerdwallet|\/finance|\/investor|\/pricing|\/fees/.test(urlJoined)) {
    addScore(scores, matchedSignals, 'finance', 0.44, 'url:finance');
  }

  // 3. DOM structure signals.
  if (meta.citationMetaCount >= 2) {
    addScore(scores, matchedSignals, 'research', 0.52, 'meta:citation');
  }
  if (meta.preCodeCount >= 1) {
    addScore(scores, matchedSignals, 'documentation', 0.24, 'dom:code-blocks');
    addScore(scores, matchedSignals, 'tutorial', 0.22, 'dom:code-blocks');
  }
  if (meta.tableCount >= 1 && /\b(vs\.?|comparison|compare|spec|benchmark|winner)\b/i.test(`${titleHead} ${sampleText}`)) {
    addScore(scores, matchedSignals, 'comparison', 0.44, 'dom:comparison-table');
  }
  if (meta.feedContainerCount >= 1) {
    addScore(scores, matchedSignals, 'social', 0.36, 'dom:feed');
  }

  // 4. Lexical density & domain signal checks across title + body sample.
  const countMatches = (re: RegExp): number => (sampleText.match(re) ?? []).length;

  if (/\b(how to|step \d|tutorial|walkthrough|quickstart)\b/i.test(titleHead) || countMatches(/\b(step \d|prerequisite|first,|next,|finally,)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'tutorial', 0.34, 'lex:tutorial-steps');
  }
  if (countMatches(/\b(api|endpoint|parameter|argument|deprecated|sdk|npm|pip|cli|config|middleware|returns)\b/gi) >= 3) {
    addScore(scores, matchedSignals, 'documentation', 0.34, 'lex:docs-terms');
  }
  if (countMatches(/\b(add to cart|free shipping|in stock|warranty|returns|discount|save \d+%|\$\d+(\.\d{2})?)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'ecommerce', 0.35, 'lex:commerce');
  }
  if (/\b(vs\.?|versus|comparison|best .+ of 20\d\d|top \d+)\b/i.test(titleHead) || countMatches(/\b(winner|runner-up|pros|cons|compared to|trade-?off)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'comparison', 0.38, 'lex:comparison');
  }
  if (countMatches(/\b(pros|cons|verdict|rating|\d(\.\d)?\/5|out of 10|hotel|flight|itinerary|traveler)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'reviews', 0.36, 'lex:reviews');
  }
  if (countMatches(/\b(salary|compensation|qualifications|responsibilities|apply|remote|benefits|experience|years of)\b/gi) >= 3) {
    addScore(scores, matchedSignals, 'jobs', 0.38, 'lex:jobs');
  }
  if (countMatches(/\b(apr|apy|dividend|interest rate|annual fee|disclosure|expense ratio|ebitda|revenue|quarter|guidance|fiduciary|risk)\b/gi) >= 3) {
    addScore(scores, matchedSignals, 'finance', 0.44, 'lex:finance');
  }
  if (countMatches(/\b(abstract|methodology|hypothesis|et al\.|p\s*[<≤=]\s*0\.\d|dataset|statistically significant|conclusion)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'research', 0.42, 'lex:research');
  }
  if (countMatches(/\b(is defined as|refers to|chapter|lesson|quiz|theorem|formula|concept|learning objective)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'education', 0.35, 'lex:education');
  }
  if (countMatches(/\b(eligibility|eligible|deadline|statute|regulation|agency|department of|public notice|application fee)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'government', 0.36, 'lex:government');
  }
  if (countMatches(/\b(prep time|cook time|servings|ingredients|preheat|tablespoon|teaspoon|simmer|bake at)\b/gi) >= 3) {
    addScore(scores, matchedSignals, 'recipe', 0.48, 'lex:recipe');
  }
  if (countMatches(/\b(accepted answer|upvotes?|reputation|op\b|reply|thread|edited \d+)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'forum', 0.32, 'lex:forum');
  }
  if (countMatches(/\b(reported|officials said|according to|spokesperson|announced today|statement|press release)\b/gi) >= 2) {
    addScore(scores, matchedSignals, 'news', 0.3, 'lex:news');
  }

  // Sort positive categories and normalize confidences relative to strongest evidence.
  const ranked: CategoryScoreEntry[] = [];
  for (const [category, raw] of scores.entries()) {
    if (raw > 0.08) {
      ranked.push({ category, confidence: Number(raw.toFixed(3)) });
    }
  }
  ranked.sort((a, b) => b.confidence - a.confidence);

  if (ranked.length === 0) {
    return {
      primary: 'general',
      scores: [{ category: 'general', confidence: 1 }],
      matchedSignals: ['default:general']
    };
  }

  const maxRaw = Math.max(0.65, ranked[0].confidence);
  const normalized: CategoryScoreEntry[] = ranked.slice(0, 4).map((entry) => ({
    category: entry.category,
    confidence: Number(Math.min(1, entry.confidence / maxRaw).toFixed(3))
  }));

  return {
    primary: normalized[0].category,
    scores: normalized,
    matchedSignals: matchedSignals.slice(0, 12)
  };
}
