# Known Limitations & Scope Boundaries

ATH is designed for high accuracy, stability, and zero external dependencies. The following technical boundaries are documented transparently:

1. **Canvas-Rendered & Non-DOM Documents:**
   - Web apps that draw text inside `<canvas>`, WebGL, or embedded binary viewers (e.g., Google Docs canvas mode, Figma canvases, PDF.js canvas layers without accessible DOM text) cannot be inspected via `TreeWalker` or styled with `CSS.highlights`.
2. **Cross-Origin `<iframe>` Content:**
   - Manifest V3 content scripts inject into the top-level document and cannot read cross-origin `<iframe>` DOMs without explicit per-frame injection. Embedded third-party widgets or cross-origin frames are skipped.
3. **Browser Internal & Restricted Pages:**
   - Chrome restricts extensions from running on `chrome://`, `chrome-extension://`, `edge://`, `about:`, and Chrome Web Store URLs.
4. **`::highlight()` Visual Styling Constraints:**
   - Because ATH uses the zero-mutation **CSS Custom Highlight API** (`CSS.highlights`) to preserve host layouts and prevent React/Vue reconciliation bugs, highlights only apply paint-phase CSS properties (`background-color`, `color`, `text-decoration`). Rounded pill borders (`border-radius`) or box padding cannot be rendered on `::highlight()` pseudo-elements per W3C spec.
5. **Hit-Testing Interactive Feedback on Pre-Chrome-140 Browsers:**
   - Chromium 140+ supports native `CSS.highlights.highlightsFromPoint()`. On older Chromium builds (105–139), hover hit-testing falls back to `Range.getClientRects()` bounding checks, which performs slightly more geometry math on long pages.
6. **Language Bias:**
   - Sentence boundary protection (`Intl.Segmenter`) works across locales, while rhetorical discourse rules (definitions, conclusions, warnings, pros/cons, stopwords, and suffix normalization) are currently tuned primarily for **English** webpages. Non-English pages still benefit from statistical TF-IDF centrality, heading overlap, numeric/currency/date extractors, and structural weighting, though discourse cue precision will be lower.
7. **Complex Multi-Column / Virtualized Feeds:**
   - Virtualized scroll lists that aggressively recycle and unmount off-screen DOM nodes (e.g., virtual infinite feeds) discard off-screen `Range` objects when elements detach; ATH automatically re-analyzes newly mounted nodes as they enter the DOM.
8. **File URLs (`file://`):**
   - By default, `manifest.json` declares `http://*/*` and `https://*/*`. Local HTML files opened via `file://` are not highlighted unless served over HTTP or `file:///*` is added with user extension file-access permission enabled.
