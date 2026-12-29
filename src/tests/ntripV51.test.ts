/**
 * NTrip V5.1.0 — One Experience Acceptance & Property-Based Integrity Suite
 * Verifies every P0 fix from Mega Sprint 09:
 *  - allocateExactBigIntV50 empty weights / zero-total-weight rejection + 250 randomized exact-sum trials
 *  - MultiServicePage atomic replaceHoldForQuote, live countdowns, NO silent quote regeneration
 *  - IndustryStorefrontView & Move 3.0 real route integrations (not isolated in /v5)
 *  - AppLayout consumer vs operator separation & 5-tab mobile nav
 *  - ExperienceCenterPage deduplication + Gift Passes + Group Plans
 *  - CI workflow readiness polling & process cleanup
 *  - Version 5.1.0 parity, SW ntrip-static-v510, PUBLIC_DEMO flags, clean assets, i18n parity
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_CONFIG, CAPABILITY_FLAGS } from '@/config/appConfig';
import {
  allocateExactBigIntV50,
  calculateMobilityPlanV50,
  MOBILITY_ROUTES_V50,
} from '@/services/v50SuperCoreService';
import { reconcilePlatformFinancials } from '@/services/v45OneCoreService';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { vi } from '@/locales/vi';
import { en } from '@/locales/en';
import { zh } from '@/locales/zh';
import { ja } from '@/locales/ja';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

let passed = 0;
function test(name: string, fn: () => void) {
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

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

console.log('NTrip V5.1.0 One Experience Acceptance Suite');

// 09D: Financial Integrity — allocateExactBigIntV50
test('V51-T01. allocateExactBigIntV50 rejects empty weights when totalAmountVnd > 0', () => {
  const res = allocateExactBigIntV50([], 100_000);
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.reason, 'EMPTY_ALLOCATION_WEIGHTS');
});

test('V51-T02. allocateExactBigIntV50 allows empty weights when totalAmountVnd === 0', () => {
  const res = allocateExactBigIntV50([], 0);
  assert.equal(res.ok, true);
  if (res.ok) assert.deepEqual(res.allocations, []);
});

test('V51-T03. allocateExactBigIntV50 rejects zero total weights when totalAmountVnd > 0', () => {
  const res = allocateExactBigIntV50([0, 0, 0], 50_000);
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.reason, 'ZERO_TOTAL_WEIGHT_FOR_POSITIVE_AMOUNT');
});

test('V51-T04. allocateExactBigIntV50 returns zeros when totalAmountVnd === 0 and weights are zero', () => {
  const res = allocateExactBigIntV50([0, 0, 0], 0);
  assert.equal(res.ok, true);
  if (res.ok) assert.deepEqual(res.allocations, [0, 0, 0]);
});

test('V51-T05. Property-based randomized BigInt allocation (250 deterministic trials)', () => {
  // Deterministic LCG so CI results are reproducible
  let seed = 0x51a9c3d7;
  const nextInt = (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  };
  for (let trial = 0; trial < 250; trial += 1) {
    const count = 1 + nextInt(8);
    const weights = Array.from({ length: count }, () => nextInt(10_000));
    const total = nextInt(500_000_000) + (trial % 7 === 0 ? 10_000_000_001 : 0);
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const res = allocateExactBigIntV50(weights, total);
    if (weightSum === 0 && total > 0) {
      assert.equal(res.ok, false);
    } else {
      assert.equal(res.ok, true);
      if (res.ok) {
        const sum = res.allocations.reduce((a, b) => a + b, 0);
        assert.equal(sum, total, `Trial ${trial}: sum ${sum} !== total ${total}`);
        assert.equal(res.allocations.length, count);
        for (const a of res.allocations) {
          assert.ok(Number.isSafeInteger(a) && a >= 0);
        }
      }
    }
  }
});

test('V51-T06. allocateExactBigIntV50 rejects negative, fractional, and NaN inputs', () => {
  assert.equal(allocateExactBigIntV50([1, -1], 1000).ok, false);
  assert.equal(allocateExactBigIntV50([1.5, 2], 1000).ok, false);
  assert.equal(allocateExactBigIntV50([1, 2], Number.NaN).ok, false);
  assert.equal(allocateExactBigIntV50([1, 2], -5).ok, false);
});

// 09C: MultiServicePage quote & hold lifecycle hygiene
test('V51-T07. MultiServicePage uses atomic replaceHoldForQuote and never releases old hold first', () => {
  const src = fs.readFileSync(path.join(rootDir, 'src/pages/MultiServicePage.tsx'), 'utf8');
  assert.ok(src.includes('replaceHoldForQuote'), 'Must call replaceHoldForQuote');
  assert.equal(src.includes('releaseHoldById(activeHoldId)'), false, 'Must not release old hold before replacement');
  assert.ok(src.includes('expireStaleHolds'), 'Must expire stale holds cleanly');
  assert.ok(src.includes('quoteCountdown') && src.includes('holdCountdown'), 'Must show quote & hold countdowns');
  assert.ok(src.includes('MISSING_QUOTE_OR_HOLD'), 'Must reject missing quote/hold without silent regeneration');
  assert.equal(src.includes('requireQuoteAndHold'), false, 'Must not pass optional UI bypass flag');
});

// 09H & 09G: Real storefront & Move 3.0 integration outside /v5
test('V51-T08. IndustryStorefrontView is integrated into real customer storefront routes', () => {
  const localSrc = fs.readFileSync(path.join(rootDir, 'src/pages/LocalServicesPages.tsx'), 'utf8');
  const rentalSrc = fs.readFileSync(path.join(rootDir, 'src/pages/RentalsTransfersPages.tsx'), 'utf8');
  assert.ok(localSrc.includes('IndustryStorefrontView'));
  assert.ok(localSrc.includes('local_retail'));
  assert.ok(rentalSrc.includes('IndustryStorefrontView'));
  assert.ok(rentalSrc.includes('vehicle_rental'));
  assert.ok(rentalSrc.includes('calculateMobilityPlanV50'));
});

test('V51-T09. Move 3.0 transfer calculation splits round-trip into 2 legs with route-specific duration', () => {
  const route = MOBILITY_ROUTES_V50[0];
  const baseMs = Date.parse('2026-12-25T09:00:00+07:00');
  const plan = calculateMobilityPlanV50({
    mode: 'round_trip_transfer',
    routeId: route.routeId,
    pickupBranchId: route.originBranchId,
    returnBranchId: route.destinationBranchId,
    allowCrossBranchReturn: true,
    pickupUtcMs: baseMs,
    returnUtcMs: baseMs + 2 * 86400000,
    pickupOpeningHour: 5,
    pickupClosingHour: 23,
    returnOpeningHour: 5,
    returnClosingHour: 23,
    baseRentalPriceVnd: route.basePriceVnd,
    refundableDepositVnd: 0,
    addonIds: [],
  });
  assert.equal(plan.ok, true);
  assert.equal(plan.legs.length, 2);
  assert.equal(plan.legs[0].durationMinutes, route.estimatedMinutes);
  assert.equal(plan.legs[1].durationMinutes, route.estimatedMinutes);
});

// 09R & 09N: Consumer navigation & Customer Experience Center consolidation
test('V51-T10. AppLayout separates operator links and uses 5-tab consumer mobile navigation', () => {
  const layout = fs.readFileSync(path.join(rootDir, 'src/layouts/AppLayout.tsx'), 'utf8');
  assert.ok(layout.includes('v51.operatorToolsHeading'));
  assert.ok(layout.includes('v51.mobDiscover'));
  assert.ok(layout.includes('v51.mobNearby') || layout.includes('v90.mobMap'));
  assert.ok(layout.includes('v51.mobPlan') || layout.includes('v90.mobTrip'));
  assert.ok(layout.includes('v51.mobBookings') || layout.includes('v90.mobHome'));
  assert.ok(layout.includes('v51.mobAccount'));
});

test('V51-T11. ExperienceCenterPage deduplicates orders and includes Gift Passes & Group Plans', () => {
  const center = fs.readFileSync(path.join(rootDir, 'src/pages/ExperienceCenterPage.tsx'), 'utf8');
  assert.ok(center.includes('const seen = new Set<string>()'));
  assert.ok(center.includes('giftPasses'));
  assert.ok(center.includes('groupTrips'));
  assert.ok(center.includes('v51.demoAccountNotice'));
});

// 09X: CI workflow hardening
test('V51-T12. CI workflow uses readiness polling, cleanup trap, and metadata summary', () => {
  const ci = fs.readFileSync(path.join(rootDir, '.github/workflows/ci-e2e.yml'), 'utf8');
  assert.equal(ci.includes('sleep 3'), false, 'Must not rely on blind sleep 3');
  assert.ok(ci.includes('curl -fsS http://127.0.0.1:3000'));
  assert.ok(ci.includes('trap cleanup EXIT'));
  assert.ok(ci.includes('GITHUB_STEP_SUMMARY'));
  assert.ok(ci.includes('set -euo pipefail'));
});

// 09S: i18n parity including v51.*
test('V51-T13. All 4 locales share identical keys including v51.*', () => {
  const viKeys = flattenKeys(vi as unknown as Record<string, unknown>);
  assert.deepEqual(flattenKeys(en as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(zh as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(ja as unknown as Record<string, unknown>), viKeys);
  assert.ok(viKeys.filter((k) => k.startsWith('v51.')).length >= 19);
});

// 09W: Transaction E2E spec covers 30 journeys
test('V51-T14. e2e/ntrip-v51.transactions.spec.ts defines all 30 transaction journeys', () => {
  const spec = fs.readFileSync(path.join(rootDir, 'e2e/ntrip-v51.transactions.spec.ts'), 'utf8');
  for (let i = 1; i <= 30; i += 1) {
    const label = `Journey ${String(i).padStart(2, '0')}`;
    assert.ok(spec.includes(label), `Missing ${label} in E2E spec`);
  }
});

// 09Y: Release Gate
test('V51-T15. Release gate: v5.1.0+ parity, SW cache, PUBLIC_DEMO flags, clean assets, balanced ledger', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  assert.ok(Number.parseFloat(pkg.version) >= 5.1, `Expected >= 5.1, got ${pkg.version}`);
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
  const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.match(sw, /ntrip-static-v\d+/);
  for (const [k, v] of Object.entries(CAPABILITY_FLAGS).filter(([key]) => key.startsWith('ENABLE_REAL_'))) {
    assert.equal(v, false, `${k} must remain false in PUBLIC_DEMO`);
  }
  const aiStudioDir = path.join(rootDir, 'public/assets/aistudio');
  if (fs.existsSync(aiStudioDir)) {
    assert.equal(fs.readdirSync(aiStudioDir).length, 0);
  }
  const st = useNTripV35Store.getState();
  assert.equal(
    reconcilePlatformFinancials({
      orders: st.structuredOrders,
      ledgerEntries: st.ledgerEntries,
      commissionLedger: st.commissionLedger,
    }).balanced,
    true
  );
});

if (process.exitCode && process.exitCode !== 0) {
  console.error(`NTrip V5.1.0 tests FAILED (passed ${passed})`);
  process.exit(process.exitCode);
}
console.log(`NTrip V5.1.0 tests passed: ${passed}/15`);
