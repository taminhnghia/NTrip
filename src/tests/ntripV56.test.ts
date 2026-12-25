/**
 * NTrip V5.6.0 — Commercial Pilot Candidate Regression Suite (10 tests)
 * Covers:
 * - V56-01: PayOS webhook P0 fix (loads authoritative amount from PostgreSQL, never self-compares body.data.amount)
 * - V56-02: NTrip Pro sync P0 fix (verifies HMAC over raw UTF-8 bytes)
 * - V56-03: Checkout P0 fix (enforces auth when real auth ON, looks up quote from DB, signs voucher with real total)
 * - V56-04: Supabase PostgREST/RPC repository fails closed when unconfigured & validates column/RPC identifiers
 * - V56-05: Migration 0004 defines storage buckets, saved destinations, notification prefs, disputes, promotions, fees & atomic webhook RPC
 * - V56-06: Account GDPR export & deletion routes exist with Bearer auth + confirmation phrase
 * - V56-07: Sentry monitoring adapter scrubs PII keys and disables cleanly in PUBLIC_DEMO
 * - V56-08: Server config includes Sentry & Google Maps booleans without leaking secrets in health metadata
 * - V56-09: Email adapter supports all 10 multilingual templates (incl. service_voucher & customer_support)
 * - V56-10: Release parity v5.6.0, SW ntrip-static-v560, PUBLIC_DEMO, all 9 ENABLE_REAL_* === false
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { getPublicHealthMetadata, loadServerConfig } from '../config/serverEnv';
import { EMAIL_TEMPLATES } from '../../server/lib/email';
import { reportServerEvent, scrubMonitoringExtra } from '../../server/lib/monitoring';
import { createSupabaseAdminClient } from '../../server/lib/supabaseDb';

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
  console.log('NTrip V5.6.0 — Commercial Pilot Candidate Suite');

  await test('V56-01. PayOS webhook reads authoritative amount from PostgreSQL instead of body.data.amount', () => {
    const src = fs.readFileSync(path.resolve('api/v5/payments/payos/webhook.ts'), 'utf8');
    assert.ok(src.includes('db.getPaymentByOrderCode(body.data.orderCode)'));
    assert.ok(src.includes('Number(paymentRow.amount_vnd)'));
    assert.ok(src.includes('db.recordPaymentWebhook('));
    assert.ok(!src.includes('expectedAmountVnd: body.data.amount'));
  });

  await test('V56-02. NTrip Pro sync verifies HMAC over exact raw UTF-8 request body', () => {
    const src = fs.readFileSync(path.resolve('api/v5/pro/sync.ts'), 'utf8');
    assert.ok(src.includes('readRawAndJsonBody(req)'));
    assert.ok(src.includes('verifyProSyncSignature(raw,'));
    assert.ok(!src.includes('JSON.stringify(body)'));
  });

  await test('V56-03. Checkout, quotes & holds enforce real auth when enabled and checkout signs authoritative quote total', () => {
    const checkout = fs.readFileSync(path.resolve('api/v5/orders/checkout.ts'), 'utf8');
    assert.ok(checkout.includes('config.flags.enableRealAuth'));
    assert.ok(checkout.includes('db.getQuoteById(parsed.data.quoteId)'));
    assert.ok(checkout.includes('db.createOrderWithPilotCheckAtomic'));
    assert.ok(checkout.includes('created.totalPayableVnd'));
    const quotes = fs.readFileSync(path.resolve('api/v5/quotes.ts'), 'utf8');
    assert.ok(quotes.includes('config.flags.enableRealAuth'));
    const holds = fs.readFileSync(path.resolve('api/v5/holds.ts'), 'utf8');
    assert.ok(holds.includes('config.flags.enableRealAuth'));
  });

  await test('V56-04. Supabase DB repository fails closed in PUBLIC_DEMO and blocks unsafe column/RPC names', async () => {
    const demoCfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO' });
    const db = createSupabaseAdminClient(demoCfg);
    await assert.rejects(() => db.getPaymentByOrderCode(123), /not configured/);

    const activeCfg = loadServerConfig({
      NTRIP_ENV: 'STAGING',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'anon',
      SUPABASE_SERVICE_ROLE_KEY: 'service',
      ENABLE_REAL_DATABASE: 'true',
    });
    const activeDb = createSupabaseAdminClient(activeCfg);
    await assert.rejects(
      () => activeDb.selectOne('ntrip_payments', { 'bad;col': '1' }),
      /Invalid query column/
    );
    await assert.rejects(
      () => activeDb.callRpc('bad-rpc()', {}),
      /Invalid RPC function name/
    );
  });

  await test('V56-05. Migration 0004 defines storage buckets, workflows, RLS, and atomic webhook RPC', () => {
    const sql = fs.readFileSync(path.resolve('supabase/migrations/0004_ntrip_v56_storage_and_workflows.sql'), 'utf8');
    assert.ok(sql.includes('ntrip-avatars'));
    assert.ok(sql.includes('ntrip-partner-media'));
    assert.ok(sql.includes('ntrip-vouchers'));
    assert.ok(sql.includes('ntrip_saved_destinations'));
    assert.ok(sql.includes('ntrip_notification_preferences'));
    assert.ok(sql.includes('ntrip_disputes'));
    assert.ok(sql.includes('ntrip_promotions'));
    assert.ok(sql.includes('ntrip_payment_fees'));
    assert.ok(sql.includes('ntrip_record_payment_webhook_atomic'));
  });

  await test('V56-06. Account GDPR export & deletion endpoints exist with auth & confirmation phrase', () => {
    const exp = fs.readFileSync(path.resolve('api/v5/account/export.ts'), 'utf8');
    const del = fs.readFileSync(path.resolve('api/v5/account/delete.ts'), 'utf8');
    assert.ok(exp.includes('assertAuthorized'));
    assert.ok(del.includes('assertAuthorized'));
    assert.ok(del.includes('DELETE MY ACCOUNT'));
  });

  await test('V56-07. Sentry monitoring scrubs PII keys and stays disabled in PUBLIC_DEMO', async () => {
    const scrubbed = scrubMonitoringExtra({ email: 'a@b.com', token: 'xyz', route: '/vi/stays' });
    assert.equal(scrubbed.email, '[REDACTED]');
    assert.equal(scrubbed.token, '[REDACTED]');
    assert.equal(scrubbed.route, '/vi/stays');
    const cfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO', SENTRY_DSN: 'https://abc@sentry.io/1' });
    const res = await reportServerEvent({ level: 'error', message: 'boom' }, cfg);
    assert.equal(res.sent, false);
    assert.equal(res.status, 'DISABLED');
  });

  await test('V56-08. Public health metadata reports Sentry & Google Maps booleans without leaking values', () => {
    const cfg = loadServerConfig({
      NTRIP_ENV: 'STAGING',
      SENTRY_DSN: 'https://secret-dsn@o1.ingest.sentry.io/1',
      GOOGLE_MAPS_SERVER_API_KEY: 'super-secret-maps-key',
    });
    const text = JSON.stringify(getPublicHealthMetadata(cfg, '5.6.0'));
    assert.ok(!text.includes('secret-dsn'));
    assert.ok(!text.includes('super-secret-maps-key'));
    assert.ok(text.includes('"sentryMonitoring":true'));
    assert.ok(text.includes('"googleMapsServerKey":true'));
  });

  await test('V56-09. Email adapter supports all 10 templates incl. service_voucher & customer_support', () => {
    assert.equal(EMAIL_TEMPLATES.length, 10);
    assert.ok(EMAIL_TEMPLATES.includes('service_voucher'));
    assert.ok(EMAIL_TEMPLATES.includes('customer_support'));
  });

  await test('V56-10. Release gate parity: package.json, SW cache, PUBLIC_DEMO, all 9 ENABLE_REAL_* === false', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as { version: string };
    const expectedSw = `ntrip-static-v${pkg.version.replace(/[^0-9]/g, '')}`;
    assert.equal(APP_CONFIG.version, pkg.version);
    assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
    const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
    assert.ok(sw.includes(`CACHE_NAME = '${expectedSw}'`));
    const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
    assert.equal(realFlags.length, 9);
    for (const [k, v] of realFlags) {
      assert.equal(v, false, `${k} must stay false in PUBLIC_DEMO`);
    }
  });

  console.log(`ALL ${passed} V5.6.0 TESTS PASSED.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
