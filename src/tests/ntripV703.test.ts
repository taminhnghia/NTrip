/**
 * NTrip V7.0.3 Verification Suite (SMP111–120: Final D1 & D7 Closure & Acceptance)
 * Verifies version/SW sync, StaysPage map toggle discoverability & wait semantics (D1),
 * 4 isolated geolocation tests without stacked init scripts or false error assertions (D7),
 * preservation of verified D2–D6/D8/L1/L2 tests, and acceptance documentation.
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

const staysSrc = fs.readFileSync(path.resolve(root, 'src/pages/StaysPage.tsx'), 'utf8');
const localV2Src = fs.readFileSync(path.resolve(root, 'src/pages/LocalV2Pages.tsx'), 'utf8');
const e2eMapSrc = fs.readFileSync(path.resolve(root, 'e2e/ntrip-map-acceptance.spec.ts'), 'utf8');
const swSrc = fs.readFileSync(path.resolve(root, 'public/sw.js'), 'utf8');
const ciSrc = fs.readFileSync(path.resolve(root, '.github/workflows/ci-e2e.yml'), 'utf8');

test('1. Release version and SW cache are 7.0.3+ / ntrip-static-v7xx+', () => {
  const meta = readReleaseMetadata(root);
  const verRe = /^(7\.0\.[3-9]\d*|7\.[1-9]\.\d+|8\.\d+\.\d+)$/;
  const swRe = /^ntrip-static-v7\d{2,}$/;
  assert.match(meta.version, verRe);
  assert.match(meta.swCacheName, swRe);
  assert.ok(/CACHE_NAME = 'ntrip-static-v7\d{2,}'/.test(swSrc));
});

test('2. StaysPage exposes stable stays-view-map-btn, aria-pressed, and visible Map label', () => {
  assert.ok(staysSrc.includes('data-testid={`stays-view-${mode}-btn`}'));
  assert.ok(staysSrc.includes('aria-pressed={search.viewMode === mode}'));
  assert.ok(staysSrc.includes("mode === 'map' && <span"));
});

test('3. D1 waits deterministically for stays-view-map-btn before clicking (no instant isVisible skip)', () => {
  assert.ok(e2eMapSrc.includes("locator('[data-testid=\"stays-view-map-btn\"]')"));
  assert.ok(e2eMapSrc.includes("toHaveAttribute('aria-pressed', 'true')"));
  assert.ok(!e2eMapSrc.includes('mapToggle.isVisible().catch'));
});

test('4. NearMeV2Page separates granted confirmation banner from denied/timeout/unavailable notice', () => {
  assert.ok(localV2Src.includes('data-user-coords='));
  assert.ok(localV2Src.includes('data-radius-km='));
  assert.ok(localV2Src.includes('data-testid="near-me-geo-granted"'));
  assert.ok(localV2Src.includes("geoState === 'granted' && userCoords"));
  assert.ok(localV2Src.includes('data-testid="near-me-geo-notice"'));
});

test('5. D7 is split into 4 isolated tests (D7a–D7d) with no looped addInitScript accumulation', () => {
  for (const label of ['D7a.', 'D7b.', 'D7c.', 'D7d.']) {
    assert.ok(e2eMapSrc.includes(label), `Missing isolated geolocation test: ${label}`);
  }
  assert.ok(e2eMapSrc.includes("toHaveCount(0)")); // granted asserts zero error notice
  assert.ok(e2eMapSrc.includes("data-user-coords', '11.9404,108.4583'"));
  assert.ok(e2eMapSrc.includes("selectOption('phu-quoc')"));
  assert.ok(e2eMapSrc.includes("selectOption('da-nang')"));
  assert.ok(e2eMapSrc.includes("selectOption('ha-noi')"));
  assert.ok(!e2eMapSrc.includes('for (const s of scenarios)'));
});

test('6. Verified map tests D2–D6, D8, L1, L2 remain intact and CI has zero continue-on-error', () => {
  for (const id of ['D2.', 'D3.', 'D4.', 'D5.', 'D6.', 'D8.', 'L1.', 'L2.']) {
    assert.ok(e2eMapSrc.includes(id), `Missing preserved test: ${id}`);
  }
  assert.equal(ciSrc.includes('continue-on-error: true'), false);
});

test('7. Setup docs and V7.0.3 acceptance report exist', () => {
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_MASTER_SERVICE_SETUP.md')));
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md')));
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_V703_FINAL_ACCEPTANCE.md')));
});

console.log(`\nNTrip V7.0.3 Verification: ${passed}/${total} passed`);
if (passed !== total) process.exit(1);
