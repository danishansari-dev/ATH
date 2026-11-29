# ATH Intelligent Web Highlighter — Phase 1 Research Document

> **Purpose:** Establish empirical UX, cognitive science, content-classification, and browser-engineering foundations before designing or writing any extension code.

---

## Part A: Human Reading Behavior & Cognitive Science

### 1. Eye-Tracking & Digital Scanning Patterns (NN/g Research)

Decades of eye-tracking studies by the **Nielsen Norman Group (NN/g)** (Pernice & Nielsen, 2006; Moran, 2020) demonstrate that users rarely read web pages sequentially word-for-word. Instead, driven by *information foraging* efficiency, readers dynamically switch between four core gaze patterns depending on layout structure and intent:

| Pattern | Gaze Behavior | When It Occurs | Design Implication for ATH |
| :--- | :--- | :--- | :--- |
| **F-Shaped** | Two horizontal sweeps across upper content followed by vertical scanning down the left margin. | Dense walls of prose lacking visual anchors or clear subheadings. | **Do not** blindly highlight paragraph lead sentences — that reinforces F-pattern tunnel vision and misses buried facts, conditions, caveats, and conclusions. |
| **Layer-Cake** | Eyes jump horizontally across headings/subheadings ("frosting"), skipping body prose unless a heading triggers interest. | Well-structured documents with strong `<h1>`–`<h3>` hierarchy (docs, Wikipedia, guides). | Treat headings as structural context, not highlight targets. Highlight the highest-value sentence/claim *inside* each section so scanners get immediate payoff under headings. |
| **Spotted** | Rapid skipping across text blocks to anchor on visually distinct tokens (digits, percentages, prices, dates, links, bold terms). | Task-driven lookup: e-commerce, finance, job posts, specs, recipes, deadlines. | Boost entities with high visual/task utility (prices, deadlines, metrics, parameters, warnings, verdicts) even when embedded mid-paragraph. |
| **Commitment** | Linear, left-to-right sequential reading of nearly every word. | High motivation, narrative articles, study material, tutorials. | Keep highlight density strictly restrained (10–18% max in Balanced mode) so highlights act as gentle cognitive anchors rather than interrupting reading flow. |

**Special Dynamic Pattern — Mobile & Feed "Marking":**  
On narrow viewports and continuous feeds (social media, forums, news streams), NN/g observes compressed horizontal scanning coupled with vertical thumb/wheel scrolling where eyes remain anchored near a focal band while items scroll past. Highlights in feeds and multi-card layouts must surface high-signal claims/verdicts cleanly per item without cluttering metadata chrome.

### 2. Cognitive Load, Signaling Principle, and the Over-Highlighting Trap

Two complementary frameworks govern whether automated highlighting actually improves comprehension:

1. **Cognitive Load Theory (Sweller, 1988, 2011):** Working memory is tightly bounded. Unstructured or verbose web pages impose high **extraneous cognitive load** (mental effort spent visually hunting for relevant information). Effective visual cues reduce extraneous load and free capacity for **germane load** (integrating key ideas into mental schemas).
2. **Signaling / Cueing Principle (Mayer, Cognitive Theory of Multimedia Learning; Mautone & Mayer, 2001):** Eye-tracking studies show that well-placed visual cues reduce *time to first fixation* on target concepts, lower unnecessary *regressions* (backward re-reading), and decrease off-target fixations.
3. **Why Naive Highlighting Fails (Fowler & Barker, 1974; Dunlosky et al., 2013; Yue et al., 2015):**
   - **The Over-Highlighting Trap:** When >25–30% of text is highlighted, the signaling effect collapses into visual noise, increasing saccade dispersion and extraneous load.
   - **Illusion of Competence:** Highlighting generic or purely surface-level lead sentences creates false familiarity without structural understanding.
   - **Novice vs. Expert Trade-off:** Structured highlights help unfamiliar readers rapidly build a mental scaffold when highlights capture *claims, definitions, causal conclusions, exceptions/warnings, and concrete data* — not filler prose.

