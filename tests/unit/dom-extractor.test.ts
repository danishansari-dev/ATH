/**
 * TDD failing tests for DOM extraction: metadata parsing, boilerplate pruning,
 * hidden-node filtering, main-region detection, and exact TextRunMap offset reconstruction.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { extractContentBlocks, extractPageMetadata } from '../../src/engine/dom-extractor.ts';

test('extractPageMetadata extracts JSON-LD schema types, OpenGraph tags, and structural counts', () => {
  const dom = new JSDOM(
    `<!doctype html>
    <html>
      <head>
        <title>Widget Pro Review — TechLab</title>
        <meta property="og:type" content="article" />
        <meta property="og:site_name" content="TechLab" />
        <meta name="description" content="Hands-on benchmark review." />
        <script type="application/ld+json">
          {"@context":"https://schema.org","@type":["Review","Product"],"name":"Widget Pro"}
        </script>
      </head>
      <body>
        <main>
          <h1>Widget Pro Review</h1>
          <pre><code>npm test</code></pre>
          <table><tr><th>Spec</th><th>Value</th></tr></table>
        </main>
      </body>
    </html>`,
    { url: 'https://techlab.example.com/reviews/widget-pro' }
  );

  const meta = extractPageMetadata(dom.window.document);
  assert.equal(meta.hostname, 'techlab.example.com');
  assert.equal(meta.h1, 'Widget Pro Review');
  assert.equal(meta.ogType, 'article');
  assert.ok(meta.schemaTypes.includes('Review'));
  assert.ok(meta.schemaTypes.includes('Product'));
  assert.equal(meta.preCodeCount, 1);
  assert.equal(meta.tableCount, 1);
});

test('extractContentBlocks prunes navigation/hidden/boilerplate and maps inline runs accurately', () => {
  const dom = new JSDOM(
    `<!doctype html>
    <html>
      <head><title>Solar Efficiency Breakthrough</title></head>
      <body>
        <header>
          <nav><a href="/home">Home</a> <a href="/news">News</a> <a href="/about">About</a></nav>
        </header>
        <div class="cookie-banner">We use cookies to track your preferences across sites.</div>
        <main>
          <article>
            <h1>Solar Cells Reach 33.9% Efficiency</h1>
            <h2>Key Benchmark Findings</h2>
            <p id="target-p">Researchers at <a href="https://nrel.gov">NREL</a> verified a <strong>33.9% conversion rate</strong> under standard test conditions.</p>
            <p style="display: none">Hidden promotional text that must never be extracted or highlighted.</p>
            <p aria-hidden="true">Screen-reader hidden duplicate text must also be ignored.</p>
            <div class="callout-warning">Warning: Unencapsulated perovskite cells degrade rapidly above 65°C.</div>
          </article>
        </main>
        <aside class="sidebar">
          <div class="related-links">
            <a href="/a">Story A</a>
            <a href="/b">Story B</a>
            <a href="/c">Story C</a>
          </div>
        </aside>
        <footer>Copyright 2026 Example Media Group. All rights reserved.</footer>
      </body>
    </html>`,
    { url: 'https://science.example.com/solar-efficiency' }
  );

  const extraction = extractContentBlocks(dom.window.document);
  const allTexts = extraction.blocks.map((b) => b.text).join('\n');

  assert.ok(allTexts.includes('verified a 33.9% conversion rate'), 'Should extract main paragraph');
  assert.ok(allTexts.includes('Unencapsulated perovskite cells degrade rapidly'), 'Should extract warning callout');
  assert.equal(allTexts.includes('Hidden promotional text'), false, 'Should prune display:none nodes');
  assert.equal(allTexts.includes('Screen-reader hidden'), false, 'Should prune aria-hidden nodes');
  assert.equal(allTexts.includes('We use cookies'), false, 'Should prune cookie banners');
  assert.equal(allTexts.includes('Copyright 2026'), false, 'Should prune footer');

  const targetBlock = extraction.blocks.find((b) => b.element.id === 'target-p');
  assert.ok(targetBlock, 'Target paragraph block should exist');
  assert.equal(targetBlock.headingContext.includes('Key Benchmark Findings'), true);
  assert.equal(targetBlock.inMainContent, true);
  assert.equal(targetBlock.role, 'paragraph');

  // Verify TextRunMap slices reconstruct the exact substring from underlying DOM Text nodes.
  const reconstructed = targetBlock.runs
    .map((r) => r.node.data.slice(r.startOffset, r.endOffset))
    .join('');
  assert.equal(reconstructed.replace(/\s+/g, ' ').trim(), targetBlock.text.replace(/\s+/g, ' ').trim());
});

test('extractContentBlocks prunes Wikipedia-style TOC, appearance radio panels, menus, and pruned ancestors', () => {
  const dom = new JSDOM(
    `<!doctype html>
    <html>
      <head><title>Person — Wikipedia</title></head>
      <body>
        <div class="vector-page-toolbar" role="tablist">
          <div class="vector-menu"><ul><li><a href="#article">Article</a></li><li><a href="#talk">Talk</a></li></ul></div>
        </div>
        <div id="vector-toc" class="vector-toc">
          <div>Contents hide Early life and education Business career</div>
        </div>
        <div id="vector-appearance" class="vector-appearance">
          <div class="cdx-radio"><input type="radio" name="size" /><span>Small Standard Large</span></div>
        </div>
        <main id="mw-content-text">
          <p id="main-p">Born in 1971, the industrialist founded two major technology companies that reached $849.7 billion in valuation by 2026.</p>
        </main>
        <nav id="site-nav">
          <p id="nav-p">Navigation link paragraph inside nav that should never be extracted incrementally.</p>
        </nav>
      </body>
    </html>`,
    { url: 'https://en.wikipedia.org/wiki/Example' }
  );
  const doc = dom.window.document;
  const full = extractContentBlocks(doc);
  const allText = full.blocks.map((b) => b.text).join('\n');

  assert.ok(allText.includes('reached $849.7 billion in valuation'), 'Main article paragraph must be extracted');
  assert.equal(allText.includes('Early life and education'), false, 'TOC must be pruned');
  assert.equal(allText.includes('Small Standard Large'), false, 'Appearance panel must be pruned');
  assert.equal(allText.includes('Article'), false, 'Toolbar tablist/menu must be pruned');

  const navP = doc.getElementById('nav-p')!;
  const incrementalInNav = extractContentBlocks(doc, { root: navP });
  assert.equal(incrementalInNav.blocks.length, 0, 'Incremental extraction inside <nav> must be pruned');
});

test('extractContentBlocks does not prune layout wrappers enclosing <main> or API reference sections', () => {
  const dom = new JSDOM(
    `<!doctype html>
    <html>
      <body class="modal-open">
        <div class="page-wrapper with-sidebar">
          <aside class="sidebar"><p>Sidebar links that should be pruned away.</p></aside>
          <main>
            <section class="api-reference">
              <p>The REST API supports 1,000 requests per minute with OAuth 2.0 bearer tokens.</p>
            </section>
          </main>
        </div>
      </body>
    </html>`,
    { url: 'https://docs.example.com/api-reference' }
  );
  const res = extractContentBlocks(dom.window.document);
  const allText = res.blocks.map((b) => b.text).join('\n');
  assert.ok(allText.includes('1,000 requests per minute'), 'API reference inside with-sidebar wrapper must be extracted');
  assert.equal(allText.includes('Sidebar links'), false, 'Actual sidebar <aside> must still be pruned');
});
