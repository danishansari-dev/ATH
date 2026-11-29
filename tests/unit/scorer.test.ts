/**
 * TDD tests for sentence/clause segmentation, 15-signal extraction,
 * category-weighted scoring, anti-first-sentence bias, MMR redundancy control,
 * and reading mode scaling.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { detectPageCategory } from '../../src/engine/category-detector.ts';
import { extractContentBlocks, extractPageMetadata } from '../../src/engine/dom-extractor.ts';
import { analyzeDocument } from '../../src/engine/pipeline.ts';
import { segmentContentBlocks } from '../../src/engine/segmenter.ts';
import { DEFAULT_SETTINGS } from '../../src/shared/constants.ts';
import type { ExtensionSettings } from '../../src/shared/types.ts';

/**
 * Runs the full local analysis pipeline on an HTML fixture string.
 * @param html - HTML string
 * @param url - Simulated page URL
 * @param overrideSettings - Optional settings overrides
 * @returns Complete pipeline output
 */
function runOnHtml(html: string, url: string, overrideSettings?: Partial<ExtensionSettings>) {
  const dom = new JSDOM(html, { url });
  const settings: ExtensionSettings = { ...structuredClone(DEFAULT_SETTINGS), ...overrideSettings };
  return analyzeDocument(dom.window.document, settings);
}

test('segmentContentBlocks splits sentences accurately across abbreviations and preserves exact offsets', () => {
  const dom = new JSDOM(
    `<!doctype html><html><body><main>
      <p>Dr. Elena Vance visited the U.S. lab on Jan. 12, 2026 to inspect v2.4 telemetry. Total power draw dropped by 18.5% after calibration.</p>
    </main></body></html>`,
    { url: 'https://example.org/report' }
  );
  const { blocks } = extractContentBlocks(dom.window.document);
  const segments = segmentContentBlocks(blocks);

  assert.equal(segments.length, 2, `Expected 2 sentences without splitting Dr./U.S./v2.4, got: ${segments.map((s) => s.text).join(' | ')}`);
  assert.equal(blocks[0].text.slice(segments[0].startChar, segments[0].endChar), segments[0].text);
  assert.equal(blocks[0].text.slice(segments[1].startChar, segments[1].endChar), segments[1].text);
});

test('scorer defeats naive first-sentence bias and prioritizes high-value mid-paragraph claims', () => {
  const html = `<!doctype html><html><head><title>API Security Audit Report</title></head><body><main><article>
    <h1>API Security Audit Findings</h1>
    <p>
      Over the past several years, organizations have explored numerous ways to manage distributed service credentials across cloud regions.
      However, our 2026 benchmark revealed a 41% token leakage rate whenever short-lived rotation exceeded 180 seconds, and teams must enforce strict mTLS rotation to prevent unauthorized replay attacks.
      Additional background notes are compiled in the appendix below.
    </p>
    <p>
      Teams also consider various organizational processes during quarterly planning cycles.
      In conclusion, migrating to hardware-backed OAuth 2.0 keys reduced credential compromise incidents by 92% across 140 production clusters.
      Many teams appreciate smoother workflows throughout the year.
    </p>
  </article></main></body></html>`;

  const result = runOnHtml(html, 'https://sec.example.com/blog/api-audit', { readingMode: 'minimal' });
  const highlightedTexts = result.highlights.map((h) => h.highlightedText);

  assert.ok(highlightedTexts.length >= 1 && highlightedTexts.length <= 4);
  assert.ok(
    highlightedTexts.some((t) => t.includes('41% token leakage rate') || t.includes('92% across 140 production clusters')),
    `Expected buried metric/claim highlights, got: ${JSON.stringify(highlightedTexts)}`
  );
  assert.equal(
    highlightedTexts.some((t) => t.includes('Over the past several years')),
    false,
    'Lead filler sentence must NOT beat strong mid-paragraph evidence'
  );
});