**Quantitative Guardrails Derived from Research:**
- **Minimal Mode:** Top ~6–8% of candidate sentences (hard cap per page & per section) — strict high-precision signals only (primary verdict, core definition, deadline/price, critical warning).
- **Balanced Mode (Default):** Top ~12–16% of candidate sentences — main takeaways + key supporting evidence/numbers.
- **Detailed Mode:** Top ~22–26% of candidate sentences — broader contextual explanations, examples, and secondary caveats.
- **Anti-Cluster Rule:** Never highlight an entire multi-sentence paragraph consecutively (cap consecutive highlighted sentences per block and enforce diversity via redundancy suppression).
- **Phrase-to-Sentence Precision:** Prefer complete meaningful sentences or coherent clauses (never isolated single words lacking context, and avoid wrapping 100+ word run-on blocks in full when a crisp core clause/sentence exists).

---

## Part B: Website Category Content Analysis (15 Categories)

Webpages cannot be scored with a single article-centric heuristic. A price/return policy matters on an e-commerce page; a salary/deadline matters on a job listing; a warning/API parameter matters in documentation. Furthermore, **pages are frequently multi-category** (e.g., a technical blog tutorial = `BLOG` + `TUTORIAL` + `DOCUMENTATION`; a product review blog = `REVIEWS` + `BLOG` + `E_COMMERCE`). Therefore, ATH models page category as a **weighted multi-label vector** rather than a single mutually exclusive enum.

| # | Category | Dominant Reading Pattern | High-Value Reader Targets | Structural & Semantic Detection Signals | What to Suppress |
| :- | :--- | :--- | :--- | :--- | :--- |
| 1 | **News** | F-Shape + Layer-Cake | Main event (who/what/where/when), verified figures/stats, official quotes, key developments, timelines. | `og:type=article`, `NewsArticle` JSON-LD, datelines, bylines, `<time>`, newsroom URL/class patterns. | Newsletter signups, "Read more", cookie bars, related headlines, author bios. |
| 2 | **Blog Articles** | Layer-Cake + Commitment | Core thesis, key insights/lessons, contrarian claims, concrete examples, conclusions. | `BlogPosting` JSON-LD, `<article>`, reading-time tags, medium/substack/personal post cues. | Share widgets, bio blurbs, comment prompts, subscribe CTAs. |
| 3 | **Educational** | Commitment + Layer-Cake | Formal definitions ("is defined as", "refers to"), core concepts, formulas/rules, worked examples, summary takeaways. | `Course`/`LearningResource`, `.edu`, syllabus/glossary/module cues, `<dl>/<dt>/<dd>`, callout boxes. | Sidebar TOC links, breadcrumb trails, pagination controls. |
| 4 | **Documentation & Tutorials** | Layer-Cake + Spotted | Prerequisites, numbered/imperative steps, CLI commands/API names, parameter constraints, warnings/cautions (`NOTE`, `WARNING`, `DEPRECATED`), expected outcomes. | Code blocks (`<pre><code>`), `<kbd>`, docs URLs (`/docs`, `/api`, `/guide`, `/tutorial`), admonitions, `HowTo` schema. | Nav sidebars, version pickers, edit-on-GitHub links, copy-code button text. |
| 5 | **E-Commerce Product** | Spotted | Product title, price, discount/savings, core specs/dimensions, key differentiators, stock/delivery/return terms, warranty. | `Product`/`Offer` JSON-LD, currency + "Add to Cart" / "Buy Now" buttons, price/SKU selectors, spec tables. | Upsell carousels, shipping calculator inputs, cookie popups, footer links. |
| 6 | **Product Comparison** | Spotted + Layer-Cake | Winner/verdict per category, key spec deltas, price-to-value takeaways, pros/cons tradeoffs. | Comparison `<table>`, "vs", "comparison", "best X for Y", rating badges, pros/cons lists. | Affiliate disclaimers, repetitive spec cell labels, ad banners. |
| 7 | **Wikipedia & Knowledge** | Layer-Cake + Spotted | Opening summary definition, key historical dates/milestones, primary causes/significance, quantitative facts, disambiguation/key infobox metrics. | MediaWiki DOM (`#mw-content-text`, `.infobox`), `<cite>` footnotes, encyclopedic definition syntax. | `[edit]` links, `[1][2]` citation brackets, navboxes, external-link lists, TOC chrome. |
| 8 | **Government** | Spotted + F-Shape | Eligibility rules, mandatory deadlines, required documents, official fees/penalties, legal notices, action steps. | `.gov` / `.gov.*` domains, `GovernmentService` schema, official notice banners, eligibility/form guidance prose. | Accessibility skip-links, agency directory menus, FOIA/footer boilerplate. |
| 9 | **Financial & Business** | Spotted + Layer-Cake | Revenue/growth/yield figures, fee schedules, APR/risk disclosures, quarterly guidance, material conditions/fine print. | Financial symbols (`$`, `%`, `bps`, `APR`, `YoY`, `Q1-Q4`, `EBITDA`), SEC/investor/pricing/terms cues, risk disclosures. | Stock ticker chrome, legal cookie footers, chart axis labels. |
| 10 | **Job Listings & Careers** | Spotted | Role title, compensation/salary range, required vs. preferred skills, years of experience, location/remote policy, visa/eligibility, application deadline. | `JobPosting` JSON-LD, `/jobs` `/careers` URLs, salary/compensation/qualifications/responsibilities sections. | Equal-opportunity boilerplate, generic company "About Us" fluff, apply-button labels. |
| 11 | **Forums & Discussions** | Feed / Spotted | Original question/problem statement, accepted/top-voted solution, consensus claims, reproducible fixes, warnings ("watch out for"). | `DiscussionForumPosting`/`QAPage`, vote/score counters, OP/accepted-answer markers, nested comment threads. | Timestamps, "Reply/Share/Report" action links, collapsed noise, user flair. |
| 12 | **Social Media** | Feed / Marking | Core announcement/claim, concrete data/links shared, primary takeaway in long posts/threads. | `[role="feed"]`, `<article>` stream cards, short post containers, engagement bars. | Repost/like counts, handle chrome, "Show more" UI buttons, promoted ads. |
| 13 | **Recipes** | Spotted | Prep/cook time, yield/servings, critical ingredient quantities/substitutions, temperature/timing steps, food-safety/doneness cues. | `Recipe` JSON-LD, `prepTime`/`cookTime`, ingredient lists, numbered instruction steps. | Long pre-recipe personal anecdotes/SEO backstory (suppress narrative fluff above jump-to-recipe!). |
| 14 | **Research Papers** | Layer-Cake + Commitment | Abstract objective, hypothesis/methodology, quantitative results (`p <`, accuracy, sample size), key findings, limitations, conclusions. | `ScholarlyArticle` / `citation_*` meta tags, Abstract/Introduction/Methods/Results/Discussion/Conclusion headings. | Author affiliations, DOI/funding boilerplate, reference bibliography entries. |
| 15 | **Travel & Reviews** | Spotted + Layer-Cake | Overall verdict/rating, standout pros & cons, hidden fees/gotchas, location/timing tips, verified traveler caveats. | `Review`/`AggregateRating` JSON-LD, star ratings, pros/cons blocks, "verdict" sections. | Booking widget chrome, date pickers, repetitive review metadata ("Verified stay"). |

