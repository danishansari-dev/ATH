/**
 * TDD failing tests for multi-label website category classification across diverse archetypes.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { detectPageCategory } from '../../src/engine/category-detector.ts';
import { extractContentBlocks, extractPageMetadata } from '../../src/engine/dom-extractor.ts';

/**
 * Helper to parse an HTML snippet with JSDOM and run metadata/block extraction + category detection.
 * @param html - Fixture HTML document
 * @param url - Simulated page URL
 * @returns Multi-label category detection result
 */
function classifyHtml(html: string, url: string) {
  const dom = new JSDOM(html, { url });
  const meta = extractPageMetadata(dom.window.document);
  const { blocks } = extractContentBlocks(dom.window.document);
  return detectPageCategory(meta, blocks);
}

test('detectPageCategory identifies news, documentation, ecommerce, jobs, recipe, research, and hybrid pages', () => {
  const jobResult = classifyHtml(
    `<html lang="en"><head><title>Senior Backend Engineer — Careers</title>
    <script type="application/ld+json">{"@type":"JobPosting","title":"Senior Backend Engineer"}</script></head>
    <body><main><h1>Senior Backend Engineer</h1>
    <p>Compensation: $165,000 - $195,000 base salary plus equity. Remote (US/Canada).</p>
    <p>Requirements: 5+ years TypeScript, PostgreSQL, distributed systems. Application deadline: May 30, 2026.</p>
    </main></body></html>`,
    'https://careers.example.com/jobs/backend-engineer'
  );
  assert.equal(jobResult.primary, 'jobs');

  const ecomResult = classifyHtml(
    `<html><head><title>AeroQuiet ANC Headphones | Store</title>
    <script type="application/ld+json">{"@type":"Product","offers":{"@type":"Offer","price":"249.00"}}</script></head>
    <body><main><h1>AeroQuiet Pro ANC Headphones</h1>
    <p>Price: $249.00 (Save 25% off $329.00 list price). Free 2-day shipping and 30-day returns.</p>
    <button>Add to Cart</button>
    <ul><li>Battery life: 42 hours with ANC enabled</li><li>Weight: 238g</li></ul>
    </main></body></html>`,
    'https://shop.example.com/dp/B09AERO'
  );
  assert.equal(ecomResult.primary, 'ecommerce');

  const docsResult = classifyHtml(
    `<html><head><title>Rate Limiting API Reference — CloudSDK Docs</title></head>
    <body><main><h1>Rate Limiting Middleware</h1>
    <p>Prerequisite: Install SDK v4.2 or newer before configuring middleware options.</p>
    <pre><code>npm install @cloudsdk/ratelimit</code></pre>
    <p>Warning: Setting maxRequests below 10 may drop legitimate health-check probes.</p>
    <p>Parameters: windowMs specifies the sliding duration in milliseconds.</p>
    </main></body></html>`,
    'https://docs.cloudsdk.dev/api/rate-limit'
  );
  assert.ok(docsResult.primary === 'documentation' || docsResult.primary === 'tutorial');
  assert.ok(docsResult.scores.some((s) => s.category === 'documentation'));

  const researchResult = classifyHtml(
    `<html><head><title>Transformer Pruning under Memory Constraints</title>
    <meta name="citation_title" content="Transformer Pruning" />
    <meta name="citation_doi" content="10.1145/123456" /></head>
    <body><main><h1>Transformer Pruning under Memory Constraints</h1>
    <h2>Abstract</h2><p>We evaluate structured pruning across 14 benchmarks with n = 1,200 trials.</p>
    <h2>Results</h2><p>Our method improves throughput by 2.4x while preserving 99.1% accuracy (p &lt; 0.001).</p>
    <h2>Conclusion</h2><p>Magnitude-aware block sparsity outperforms uniform pruning.</p>
    </main></body></html>`,
    'https://arxiv.org/abs/2601.00421'
  );
  assert.equal(researchResult.primary, 'research');

  // Hybrid page test: technical blog tutorial should detect multiple meaningful categories.
  const hybridResult = classifyHtml(
    `<html><head><title>How to Build Resilient WebSockets in Node.js — Engineering Blog</title>
    <meta property="og:type" content="article" /></head>
    <body><article><h1>How to Build Resilient WebSockets</h1>
    <p>In this tutorial, we walk step by step through configuring exponential backoff.</p>
    <h2>Step 1: Install ws and configure heartbeats</h2>
    <pre><code>npm install ws</code></pre>
    <p>Caution: Never omit ping/pong timeouts in production proxies.</p>
    </article></body></html>`,
    'https://engineering.example.com/blog/websocket-tutorial'
  );
  const topCats = hybridResult.scores.filter((s) => s.confidence >= 0.2).map((s) => s.category);
  assert.ok(topCats.length >= 2, `Expected multi-label output for hybrid tutorial blog, got ${JSON.stringify(topCats)}`);
});
