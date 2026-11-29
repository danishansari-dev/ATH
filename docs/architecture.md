# ATH Chrome Extension — Phase 2 Architecture & Scoring Methodology

## 1. System Overview

**ATH (Adaptive Text Highlighter)** is a privacy-first, offline-capable Chrome Manifest V3 extension that analyzes any webpage locally in the browser, classifies its content archetype(s), scores candidate sentences/clauses using a 15-signal hybrid engine, and renders contrast-safe highlights without mutating the host page DOM.

```
┌───────────────────────────────────────────────────────────────────────────┐
│ Chrome Manifest V3 Extension                                              │
│                                                                           │
│  ┌──────────────────────┐        chrome.runtime / storage.local           │
│  │ Background Service   │◄───────────────────────────────────────────────┐│
│  │ Worker               │  • Context menu ("Mark missed highlight")      ││
│  │ (service-worker.ts)  │  • webNavigation SPA route change relay        ││
│  └──────────┬───────────┘  • Tab badge state (category / highlight count)││
│             │                                                            ││
│             ▼                                                            ││
│  ┌──────────────────────────────────────────────────────────────────────┐││
│  │ Content Runtime (content-script.ts)                                  │││
│  │                                                                      │││
│  │  1. Scheduler & Lifecycle (scheduler.ts / observer-manager.ts)       │││
│  │     ├─ Viewport-first batching + requestIdleCallback (<=6ms slices)  │││
│  │     ├─ Incremental MutationObserver (WeakSet + LRU fingerprint)      │││
│  │     └─ SPA detector (Navigation API + webNavigation + popstate)      │││
│  │                                                                      │││
│  │  2. DOM Extractor (dom-extractor.ts)                                 │││
│  │     ├─ Metadata + JSON-LD + OpenGraph reader                         │││
│  │     ├─ TreeWalker w/ early boilerplate pruning & visibility check    │││
│  │     ├─ Readability-style main-region vs structured-block scoring     │││
│  │     └─ Exact TextRunMap -> (TextNode, offset) reverse index          │││
│  │                                                                      │││
│  │  3. Multi-Label Category Detector (category-detector.ts)             │││
│  │     └─ 15 categories + general -> blended confidence vector          │││
│  │                                                                      │││
│  │  4. Segmenter & Multi-Signal Scorer (segmenter.ts, scorer.ts)        │││
│  │     ├─ Intl.Segmenter + clause refinement for long compound lines    │││
│  │     ├─ 15 local NLP/structural/entity signals + category weights     │││
│  │     ├─ Local feedback learning bias (clamped 0.65..1.50)             │││
│  │     └─ MMR redundancy suppression + anti-paragraph-flood guard       │││
│  │                                                                      │││
│  │  5. Zero-Mutation Highlighter & Shadow Feedback UI                   │││
│  │     ├─ CSS.highlights (4 luminance-aware registries) + mark fallback │││
│  │     └─ Closed Shadow DOM hover/click feedback pill                   │││
│  └──────────────────────────────────────────────────────────────────────┘││
│             ▲                                                            ││
│             │ chrome.tabs.sendMessage / chrome.storage.local             ││
│  ┌──────────┴───────────┐   ┌──────────────────────────────────────────┐ ││
│  │ Popup UI             │   │ Options / Settings Page                  │ ││
│  │ (popup.html / .ts)   │   │ (options.html / .ts)                     │ ││
│  └──────────────────────┘   └──────────────────────────────────────────┘ ││
└───────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Directory & Module Structure

```
ATH/
├── docs/
│   ├── research.md             # Phase 1 UX, content & technical research
│   ├── architecture.md         # This specification
│   └── known-limitations.md    # Documented edge cases & constraints
├── src/
│   ├── manifest.json           # Chrome MV3 manifest
│   ├── icons/                  # Generated crisp vector-derived PNG icons (16/32/48/128)
│   ├── shared/
│   │   ├── types.ts            # Shared interfaces, categories, messages, telemetry
│   │   ├── constants.ts        # Category profiles, stopwords, defaults, color palettes
│   │   ├── url-matcher.ts      # Host pause & wildcard/glob exclusion matching
│   │   └── storage.ts          # chrome.storage.local abstraction + learning profile updates
│   ├── engine/
│   │   ├── dom-extractor.ts    # TreeWalker extraction, boilerplate pruning, TextRunMap
│   │   ├── category-detector.ts# Multi-label classifier for all 15+ website categories
│   │   ├── segmenter.ts        # Sentence & coherent-clause segmentation + offsets
│   │   ├── signals.ts          # Individual signal extractors (entities, stats, cues, etc.)
│   │   ├── scorer.ts           # TF-IDF/BM25 centrality + category fusion + MMR selection
│   │   ├── highlighter.ts      # CSS.highlights zero-mutation renderer + fallback
│   │   └── pipeline.ts         # Orchestrates extract -> classify -> score -> select
│   ├── content/
│   │   ├── content-script.ts   # MV3 entry point, message handler, lifecycle coordinator
│   │   ├── observer-manager.ts # Debounced incremental MutationObserver + SPA hooks
│   │   ├── scheduler.ts        # requestIdleCallback chunked runner & perf telemetry
│   │   ├── feedback-ui.ts      # Closed Shadow DOM hover pill & missed-text feedback
│   │   └── highlighter.css     # Base shadow-safe styles (dynamic ::highlight injected)
│   ├── background/
│   │   └── service-worker.ts   # SPA navigation relay, contextMenu, badge state
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.css
│   │   └── popup.ts            # Quick controls, reading modes, category & perf metrics
│   └── options/
│       ├── options.html
│       ├── options.css
│       └── options.ts          # Exclusion list, personalization stats, reset/export
├── scripts/
│   ├── build.mjs               # esbuild bundler + asset/manifest copy to dist/
│   └── generate-icons.mjs      # Deterministic PNG icon generator
├── tests/
│   ├── fixtures/               # Representative HTML fixtures across all categories + SPA/long
│   ├── unit/                   # Node test runner unit & integration tests (jsdom + engine)
│   └── e2e/                    # Playwright Chromium tests loading real unpacked dist/
├── dist/                       # Built unpacked Chrome Extension (loadable directly in Chrome)
├── package.json
├── tsconfig.json
├── README.md
└── INSTALL.md
```

---

## 3. Importance Scoring Methodology (Mathematical Specification)

Let a page produce a set of candidate segments $S = \{s_1, s_2, \dots, s_N\}$ extracted from eligible content blocks $B$.

### 3.1 Document Lexical Model (BM25 / TF-IDF Centroid)

1. Tokenize non-stopword normalized terms across all blocks in $B$ (lowercased, punctuation stripped, lightweight suffix stem normalization for English plurals/verb endings).
2. Compute document frequency $df(t)$ across blocks and smoothed inverse block frequency:
   $$\text{idf}(t) = \ln\left(1 + \frac{|B| - df(t) + 0.5}{df(t) + 0.5}\right)$$
3. Construct normalized document centroid vector $C$ weighted by $\text{tf}_{doc}(t) \cdot \text{idf}(t)$ with title/H1 tokens given $2.2\times$ prior weight.
4. For each segment $s$, compute cosine similarity $\text{sim}(s, C) \in [0, 1]$ and heading similarity $\text{sim}(s, H_s) \in [0, 1]$ where $H_s$ is the nearest governing `<h1>`–`<h3>` heading chain.

### 3.2 The 15 Feature Signals $f_1(s) \dots f_{15}(s) \in [0, 1]$

| Signal Key | Definition |
| :--- | :--- |
| `semanticCentrality` | Cosine similarity to document centroid $C$ adjusted for healthy length band (optimal 9–32 words; soft penalty for <5 or >55 words). |
| `headingRelevance` | Token overlap / cosine similarity with page `<title>`, `<h1>`, and governing section heading `<h2>`/`<h3>`. |
| `keywordImportance` | Mean top-$k$ TF-IDF salience of non-stopword terms + cross-section repetition bonus (terms recurring in $\ge 3$ distinct blocks). |
| `entityDensity` | Density of multi-word proper nouns, technical acronyms (`[A-Z]{2,6}`), branded product tokens, and API/code identifiers. |
| `numericStats` | Presence and salience of quantitative figures: percentages, multipliers (`3x`), $p$-values, measurements, ratings (`4.8/5`), sample sizes. |
| `datesDeadlines` | Explicit dates, time windows, durations, and deadline phrases (`by [date]`, `deadline`, `expires`, `within N days`, `effective`). |
| `pricesDiscounts` | Currency values (`$`, `€`, `£`, `USD`, `EUR`), discounts (`25% off`, `save $`), fees, APR, shipping/return costs. |
| `claimsEvidence` | Causal/empirical/evidentiary discourse markers (`shows that`, `demonstrated`, `according to`, `results reveal`, `leads to`, `confirmed`). |
| `definitions` | Definitional constructions (`is defined as`, `refers to`, `means that`, `is a [noun phrase] that`, `<dt>/<dd>` pair). |
| `conclusionsVerdicts` | Summary/verdict/conclusion markers (`in conclusion`, `overall`, `bottom line`, `our verdict`, `key takeaway`, `we recommend`) and placement in summary/conclusion sections. |
| `instructionsSteps` | Imperative action statements, numbered steps, prerequisite phrases, CLI/code parameters, cooking/setup actions. |
| `warningsNotices` | Risk, caveat, prohibition, deprecation, and critical notices (`warning`, `caution`, `important`, `do not`, `must`, `required`, `breaking`, `side effect`). |
| `prosCons` | Comparative tradeoffs, advantages, disadvantages (`pros`, `cons`, `however`, `tradeoff`, `drawback`, `limitation`, `advantage`). |
| `structuralSalience` | Container credibility: main-region membership, semantic callouts/admonitions, blockquotes, key-spec lists, accepted forum answers, minus link-density penalty. |
| `positionSignal` | Subtle positional nuance: boost for `Abstract`/`Summary`/`TL;DR`/`Conclusion`/`Verdict` headings + minor lead prior ($\le 0.35$ raw; small category weight) so lead sentences never win without content value. |

### 3.3 Blended Category Weighting & Personalization

For detected category distribution $\{(c_k, w_k)\}$ where $\sum w_k = 1$:
$$W_{\text{category}} = \sum_{k} w_k \cdot P_{c_k}$$
where $P_{c_k} \in \mathbb{R}^{15}$ is the category's normalized signal weight profile.

User local feedback adjusts each signal multiplier $\alpha_i \in [0.65, 1.50]$ (initialized at $1.0$):
$$\text{rawScore}(s) = \frac{\sum_{i=1}^{15} \left(W_{\text{category}, i} \cdot \alpha_i \cdot f_i(s)\right)}{\sum_{i=1}^{15} \left(W_{\text{category}, i} \cdot \alpha_i\right)} + \text{userKeywordBias}(s)$$

where $\text{userKeywordBias}(s) \in [-0.12, +0.15]$ reflects tokens positively reinforced or downweighted by the user in previous local feedback.

### 3.4 Mode Budgets, Diversity Selection (MMR), & Guardrails

| Reading Mode | Target Ratio | Max Highlights / Pass | Min Score Floor | Max Consecutive in Block |
| :--- | :--- | :--- | :--- | :--- |
| `minimal` | 7% | 16 | 0.42 | 1 |
| `balanced` | 15% | 34 | 0.33 | 2 |
| `detailed` | 24% | 60 | 0.25 | 2 |

**Greedy Diversity Selection (MMR):**
At each iteration, select candidate $s^*$ maximizing:
$$\text{MMR}(s) = 0.78 \cdot \text{score}(s) - 0.22 \cdot \max_{u \in \text{Selected}} \text{Jaccard}(s, u)$$
Skip $s$ if $\text{Jaccard}(s, u) > 0.58$ (duplicate/near-duplicate suppression) or if the containing block would exceed the anti-paragraph-flood limit ($\le 45\%$ of sentences in blocks with $\ge 3$ sentences).

**Clause Refinement:**
If a selected sentence exceeds 36 words and contains an internal rhetorical clause boundary (`;`, ` — `, `: `, `, which `, ` because `, ` however `), split into clauses and pick the single highest-scoring coherent clause ($\ge 5$ words) so highlights remain scannable instead of painting entire multi-line blocks.

---

## 4. Chrome Manifest V3 & Security Compliance

- **Manifest Version:** `3`
- **Permissions:** `storage`, `activeTab`, `webNavigation`, `contextMenus`
- **Host Permissions:** `http://*/*`, `https://*/*` (required for automatic analysis upon opening any webpage; restricted pages like `chrome://`, `chrome-extension://`, `about:` are naturally excluded)
- **CSP Compliance:** Zero `eval`, zero `new Function`, zero inline `<script>` tags, zero external network requests.
- **Privacy Guarantee:** All extraction, classification, scoring, and personalization occur 100% locally inside the user's browser. No webpage content, URLs, or browsing history ever leave the device.
