/**
 * Unit tests for IdleChunkScheduler time-slicing/cancellation and PageLifecycleManager
 * MutationObserver filtering (preventing extension self-trigger loops) & SPA navigation hooks.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { PageLifecycleManager } from '../../src/content/observer-manager.ts';
import { IdleChunkScheduler } from '../../src/content/scheduler.ts';

test('IdleChunkScheduler processes queued slices and cancels cleanly on clearPending/destroy', async () => {
  const scheduler = new IdleChunkScheduler();
  const executed: number[] = [];

  scheduler.enqueue(() => executed.push(1));
  scheduler.enqueue(() => executed.push(2));
  scheduler.clearPending();
  scheduler.enqueue(() => executed.push(3));

  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(executed, [3]);

  scheduler.destroy();
  scheduler.enqueue(() => executed.push(4));
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.deepEqual(executed, [3]);
});

test('PageLifecycleManager ignores extension DOM nodes and debounces real dynamic additions & SPA navigation', async () => {
  const dom = new JSDOM('<!doctype html><html><body><main id="app"><p>Initial content paragraph here.</p></main></body></html>', {
    url: 'https://spa.example.com/overview'
  });
  const win = dom.window as unknown as Window;
  const doc = dom.window.document;

  const incrementalBatches: Element[][] = [];
  const spaUrls: string[] = [];

  const lifecycle = new PageLifecycleManager(win, doc, {
    onIncrementalNodes: (roots) => incrementalBatches.push(roots),
    onSpaNavigate: (url) => spaUrls.push(url)
  });

  lifecycle.start();

  // Extension-owned Shadow DOM root or dynamic stylesheet MUST NEVER trigger incremental callbacks.
  const extRoot = doc.createElement('div');
  extRoot.id = 'ath-extension-root';
  extRoot.textContent = 'Useful Irrelevant badge feedback pill content';
  doc.documentElement.appendChild(extRoot);

  const styleEl = doc.createElement('style');
  styleEl.id = 'ath-dynamic-theme-styles';
  styleEl.textContent = '::highlight(ath-primary-light) { background: yellow; }';
  doc.head.appendChild(styleEl);

  await new Promise((resolve) => setTimeout(resolve, 350));
  assert.equal(incrementalBatches.length, 0, 'Extension nodes must never trigger MutationObserver loop');

  // Real dynamic article section SHOULD trigger incremental batch.
  const addedSection = doc.createElement('section');
  addedSection.innerHTML = '<p>Dynamic batch revealed a 35% speedup across streaming shards.</p>';
  doc.getElementById('app')?.appendChild(addedSection);

  await new Promise((resolve) => setTimeout(resolve, 380));
  assert.equal(incrementalBatches.length, 1);
  assert.equal(incrementalBatches[0][0], addedSection);

  // External SPA notification should fire onSpaNavigate cleanly.
  lifecycle.notifyExternalNavigation('https://spa.example.com/pricing');
  await new Promise((resolve) => setTimeout(resolve, 340));
  assert.deepEqual(spaUrls, ['https://spa.example.com/pricing']);

  lifecycle.destroy();
});
