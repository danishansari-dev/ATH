/**
 * Unit tests for URL exclusion matching and privacy-preserving local storage learning updates.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LEARNING_PROFILE } from '../../src/shared/constants.ts';
import {
  applyFeedbackToProfile,
  getEffectiveSignalMultiplier,
  resetSettings,
  saveSettings,
  togglePauseHost
} from '../../src/shared/storage.ts';
import { extractHostname, isHostPaused, isSupportedWebUrl, isUrlExcluded } from '../../src/shared/url-matcher.ts';

test('url-matcher handles domains, wildcards, URL globs, and internal protocols', () => {
  assert.equal(extractHostname('https://Sub.Example.com/path'), 'sub.example.com');
  assert.equal(extractHostname('chrome://extensions'), '');
  assert.equal(isSupportedWebUrl('https://example.org/post'), true);
  assert.equal(isSupportedWebUrl('chrome://settings'), false);

  const exclusions = ['mail.google.com', '*.bank.com', 'https://internal.corp/admin/*'];
  assert.equal(isUrlExcluded('https://mail.google.com/mail/u/0/', exclusions), true);
  assert.equal(isUrlExcluded('https://portal.bank.com/login', exclusions), true);
  assert.equal(isUrlExcluded('https://internal.corp/admin/users', exclusions), true);
  assert.equal(isUrlExcluded('https://internal.corp/docs/guide', exclusions), false);
  assert.equal(isUrlExcluded('https://wikipedia.org/wiki/Reading', exclusions), false);

  assert.equal(isHostPaused('News.YCombinator.com', ['news.ycombinator.com']), true);
  assert.equal(isHostPaused('example.com', ['news.ycombinator.com']), false);
});

test('storage personalization bounds multipliers and tracks local feedback stats', async () => {
  await resetSettings(true);
  const paused = await togglePauseHost('example.com');
  assert.deepEqual(paused.pausedHosts, ['example.com']);
  const resumed = await togglePauseHost('example.com');
  assert.deepEqual(resumed.pausedHosts, []);

  let profile = structuredClone(DEFAULT_LEARNING_PROFILE);
  for (let i = 0; i < 30; i++) {
    profile = applyFeedbackToProfile(profile, {
      kind: 'useful',
      category: 'finance',
      text: 'Annual fee is $95 and APR rises to 24.99% after 12 months.',
      signals: {
        semanticCentrality: 0.4,
        headingRelevance: 0.3,
        keywordImportance: 0.4,
        entityDensity: 0.1,
        numericStats: 0.8,
        datesDeadlines: 0.6,
        pricesDiscounts: 0.9,
        claimsEvidence: 0.1,
        definitions: 0,
        conclusionsVerdicts: 0.1,
        instructionsSteps: 0,
        warningsNotices: 0.7,
        prosCons: 0,
        structuralSalience: 0.5,
        positionSignal: 0.2
      }
    });
  }

  assert.equal(profile.stats.usefulCount, 30);
  const priceMult = getEffectiveSignalMultiplier(profile, 'finance', 'pricesDiscounts');
  assert.ok(priceMult > 1.0 && priceMult <= 1.5, `Expected bounded boost, got ${priceMult}`);
  assert.ok(profile.boostedTerms['annual'] > 0);
  await saveSettings({ ...resumed, learningProfile: profile });
  const reset = await resetSettings(true);
  assert.equal(reset.learningProfile.stats.usefulCount, 0);
});
