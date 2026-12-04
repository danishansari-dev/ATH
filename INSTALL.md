# GlintRead Chrome Extension — Installation Instructions

## Quick Install (Pre-Built Unpacked Extension)

1. Open Google Chrome (Chromium 114+ recommended; tested on Chrome 158).
2. Navigate to `chrome://extensions` in the address bar.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked**.
5. Select the **`dist`** folder inside this repository (`glintread-auto-text-highlighter/dist`).
6. Pin **GlintRead — Auto Text Highlighter & Smart Reading Assistant** from the Chrome Extensions toolbar puzzle icon for one-click access to reading modes, highlight color/intensity, site pause, and page analytics.

---

## Building from Source (Optional Developer Setup)

Prerequisites: **Node.js 22+** (or 24+) and **npm**.

```bash
npm install
npm run generate:icons
npm run build
```

This typechecks, bundles TypeScript modules via `esbuild`, and writes the self-contained Manifest V3 package into `dist/`.

To reload after source edits:
1. Run `npm run build`
2. Click the **Reload** icon on the **GlintRead** card inside `chrome://extensions`
3. Refresh open browser tabs

---

## Running Verification Suites

```bash
# Typecheck, build dist/, and run all Node unit + 15-category fixture benchmarks
npm test

# Run real Chromium Manifest V3 end-to-end tests loading dist/ via Playwright
npm run test:e2e
```
