/**
 * NTRIP V8.0 UNIFIED Verification Suite (41st suite)
 * Verifies:
 * 1. 12 pillars, 4 workspaces, 17 roles, 34 core domains & 12 TIM Ecosystem connectors
 * 2. 50 configurable industry categories & 100 reusable business templates
 * 3. Universal 14-state booking machine (actor, tenant, ownership RBAC)
 * 4. Half-open interval [start, end) sweep-line conflict & peak concurrency engine
 * 5. Ported NTrip Pro v1.2.0 HMAC webhook envelope, timestamp skew, replay guard & outbox DLQ
 * 6. 6-language V8 dictionary, Vietnamese accent-insensitive search & 8-currency BigInt math
 * 7. Master Data V1.0 seed profiles (4 profiles + checksums) & 520 authored test scenarios
 * 8. /api/v8/platform-status & /api/v8/integration/v1-2 fail-closed behavior in PRODUCTION
 * 9. V8.0 routes, AdminRouteGuard wiring, additive migration 0010 & consolidation docs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import platformStatusHandler from '../../api/v8/platform-status.js';
import integrationV12Handler from '../../api/v8/integration/v1-2.js';
import {
  advanceOutboxRetry,
  constantTimeEqual,
  INITIAL_SUPER_ADMIN_BOOTSTRAP_REF,
  NTRIP_ONE_CORE_DOMAINS,
  NTRIP_TWELVE_PILLARS,
  NTRIP_V1_2_ENDPOINTS,
  resolveOperatingMode,
  TIM_ECOSYSTEM_CONNECTORS,
  UNIFIED_ROLES,
  UNIFIED_WORKSPACES,
  verifyWebhookEnvelope,
  type OutboxEventV8,
} from '../core/v8/ntripOneCore';
import { NTRIP_BUSINESS_TEMPLATES_100, NTRIP_INDUSTRIES_50 } from '../core/v8/industryRegistryV8';
import { BOOKING_STATES_V8, checkHalfOpenAvailability, validateBookingTransition } from '../core/v8/bookingStateMachineV8';
import { CURRENCIES_V8, convertVndToMinorUnits, formatCurrencyV8 } from '../core/v8/currencyV8';
import { normalizeUnicodeSearch, UNIFIED_LOCALES_6, V8_I18N } from '../core/v8/i18nV8';
import { generateDeterministicMicroBusinesses, MASTER_DATA_SEED_PROFILES, TEST_SCENARIOS_V8 } from '../core/v8/masterDataV8';

const root = process.cwd();
let passed = 0;
let total = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function invokeHandler(
  handler: (req: never, res: never) => unknown | Promise<unknown>,
  method: string,
  url: string,
  body?: Record<string, unknown>,
  headers: Record<string, string> = {}
): Promise<{ status: number; json: Record<string, unknown> }> {
  let respBody = '';
  const req = {
    method,
    url,
    body,
    headers: { 'x-forwarded-for': '127.0.0.1', 'content-type': 'application/json', ...headers },
  };
  const res = {
    statusCode: 200,
    setHeader() {},
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      respBody = JSON.stringify(payload);
      return this;
    },
    end(chunk?: string) {
      if (chunk) respBody += chunk;
      return this;
    },
  };
  await handler(req as never, res as never);
  return { status: res.statusCode, json: respBody ? (JSON.parse(respBody) as Record<string, unknown>) : {} };
}

(async () => {
  await test('1. 12 pillars, 4 workspaces, 17 roles, 34 domains & 12 TIM connectors exist', () => {
    assert.equal(NTRIP_TWELVE_PILLARS.length, 12);
    assert.equal(UNIFIED_WORKSPACES.length, 4);
    assert.equal(UNIFIED_ROLES.length, 17);
    assert.equal(NTRIP_ONE_CORE_DOMAINS.length, 34);
    assert.equal(TIM_ECOSYSTEM_CONNECTORS.length, 12);
    assert.equal(NTRIP_V1_2_ENDPOINTS.length, 12);
    assert.equal(INITIAL_SUPER_ADMIN_BOOTSTRAP_REF, 'taminhnghia.com@gmail.com');
    assert.equal(resolveOperatingMode('PRODUCTION', true, false), 'LIVE_PILOT');
    assert.equal(resolveOperatingMode('PUBLIC_DEMO', true, false), 'EXPERIENCE');
  });

  await test('2. 50 configurable industry categories and 100 reusable business templates', () => {
    assert.equal(NTRIP_INDUSTRIES_50.length, 50);
    assert.equal(NTRIP_BUSINESS_TEMPLATES_100.length, 100);
    const indCodes = new Set(NTRIP_INDUSTRIES_50.map((i) => i.code));
    assert.equal(indCodes.size, 50);
    const tplIds = new Set(NTRIP_BUSINESS_TEMPLATES_100.map((t) => t.id));
    assert.equal(tplIds.size, 100);
  });

  await test('3. 14-state booking machine enforces role, ownership & tenant isolation', () => {
    assert.equal(BOOKING_STATES_V8.length, 14);
    const custRefund = validateBookingTransition({
      from: 'refund_requested',
      to: 'refunded',
      actorRole: 'customer',
      bookingTenantId: 't1',
      isOwnerCustomer: true,
    });
    assert.equal(custRefund.ok, false);
    assert.equal(custRefund.code, 'FORBIDDEN_ROLE');

    const crossTenant = validateBookingTransition({
      from: 'confirmed',
      to: 'checked_in',
      actorRole: 'front_desk',
      actorTenantId: 't2',
      bookingTenantId: 't1',
    });
    assert.equal(crossTenant.ok, false);
    assert.equal(crossTenant.code, 'TENANT_MISMATCH');

    const validFin = validateBookingTransition({
      from: 'refund_requested',
      to: 'refunded',
      actorRole: 'finance_staff',
      actorTenantId: 't1',
      bookingTenantId: 't1',
    });
    assert.equal(validFin.ok, true);
  });

  await test('4. Half-open interval sweep-line prevents overlaps & permits adjacent boundaries', () => {
    const overlap = checkHalfOpenAvailability(
      1,
      [{ id: 'a', startIso: '2026-12-30T10:00:00Z', endIso: '2026-12-30T12:00:00Z', quantity: 1 }],
      { id: 'b', startIso: '2026-12-30T11:59:00Z', endIso: '2026-12-30T13:00:00Z', quantity: 1 }
    );
    assert.equal(overlap.conflict, true);
    assert.equal(overlap.peakUsed, 2);

    const adjacent = checkHalfOpenAvailability(
      1,
      [{ id: 'a', startIso: '2026-12-30T10:00:00Z', endIso: '2026-12-30T12:00:00Z', quantity: 1 }],
      { id: 'b', startIso: '2026-12-30T12:00:00Z', endIso: '2026-12-30T14:00:00Z', quantity: 1 }
    );
    assert.equal(adjacent.conflict, false);
    assert.equal(adjacent.peakUsed, 1);

    const bad = checkHalfOpenAvailability(
      1,
      [],
      { id: 'bad', startIso: '2026-12-30T12:00:00Z', endIso: '2026-12-30T10:00:00Z', quantity: 1 }
    );
    assert.equal(bad.valid, false);
  });

  await test('5. Ported NTrip Pro v1.2.0 HMAC envelope, timestamp skew, replay & outbox DLQ', () => {
    assert.equal(constantTimeEqual('abc', 'abc'), true);
    assert.equal(constantTimeEqual('abc', 'abd'), false);
    const seen = new Set<string>();
    const ok = verifyWebhookEnvelope({
      signature: 'sig_1',
      expectedSignature: 'sig_1',
      timestampEpochSec: 1_000_000,
      nonceKey: 'n1',
      seenNonces: seen,
      nowEpochSec: 1_000_010,
    });
    assert.equal(ok.code, 'OK');
    const replay = verifyWebhookEnvelope({
      signature: 'sig_1',
      expectedSignature: 'sig_1',
      timestampEpochSec: 1_000_000,
      nonceKey: 'n1',
      seenNonces: seen,
      nowEpochSec: 1_000_010,
    });
    assert.equal(replay.code, 'REPLAY_DETECTED');
    const expired = verifyWebhookEnvelope({
      signature: 'sig_1',
      expectedSignature: 'sig_1',
      timestampEpochSec: 999_000,
      nonceKey: 'n2',
      seenNonces: seen,
      nowEpochSec: 1_000_010,
    });
    assert.equal(expired.code, 'TIMESTAMP_EXPIRED');

    let ev: OutboxEventV8 = {
      eventId: 'e1',
      eventType: 'booking.confirmed',
      tenantId: 't1',
      correlationId: 'c1',
      idempotencyKey: 'k1',
      payload: {},
      status: 'PENDING',
      attemptCount: 5,
      maxAttempts: 6,
    };
    ev = advanceOutboxRetry(ev, 'TRANSIENT_FAILURE');
    assert.equal(ev.status, 'DEAD_LETTER');
  });

  await test('6. 6 locales, accent-insensitive Vietnamese search & 8-currency BigInt math', () => {
    assert.equal(UNIFIED_LOCALES_6.length, 6);
    for (const loc of UNIFIED_LOCALES_6) {
      assert.ok(V8_I18N[loc.code].hubTitle.length > 5);
    }
    assert.equal(normalizeUnicodeSearch('Đà Lạt Cà Phê'), 'da lat ca phe');
    assert.equal(CURRENCIES_V8.length, 8);
    assert.equal(convertVndToMinorUnits(254_000, 'USD'), 1000); // $10.00 in cents
    const quote = formatCurrencyV8(1_000_000, 'EUR', 'en');
    assert.equal(quote.isIndicative, true);
    assert.equal(quote.settlementCurrency, 'VND');
  });

  await test('7. Master Data V1.0 seed profiles & 520 authored test scenarios', () => {
    assert.equal(MASTER_DATA_SEED_PROFILES.length, 4);
    for (const p of MASTER_DATA_SEED_PROFILES) {
      assert.ok(p.checksum.startsWith('fnv1a-'));
      assert.equal(p.targetUploadToFreeDb, false);
    }
    assert.equal(TEST_SCENARIOS_V8.length, 520);
    assert.ok(TEST_SCENARIOS_V8.every((s) => s.executionStatus === 'AUTHORED'));
    const micro = generateDeterministicMicroBusinesses(25);
    assert.equal(micro.length, 25);
    assert.ok(micro.every((b) => b.contactEmail.endsWith('.invalid')));
  });

  await test('8. /api/v8/platform-status & /api/v8/integration/v1-2 enforce honest state & fail-closed PROD', async () => {
    const statusRes = await invokeHandler(platformStatusHandler, 'GET', '/api/v8/platform-status');
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.json.pillars, 12);
    assert.equal(statusRes.json.industries, 50);
    assert.equal(statusRes.json.businessTemplates, 100);
    assert.equal(statusRes.json.commercialActivated, false);

    const prevEnv = process.env.NTRIP_ENV;
    try {
      process.env.NTRIP_ENV = 'PRODUCTION';
      const unauth = await invokeHandler(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {});
      assert.equal(unauth.status, 401);
    } finally {
      if (prevEnv === undefined) delete process.env.NTRIP_ENV;
      else process.env.NTRIP_ENV = prevEnv;
    }
  });

  await test('9. V8.0 routes, AdminRouteGuard, migration 0010 & consolidation docs exist', () => {
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('path="unified"'));
    assert.ok(appSrc.includes('path="business"'));
    assert.ok(appSrc.includes('path="admin/testing-center" element={<AdminRouteGuard>'));
    assert.ok(appSrc.includes('path="admin/commercial-activation" element={<AdminRouteGuard>'));

    const sql = fs.readFileSync(path.resolve(root, 'supabase/migrations/0010_ntrip_v80_unified_foundation.sql'), 'utf8');
    assert.ok(!sql.toUpperCase().includes('DROP TABLE'));
    assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'));

    const docs = [
      'docs/UNIFIED_SOURCE_AUDIT.md',
      'docs/UNIFIED_CAPABILITY_MATRIX.md',
      'docs/UNIFIED_ROUTE_MATRIX.md',
      'docs/UNIFIED_DATA_MIGRATION_PLAN.md',
      'docs/UNIFIED_DEPENDENCY_MATRIX.md',
      'docs/GRAND_MASTER_PLAN.md',
      'docs/ONE_TIME_SETUP.md',
      'docs/FINAL_ACCEPTANCE_REPORT.md',
    ];
    for (const d of docs) {
      assert.ok(fs.existsSync(path.resolve(root, d)), `Missing V8.0 doc: ${d}`);
    }
  });

  console.log(`\nNTrip V8.0 Unified Verification: ${passed}/${total} passed`);
})();
