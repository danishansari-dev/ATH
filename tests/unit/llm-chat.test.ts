/**
 * Unit tests for conversational LLM website support (ChatGPT, Claude, Gemini, etc.):
 * bottom-up 2-3 turn windowing, streaming detection, user-prompt exclusion, and empty-home safety.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import {
  findLlmAssistantTurns,
  isLlmChatSite,
  isLlmStreaming
} from '../../src/engine/llm-chat.ts';
import { analyzeDocument } from '../../src/engine/pipeline.ts';
import { DEFAULT_SETTINGS } from '../../src/shared/constants.ts';

test('isLlmChatSite detects ChatGPT, Claude, Gemini, and generic assistant-role DOMs', () => {
  const chatgpt = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://chatgpt.com/c/12345'
  });
  const claude = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://claude.ai/chat/abc'
  });
  const gemini = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://gemini.google.com/app/xyz'
  });
  const generic = new JSDOM(
    '<!doctype html><html><body><div data-role="assistant"><p>Response text here.</p></div></body></html>',
    { url: 'https://local-llm.internal/chat' }
  );
  const wiki = new JSDOM('<!doctype html><html><body><p>Wikipedia article.</p></body></html>', {
    url: 'https://en.wikipedia.org/wiki/Test'
  });

  assert.equal(isLlmChatSite(chatgpt.window.document), true);
  assert.equal(isLlmChatSite(claude.window.document), true);
  assert.equal(isLlmChatSite(gemini.window.document), true);
  assert.equal(isLlmChatSite(generic.window.document), true);
  assert.equal(isLlmChatSite(wiki.window.document), false);
});

test('analyzeDocument on LLM chat highlights only the latest 2 assistant turns from the bottom', () => {
  const dom = new JSDOM(
    `<!doctype html>
    <html>
      <head><title>ChatGPT</title></head>
      <body>
        <aside class="sidebar"><div>Old Chat History Item 1</div></aside>
        <main>
          <div data-message-author-role="user"><p>User prompt 1: Explain solar efficiency records in 2026.</p></div>
          <div id="turn-1" data-message-author-role="assistant">
            <p>Turn 1 achieved a 29.5% baseline in 2024 laboratory benchmarks across silicon wafers.</p>
          </div>
          <div data-message-author-role="user"><p>User prompt 2: What about battery density?</p></div>
          <div id="turn-2" data-message-author-role="assistant">
            <p>Turn 2 confirmed a 35% energy density gain in solid-state prototypes.</p>
          </div>
          <div data-message-author-role="user"><p>User prompt 3: Summarize the 2026 cost drop.</p></div>
          <div id="turn-3" data-message-author-role="assistant">
            <p>Turn 3 showed lithium-iron-phosphate pack prices fell 40% to $68 per kWh in 2026.</p>
          </div>
          <div data-message-author-role="user"><p>User prompt 4: Give the final verdict.</p></div>
          <div id="turn-4" data-message-author-role="assistant">
            <p>Turn 4 concluded that grid storage deployments will double by 2027 due to $68/kWh packs.</p>
          </div>
        </main>
      </body>
    </html>`,
    { url: 'https://chatgpt.com/c/test-session' }
  );
  const doc = dom.window.document;

  const balancedRes = analyzeDocument(doc, { ...DEFAULT_SETTINGS, readingMode: 'balanced' });
  const highlightedTurnIds = new Set(
    balancedRes.highlights.map((h) => h.segment.block.element.closest('[data-message-author-role]')?.id)
  );

  assert.equal(highlightedTurnIds.has('turn-1'), false, 'Old turn 1 must NOT be highlighted');
  assert.equal(highlightedTurnIds.has('turn-2'), false, 'Old turn 2 must NOT be highlighted');
  assert.ok(
    highlightedTurnIds.has('turn-3') || highlightedTurnIds.has('turn-4'),
    'Latest bottom turns 3 and 4 should be highlighted'
  );
  assert.equal(
    balancedRes.highlights.some((h) => h.highlightedText.includes('User prompt')),
    false,
    'User prompts must never be highlighted'
  );

  const detailedTurns = findLlmAssistantTurns(doc, 3).map((el) => el.id);
  assert.deepEqual(detailedTurns, ['turn-2', 'turn-3', 'turn-4']);

  // Simulate a new prompt + turn 5 arriving at the bottom: window shifts to turns 4 and 5.
  const turn5 = doc.createElement('div');
  turn5.id = 'turn-5';
  turn5.setAttribute('data-message-author-role', 'assistant');
  turn5.innerHTML =
    '<p>Turn 5 verified 99.4% round-trip inverter efficiency across 500 MW utility installations.</p>';
  doc.querySelector('main')!.appendChild(turn5);

  const afterNewTurn = findLlmAssistantTurns(doc, 2).map((el) => el.id);
  assert.deepEqual(afterNewTurn, ['turn-4', 'turn-5']);
});

test('isLlmStreaming detects active streaming indicators and ignores hidden stop buttons', () => {
  const dom = new JSDOM(
    `<!doctype html>
    <html>
      <body>
        <div class="font-claude-response" data-is-streaming="true">Streaming response...</div>
        <button data-testid="stop-button" style="display: none">Stop</button>
      </body>
    </html>`,
    { url: 'https://claude.ai/chat/1' }
  );
  const doc = dom.window.document;
  assert.equal(isLlmStreaming(doc), true);

  doc.querySelector('[data-is-streaming]')!.setAttribute('data-is-streaming', 'false');
  assert.equal(isLlmStreaming(doc), false, 'Hidden stop button must not report active streaming');
});

test('empty LLM home screen without assistant turns produces 0 highlights', () => {
  const dom = new JSDOM(
    `<!doctype html>
    <html>
      <body>
        <div class="sidebar">New Chat</div>
        <main><div>What can I help with today?</div></main>
      </body>
    </html>`,
    { url: 'https://gemini.google.com/app' }
  );
  const res = analyzeDocument(dom.window.document, DEFAULT_SETTINGS);
  assert.equal(res.highlights.length, 0);
});

test('Gemini mat-sidenav-content wrapper and Perplexity/AI Search citation buttons highlight cleanly', () => {
  const geminiDom = new JSDOM(
    `<!doctype html>
    <html>
      <body>
        <mat-sidenav-content class="mat-drawer-content mat-sidenav-content">
          <main>
            <model-response>
              <div class="model-response-text">
                <p>Gemini confirmed a 48% latency reduction in 2026 inference benchmarks across TPU v6 clusters.</p>
              </div>
            </model-response>
          </main>
        </mat-sidenav-content>
      </body>
    </html>`,
    { url: 'https://gemini.google.com/app/test' }
  );
  const geminiRes = analyzeDocument(geminiDom.window.document, DEFAULT_SETTINGS);
  assert.ok(geminiRes.highlights.length >= 1, 'Gemini model-response inside mat-sidenav-content must highlight');

  const aiSearchDom = new JSDOM(
    `<!doctype html>
    <html>
      <body>
        <main>
          <div class="prose">
            <div>
              Solar panel efficiency reached 33.9% in 2026 commercial tandem cells <button aria-label="Source 1">1</button> according to NREL benchmarks.
            </div>
          </div>
        </main>
      </body>
    </html>`,
    { url: 'https://www.perplexity.ai/search/solar-efficiency' }
  );
  const aiSearchRes = analyzeDocument(aiSearchDom.window.document, DEFAULT_SETTINGS);
  assert.ok(aiSearchRes.highlights.length >= 1, 'Perplexity / AI Search .prose with inline citation button must highlight');
});

test('pure-prose ChatGPT essay without numbers/dates and Reddit shreddit Shadow DOM still highlight', () => {
  const essayDom = new JSDOM(
    `<!doctype html>
    <html>
      <body>
        <main>
          <div data-message-author-role="user"><p>write 200 words</p></div>
          <div data-message-author-role="assistant">
            <div class="markdown prose">
              <p>The world of science and technology is evolving faster than ever before. Every day, researchers, engineers, and innovators are discovering new ways to make our lives easier, healthier, and more productive. Artificial intelligence, robotics, space exploration, and biotechnology are transforming the way we work, communicate, and understand the universe.</p>
              <p>However, technological progress also brings new responsibilities. We must ensure that innovation benefits everyone rather than creating greater inequality. Education plays an important role in preparing people for this changing world.</p>
              <p>Ultimately, success is not simply about knowing everything. It is about remaining curious, learning continuously, and turning ideas into meaningful actions.</p>
            </div>
          </div>
        </main>
      </body>
    </html>`,
    { url: 'https://chatgpt.com/c/essay-test' }
  );
  const essayRes = analyzeDocument(essayDom.window.document, DEFAULT_SETTINGS);
  assert.ok(essayRes.highlights.length >= 1, 'Pure-prose ChatGPT essay must produce highlights');

  const redditDom = new JSDOM('<!doctype html><html><body><main><shreddit-post></shreddit-post></main></body></html>', {
    url: 'https://www.reddit.com/r/developersIndia/comments/1ewmclc/need_advice/'
  });
  const doc = redditDom.window.document;
  const post = doc.querySelector('shreddit-post')!;
  const shadow = post.attachShadow({ mode: 'open' });
  shadow.innerHTML =
    '<p>I am working as a full stack developer in a startup earning around 45k/month and looking for remote side hustle opportunities.</p>';

  const redditRes = analyzeDocument(doc, DEFAULT_SETTINGS);
  assert.ok(redditRes.highlights.length >= 1, 'Reddit shreddit-post Shadow DOM content must highlight');
});
