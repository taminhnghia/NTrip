/**
 * NTrip V7.0.2 Verification Suite (SMP101–110: Final Map Runtime Verification & CI Gate)
 * Verifies version/SW sync, isolated attempt tokens & timers, absolute worker URL,
 * honest non-faked basemap/render/marker telemetry, zero-false-positive E2E map tests,
 * dedicated Playwright map project & GitHub Actions CI gate, and acceptance docs.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo';

const root = process.cwd();
let passed = 0;
let total = 0;

function test(name: string, fn: () => void) {
  total += 1;
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

const mapSrc = fs.readFileSync(path.resolve(root, 'src/components/maps/NTripSmartMapCanvas.tsx'), 'utf8');
const e2eMapSrc = fs.readFileSync(path.resolve(root, 'e2e/ntrip-map-acceptance.spec.ts'), 'utf8');
const pwConfigSrc = fs.readFileSync(path.resolve(root, 'playwright.config.ts'), 'utf8');
const ciSrc = fs.readFileSync(path.resolve(root, '.github/workflows/ci-e2e.yml'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.resolve(root, 'package.json'), 'utf8')) as {
  version: string;
  scripts: Record<string, string>;
};
const swSrc = fs.readFileSync(path.resolve(root, 'public/sw.js'), 'utf8');

test('1. Release version and SW cache are 7.0.2+ / ntrip-static-v7xx+', () => {
  const meta = readReleaseMetadata(root);
  const verRe = /^(7\.0\.[2-9]\d*|7\.[1-9]\.\d+|8\.\d+\.\d+)$/;
  const swRe = /^ntrip-static-v7\d{2,}$/;
  assert.match(pkg.version, verRe);
  assert.match(meta.version, verRe);
  assert.match(meta.swCacheName, swRe);
  assert.ok(/CACHE_NAME = 'ntrip-static-v7\d{2,}'/.test(swSrc));
});

test('2. Isolated vectorAttemptGen, rasterAttemptGen, and per-attempt timer lists exist', () => {
  assert.ok(mapSrc.includes('let vectorAttemptGen = 0;'));
  assert.ok(mapSrc.includes('let rasterAttemptGen = 0;'));
  assert.ok(mapSrc.includes('scheduleVectorTimer'));
  assert.ok(mapSrc.includes('scheduleRasterTimer'));
  assert.ok(mapSrc.includes('clearTimerList(vectorTimers)'));
  assert.ok(mapSrc.includes('const isAttemptStale = () => isStale() || vectorAttempt !== vectorAttemptGen;'));
  assert.ok(mapSrc.includes('const isRasterStale = () => isStale() || rasterAttempt !== rasterAttemptGen;'));
});

test('3. Worker URL resolved to absolute origin URL & worker errors set workerStatus=error', () => {
  assert.ok(mapSrc.includes('new URL(rawUrl, window.location.origin).href'));
  assert.ok(mapSrc.includes("workerStatus: 'error' as const"));
});

test('4. No faked tilesLoaded=Math.max(...,1) and separated basemap/rendered/markers attributes exist', () => {
  assert.ok(!mapSrc.includes('Math.max(vectorTileCount, 1)'));
  assert.ok(mapSrc.includes('data-engine-initialized='));
  assert.ok(mapSrc.includes('data-basemap-source-ready='));
  assert.ok(mapSrc.includes('data-map-rendered='));
  assert.ok(mapSrc.includes('data-markers-rendered='));
  assert.ok(mapSrc.includes('&& diagnostics.mapRendered'));
});

test('5. Leaflet tileload checks naturalWidth/naturalHeight before counting rendered tiles', () => {
  assert.ok(mapSrc.includes('tileEl.naturalWidth > 0 && tileEl.naturalHeight > 0'));
});

test('6. Map E2E eliminates worker false positive & separates @map-deterministic vs @map-live', () => {
  assert.ok(e2eMapSrc.includes('@map-deterministic'));
  assert.ok(e2eMapSrc.includes('@map-live'));
  assert.ok(e2eMapSrc.includes('expect(diag.workerResponses.length).toBeGreaterThan(0)'));
  assert.ok(e2eMapSrc.includes('test.skip(!webglOk'));
  assert.ok(e2eMapSrc.includes('MOCK_TILE_PNG'));
  assert.ok(e2eMapSrc.includes("toHaveAttribute('data-map-lifecycle', 'RASTER_READY'"));
  assert.ok(e2eMapSrc.includes('img.complete && img.naturalWidth > 0'));
  assert.ok(!e2eMapSrc.includes('networkidle'));
});

test('7. package.json defines test:map, test:map:deterministic, test:map:live, and playwright map project', () => {
  assert.ok(pkg.scripts['test:map']?.includes('--project=map'));
  assert.ok(pkg.scripts['test:map:deterministic']?.includes('@map-deterministic'));
  assert.ok(pkg.scripts['test:map:live']?.includes('@map-live'));
  assert.ok(pwConfigSrc.includes("name: 'map'"));
  assert.ok(pwConfigSrc.includes('ntrip-map-acceptance'));
});

test('8. GitHub Actions CI adds Browser Map Acceptance & Live Provider jobs with zero continue-on-error', () => {
  assert.ok(ciSrc.includes('browser_map:'));
  assert.ok(ciSrc.includes('browser_map_live:'));
  assert.ok(ciSrc.includes('name: Browser Map Acceptance'));
  assert.ok(ciSrc.includes('test:map:deterministic'));
  assert.ok(ciSrc.includes('test:map:live'));
  assert.ok(ciSrc.includes('steps.det_map.outcome'));
  assert.ok(ciSrc.includes('steps.live_map.outcome'));
  assert.ok(ciSrc.includes('playwright-report-map'));
  assert.ok(ciSrc.includes('playwright-report-map-live'));
  assert.ok(ciSrc.includes('browser_map, browser_map_live, deployment_verification'));
  assert.ok(ciSrc.includes('needs.browser_map.result'));
  assert.equal(ciSrc.includes('continue-on-error: true'), false);
});

test('9. Consolidated setup docs and V7.0.2 runtime acceptance report exist', () => {
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_MASTER_SERVICE_SETUP.md')));
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md')));
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_V702_FINAL_RUNTIME_ACCEPTANCE.md')));
});

console.log(`\nNTrip V7.0.2 Verification: ${passed}/${total} passed`);
if (passed !== total) process.exit(1);