test('scorer adapts to ecommerce, jobs, and documentation categories and suppresses near-duplicates', () => {
  const jobHtml = `<!doctype html><html><head><title>Staff ML Engineer — Careers</title>
    <script type="application/ld+json">{"@type":"JobPosting","title":"Staff ML Engineer"}</script></head>
    <body><main>
      <h1>Staff Machine Learning Engineer</h1>
      <p>Our mission is to empower communities everywhere through innovative thinking and collaborative teamwork every single day.</p>
      <p>Compensation: $185,000 - $220,000 base salary plus annual equity. Location: Remote in US or Canada.</p>
      <p>Required qualifications: 6+ years building distributed Python and PyTorch training pipelines, plus experience with Kubernetes GPU scheduling.</p>
      <p>Application deadline: Submit your portfolio by June 15, 2026 for priority review.</p>
      <p>Required qualifications: 6+ years building distributed Python and PyTorch training pipelines, plus experience with Kubernetes GPU scheduling.</p>
    </main></body></html>`;

  const jobRes = runOnHtml(jobHtml, 'https://acme.example.com/jobs/ml-engineer', { readingMode: 'balanced' });
  assert.equal(jobRes.categoryResult.primary, 'jobs');
  const jobJoined = jobRes.highlights.map((h) => h.highlightedText).join(' | ');
  assert.ok(jobJoined.includes('$185,000'), 'Should highlight salary range');
  assert.ok(jobJoined.includes('June 15, 2026') || jobJoined.includes('6+ years'), 'Should highlight deadline or core qualification');
  assert.equal(jobJoined.includes('empower communities everywhere'), false, 'Should ignore generic company fluff');

  // Verify near-duplicate line is NOT highlighted twice.
  const qualMatches = jobRes.highlights.filter((h) => h.highlightedText.includes('PyTorch training pipelines'));
  assert.ok(qualMatches.length <= 1, 'Duplicate/near-duplicate sentences must be suppressed by MMR');
});

test('reading modes scale highlight density cleanly: minimal <= balanced <= detailed', () => {
  const paragraphs = Array.from({ length: 10 }, (_, idx) => {
    return `<p>Section ${idx + 1} explores modern grid storage architectures across regional utilities. Independent measurements confirm a ${(12 + idx * 2)}% cost reduction when battery dispatch pairs with solar forecasting, though operators must inspect thermal limits every 30 days. Routine maintenance schedules vary by municipality.</p>`;
  }).join('\n');

  const articleHtml = `<!doctype html><html><head><title>Grid Storage Economics</title></head><body><main><article><h1>Grid Storage Economics</h1>${paragraphs}</article></main></body></html>`;
  const minRes = runOnHtml(articleHtml, 'https://energy.example.com/blog/grid-storage', { readingMode: 'minimal' });
  const balRes = runOnHtml(articleHtml, 'https://energy.example.com/blog/grid-storage', { readingMode: 'balanced' });
  const detRes = runOnHtml(articleHtml, 'https://energy.example.com/blog/grid-storage', { readingMode: 'detailed' });

  assert.ok(minRes.highlights.length >= 1);
  assert.ok(minRes.highlights.length <= balRes.highlights.length, `minimal (${minRes.highlights.length}) should be <= balanced (${balRes.highlights.length})`);
  assert.ok(balRes.highlights.length <= detRes.highlights.length, `balanced (${balRes.highlights.length}) should be <= detailed (${detRes.highlights.length})`);
});

test('category detection + metadata consistency smoke check', () => {
  const dom = new JSDOM(
    `<html><head><title>Quickstart Guide</title></head><body><main><h1>Quickstart Guide</h1>
    <p>Step 1: Run the initialization script below before deploying.</p>
    <pre><code>npx create-ath@latest</code></pre>
    <p>Warning: Never commit API secrets to public repositories.</p></main></body></html>`,
    { url: 'https://docs.example.com/tutorial/quickstart' }
  );
  const meta = extractPageMetadata(dom.window.document);
  const { blocks } = extractContentBlocks(dom.window.document);
  const cat = detectPageCategory(meta, blocks);
  assert.ok(['tutorial', 'documentation'].includes(cat.primary));
});
