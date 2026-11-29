/**
 * Accuracy and performance benchmark suite across all 15 website categories
 * plus a 200-paragraph (~8,000 word) long-article stress test.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { analyzeDocument } from '../../src/engine/pipeline.ts';
import { DEFAULT_SETTINGS } from '../../src/shared/constants.ts';
import type { PageCategory } from '../../src/shared/types.ts';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests', 'fixtures');

interface FixtureExpectation {
  file: string;
  url: string;
  expectedCategories: PageCategory[];
  mustContainPhrase: string[];
  mustExcludePhrase?: string[];
}

const SUITE: FixtureExpectation[] = [
  {
    file: 'news.html',
    url: 'https://news.example.com/energy-grid-2026',
    expectedCategories: ['news'],
    mustContainPhrase: ['62%', '18% reserve capacity'],
    mustExcludePhrase: ['Accept essential cookies']
  },
  {
    file: 'wikipedia.html',
    url: 'https://en.wikipedia.org/wiki/Photosynthesis',
    expectedCategories: ['wiki'],
    mustContainPhrase: ['Photosynthesis is defined as', '100 billion metric tons']
  },
  {
    file: 'blog.html',
    url: 'https://devblog.example.com/blog/local-first',
    expectedCategories: ['blog'],
    mustContainPhrase: ['98% of network roundtrips', 'Bottom line']
  },
  {
    file: 'docs.html',
    url: 'https://docs.cloudcore.dev/docs/auth',
    expectedCategories: ['documentation', 'tutorial'],
    mustContainPhrase: ['SDK v5.1', 'Never expose signing secrets']
  },
  {
    file: 'ecommerce.html',
    url: 'https://store.example.com/dp/NIMBUS',
    expectedCategories: ['ecommerce'],
    mustContainPhrase: ['$219.00', '46 hours'],
    mustExcludePhrase: ['Crafted to look clean']
  },
  {
    file: 'comparison.html',
    url: 'https://benchguide.example.com/model-x-vs-model-y',
    expectedCategories: ['comparison'],
    mustContainPhrase: ['Model X wins overall value']
  },
  {
    file: 'education.html',
    url: 'https://ocw.example.edu/lessons/thermodynamics',
    expectedCategories: ['education'],
    mustContainPhrase: ['Gibbs free energy is defined as', 'ΔG < 0']
  },
  {
    file: 'government.html',
    url: 'https://energy.portal.gov/credits/ce-402',
    expectedCategories: ['government'],
    mustContainPhrase: ['30% direct tax credit', 'April 15, 2026']
  },
  {
    file: 'finance.html',
    url: 'https://financehub.example.com/cards/sapphire-terms',
    expectedCategories: ['finance'],
    mustContainPhrase: ['$250', '5% transaction fee']
  },
  {
    file: 'jobs.html',
    url: 'https://careers.example.com/jobs/principal-systems',
    expectedCategories: ['jobs'],
    mustContainPhrase: ['$210,000', 'July 10, 2026'],
    mustExcludePhrase: ['inclusive workplace']
  },
  {
    file: 'forum.html',
    url: 'https://devforum.example.com/questions/postgres-vacuum',
    expectedCategories: ['forum'],
    mustContainPhrase: ['Accepted answer', 'Never disable autovacuum']
  },
  {
    file: 'social.html',
    url: 'https://socialstream.example.com/feed',
    expectedCategories: ['social', 'news'],
    mustContainPhrase: ['19%', 'May 20, 2026'],
    mustExcludePhrase: ['Happy Monday everyone']
  },
  {
    file: 'recipe.html',
    url: 'https://kitchennotes.example.com/recipe/sourdough-focaccia',
    expectedCategories: ['recipe'],
    mustContainPhrase: ['450°F', 'cold overnight proof'],
    mustExcludePhrase: ["grandmother's kitchen"]
  },
  {
    file: 'research.html',
    url: 'https://arxiv.org/abs/2604.99112',
    expectedCategories: ['research'],
    mustContainPhrase: ['54%', 'In conclusion']
  },
  {
    file: 'reviews.html',
    url: 'https://travellog.example.com/reviews/grand-harbor-kyoto',
    expectedCategories: ['reviews'],
    mustContainPhrase: ['4.6/5', '$28 per guest'],
    mustExcludePhrase: ['crisp Tuesday afternoon']
  }
];

test('all 15 website category fixtures classify accurately and highlight key reader facts', () => {
  for (const item of SUITE) {
    const html = fs.readFileSync(path.join(FIXTURES_DIR, item.file), 'utf8');
    const dom = new JSDOM(html, { url: item.url });
    const result = analyzeDocument(dom.window.document, DEFAULT_SETTINGS);

    assert.ok(
      item.expectedCategories.includes(result.categoryResult.primary),
      `${item.file}: expected one of ${item.expectedCategories.join('/')}, got ${result.categoryResult.primary}`
    );

    const joined = result.highlights.map((h) => h.highlightedText).join(' || ');
    for (const phrase of item.mustContainPhrase) {
      assert.ok(
        joined.includes(phrase),
        `${item.file}: expected highlight containing "${phrase}", got: ${joined}`
      );
    }

    for (const banned of item.mustExcludePhrase ?? []) {
      assert.equal(
        joined.includes(banned),
        false,
        `${item.file}: fluff/boilerplate "${banned}" should not be highlighted`
      );
    }
  }
});

test('long 200-paragraph article (~8,000 words) finishes cleanly under latency and density budgets', () => {
  const scenarios = [
    (i: number) => `<p>Electrical substations require continuous thermal monitoring across urban zones. Installing solid-state relays cut fault isolation time by ${22 + (i % 19)}% while lowering annual maintenance outlays by $${45 + (i % 20)},000 per district. Standard safety inspections happen every spring.</p>`,
    (i: number) => `<p>Metropolitan fiber backbones experience heavy evening congestion during streaming peaks. Deploying coherent optical transceivers doubled backbone capacity (2.4x throughput) at ${11 + (i % 8)}ms lower round-trip latency across regional peering hubs. Legacy copper conduits remain archived.</p>`,
    (i: number) => `<p>Coastal desalination plants balance membrane pressure against brackish intake salinity. Energy recovery turbines reduced pump electricity demand by ${18 + (i % 15)}% across 140 million liters daily, though operators must flush reverse osmosis cartridges every ${21 + (i % 9)} days. Filter casings ship in standard crates.</p>`,
    (i: number) => `<p>Automated commuter rail signaling coordinates train headways during peak rush windows. Moving-block telemetry raised corridor throughput by ${31 + (i % 14)}% without adding new track mileage, saving $1.8 million per mile in capital construction. Station signage was refreshed recently.</p>`,
    (i: number) => `<p>Deep geothermal district heating loops supply steady winter thermal loads to campus buildings. Closed-loop titanium heat exchangers delivered 94.${i % 9}% seasonal uptime with zero combustion emissions across 64 facilities. Maintenance crews log valve positions weekly.</p>`,
    (i: number) => `<p>Offshore wind arrays connect via subsea high-voltage direct-current transmission links. Proactive gearbox vibration analytics prevented 88% of unscheduled offshore vessel dispatches and extended bearing service life by ${4 + (i % 5)} years. Coastal radar monitors shipping lanes.</p>`,
    (i: number) => `<p>Acute care hospital microgrids isolate surgical suites instantaneously during grid disturbances. Lithium-iron-phosphate battery banks sustained full operating-room backup loads for ${14 + (i % 10)} hours at < 8ms transfer delay. Warning: Never bypass automatic transfer switch interlocks during live testing.</p>`,
    (i: number) => `<p>Container port electrification replaces diesel yard tractors with high-power shore berths. Shore-power hookups eliminated ${65 + (i % 15)}% of berth-side particulate emissions and saved $310,000 annually in bunker fuel per crane aisle. Vessel schedules update hourly.</p>`,
    (i: number) => `<p>Highway mountain tunnels rely on redundant axial jet fans and carbon monoxide sensors. Variable-frequency drive ventilation reduced fan power draw by ${27 + (i % 12)}% while keeping exhaust concentrations well below 25 ppm thresholds. Lighting fixtures use warm LEDs.</p>`,
    (i: number) => `<p>Regional agricultural cold-storage warehouses preserve perishable harvests through summer heatwaves. Two-stage ammonia chillers held chamber humidity at 91% relative saturation while cutting compressor kilowatt demand by ${19 + (i % 11)}%. Loading bays operate overnight.</p>`
  ];
  const paragraphs = Array.from({ length: 200 }, (_, i) => scenarios[i % scenarios.length](i)).join('\n');

  const html = `<!doctype html><html><head><title>Infrastructure Reliability Annual Report</title></head><body><main><article><h1>Infrastructure Reliability Annual Report</h1>${paragraphs}</article></main></body></html>`;
  const dom = new JSDOM(html, { url: 'https://reports.example.org/infrastructure-2026' });
  const result = analyzeDocument(dom.window.document, DEFAULT_SETTINGS);

  assert.ok(result.metrics.candidateSentences >= 500, 'Should segment all ~600 sentences');
  assert.ok(result.highlights.length >= 8 && result.highlights.length <= 34, `Balanced mode cap respected (${result.highlights.length})`);
  assert.ok(
    result.metrics.initialProcessingMs < 750,
    `Expected fast processing on 200-paragraph page (<750ms), got ${result.metrics.initialProcessingMs}ms`
  );
  console.log(
    `[Benchmark 200-para] total=${result.metrics.initialProcessingMs}ms, traversal=${result.metrics.domTraversalMs}ms, scoring=${result.metrics.scoringMs}ms, nodes=${result.metrics.processedNodes}, candidates=${result.metrics.candidateSentences}, highlights=${result.metrics.highlightedCount}`
  );
});
