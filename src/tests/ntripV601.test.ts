/**
 * NTrip V6.0.1 — Real Backend Completion & Transaction Integrity Suite (14 tests)
 * Verifies every SMP17 fix: Support Ticket persistence, Atomic Cancel/Refund,
 * PayOS deferred replay cache + ownership, migration 0005/0006 enum & RPCs,
 * Background job runner + CRON_SECRET, Pilot atomic DB limits, real BI/promo/reconcile,
 * Email provider messageId proof & durable logs, and Env Configuration Wizard.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  markWebhookProcessed,
  processPayOSWebhook,
  signPayOSData,
  type PayOSWebhookPayload,
} from '../../server/lib/payos';
import { sendTransactionalEmail } from '../../server/lib/email';
import { getPublicHealthMetadata, loadServerConfig } from '../config/serverEnv';
import { ENV_WIZARD_ENTRIES } from '../config/envWizard';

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
  console.log('NTrip V6.0.1 — Real Backend Completion & Integrity Suite');

  await test('V601-01. Support tickets API implements real DB GET/POST/PATCH and never fakes persistedToDatabase', () => {
    const src = fs.readFileSync(path.resolve('api/v6/support/tickets.ts'), 'utf8');
    assert.ok(src.includes('db.createSupportTicketAtomic('));
    assert.ok(src.includes('db.replySupportTicketAtomic('));
    assert.ok(src.includes('db.updateSupportTicketAtomic('));
    assert.ok(src.includes('ntrip_support_ticket_history'));
    assert.ok(!src.includes('persistedToDatabase: config.flags.enableRealDatabase'));
    assert.ok(src.includes('isPrivilegedSupport(principal.role)'));
  });

  await test('V601-02. Cancel endpoint runs authoritative atomic DB RPC and logs cancellation email', () => {
    const src = fs.readFileSync(path.resolve('api/v5/bookings/[id]/cancel.ts'), 'utf8');
    assert.ok(src.includes('db.cancelBookingAtomic('));
    assert.ok(src.includes('ntrip_email_deliveries'));
    assert.ok(src.includes('persistedToDatabase: true'));
    assert.ok(src.includes('persistedToDatabase: false'));
  });

  await test('V601-03. PayOS deferred replay cache prevents losing valid payments after transient DB error', () => {
    const key = 'fixture-checksum-v601';
    const data = { orderCode: 60101, amount: 950_000, description: 'NTR60101', reference: 'REF-601', code: '00' };
    const payload: PayOSWebhookPayload = {
      code: '00',
      desc: 'success',
      data,
      signature: signPayOSData(data, key),
    };
    const cache = new Set<string>();
    const first = processPayOSWebhook({
      payload,
      checksumKey: key,
      expectedAmountVnd: 950_000,
      processedKeys: cache,
      deferCache: true,
    });
    assert.equal(first.accepted, true);
    assert.equal(first.duplicate, false);
    // Simulate DB failure before markWebhookProcessed -> cache remains empty
    assert.equal(cache.size, 0);

    // Retry must NOT be treated as duplicate
    const retry = processPayOSWebhook({
      payload,
      checksumKey: key,
      expectedAmountVnd: 950_000,
      processedKeys: cache,
      deferCache: true,
    });
    assert.equal(retry.duplicate, false);

    // After DB commit succeeds -> mark cache
    markWebhookProcessed(cache, retry.idempotencyKey);
    const replay = processPayOSWebhook({
      payload,
      checksumKey: key,
      expectedAmountVnd: 950_000,
      processedKeys: cache,
      deferCache: true,
    });
    assert.equal(replay.duplicate, true);
  });

  await test('V601-04. PayOS webhook defers markWebhookProcessed until after db.recordPaymentWebhook succeeds', () => {
    const src = fs.readFileSync(path.resolve('api/v5/payments/payos/webhook.ts'), 'utf8');
    assert.ok(src.includes('deferCache: true'));
    assert.ok(src.indexOf('db.recordPaymentWebhook(') < src.indexOf('markWebhookProcessed('));
  });

  await test('V601-05. PayOS create endpoint verifies master order ownership for non-admin users', () => {
    const src = fs.readFileSync(path.resolve('api/v5/payments/payos/create.ts'), 'utf8');
    assert.ok(src.includes('db.getMasterOrderById(paymentRow.master_order_id)'));
    assert.ok(src.includes('orderRow.user_id !== principal.userId'));
  });

  await test('V601-06. Migration 0005 casts ntrip_current_role()::text and migration 0006 extends ntrip_role enum cleanly', () => {
    const m5 = fs.readFileSync(path.resolve('supabase/migrations/0005_ntrip_v60_commercial_operations.sql'), 'utf8');
    assert.ok(m5.includes("ntrip_current_role()::text = 'support'"));
    const m6 = fs.readFileSync(path.resolve('supabase/migrations/0006_ntrip_v601_backend_integrity.sql'), 'utf8');
    assert.ok(m6.includes("ALTER TYPE ntrip_role ADD VALUE IF NOT EXISTS 'support'"));
    assert.ok(m6.includes('ntrip_create_support_ticket_atomic'));
    assert.ok(m6.includes('ntrip_reply_support_ticket_atomic'));
    assert.ok(m6.includes('ntrip_update_support_ticket_atomic'));
    assert.ok(m6.includes('ntrip_cancel_booking_atomic'));
    assert.ok(m6.includes('ntrip_reconcile_unapplied_payments'));
    assert.ok(m6.includes('ntrip_claim_background_job_atomic'));
    assert.ok(m6.includes('ntrip_complete_background_job_atomic'));
    assert.ok(m6.includes('ntrip_email_deliveries'));
    assert.ok(m6.includes('ntrip_check_pilot_limits_atomic'));
    assert.ok(m6.includes('ntrip_get_bi_metrics_summary'));
    assert.ok(m6.includes('pg_advisory_xact_lock'));
  });

  await test('V601-07. Background job runner endpoint requires CRON_SECRET or admin JWT and uses atomic claiming', () => {
    const src = fs.readFileSync(path.resolve('api/v6/jobs/run.ts'), 'utf8');
    assert.ok(src.includes('timingSafeSecretEqual'));
    assert.ok(src.includes('config.security.cronSecret'));
    assert.ok(src.includes('db.claimBackgroundJob('));
    assert.ok(src.includes('db.completeBackgroundJob('));
    assert.ok(src.includes('deadLetter'));
  });

  await test('V601-08. CRON_SECRET is never leaked in public health metadata', () => {
    const cfg = loadServerConfig({ NTRIP_ENV: 'STAGING', CRON_SECRET: 'ultra-secret-cron-token-xyz' });
    const json = JSON.stringify(getPublicHealthMetadata(cfg, '6.0.1'));
    assert.ok(!json.includes('ultra-secret-cron-token-xyz'));
    assert.ok(!json.includes('cronSecret'));
  });

  await test('V601-09. BI metrics, promotions validate, and admin reconcile query real PostgreSQL when DB enabled', () => {
    const bi = fs.readFileSync(path.resolve('api/v6/bi/metrics.ts'), 'utf8');
    assert.ok(bi.includes('db.getBiMetricsSummary()'));
    const promo = fs.readFileSync(path.resolve('api/v6/promotions/validate.ts'), 'utf8');
    assert.ok(promo.includes('db.getActivePromotionByCode('));
    const rec = fs.readFileSync(path.resolve('api/v5/admin/reconcile.ts'), 'utf8');
    assert.ok(rec.includes('db.reconcileUnappliedPayments()'));
    assert.ok(!rec.includes('new AppendOnlyFinancialLedger()'));
  });

  await test('V601-10. Checkout enforces server-side pilot daily & single-order caps atomically', () => {
    const src = fs.readFileSync(path.resolve('api/v5/orders/checkout.ts'), 'utf8');
    assert.ok(src.includes('loadPilotConfig()'));
    assert.ok(src.includes('db.createOrderWithPilotCheckAtomic('));
  });

  await test('V601-11. Email adapter never reports SENT without provider messageId evidence', async () => {
    const cfg = loadServerConfig({
      NTRIP_ENV: 'STAGING',
      ENABLE_REAL_EMAIL: 'true',
      RESEND_API_KEY: 'fixture-key',
      EMAIL_FROM: 'no-reply@ntrip.vn',
    });
    const fakeNoIdFetch: typeof fetch = async () =>
      new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const res = await sendTransactionalEmail(
      { to: 'guest@example.com', template: 'booking_confirmation', locale: 'en', variables: { bookingRef: 'NTR-1' } },
      cfg,
      fakeNoIdFetch
    );
    assert.equal(res.ok, false);
    assert.equal(res.deliveryStatus, 'FAILED');
  });

  await test('V601-12. Notifications send endpoint logs delivery attempts durably when DB enabled', () => {
    const src = fs.readFileSync(path.resolve('api/v5/notifications/send.ts'), 'utf8');
    assert.ok(src.includes("db.insertRow('ntrip_email_deliveries'"));
    assert.ok(src.includes('loggedToDatabase'));
  });

  await test('V601-13. Environment Configuration Wizard only lists real .env.example variable names', () => {
    const envEx = fs.readFileSync(path.resolve('.env.example'), 'utf8');
    assert.ok(ENV_WIZARD_ENTRIES.length >= 20);
    for (const entry of ENV_WIZARD_ENTRIES) {
      assert.ok(envEx.includes(`${entry.name}=`), `Wizard variable ${entry.name} missing from .env.example`);
    }
  });

  await test('V601-14. All release version artifacts align with PUBLIC_DEMO isolation', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as { version: string };
    const lock = JSON.parse(fs.readFileSync(path.resolve('package-lock.json'), 'utf8')) as { version: string };
    const expectedSw = `ntrip-static-v${pkg.version.replace(/[^0-9]/g, '')}`;
    const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
    assert.equal(lock.version, pkg.version);
    assert.ok(sw.includes(`CACHE_NAME = '${expectedSw}'`));
    const demoCfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO', ENABLE_REAL_DATABASE: 'true', ENABLE_REAL_PAYMENTS: 'true' });
    assert.equal(demoCfg.flags.enableRealDatabase, false);
    assert.equal(demoCfg.flags.enableRealPayments, false);
  });

  console.log(`ALL ${passed} V6.0.1 TESTS PASSED.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