---

## Part C: Technical Research & Architectural Decisions

### 1. DOM Text Extraction & Main Content Detection

**Mozilla Readability Principles:**
- **Unlikely-candidate filtering:** Prunes boilerplate containers matching `nav`, `footer`, `sidebar`, `comment`, `cookie`, `newsletter`, `ad`, `promo`, `modal`, `menu`, `social`, `breadcrumb`, unless rescued by an explicit content-positive class/id (`article`, `main`, `content`, `post`, `entry`).
- **Link-density gating:** Nodes with `linkTextLength / totalTextLength > 0.35` are typically navigation/link farms and are rejected (unless structurally part of inline-rich Wikipedia prose where citations/wikilinks raise density slightly — hence category-aware link-density thresholds!).
- **Ancestor score bubbling:** Prose density (length, sentence punctuation, comma count) bubbles upward (`1`, `1/2`, `1/3`) to find the primary content root.

**Why Readability Alone Is Insufficient (and How ATH Extends It):**
- Readability targets *single-article extraction*. On **E-commerce product pages**, **Job portals**, **Forums**, **Social feeds**, **Comparison tables**, and **Documentation** with side-by-side panels, critical facts live in structured blocks (`<dl>`, `<table>`, `.price`, `[itemprop]`, admonition callouts, individual forum answers) rather than one `<article>`.
- **ATH Solution:** Use a **two-stage Category-Aware Block Extractor**:
  1. Walk visible DOM subtrees efficiently via `document.createTreeWalker` (`SHOW_ELEMENT | SHOW_TEXT`) with `FILTER_REJECT` skipping `<script>`, `<style>`, `<noscript>`, `<svg>`, `<template>`, `aria-hidden="true"`, hidden elements (`hidden`, `display:none`, `visibility:hidden`), and boilerplate regions (`<nav>`, `<footer>`, cookie/modal dialogs, extension's own UI host).
  2. Preserve structural landmarks (`<main>`, `<article>`, `[role="main"]`, headings `<h1>`–`<h6>`, list items `<li>`, table rows `<tr>`, definition pairs, callouts, `<blockquote >`) and assign **container salience weights** so main-region content dominates sidebars/related-article widgets without erasing structured product/job/forum blocks.

### 2. Local-First Hybrid Importance Scoring (Zero External APIs)

To ensure **privacy, offline capability, and sub-50ms analysis**, ATH avoids cloud LLM dependencies and computes sentence/phrase importance locally using a multi-signal ensemble:

1. **Statistical Lexical Salience (BM25/TF-IDF + Document Centroid):**
   - Tokenizes document words (with lightweight stopword removal and suffix normalization), computes smoothed term weights, and scores each sentence's cosine similarity to the document centroid + page title + active section heading.
2. **Structural & Position Signals (Without First-Sentence Bias):**
   - Heading hierarchy proximity (linking each block to its governing `<h1>`–`<h3>`).
   - Semantic container boosts (admonitions/callouts, blockquotes, summary/abstract/conclusion sections, key-takeaway lists).
   - Weak paragraph-position prior ONLY (small tie-breaker, never sufficient alone to win over mid/late-paragraph claims, warnings, or data).
3. **Named Entities, Numerical Facts & Actionable Cues:**
   - Currencies & discounts (`$49.99`, `20% off`, `free returns`), percentages & statistics (`94.2%`, `3.5x`, `p < 0.01`), dates/deadlines (`by May 15`, `within 30 days`), technical symbols (`--flag`, `npm install`, `HTTP 429`, `OAuth 2.0`), proper-noun entity chains.
4. **Rhetorical & Discourse Cue Classifier:**
   - **Definitions:** `"is defined as"`, `"refers to"`, `"means that"`, `"in other words"`.
   - **Conclusions & Verdicts:** `"in conclusion"`, `"the key takeaway"`, `"bottom line"`, `"overall"`, `"results show"`, `"we recommend"`.
   - **Warnings & Critical Notices:** `"warning"`, `"caution"`, `"important"`, `"do not"`, `"required"`, `"deprecated"`, `"must"`, `"breaking change"`.
   - **Steps & Prerequisites:** Imperative action clauses, `"before you begin"`, `"step 1"`, `"prerequisite"`.
   - **Pros/Cons & Risks:** `"advantage"`, `"drawback"`, `"however"`, `"risk"`, `"limitation"`, `"fee"`, `"penalty"`.
5. **Category-Weighted Signal Fusion:**
   - Each detected category profile applies calibrated weights (e.g., `E_COMMERCE` amplifies prices/discounts/specs/delivery/returns; `DOCUMENTATION` amplifies commands/parameters/warnings; `JOB_LISTING` amplifies salary/skills/experience/eligibility/deadlines; `NEWS` amplifies event entities/dates/stats/quotes).
6. **Redundancy Suppression (MMR-Inspired Greedy Selection):**
   - Before finalizing highlights, candidate sentences are ranked iteratively with a **Jaccard / token-overlap redundancy penalty** against already-selected highlights in the same section/document so near-duplicate claims are dropped.
7. **Personalized Local Feedback Bias:**
   - Locally stored user signals (`useful` / `irrelevant` / `missed`) adjust category-feature weights and token preferences per category/global profile without ever leaving `chrome.storage.local`.

### 3. Rendering Highlights Without Breaking Websites: CSS Custom Highlight API

| Mechanism | DOM Mutation? | Breaks React/Vue/Layout? | Triggers `MutationObserver` Loops? | Interactive Feedback? | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `<mark>` / `<span>` DOM wrapping | Yes (splits text nodes, injects elements) | Frequently breaks `:first-child`, flex/grid gaps, hydration, forms | Yes unless carefully suppressed | Native DOM events | Fallback only (tests / non-supporting envs) |
| Floating `<div>` overlay rects | Light (overlay layer) | Visual drift on scroll, font resize, responsive reflow | Low | Overlay hit-test | Fragile on dynamic/scrolling containers |
| **CSS Custom Highlight API (`CSS.highlights`)** | **Zero DOM mutation** | **Never** — paint-phase only (`::highlight()`) | **Zero** — never alters DOM tree | **`CSS.highlights.highlightsFromPoint()`** (Chrome 140+) + `Range.getClientRects()` fallback | **Primary Production Renderer** |

**Key Engineering Design Choices with `CSS.highlights`:**
- **Dark/Light Luminance Awareness:** Detect the effective background color luminance of each highlighted range's ancestor container and register contrast-safe highlight registries (`ath-primary-light`, `ath-primary-dark`, `ath-secondary-light`, `ath-secondary-dark`). Using translucent alpha backgrounds preserves existing `<a href>` link colors and `<code>` syntax colors while ensuring high legibility on both light and dark themes.
- **No Overlapping or Duplicate Ranges:** Normalize text offsets per block, merge/clamp overlapping candidate ranges, and assign exact `Range` boundaries spanning only complete sentences or coherent target clauses (never bleeding into leading/trailing whitespace or interactive controls like `<button>`, `<input>`, `<select>`).
- **Non-Invasive User Feedback UI:** On hover/click inside a highlighted range (throttled `mousemove` or explicit click/alt-click + subtle floating pill mounted inside a **closed/isolated Shadow DOM host**), users can mark `Useful`, `Irrelevant`, or use right-click / selection trigger for `Missed something important` — zero CSS leakage to/from the host page.

### 4. Performance, Dynamic Content, and Manifest V3 Architecture

- **Chunked Idle Processing:** Traverse and extract text blocks in bounded chunks (`<= 6ms` per slice via `requestIdleCallback` with `setTimeout` fallback) so main-thread INP/responsiveness stays smooth even on 50,000-word articles or massive discussion threads.
- **Incremental Processing & Deduplication:** Track analyzed block elements with a `WeakSet<Element>` plus content-fingerprint hashes so infinite scroll (`MutationObserver`) only scores *newly inserted* content blocks instead of re-scanning `document.body`.
- **No `MutationObserver` Self-Triggering:** Because `CSS.highlights` mutates zero DOM nodes and the floating feedback host is explicitly ignored by the observer filter, infinite mutation loops are structurally impossible.
- **SPA Navigation Support in MV3 Isolated Worlds:** Because isolated content scripts cannot intercept `window.history.pushState` in the page's MAIN world, combine:
  1. `window.navigation` (`navigatesuccess`) in the content script (Chrome 102+),
  2. Background Service Worker `chrome.webNavigation.onHistoryStateUpdated` notifications, and
  3. Lightweight debounced URL-change check on DOM mutations (`popstate` + `hashchange` + `location.href` guard).
- **Strict Privacy Architecture:** Zero external network calls, zero telemetry, zero browsing-history logging. Only local settings, per-domain pause flags, exclusion patterns, and anonymized feature-weight preference updates are persisted in `chrome.storage.local`.

---

## References & Empirical Foundations

1. Nielsen, J. (2006). *F-Shaped Pattern for Reading Web Content*. Nielsen Norman Group.
2. Pernice, K., Whitenton, K., & Nielsen, J. (2018). *How People Read Online: The Eyetracking Evidence for User Experience*. Nielsen Norman Group.
3. Moran, K. (2020). *How People Read on Mobile: New Eye-Tracking Findings*. Nielsen Norman Group.
4. Sweller, J. (1988; 2011). *Cognitive Load Theory*. Psychology of Learning and Motivation.
5. Mayer, R. E. (2021). *Multimedia Learning* (Signaling / Cueing Principle) & Mautone, P. D., & Mayer, R. E. (2001). *Signaling as a Cognitive Guide in Multimedia Learning*, Journal of Educational Psychology.
6. Fowler, R. L., & Barker, A. S. (1974). *Effectiveness of highlighting for retention of text material*, Journal of Applied Psychology.
7. Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). *Improving Students' Learning With Effective Learning Techniques*, Psychological Science in the Public Interest.
8. Mozilla Readability (`Readability.js`) — structural boilerplate sieving, link-density gating, and ancestor score propagation.
9. W3C CSS Custom Highlight API Level 1 (`CSS.highlights`, `::highlight()`, `highlightsFromPoint()`).
