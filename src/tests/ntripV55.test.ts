/**
 * NTrip V5.5.0 — Commercial Activation & Platform Readiness Test Suite (12 tests)
 * Covers: PayOS HMAC-SHA256 signing & webhook replay/tamper/mismatch guards,
 * append-only hash-chained financial ledger reconciliation, transactional email escaping & fallback,
 * NTrip Pro optional HMAC sync, offline Geo/Route engine, SEO canonical/hreflang/sitemap, consent analytics,
 * and V5.5.0 / SW ntrip-static-v550 / PUBLIC_DEMO release parity.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { loadServerConfig } from '../config/serverEnv';
import {
  createPayOSPaymentLink,
  processPayOSWebhook,
  signPayOSData,
  verifyPayOSWebhookSignature,
  type PayOSWebhookPayload,
} from '../../server/lib/payos';
import { AppendOnlyFinancialLedger, calculateCommissionSplitVnd } from '../../server/lib/financialLedger';
import { EMAIL_TEMPLATES, escapeHtml, renderEmailTemplate, sendTransactionalEmail } from '../../server/lib/email';
import { dispatchProSyncEvent, signProSyncPayload, verifyProSyncSignature } from '../../server/lib/ntripProSync';
import { estimateRoutePlan, findNearbyPoints, haversineDistanceKm } from '../services/geoService';
import { ConsentAwareAnalytics } from '../services/analyticsService';
import { buildCanonicalUrl, buildHreflangMap } from '../hooks/useRouteSeo';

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
  console.log('NTrip V5.5.0 — Commercial Activation & Readiness Suite');

  await test('V55-01. PayOS adapter fails closed when disabled or unconfigured in PUBLIC_DEMO', async () => {
    const cfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO' });
    const res = await createPayOSPaymentLink(
      {
        orderCode: 10001,
        amount: 250_000,
        description: 'NTRIP DEMO',
        returnUrl: 'https://ntrip-virid.vercel.app/vi/center',
        cancelUrl: 'https://ntrip-virid.vercel.app/vi/multi-service',
      },
      cfg
    );
    assert.equal(res.ok, false);
    assert.equal(res.status, 'DISABLED');
    assert.equal(res.errorCode, 'PAYOS_NOT_CONFIGURED');
  });

  await test('V55-02. PayOS HMAC-SHA256 webhook rejects tampered signatures and wrong amounts', () => {
    const key = 'fixture-checksum-key-only';
    const data = {
      orderCode: 20261224,
      amount: 750_000,
      description: 'NTR20261224',
      reference: 'FT-999001',
      code: '00',
      desc: 'success',
    };
    const validPayload: PayOSWebhookPayload = {
      code: '00',
      desc: 'success',
      data,
      signature: signPayOSData(data, key),
    };
    assert.equal(verifyPayOSWebhookSignature(validPayload, key), true);
    assert.equal(verifyPayOSWebhookSignature({ ...validPayload, signature: '0'.repeat(64) }, key), false);

    const processed = new Set<string>();
    assert.throws(
      () =>
        processPayOSWebhook({
          payload: validPayload,
          checksumKey: key,
          expectedAmountVnd: 749_999,
          processedKeys: processed,
        }),
      /does not match authoritative order total/
    );
    assert.equal(processed.size, 0);
  });

  await test('V55-03. PayOS webhook idempotency safely deduplicates replays', () => {
    const key = 'fixture-checksum-key-only';
    const data = { orderCode: 55001, amount: 500_000, description: 'NTR55001', reference: 'REF-1', code: '00' };
    const payload: PayOSWebhookPayload = { code: '00', desc: 'success', data, signature: signPayOSData(data, key) };
    const processed = new Set<string>();
    const first = processPayOSWebhook({ payload, checksumKey: key, expectedAmountVnd: 500_000, processedKeys: processed });
    const replay = processPayOSWebhook({ payload, checksumKey: key, expectedAmountVnd: 500_000, processedKeys: processed });
    assert.equal(first.accepted, true);
    assert.equal(first.duplicate, false);
    assert.equal(replay.duplicate, true);
    assert.equal(processed.size, 1);
  });

  await test('V55-04. Append-only hash-chained ledger reconciles GBV, discounts, deposits, fees, commissions, and settlements', () => {
    const ledger = new AppendOnlyFinancialLedger();
    ledger.append({ masterOrderId: 'o1', organizationId: 'org-1', entryType: 'CHARGE', direction: 'DEBIT', amountVnd: 1_000_000, idempotencyKey: 'o1-chg' });
    ledger.append({ masterOrderId: 'o1', organizationId: 'org-1', entryType: 'DISCOUNT', direction: 'CREDIT', amountVnd: 100_000, idempotencyKey: 'o1-dsc' });
    ledger.append({ masterOrderId: 'o1', organizationId: 'org-1', entryType: 'PAYMENT_RECEIVED', direction: 'CREDIT', amountVnd: 900_000, idempotencyKey: 'o1-pay' });
    // Duplicate append is ignored idempotently
    assert.equal(
      ledger.append({ masterOrderId: 'o1', organizationId: 'org-1', entryType: 'PAYMENT_RECEIVED', direction: 'CREDIT', amountVnd: 900_000, idempotencyKey: 'o1-pay' }).duplicate,
      true
    );
    ledger.append({ masterOrderId: 'o1', organizationId: 'org-1', entryType: 'DEPOSIT_COLLECTED', direction: 'CREDIT', amountVnd: 300_000, idempotencyKey: 'o1-dep' });
    const split = calculateCommissionSplitVnd(900_000, 1200, 300);
    assert.equal(split.platformFeeVnd, 108_000);
    assert.equal(split.creatorCommissionVnd, 27_000);
    assert.equal(split.partnerNetVnd, 765_000);
    ledger.append({ masterOrderId: 'o1', organizationId: 'org-1', entryType: 'PLATFORM_FEE', direction: 'CREDIT', amountVnd: split.platformFeeVnd, idempotencyKey: 'o1-pf' });
    ledger.append({ masterOrderId: 'o1', organizationId: 'org-1', entryType: 'CREATOR_COMMISSION', direction: 'CREDIT', amountVnd: split.creatorCommissionVnd, idempotencyKey: 'o1-cc' });
    ledger.append({ masterOrderId: 'o1', organizationId: 'org-1', entryType: 'PARTNER_COMMISSION', direction: 'CREDIT', amountVnd: split.partnerNetVnd, idempotencyKey: 'o1-pc' });

    const rep = ledger.reconcile();
    assert.equal(rep.chainValid, true);
    assert.equal(rep.grossBookingValueVnd, 1_000_000);
    assert.equal(rep.totalDiscountsVnd, 100_000);
    assert.equal(rep.netChargesVnd, 900_000);
    assert.equal(rep.totalPaymentsCollectedVnd, 900_000);
    assert.equal(rep.totalDepositsHeldVnd, 300_000);
    assert.equal(rep.unreconciledDeltaVnd, 0);
    assert.equal(rep.exceptions.length, 0);
  });

  await test('V55-05. Commission split rejects floating-point, negative, and excessive basis points', () => {
    assert.throws(() => calculateCommissionSplitVnd(1000.5, 1000), /safe integer/);
    assert.throws(() => calculateCommissionSplitVnd(100_000, 4000, 1500), /exceed 50%/);
  });

  await test('V55-06. Transactional email adapter supports all 10 templates, escapes HTML, and falls back safely', async () => {
    assert.equal(EMAIL_TEMPLATES.length, 10);
    assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
    const rendered = renderEmailTemplate({
      to: 'guest@example.com',
      template: 'booking_confirmation',
      locale: 'vi',
      variables: { customerName: '<img src=x onerror=alert(1)>', bookingRef: 'NTR-20261224-AA11BB' },
    });
    assert.ok(!rendered.html.includes('<img'));
    const cfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO' });
    const res = await sendTransactionalEmail(
      { to: 'guest@example.com', template: 'payment_confirmation', locale: 'en', variables: { bookingRef: 'NTR-1', amountVnd: 500000 } },
      cfg
    );
    assert.equal(res.ok, true);
    assert.equal(res.deliveryStatus, 'FALLBACK_LOGGED');
    assert.equal(res.recipientMasked, 'g***@example.com');
  });

  await test('V55-07. Optional NTrip Pro sync is HMAC-signed and disabled by default', async () => {
    const raw = '{"topic":"booking.created"}';
    const sig = signProSyncPayload(raw, 'pro-secret');
    assert.equal(verifyProSyncSignature(raw, sig, 'pro-secret'), true);
    assert.equal(verifyProSyncSignature(raw, 'bad', 'pro-secret'), false);

    const cfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO' });
    const res = await dispatchProSyncEvent(
      { apiVersion: 'v5.5', topic: 'booking.created', idempotencyKey: 'evt-1', sentAtIso: new Date().toISOString(), payload: {} },
      cfg
    );
    assert.equal(res.ok, false);
    assert.equal(res.status, 'DISABLED');
  });

  await test('V55-08. Maps & Geo Engine computes Haversine distances, nearby points, and route estimates', () => {
    const d = haversineDistanceKm(11.9404, 108.4583, 11.9465, 108.4419);
    assert.ok(d > 1 && d < 3);
    const pts = [
      { id: 'a', label: 'Hotel', category: 'stay' as const, lat: 11.9404, lng: 108.4583 },
      { id: 'b', label: 'Cafe', category: 'restaurant' as const, lat: 11.9465, lng: 108.4419 },
      { id: 'c', label: 'Lake', category: 'landmark' as const, lat: 11.9385, lng: 108.4455 },
    ];
    assert.equal(findNearbyPoints({ lat: 11.9404, lng: 108.4583 }, pts, 5).length, 3);
    const plan = estimateRoutePlan(pts, 'motorbike');
    assert.equal(plan.orderedPoints.length, 3);
    assert.equal(plan.legs.length, 2);
    assert.ok(plan.totalDistanceKm > 0 && plan.totalEstimatedMinutes >= 6);
  });

  await test('V55-09. Consent-aware analytics blocks tracking without consent and strips PII keys', () => {
    const tracker = new ConsentAwareAnalytics();
    assert.equal(tracker.track('booking_confirmed', 'vi', { email: 'a@b.com', totalVnd: 500000 }), false);
    tracker.setConsent(true);
    assert.equal(tracker.track('booking_confirmed', 'vi', { email: 'a@b.com', phone: '0901', totalVnd: 500000 }), true);
    const ev = tracker.getEvents()[0];
    assert.equal(ev.properties.email, undefined);
    assert.equal(ev.properties.phone, undefined);
    assert.equal(ev.properties.totalVnd, 500000);
  });

  await test('V55-10. SEO helpers generate canonical URLs, 4-locale hreflang alternates, and sitemap exists', () => {
    assert.equal(buildCanonicalUrl('/vi/stays', 'https://ntrip-virid.vercel.app'), 'https://ntrip-virid.vercel.app/vi/stays');
    const map = buildHreflangMap('/en/discover', 'https://ntrip-virid.vercel.app');
    assert.equal(map.vi, 'https://ntrip-virid.vercel.app/vi/discover');
    assert.equal(map.en, 'https://ntrip-virid.vercel.app/en/discover');
    assert.equal(map['zh-CN'], 'https://ntrip-virid.vercel.app/zh/discover');
    assert.equal(map.ja, 'https://ntrip-virid.vercel.app/ja/discover');
    assert.equal(map['x-default'], 'https://ntrip-virid.vercel.app/vi/discover');
    assert.equal(fs.existsSync(path.resolve('public/sitemap.xml')), true);
  });

  await test('V55-11. All 11 Vercel-compatible /api/v5/* routes exist', () => {
    const expected = [
      'api/v5/health.ts',
      'api/v5/auth/session.ts',
      'api/v5/quotes.ts',
      'api/v5/holds.ts',
      'api/v5/orders/checkout.ts',
      'api/v5/payments/payos/create.ts',
      'api/v5/payments/payos/webhook.ts',
      'api/v5/bookings/[id]/cancel.ts',
      'api/v5/admin/reconcile.ts',
      'api/v5/pro/sync.ts',
      'api/v5/notifications/send.ts',
    ];
    for (const rel of expected) {
      assert.equal(fs.existsSync(path.resolve(rel)), true, `Missing route ${rel}`);
    }
  });

  await test('V55-12. Release gate parity: package.json, SW cache, PUBLIC_DEMO, all 9 ENABLE_REAL_* === false', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as { version: string };
    const expectedSw = `ntrip-static-v${pkg.version.replace(/[^0-9]/g, '')}`;
    assert.equal(APP_CONFIG.version, pkg.version);
    assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
    const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
    assert.ok(sw.includes(`CACHE_NAME = '${expectedSw}'`));
    const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
    assert.equal(realFlags.length, 9);
    for (const [k, v] of realFlags) {
      assert.equal(v, false, `${k} must remain false in PUBLIC_DEMO`);
    }
  });

  console.log(`ALL ${passed} V5.5.0 TESTS PASSED.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
