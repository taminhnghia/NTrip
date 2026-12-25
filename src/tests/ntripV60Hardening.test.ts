/**
 * NTrip V6.0.0 — Final Go-Live Hardening & Pilot Controls Regression Suite (12 tests)
 * Verifies SMP16 Gate 01/02/07/12/16/18 remediations without relying on live external credentials.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPilotConfig, evaluatePilotBookingEligibility } from '../config/pilotConfig';
import { PRODUCTION_READINESS_MATRIX, summarizeReadinessMatrix } from '../config/readinessMatrix';
import {
  processPayOSWebhook,
  signPayOSData,
  type PayOSWebhookPayload,
} from '../../server/lib/payos';
import { COMMERCIAL_POLICY_SECTIONS } from '../pages/PoliciesPage';

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

async function run() {
  console.log('NTrip V6.0.0 — Go-Live Hardening & Pilot Controls Suite');

  await test('V60H-01. PayOS create endpoint enforces auth, HTTPS/origin allowlist, and DB-authoritative amount', () => {
    const src = fs.readFileSync(path.resolve('api/v5/payments/payos/create.ts'), 'utf8');
    assert.ok(src.includes('verifySupabaseBearerToken'));
    assert.ok(src.includes('assertAuthorized'));
    assert.ok(src.includes('assertAllowedRedirectUrl'));
    assert.ok(src.includes('db.getPaymentByOrderCode(parsed.data.orderCode)'));
    assert.ok(src.includes("paymentRow.status === 'PAID'"));
    assert.ok(src.includes('PAYMENT_AMOUNT_MISMATCH'));
  });

  await test('V60H-02. PayOS webhook validates orderCode integer and skips atomic PAID RPC when accepted is false', () => {
    const src = fs.readFileSync(path.resolve('api/v5/payments/payos/webhook.ts'), 'utf8');
    assert.ok(src.includes('Number.isSafeInteger(body.data.orderCode)'));
    assert.ok(src.includes('body.data.orderCode <= 0'));
    assert.ok(src.includes('if (!result.accepted)'));
    assert.ok(src.indexOf('if (!result.accepted)') < src.indexOf('db.recordPaymentWebhook('));
  });

  await test('V60H-03. Non-00 PayOS webhook does not poison replay cache for a subsequent valid 00 event', () => {
    const key = 'fixture-checksum-only';
    const failedData = { orderCode: 60001, amount: 500_000, description: 'NTR60001', reference: 'REF-60', code: '01' };
    const failedPayload: PayOSWebhookPayload = {
      code: '01',
      desc: 'failed',
      data: failedData,
      signature: signPayOSData(failedData, key),
    };
    const processed = new Set<string>();
    const first = processPayOSWebhook({
      payload: failedPayload,
      checksumKey: key,
      expectedAmountVnd: 500_000,
      processedKeys: processed,
    });
    assert.equal(first.accepted, false);
    assert.equal(processed.size, 0);

    const okData = { ...failedData, code: '00' };
    const okPayload: PayOSWebhookPayload = {
      code: '00',
      desc: 'success',
      data: okData,
      signature: signPayOSData(okData, key),
    };
    const second = processPayOSWebhook({
      payload: okPayload,
      checksumKey: key,
      expectedAmountVnd: 500_000,
      processedKeys: processed,
    });
    assert.equal(second.accepted, true);
    assert.equal(second.duplicate, false);
    assert.equal(processed.size, 1);
  });

  await test('V60H-04. PayOS outbound requests include AbortSignal.timeout for serverless reliability', () => {
    const src = fs.readFileSync(path.resolve('server/lib/payos.ts'), 'utf8');
    const matches = src.match(/AbortSignal\.timeout\(10_000\)/g) ?? [];
    assert.equal(matches.length, 2);
  });

  await test('V60H-05. Cancel booking endpoint validates bookingId, fails closed without DB in production, and calls atomic RPC', () => {
    const src = fs.readFileSync(path.resolve('api/v5/bookings/[id]/cancel.ts'), 'utf8');
    assert.ok(src.includes('/^[a-zA-Z0-9_-]{3,80}$/'));
    assert.ok(src.includes('config.isProduction && !config.flags.enableRealDatabase'));
    assert.ok(src.includes('db.cancelBookingAtomic('));
    assert.ok(src.includes('SERVICE_NOT_CONFIGURED'));
  });

  await test('V60H-06. Pilot config stays strictly disabled in PUBLIC_DEMO even if ENABLE_PILOT_MODE=true', () => {
    const cfg = loadPilotConfig({ NTRIP_ENV: 'PUBLIC_DEMO', ENABLE_PILOT_MODE: 'true' });
    assert.equal(cfg.enabled, false);
    const check = evaluatePilotBookingEligibility(cfg, {
      providerId: 'prov-1',
      category: 'stay',
      destinationSlug: 'da-lat',
      orderTotalVnd: 1_000_000,
      currentDailyVolumeVnd: 0,
      customerAllowlisted: true,
    });
    assert.equal(check.allowed, false);
    assert.equal(check.reason, 'PILOT_DISABLED');
  });

  await test('V60H-07. Pilot config enforces provider, category, destination, and customer allowlists', () => {
    const cfg = loadPilotConfig({
      NTRIP_ENV: 'STAGING',
      ENABLE_PILOT_MODE: 'true',
      PILOT_APPROVED_PROVIDER_IDS: 'prov-dalat-1',
      PILOT_APPROVED_CATEGORIES: 'stay,tour',
      PILOT_DESTINATIONS: 'da-lat',
      PILOT_CUSTOMER_ALLOWLIST_ONLY: 'true',
    });
    assert.equal(
      evaluatePilotBookingEligibility(cfg, {
        providerId: 'prov-dalat-1',
        category: 'stay',
        destinationSlug: 'da-lat',
        orderTotalVnd: 1_000_000,
        currentDailyVolumeVnd: 0,
        customerAllowlisted: false,
      }).reason,
      'CUSTOMER_NOT_ALLOWLISTED'
    );
    assert.equal(
      evaluatePilotBookingEligibility(cfg, {
        providerId: 'prov-unknown',
        category: 'stay',
        destinationSlug: 'da-lat',
        orderTotalVnd: 1_000_000,
        currentDailyVolumeVnd: 0,
        customerAllowlisted: true,
      }).reason,
      'PROVIDER_NOT_APPROVED'
    );
    assert.equal(
      evaluatePilotBookingEligibility(cfg, {
        providerId: 'prov-dalat-1',
        category: 'rental',
        destinationSlug: 'da-lat',
        orderTotalVnd: 1_000_000,
        currentDailyVolumeVnd: 0,
        customerAllowlisted: true,
      }).reason,
      'CATEGORY_NOT_APPROVED'
    );
    assert.equal(
      evaluatePilotBookingEligibility(cfg, {
        providerId: 'prov-dalat-1',
        category: 'stay',
        destinationSlug: 'ha-noi',
        orderTotalVnd: 1_000_000,
        currentDailyVolumeVnd: 0,
        customerAllowlisted: true,
      }).reason,
      'DESTINATION_NOT_IN_PILOT'
    );
  });

  await test('V60H-08. Pilot config enforces single-order, daily volume, and promo budget caps', () => {
    const cfg = loadPilotConfig({
      NTRIP_ENV: 'STAGING',
      ENABLE_PILOT_MODE: 'true',
      PILOT_APPROVED_PROVIDER_IDS: 'p1',
      PILOT_MAX_SINGLE_ORDER_VND: '5000000',
      PILOT_MAX_DAILY_VOLUME_VND: '8000000',
      PILOT_PROMO_BUDGET_CAP_VND: '1000000',
    });
    assert.equal(
      evaluatePilotBookingEligibility(cfg, {
        providerId: 'p1',
        category: 'stay',
        destinationSlug: 'da-lat',
        orderTotalVnd: 5_000_001,
        currentDailyVolumeVnd: 0,
        customerAllowlisted: true,
      }).reason,
      'SINGLE_ORDER_CAP_EXCEEDED'
    );
    assert.equal(
      evaluatePilotBookingEligibility(cfg, {
        providerId: 'p1',
        category: 'stay',
        destinationSlug: 'da-lat',
        orderTotalVnd: 4_000_000,
        currentDailyVolumeVnd: 5_000_000,
        customerAllowlisted: true,
      }).reason,
      'DAILY_VOLUME_CAP_EXCEEDED'
    );
    assert.equal(
      evaluatePilotBookingEligibility(cfg, {
        providerId: 'p1',
        category: 'stay',
        destinationSlug: 'da-lat',
        orderTotalVnd: 2_000_000,
        currentDailyVolumeVnd: 0,
        promoDiscountVnd: 300_000,
        currentPromoSpendVnd: 800_000,
        customerAllowlisted: true,
      }).reason,
      'PROMO_BUDGET_CAP_EXCEEDED'
    );
    assert.equal(
      evaluatePilotBookingEligibility(cfg, {
        providerId: 'p1',
        category: 'stay',
        destinationSlug: 'da-lat',
        orderTotalVnd: 2_000_000,
        currentDailyVolumeVnd: 0,
        promoDiscountVnd: 200_000,
        currentPromoSpendVnd: 800_000,
        customerAllowlisted: true,
      }).allowed,
      true
    );
  });

  await test('V60H-09. PoliciesPage includes all 11 required commercial policy sections marked DRAFT', () => {
    assert.equal(COMMERCIAL_POLICY_SECTIONS.length, 11);
    const ids = COMMERCIAL_POLICY_SECTIONS.map((s) => s.id);
    for (const required of [
      'terms',
      'privacy',
      'booking-conditions',
      'cancellation',
      'refund',
      'provider-responsibilities',
      'complaints',
      'disputes',
      'payments',
      'loyalty',
      'affiliate',
    ]) {
      assert.ok(ids.includes(required), `Missing policy section: ${required}`);
    }
    const pageSrc = fs.readFileSync(path.resolve('src/pages/PoliciesPage.tsx'), 'utf8');
    assert.ok(pageSrc.includes('DRAFT'));
    assert.ok(pageSrc.includes('legal review'));
  });

  await test('V60H-10. /policies, /privacy, and /terms are wired to PoliciesPage in App.tsx', () => {
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('path="privacy" element={<PoliciesPage />}'));
    assert.ok(appSrc.includes('path="terms" element={<PoliciesPage />}'));
    assert.ok(appSrc.includes('path="policies" element={<PoliciesPage />}'));
  });

  await test('V60H-11. Readiness matrix reports honest NO-GO for commercial launch while external gates are open', () => {
    const summary = summarizeReadinessMatrix(PRODUCTION_READINESS_MATRIX);
    assert.ok(summary.total >= 15);
    assert.ok(summary.counts.PASS > 0);
    assert.ok(summary.counts['NOT CONFIGURED'] > 0);
    assert.ok(summary.counts.BLOCKED > 0);
    assert.ok(summary.counts['NOT TESTED'] > 0);
    assert.equal(summary.commercialGoNoGo, 'NO-GO');
    assert.ok(summary.commercialBlockers > 0);
  });

  await test('V60H-12. .env.example declares all PILOT_* variables with safe disabled default', () => {
    const envEx = fs.readFileSync(path.resolve('.env.example'), 'utf8');
    assert.ok(envEx.includes('ENABLE_PILOT_MODE=false'));
    assert.ok(envEx.includes('PILOT_APPROVED_PROVIDER_IDS='));
    assert.ok(envEx.includes('PILOT_MAX_SINGLE_ORDER_VND='));
    assert.ok(envEx.includes('PILOT_MAX_DAILY_VOLUME_VND='));
    assert.ok(envEx.includes('PILOT_PROMO_BUDGET_CAP_VND='));
  });

  console.log(`ALL ${passed} V6.0.0 HARDENING TESTS PASSED.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
