/**
 * TDD tests for Range offset reconstruction, overlap prevention,
 * CSS Custom Highlight API rendering, safe fallback wrapping, and clean removal.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { analyzeDocument } from '../../src/engine/pipeline.ts';
import {
  HighlightRenderer,
  resolveDomRangeForHighlight,
  resolveDomRangesForHighlight
} from '../../src/engine/highlighter.ts';
import { DEFAULT_SETTINGS } from '../../src/shared/constants.ts';

test('resolveDomRangeForHighlight spans nested inline links and formatting accurately', () => {
  const dom = new JSDOM(
    `<!doctype html><html><head><title>Security Update</title></head><body><main><article>
      <h1>Critical Security Patch</h1>
      <p id="p1">
        Operators at <a href="https://example.com">Acme Cloud</a> must upgrade to
        <strong>version 4.8.2</strong> immediately because unpatched nodes lose 95% throughput under load.
      </p>
    </article></main></body></html>`,
    { url: 'https://docs.example.com/security-patch' }
  );
  const doc = dom.window.document;
  const res = analyzeDocument(doc, DEFAULT_SETTINGS);
  assert.ok(res.highlights.length >= 1);

  const range = resolveDomRangeForHighlight(doc, res.highlights[0]);
  assert.ok(range, 'Expected valid DOM Range');
  const rangeNorm = range.toString().replace(/\s+/g, ' ').trim();
  assert.equal(rangeNorm, res.highlights[0].highlightedText);
});

test('HighlightRenderer uses CSS.highlights with zero DOM mutations when supported and clears cleanly', () => {
  const dom = new JSDOM(
    `<!doctype html><html><head><title>Battery Study</title></head><body><main><article>
      <h1>Solid State Battery Results</h1>
      <p>Independent testing confirmed a 45% energy density improvement across 1,000 fast-charge cycles.</p>
      <p>Warning: Prototypes must remain below 60°C during rapid discharge benchmarks.</p>
    </article></main></body></html>`,
    { url: 'https://news.example.com/battery-study' }
  );
  const doc = dom.window.document;
  const bodyHtmlBefore = doc.body.innerHTML;

  // Mock CSS.highlights registry to verify zero-mutation API path in Node.
  const registry = new Map<string, Set<Range>>();
  class FakeHighlight {
    ranges = new Set<Range>();
    constructor(...initial: Range[]) {
      for (const r of initial) this.ranges.add(r);
    }
    add(r: Range) {
      this.ranges.add(r);
    }
    clear() {
      this.ranges.clear();
    }
    get size() {
      return this.ranges.size;
    }
  }

  const fakeCss = {
    highlights: {
      set(name: string, hl: FakeHighlight) {
        registry.set(name, hl.ranges);
      },
      delete(name: string) {
        registry.delete(name);
      },
      clear() {
        registry.clear();
      }
    }
  };

  (globalThis as unknown as { CSS: unknown; Highlight: unknown }).CSS = fakeCss;
  (globalThis as unknown as { CSS: unknown; Highlight: unknown }).Highlight = FakeHighlight;

  try {
    const res = analyzeDocument(doc, DEFAULT_SETTINGS);
    const renderer = new HighlightRenderer(doc);
    const applied = renderer.apply(res.highlights, DEFAULT_SETTINGS, true);

    assert.ok(applied > 0);
    assert.equal(doc.body.innerHTML, bodyHtmlBefore, 'CSS.highlights must NOT mutate document.body');
    assert.ok(doc.getElementById('ath-dynamic-theme-styles'), 'Should inject dynamic ::highlight stylesheet');

    // Re-applying identical highlights incrementally must not create duplicates.
    const dupApplied = renderer.apply(res.highlights, DEFAULT_SETTINGS, false);
    assert.equal(dupApplied, 0, 'Duplicate highlights must be skipped');

    renderer.clearAll();
    assert.equal(registry.size, 0);
  } finally {
    delete (globalThis as unknown as { CSS?: unknown }).CSS;
    delete (globalThis as unknown as { Highlight?: unknown }).Highlight;
  }
});

test('HighlightRenderer fallback <mark> mode preserves links, textContent, and restores DOM on clearAll', () => {
  const dom = new JSDOM(
    `<!doctype html><html><head><title>API Limits</title></head><body><main>
      <h1>API Limits</h1>
      <p>Warning: Requests above <a href="/limits">1,000 req/min</a> trigger HTTP 429 errors immediately.</p>
    </main></body></html>`,
    { url: 'https://docs.example.com/limits' }
  );
  const doc = dom.window.document;
  const originalText = doc.body.textContent;
  const res = analyzeDocument(doc, DEFAULT_SETTINGS);

  const renderer = new HighlightRenderer(doc);
  const count = renderer.apply(res.highlights, DEFAULT_SETTINGS, true);
  assert.ok(count >= 1);
  assert.ok(doc.querySelectorAll('mark.ath-highlight-mark').length >= 1);
  assert.ok(doc.querySelector('a[href="/limits"]'), 'Links inside highlighted text must stay intact');
  assert.equal(doc.body.textContent, originalText, 'Text content must never be altered');

  renderer.clearAll();
  assert.equal(doc.querySelectorAll('mark.ath-highlight-mark').length, 0);
  assert.equal(doc.body.textContent, originalText);
});

test('resolveDomRangesForHighlight splits ranges around inline images so photos are never highlighted', () => {
  const dom = new JSDOM(
    `<!doctype html><html><head><title>Profile</title></head><body><main><article>
      <h1>Profile</h1>
      <p id="img-p">
        The founder <img id="portrait" src="portrait.jpg" alt="Portrait" /> announced a 42% increase in annual rocket launches by 2026.
      </p>
    </article></main></body></html>`,
    { url: 'https://news.example.com/profile' }
  );
  const doc = dom.window.document;
  const res = analyzeDocument(doc, DEFAULT_SETTINGS);
  assert.ok(res.highlights.length >= 1);

  const imgEl = doc.getElementById('portrait')!;
  const ranges = resolveDomRangesForHighlight(doc, res.highlights[0]);
  assert.ok(ranges.length >= 2, 'Should split into text-only ranges around <img>');
  for (const r of ranges) {
    assert.equal(r.intersectsNode(imgEl), false, 'No highlight range may intersect <img>');
  }
});

test('HighlightRenderer.pruneDisconnected removes highlights whose DOM nodes were detached', () => {
  const dom = new JSDOM(
    `<!doctype html><html><head><title>API Limits</title></head><body><main id="root">
      <h1>API Limits</h1>
      <p>Warning: Requests above 1,000 req/min trigger HTTP 429 errors immediately.</p>
    </main></body></html>`,
    { url: 'https://docs.example.com/limits' }
  );
  const doc = dom.window.document;
  const res = analyzeDocument(doc, DEFAULT_SETTINGS);

  const renderer = new HighlightRenderer(doc);
  const count = renderer.apply(res.highlights, DEFAULT_SETTINGS, true);
  assert.ok(count >= 1);
  assert.equal(renderer.pruneDisconnected(), count);

  // Simulate background SPA re-render detaching the highlighted DOM subtree.
  doc.getElementById('root')!.innerHTML = '<p>Freshly rendered content.</p>';
  assert.equal(renderer.pruneDisconnected(), 0);
  assert.equal(renderer.getCount(), 0);
});
