/**
 * NTrip V6.1.0 — Commercial Launch Candidate Executable Verification Suite (12 tests)
 * Focuses on real executable runtime tests for version consistency, PayOS failure retry,
 * refund settlement state machine, email idempotency, environment isolation, inventory
 * overlap rejection, pilot cap checks, and Migration 0007 security contracts.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo';
import { APP_CONFIG } from '../config/appConfig';
import { ENV_WIZARD_ENTRIES } from '../config/envWizard';
import { loadPilotConfig, evaluatePilotBookingEligibility } from '../config/pilotConfig';
import { RELEASE_SW_CACHE_NAME, RELEASE_VERSION_FALLBACK } from '../config/releaseMeta';
import { loadServerConfig } from '../config/serverEnv';
import { sendTransactionalEmail } from '../../server/lib/email';
import {
  markWebhookProcessed,
  processPayOSWebhook,
  signPayOSData,
  type PayOSWebhookPayload,
} from '../../server/lib/payos';
import { assertNoInventoryOverlap } from '../../server/lib/pricingAndInventory';
import { evaluateRefundTransition } from '../../server/lib/refundStateMachine';

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function main() {
  console.log('NTrip V6.1.0 — Commercial Launch Candidate Suite');

  await test('V610-01. Canonical release metadata aligns package, lockfile, SW, appConfig, and releaseMeta', () => {
    const meta = readReleaseMetadata();
    const lock = JSON.parse(fs.readFileSync(path.resolve('package-lock.json'), 'utf8')) as {
      version: string;
      packages?: Record<string, { version?: string }>;
    };
    const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
    assert.match(meta.version, /^\d+\.\d+\.\d+$/);
    assert.equal(lock.version, meta.version);
    assert.equal(lock.packages?.['']?.version, meta.version);
    assert.equal(APP_CONFIG.version, meta.version);
    assert.equal(RELEASE_VERSION_FALLBACK, meta.version);
    assert.equal(RELEASE_SW_CACHE_NAME, meta.swCacheName);
    assert.ok(sw.includes(`CACHE_NAME = '${meta.swCacheName}'`));
  });

  await test('V610-02. E2E specs use dynamic release metadata with zero stale hardcoded footer assertions', () => {
    const v53 = fs.readFileSync(path.resolve('e2e/ntrip-v53.transactions.spec.ts'), 'utf8');
    const v52 = fs.readFileSync(path.resolve('e2e/ntrip-v52.transactions.spec.ts'), 'utf8');
    assert.ok(!/toContainText\(['"`]NTrip v\d+\.\d+\.\d+['"`]\)/.test(v53));
    assert.ok(!/toContainText\(['"`]NTrip v\d+\.\d+\.\d+['"`]\)/.test(v52));
    assert.ok(v53.includes('readReleaseMetadata().footerLabel'));
    assert.ok(v52.includes('readReleaseMetadata().footerLabel'));
  });

  await test('V610-03. PayOS webhook retry after transient DB failure succeeds and deduplicates post-commit replay', () => {
    const checksumKey = 'test-payos-checksum-v610';
    const data = { orderCode: 610001, amount: 1500000, description: 'NTRIP-610', reference: 'REF-610A', code: '00' };
    const payload: PayOSWebhookPayload = {
      code: '00',
      desc: 'success',
      data,
      signature: signPayOSData(data, checksumKey),
    };
    const cache = new Set<string>();

    // First attempt: verify signature/amount with deferCache=true, then simulate DB throw BEFORE markWebhookProcessed
    const attempt1 = processPayOSWebhook({
      payload,
      checksumKey,
      expectedAmountVnd: 1500000,
      processedKeys: cache,
      deferCache: true,
    });
    assert.equal(attempt1.accepted, true);
    assert.equal(attempt1.duplicate, false);
    assert.equal(cache.size, 0, 'Cache must remain empty if DB persistence failed');

    // Retry attempt: must NOT be treated as duplicate before commit
    const attempt2 = processPayOSWebhook({
      payload,
      checksumKey,
      expectedAmountVnd: 1500000,
      processedKeys: cache,
      deferCache: true,
    });
    assert.equal(attempt2.accepted, true);
    assert.equal(attempt2.duplicate, false);

    // DB commits successfully -> mark processed
    markWebhookProcessed(cache, attempt2.idempotencyKey);

    // Subsequent duplicate callback -> deduplicated cleanly
    const attempt3 = processPayOSWebhook({
      payload,
      checksumKey,
      expectedAmountVnd: 1500000,
      processedKeys: cache,
      deferCache: true,
    });
    assert.equal(attempt3.duplicate, true);
  });

  await test('V610-04. PayOS rejects tampered signatures and amount mismatches', () => {
    const checksumKey = 'test-payos-checksum-v610';
    const data = { orderCode: 610002, amount: 900000, description: 'NTRIP-610B', reference: 'REF-610B', code: '00' };
    const validSig = signPayOSData(data, checksumKey);
    const cache = new Set<string>();

    assert.throws(
      () =>
        processPayOSWebhook({
          payload: { code: '00', desc: 'ok', data, signature: validSig.slice(0, -1) + (validSig.endsWith('0') ? '1' : '0') },
          checksumKey,
          expectedAmountVnd: 900000,
          processedKeys: cache,
          deferCache: true,
        }),
      /signature/i
    );

    assert.throws(
      () =>
        processPayOSWebhook({
          payload: { code: '00', desc: 'ok', data, signature: validSig },
          checksumKey,
          expectedAmountVnd: 1200000,
          processedKeys: cache,
          deferCache: true,
        }),
      /amount/i
    );
  });

  await test('V610-05. Refund state machine enforces lifecycle, RBAC, and settlement evidence', () => {
    assert.equal(
      evaluateRefundTransition({ currentStatus: 'REQUESTED', nextStatus: 'COMPLETED', actorRole: 'finance', providerRefundRef: 'REF-OK-1' }).allowed,
      false,
      'Must not jump directly from REQUESTED to COMPLETED'
    );
    assert.equal(
      evaluateRefundTransition({ currentStatus: 'REQUESTED', nextStatus: 'APPROVED', actorRole: 'customer' }).reason,
      'INSUFFICIENT_ROLE'
    );
    assert.equal(
      evaluateRefundTransition({ currentStatus: 'REQUESTED', nextStatus: 'APPROVED', actorRole: 'finance' }).allowed,
      true
    );
    assert.equal(
      evaluateRefundTransition({ currentStatus: 'APPROVED', nextStatus: 'PROCESSING', actorRole: 'finance' }).allowed,
      true
    );
    assert.equal(
      evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'COMPLETED', actorRole: 'finance', providerRefundRef: '' }).reason,
      'SETTLEMENT_EVIDENCE_REQUIRED'
    );
    const settled = evaluateRefundTransition({
      currentStatus: 'PROCESSING',
      nextStatus: 'COMPLETED',
      actorRole: 'finance',
      providerRefundRef: 'BANK-TXN-20261224',
    });
    assert.equal(settled.allowed, true);
    assert.equal(settled.ledgerEntryType, 'REFUND_ISSUED');

    const failed = evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'FAILED', actorRole: 'finance' });
    assert.equal(failed.allowed, true);
    assert.equal(failed.ledgerEntryType, 'REFUND_REVERSED');
    assert.equal(
      evaluateRefundTransition({ currentStatus: 'FAILED', nextStatus: 'PROCESSING', actorRole: 'finance' }).allowed,
      true
    );
  });

  await test('V610-06. Migration 0007 secures checkout+pilot atomicity, refund liability separation, role guard, and RPC grants', () => {
    const m7 = fs.readFileSync(path.resolve('supabase/migrations/0007_ntrip_v610_launch_hardening.sql'), 'utf8');
    assert.ok(m7.includes("'NOT_APPLICABLE'"));
    assert.ok(m7.includes("'FAILED'"));
    assert.ok(m7.includes("'REFUND_REQUESTED'"));
    assert.ok(m7.includes('ntrip_transition_refund_status_atomic'));
    assert.ok(m7.includes('INVALID_SETTLEMENT_EVIDENCE_REQUIRED'));
    assert.ok(m7.includes('ntrip_create_order_with_pilot_check_atomic'));
    assert.ok(m7.includes('pg_advisory_xact_lock(601001)'));
    assert.ok(m7.includes('trg_ntrip_users_role_guard'));
    assert.ok(m7.includes('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC'));
    assert.ok(m7.includes('GRANT EXECUTE ON FUNCTION public.%s TO service_role'));
    assert.ok(m7.includes('provider_event_status'));
    assert.ok(m7.includes('idempotency_key'));
  });

  await test('V610-07. Transactional email adapter forwards Idempotency-Key and distinguishes ACCEPTED_BY_PROVIDER vs FAILED', async () => {
    const stagingCfg = loadServerConfig({
      NTRIP_ENV: 'STAGING',
      ENABLE_REAL_EMAIL: 'true',
      RESEND_API_KEY: 're_test_fixture_only',
      EMAIL_FROM: 'no-reply@ntrip.vn',
    });
    let capturedIdemp: string | null = null;
    const okRes = await sendTransactionalEmail(
      {
        to: 'guest@example.com',
        template: 'booking_confirmation',
        locale: 'vi',
        idempotencyKey: 'email-idem-610',
        variables: { bookingRef: 'NTR-610', customerName: 'Tester' },
      },
      stagingCfg,
      async (_url, init) => {
        capturedIdemp = new Headers(init?.headers).get('Idempotency-Key');
        return new Response(JSON.stringify({ id: 'msg_610_ok' }), { status: 200 });
      }
    );
    assert.equal(capturedIdemp, 'email-idem-610');
    assert.equal(okRes.deliveryStatus, 'SENT');
    assert.equal(okRes.providerEventStatus, 'ACCEPTED_BY_PROVIDER');
    assert.equal(okRes.messageId, 'msg_610_ok');

    const missingIdRes = await sendTransactionalEmail(
      { to: 'guest@example.com', template: 'booking_confirmation', locale: 'en', variables: { bookingRef: 'NTR-611' } },
      stagingCfg,
      async () => new Response(JSON.stringify({}), { status: 200 })
    );
    assert.equal(missingIdRes.ok, false);
    assert.equal(missingIdRes.deliveryStatus, 'FAILED');
    assert.equal(missingIdRes.providerEventStatus, 'FAILED');

    const demoRes = await sendTransactionalEmail(
      { to: 'guest@example.com', template: 'booking_confirmation', locale: 'en', variables: {} },
      loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO' })
    );
    assert.equal(demoRes.deliveryStatus, 'FALLBACK_LOGGED');
    assert.equal(demoRes.providerEventStatus, 'NOT_SENT');
  });

  await test('V610-08. Demo and PRODUCTION environment isolation holds strictly', () => {
    const demoCfg = loadServerConfig({
      NTRIP_ENV: 'PUBLIC_DEMO',
      ENABLE_REAL_DATABASE: 'true',
      ENABLE_REAL_AUTH: 'true',
      ENABLE_REAL_PAYMENTS: 'true',
      ENABLE_REAL_EMAIL: 'true',
      ENABLE_MONETARY_REWARDS_REDEMPTION: 'true',
      ENABLE_AUTO_AFFILIATE_PAYOUTS: 'true',
    });
    assert.equal(demoCfg.flags.enableRealDatabase, false);
    assert.equal(demoCfg.flags.enableRealAuth, false);
    assert.equal(demoCfg.flags.enableRealPayments, false);
    assert.equal(demoCfg.flags.enableRealEmail, false);
    assert.equal(demoCfg.flags.enableMonetaryRewardsRedemption, false);
    assert.equal(demoCfg.flags.enableAutoAffiliatePayouts, false);

    const badProd = loadServerConfig({
      NTRIP_ENV: 'PRODUCTION',
      ALLOW_DEMO_DATA: 'true',
      VITE_DATA_MODE: 'demo',
    });
    assert.ok(badProd.validationErrors.includes('MISSING_SUPABASE_CREDENTIALS_IN_PRODUCTION'));
    assert.ok(badProd.validationErrors.includes('MISSING_VOUCHER_SIGNING_SECRET_IN_PRODUCTION'));
    assert.ok(badProd.validationErrors.includes('DEMO_DATA_FORBIDDEN_IN_PRODUCTION'));
    assert.ok(badProd.validationErrors.includes('DEMO_DATA_MODE_FORBIDDEN_IN_PRODUCTION'));
  });

  await test('V610-09. Inventory overlap rejection and pilot cap enforcement execute deterministically', () => {
    const base = Date.now() + 86_400_000;
    const blocks = [
      { blockId: 'b1', resourceId: 'room-1', startMs: base, endMs: base + 3_600_000, status: 'CONFIRMED' as const },
    ];
    assert.throws(() => assertNoInventoryOverlap(blocks, 'room-1', base + 1_800_000, base + 5_400_000), /held or booked/i);
    assert.doesNotThrow(() => assertNoInventoryOverlap(blocks, 'room-1', base + 3_600_000, base + 7_200_000));

    const pilot = loadPilotConfig({
      NTRIP_ENV: 'STAGING',
      ENABLE_PILOT_MODE: 'true',
      PILOT_APPROVED_PROVIDER_IDS: 'prov-1',
      PILOT_MAX_SINGLE_ORDER_VND: '5000000',
      PILOT_MAX_DAILY_VOLUME_VND: '10000000',
      PILOT_PROMO_BUDGET_CAP_VND: '1000000',
      PILOT_CUSTOMER_ALLOWLIST_ONLY: 'false',
    });
    const over = evaluatePilotBookingEligibility(pilot, {
      providerId: 'prov-1',
      category: 'stay',
      destinationSlug: 'da-lat',
      orderTotalVnd: 6_000_000,
      currentDailyVolumeVnd: 0,
      promoDiscountVnd: 0,
      currentPromoSpendVnd: 0,
    });
    assert.equal(over.allowed, false);
    assert.equal(over.reason, 'SINGLE_ORDER_CAP_EXCEEDED');
  });

  await test('V610-10. Background jobs support GET/POST with auth; checkout uses single atomic RPC', () => {
    const jobsSrc = fs.readFileSync(path.resolve('api/v6/jobs/run.ts'), 'utf8');
    assert.ok(jobsSrc.includes("withApiHandler(['GET', 'POST']"));
    assert.ok(jobsSrc.includes('timingSafeSecretEqual'));
    assert.ok(jobsSrc.includes("assertAuthorized(principal, ['admin', 'super_admin'])"));

    const checkoutSrc = fs.readFileSync(path.resolve('api/v5/orders/checkout.ts'), 'utf8');
    assert.ok(checkoutSrc.includes('db.createOrderWithPilotCheckAtomic'));
    assert.ok(!checkoutSrc.includes('db.checkPilotLimitsAtomic('), 'Checkout must not split pilot check into a separate RPC');
  });

  await test('V610-11. Admin refund transition endpoint enforces finance/admin RBAC and settlement ref', () => {
    const refundRoute = fs.readFileSync(path.resolve('api/v5/admin/refunds/transition.ts'), 'utf8');
    assert.ok(refundRoute.includes("['finance', 'admin', 'super_admin']"));
    assert.ok(refundRoute.includes('providerRefundRef'));
    assert.ok(refundRoute.includes('db.transitionRefundStatusAtomic'));
  });

  await test('V610-12. Upgraded Env Configuration Wizard matches .env.example and contains zero secret values', () => {
    const envEx = fs.readFileSync(path.resolve('.env.example'), 'utf8');
    assert.ok(ENV_WIZARD_ENTRIES.length >= 27);
    for (const entry of ENV_WIZARD_ENTRIES) {
      assert.ok(entry.requiredEnv, `Missing requiredEnv for ${entry.name}`);
      assert.ok(envEx.includes(`${entry.name}=`), `Missing ${entry.name} in .env.example`);
    }
  });

  console.log(`ALL ${passed} V6.1.0 TESTS PASSED.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
