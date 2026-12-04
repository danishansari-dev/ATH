# GlintRead — Auto Text Highlighter & Smart Reading Assistant (Chrome Manifest V3)

**GlintRead** is a privacy-first, offline-capable Chrome Extension that automatically analyzes any webpage you visit, detects its content archetype(s), scores candidate sentences and clauses using a 15-signal hybrid algorithm, and highlights the information most likely to matter to a human reader—without mutating the page DOM or slowing down browsing.

* **Website:** [glintread.vercel.app](https://glintread.vercel.app/)
* **Privacy Policy:** [glintread.vercel.app/privacy](https://glintread.vercel.app/privacy)
* **Repository:** [github.com/danishansari-dev/glintread-auto-text-highlighter](https://github.com/danishansari-dev/glintread-auto-text-highlighter)

---

## Core Capabilities

- **Zero-Mutation Highlighting (`CSS.highlights`):** Renders highlights in the browser paint phase using the W3C CSS Custom Highlight API (`::highlight(...)`), preserving host layouts, React/Vue trees, links, buttons, and forms with **0 DOM `<mark>` injections** in modern Chrome (plus a safe text-split `<mark>` fallback for legacy/test DOMs).
- **Dark & Light Surface Contrast Awareness:** Automatically detects local container background luminance around each highlighted block and selects contrast-safe `ath-primary-light` / `ath-primary-dark` / `ath-supporting-light` / `ath-supporting-dark` styles.
- **Multi-Label Category Detection (15+ Archetypes):** Classifies pages across **News, Blogs, Educational, Tutorials, Documentation, E-Commerce, Product Comparison, Wikipedia/Knowledge, Government, Finance, Jobs, Forums/Q&A, Social Feeds, Recipes, Research Papers, and Travel/Reviews**—blending weights on hybrid pages (e.g., technical tutorial blogs).
- **15-Signal Local Importance Engine:** Combines BM25/TF-IDF semantic centrality, title/heading overlap, cross-section keyword salience, named entities, statistics, dates/deadlines, prices/discounts, claims/evidence, definitions, conclusions/verdicts, instructions/steps, warnings/notices, pros/cons, structural credibility, and subtle positional cues—defeating naive first-sentence bias.
- **Redundancy & Flood Control:** Greedy $O(K N)$ MMR selection suppresses near-duplicate claims and caps per-paragraph density. Ultra-long compound sentences are refined to their highest-value coherent clause in Minimal and Balanced modes.
- **Incremental Dynamic & SPA Support:** Chunked `requestIdleCallback` processing, `WeakSet` + bounded fingerprint caching, filtered `MutationObserver` (zero self-trigger loops), and multi-signal SPA route detection (`window.navigation`, `chrome.webNavigation.onHistoryStateUpdated`, `popstate`, `hashchange`).
- **Complete User Controls & Local Personalization:**
  - **Reading Modes:** `Minimal`, `Balanced` (default), and `Detailed`.
  - **Visual Controls:** `Subtle`, `Standard`, and `Vivid` intensity plus 5 color presets (`Amber`, `Mint`, `Sky`, `Rose`, `Violet`).
  - **Site Controls:** Global toggle, one-click Pause on Site, Global Website Exclusion List (domains, wildcards, URL patterns), Re-analyze, Remove Highlights, and Reset.
  - **Local Feedback Learning:** Hover pill (`Useful` / `Irrelevant`) inside an isolated closed Shadow DOM + context menu / popup `"Teach Selection"` (`Missed`), stored exclusively in `chrome.storage.local`. Zero external servers, zero telemetry, zero browsing-history collection.

---

## Measured Verification & Performance

All checks verified locally on Windows with Node `v24.10.0` (`npm test`) and Chromium (`npm run test:e2e`):

- **Unit & 15-Category Fixture Suite (`npm test`):** `17/17` tests passing (`tsc --noEmit` clean, `esbuild` bundle clean).
  - **200-paragraph (~8,000-word, 600-sentence) benchmark:** `139.93ms` total (`65.47ms` DOM traversal, `55.61ms` scoring, `203` nodes walked, `11` highlights selected).
- **Real Chromium Unpacked Extension E2E Suite (`npm run test:e2e`):**
  - Loaded unpacked MV3 bundle from `dist/` (`background/service-worker.js` active).
  - Verified `CSS.highlights` accuracy with **0 DOM mutations** across `news.html`, `ecommerce.html`, `docs.html`, `wikipedia.html`, `jobs.html`, and `research.html`.
  - Verified dark-card luminance bucket routing (`ath-primary-dark`), infinite-scroll incremental updates (`2 -> 3` ranges), and SPA `history.pushState` route cleanup & re-highlighting (`spa-infinite.html`).
  - **200-paragraph stress test in live Chromium:** `11` highlights applied in `211.2ms` wall time (`usedJSHeapSize = 11239KB`).
  - Verified live extension-to-tab messaging (`ATH_GET_STATUS`, `ATH_CLEAR_HIGHLIGHTS`, `ATH_REANALYZE`), Global Exclusion List enforcement (`0` highlights on excluded URLs), Options persistence, Popup controls, and Reset.

---

## Project Documentation

- [Installation Guide](INSTALL.md) — Load unpacked extension in Chrome Developer Mode or rebuild from source
- [Phase 1 Research Document](docs/research.md) — NN/g eye-tracking patterns, Cognitive Load Theory, Mayer's Signaling Principle, 15-category analysis, and technical evaluation
- [Architecture & Scoring Methodology](docs/architecture.md) — System design, module boundaries, mathematical scoring specification, and MV3 security model
- [Known Limitations](docs/known-limitations.md) — Explicit scope boundaries and technical trade-offs
