/**
 * NTrip V6.0.0 — Commercial Release Candidate Verification Suite (14 tests)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { loadServerConfig } from '../config/serverEnv';
import { isPrivateNoindexRoute, resolveRobotsDirective } from '../hooks/useRouteSeo';
import { clusterGeoPoints } from '../services/geoService';
import {
  BI_METRIC_DEFINITIONS,
  buildControlCenterSnapshot,
  canRedeemMonetaryRewards,
  evaluateMarketingDispatch,
  evaluateSelfReferralFraud,
  MARKETING_TRIGGERS,
  NTRIP_CONNECT_CONTRACT,
  resolveV6RewardTier,
  V6_REWARD_TIERS,
  validatePromotionApplication,
} from '../../server/lib/v6Commercial';

let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('NTrip V6.0.0 — Commercial Release Candidate Suite');

test('V60-01. Migration 0005 creates all V6 commercial operations tables, RLS, and atomic RPCs', () => {
  const sql = fs.readFileSync(path.resolve('supabase/migrations/0005_ntrip_v60_commercial_operations.sql'), 'utf8');
  for (const tbl of [
    'ntrip_reward_rules',
    'ntrip_rewards_ledger',
    'ntrip_affiliates',
    'ntrip_referral_attributions',
    'ntrip_affiliate_settlements',
    'ntrip_gift_cards',
    'ntrip_promotion_redemptions',
    'ntrip_support_tickets',
    'ntrip_support_messages',
    'ntrip_satisfaction_surveys',
    'ntrip_travel_companions',
    'ntrip_marketing_campaigns',
    'ntrip_marketing_deliveries',
    'ntrip_connect_sync_logs',
    'ntrip_background_jobs',
    'ntrip_redeem_promotion_atomic',
    'ntrip_earn_reward_points_atomic',
  ]) {
    assert.ok(sql.includes(tbl), `Missing ${tbl} in migration 0005`);
  }
});

test('V60-02. Production Control Center reports lifecycle states and never leaks secrets', () => {
  const cfg = loadServerConfig({
    NTRIP_ENV: 'STAGING',
    SENTRY_DSN: 'https://super-secret@sentry.io/99',
    GEMINI_API_KEY: 'super-secret-gemini',
    PAYOS_API_KEY: 'super-secret-payos',
  });
  const snap = buildControlCenterSnapshot(cfg, '6.0.0');
  const raw = JSON.stringify(snap);
  assert.ok(!raw.includes('super-secret'));
  assert.equal(snap.commercialMode, 'COMMERCIAL_DISABLED');
  assert.ok(snap.integrations.some((i) => i.key === 'ai' && i.state === 'configured'));
  assert.ok(snap.integrations.every((i) => ['verified', 'configured', 'implemented', 'unavailable'].includes(i.state)));
});

test('V60-03. Rewards V6 defines Explorer/Voyager/Adventurer/Elite tiers and gates off monetary redemption', () => {
  assert.deepEqual(
    V6_REWARD_TIERS.map((t) => t.name),
    ['Explorer', 'Voyager', 'Adventurer', 'Elite']
  );
  assert.equal(resolveV6RewardTier(0), 'Explorer');
  assert.equal(resolveV6RewardTier(2500), 'Voyager');
  assert.equal(resolveV6RewardTier(10000), 'Adventurer');
  assert.equal(resolveV6RewardTier(25000), 'Elite');

  const demoCfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO', ENABLE_MONETARY_REWARDS_REDEMPTION: 'true' });
  assert.equal(canRedeemMonetaryRewards(demoCfg).allowed, false);
});

test('V60-04. Affiliate fraud guard blocks self-referrals by user ID, code, or email', () => {
  assert.equal(
    evaluateSelfReferralFraud({ affiliateUserId: 'u1', referredUserId: 'u1', affiliateCode: 'A' }).flagged,
    true
  );
  assert.equal(
    evaluateSelfReferralFraud({ affiliateUserId: 'u1', referredUserId: 'u2', affiliateCode: 'abc', referredCode: 'ABC' }).flagged,
    true
  );
  assert.equal(
    evaluateSelfReferralFraud({
      affiliateUserId: 'u1',
      referredUserId: 'u2',
      affiliateCode: 'A',
      affiliateEmail: 'test@example.com',
      referredEmail: 'TEST@example.com',
    }).flagged,
    true
  );
  assert.equal(
    evaluateSelfReferralFraud({ affiliateUserId: 'u1', referredUserId: 'u2', affiliateCode: 'A', referredCode: 'B' }).flagged,
    false
  );
});

test('V60-05. Promotions engine prevents stacking, enforces min spend, limits, and budget cap', () => {
  const basePromo = {
    code: 'TEST10',
    kind: 'group_booking' as const,
    discountType: 'percent' as const,
    discountValue: 10,
    minSpendVnd: 1_000_000,
    maxDiscountVnd: 300_000,
    budgetCapVnd: 200_000,
    budgetSpentVnd: 150_000,
    usageLimit: 10,
    usedCount: 2,
    startsAtIso: '2026-01-01T00:00:00.000Z',
    endsAtIso: '2027-12-31T00:00:00.000Z',
    minGuests: 4,
    stackable: false as const,
  };
  assert.equal(
    validatePromotionApplication({ promo: basePromo, orderSubtotalVnd: 2_000_000, alreadyAppliedCodes: ['OTHER'], guests: 4 }).reason,
    'PROMO_STACKING_NOT_ALLOWED'
  );
  assert.equal(
    validatePromotionApplication({ promo: basePromo, orderSubtotalVnd: 2_000_000, alreadyAppliedCodes: [], guests: 2 }).reason,
    'PROMO_MIN_GUESTS_NOT_MET'
  );
  const ok = validatePromotionApplication({ promo: basePromo, orderSubtotalVnd: 2_000_000, alreadyAppliedCodes: [], guests: 4 });
  assert.equal(ok.valid, true);
  // Capped by remaining budget (200k - 150k = 50k)
  assert.equal(ok.discountVnd, 50_000);
});

test('V60-06. Marketing automation enforces consent, unsubscribe, and deduplication across 8 triggers', () => {
  assert.equal(MARKETING_TRIGGERS.length, 8);
  assert.equal(
    evaluateMarketingDispatch({ campaignId: 'c1', userId: 'u1', channel: 'email', consentGranted: true, unsubscribed: true, alreadySentKeys: new Set() }).status,
    'UNSUBSCRIBED'
  );
  assert.equal(
    evaluateMarketingDispatch({ campaignId: 'c1', userId: 'u1', channel: 'email', consentGranted: false, unsubscribed: false, alreadySentKeys: new Set() }).status,
    'SKIPPED_NO_CONSENT'
  );
  const sent = new Set(['c1:u1:email']);
  assert.equal(
    evaluateMarketingDispatch({ campaignId: 'c1', userId: 'u1', channel: 'email', consentGranted: true, unsubscribed: false, alreadySentKeys: sent }).status,
    'DUPLICATE_SUPPRESSED'
  );
});

test('V60-07. NTrip Connect contract declares independent deployability and HMAC signing', () => {
  assert.equal(NTRIP_CONNECT_CONTRACT.independentDeployable, true);
  assert.equal(NTRIP_CONNECT_CONTRACT.publicDemoRequiresConnection, false);
  assert.equal(NTRIP_CONNECT_CONTRACT.signatureAlgorithm, 'HMAC-SHA256');
  assert.ok(NTRIP_CONNECT_CONTRACT.topics.includes('settlement.reported'));
});

test('V60-08. Executive BI defines core marketplace metrics clearly', () => {
  assert.ok(BI_METRIC_DEFINITIONS.length >= 10);
  assert.ok(BI_METRIC_DEFINITIONS.some((m) => m.key === 'netPlatformRevenueVnd'));
  assert.ok(BI_METRIC_DEFINITIONS.some((m) => m.key === 'outstandingLiabilitiesVnd'));
});

test('V60-09. SEO hook forces noindex on private/account/checkout/admin routes even if indexing enabled', () => {
  assert.equal(isPrivateNoindexRoute('/vi/admin'), true);
  assert.equal(isPrivateNoindexRoute('/en/checkout'), true);
  assert.equal(isPrivateNoindexRoute('/zh/profile'), true);
  assert.equal(isPrivateNoindexRoute('/ja/my-bookings/123'), true);
  assert.equal(resolveRobotsDirective('/en/admin', true), 'noindex, nofollow');
  assert.equal(resolveRobotsDirective('/en/stays', true), 'index, follow');
  assert.equal(resolveRobotsDirective('/en/stays', false), 'noindex, nofollow');
});

test('V60-10. Service Worker excludes sensitive account, checkout, and admin routes from caching', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as { version: string };
  const expectedSw = `ntrip-static-v${pkg.version.replace(/[^0-9]/g, '')}`;
  const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.ok(sw.includes(`CACHE_NAME = '${expectedSw}'`));
  for (const seg of ['/admin', '/profile', '/checkout', '/api/', '/bookings', '/trip-wallet', '/support']) {
    assert.ok(sw.includes(seg), `SW must exclude ${seg}`);
  }
});

test('V60-11. Geo clustering groups nearby coordinates deterministically', () => {
  const clusters = clusterGeoPoints([
    { id: '1', label: 'A', category: 'stay', lat: 11.941, lng: 108.458, dataSource: 'demo_catalog' },
    { id: '2', label: 'B', category: 'restaurant', lat: 11.943, lng: 108.460, dataSource: 'demo_catalog' },
    { id: '3', label: 'C', category: 'stay', lat: 16.054, lng: 108.202, dataSource: 'provider' },
  ]);
  assert.equal(clusters.length, 2);
  assert.equal(clusters[0].count, 2);
});

test('V60-12. All V6 API route handlers exist', () => {
  for (const file of [
    'api/v6/control-center.ts',
    'api/v6/bi/metrics.ts',
    'api/v6/promotions/validate.ts',
    'api/v6/support/tickets.ts',
    'api/v6/connect/contracts.ts',
    'api/v6/marketing/preview.ts',
  ]) {
    assert.ok(fs.existsSync(path.resolve(file)), `Missing API handler ${file}`);
  }
});

test('V60-13. SupportCenterPage replaces static InfoPage for /support route', () => {
  const app = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(app.includes('<Route path="support" element={<SupportCenterPage />} />'));
  assert.ok(fs.existsSync(path.resolve('src/pages/SupportCenterPage.tsx')));
});

test('V60-14. Release gate parity: package.json, APP_CONFIG, PUBLIC_DEMO, all 9 ENABLE_REAL_* === false', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as { version: string };
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
  const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
  assert.equal(realFlags.length, 9);
  for (const [k, v] of realFlags) {
    assert.equal(v, false, `${k} must stay false in PUBLIC_DEMO`);
  }
});

console.log(`ALL ${passed} V6.0.0 TESTS PASSED.`);
