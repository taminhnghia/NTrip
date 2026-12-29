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
import integrationV12Handler, {
  __resetDemoReplayCacheForTests,
  computeIntegrationSignatureV12,
} from '../../api/v8/integration/v1-2.js';
import {
  advanceOutboxRetry,
  constantTimeEqual,
  INITIAL_SUPER_ADMIN_BOOTSTRAP_REF,
  NTRIP_OFFICIAL_DOMAIN,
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
import { splitBillExactVnd, useBusinessOSStore } from '../stores/useBusinessOSStore';
import {
  compareStringsV8,
  formatAddressV8,
  formatDateV8,
  formatNumberV8,
  formatTimeV8,
  resolveMultilingualField,
} from '../core/v8/localeFormattersV8';
import { CORE_OVERLAY_KO_ES } from '../core/v8/coreSixLocaleOverlay';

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

  await test('6. 6 locales (100% key parity, non-empty), accent-insensitive search & 8-currency BigInt math', () => {
    assert.equal(UNIFIED_LOCALES_6.length, 6);
    const refKeys = Object.keys(V8_I18N['vi-VN']).sort();
    assert.ok(refKeys.length >= 45);
    for (const loc of UNIFIED_LOCALES_6) {
      const dict = V8_I18N[loc.code] as unknown as Record<string, string>;
      assert.deepEqual(Object.keys(dict).sort(), refKeys, `Locale key mismatch: ${loc.code}`);
      for (const k of refKeys) {
        assert.equal(typeof dict[k], 'string', `Non-string key ${k} in ${loc.code}`);
        assert.ok(dict[k].trim().length > 0, `Empty key ${k} in ${loc.code}`);
      }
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

  await test('8. /api/v8/platform-status & /api/v8/integration/v1-2 real HMAC, replay & fail-closed PROD', async () => {
    assert.equal(NTRIP_OFFICIAL_DOMAIN, 'https://ntrip.asia');
    const statusRes = await invokeHandler(platformStatusHandler, 'GET', '/api/v8/platform-status');
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.json.pillars, 12);
    assert.equal(statusRes.json.industries, 50);
    assert.equal(statusRes.json.businessTemplates, 100);
    assert.equal(statusRes.json.commercialActivated, false);
    assert.equal(statusRes.json.officialDomain, 'https://ntrip.asia');
    assert.equal(statusRes.json.indexingEnabled, false);

    const prevEnv = process.env.NTRIP_ENV;
    const prevSecret = process.env.NTRIP_INTEGRATION_HMAC_SECRET;
    const prevRealDb = process.env.ENABLE_REAL_DATABASE;
    const prevDemo = process.env.ALLOW_DEMO_DATA;
    const testSecret = 'unit-test-hmac-secret-v8-0123456789abcdef';
    const nowSec = Math.floor(Date.now() / 1000);

    try {
      __resetDemoReplayCacheForTests();
      // PROD without secret -> 503 SERVICE_NOT_CONFIGURED
      process.env.NTRIP_ENV = 'PRODUCTION';
      delete process.env.NTRIP_INTEGRATION_HMAC_SECRET;
      process.env.ENABLE_REAL_DATABASE = 'false';
      const missingSecretProd = await invokeHandler(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {});
      assert.equal(missingSecretProd.status, 503);

      // PROD with secret but without durable DB -> 503 SERVICE_NOT_CONFIGURED
      process.env.NTRIP_INTEGRATION_HMAC_SECRET = testSecret;
      process.env.ENABLE_REAL_DATABASE = 'false';
      const missingDbProd = await invokeHandler(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {});
      assert.equal(missingDbProd.status, 503);

      // PUBLIC_DEMO signed HMAC verification, tamper rejection, replay conflict, timestamp skew
      process.env.NTRIP_ENV = 'PUBLIC_DEMO';
      process.env.ALLOW_DEMO_DATA = 'true';
      process.env.ENABLE_REAL_DATABASE = 'false';

      const payload = { b: 2, a: 1, nested: { z: true, y: 'ok' } };
      const validSig = computeIntegrationSignatureV12(testSecret, {
        timestampEpochSec: nowSec,
        nonce: 'nonce-v8-001',
        eventId: 'evt-v8-001',
        payload,
      });

      const okRes = await invokeHandler(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-v8-001',
        sourceSystem: 'ntrip-pro-os',
        nonce: 'nonce-v8-001',
        timestampEpochSec: nowSec,
        payload,
        signature: validSig,
      });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.json.signatureVerified, true);
      assert.equal(okRes.json.replayStore, 'memory_demo_only');

      // Replaying same nonce/event -> 409 IDEMPOTENCY_CONFLICT
      const replayRes = await invokeHandler(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-v8-001',
        sourceSystem: 'ntrip-pro-os',
        nonce: 'nonce-v8-001',
        timestampEpochSec: nowSec,
        payload,
        signature: validSig,
      });
      assert.equal(replayRes.status, 409);

      // Tampered payload -> 401 PAYMENT_SIGNATURE_INVALID
      const tamperedRes = await invokeHandler(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-v8-002',
        sourceSystem: 'ntrip-pro-os',
        nonce: 'nonce-v8-002',
        timestampEpochSec: nowSec,
        payload: { ...payload, a: 999 },
        signature: validSig,
      });
      assert.equal(tamperedRes.status, 401);

      // Expired timestamp (>300s skew) -> 400 VALIDATION_ERROR
      const staleTs = nowSec - 600;
      const staleSig = computeIntegrationSignatureV12(testSecret, {
        timestampEpochSec: staleTs,
        nonce: 'nonce-v8-003',
        eventId: 'evt-v8-003',
        payload,
      });
      const expiredRes = await invokeHandler(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-v8-003',
        sourceSystem: 'ntrip-pro-os',
        nonce: 'nonce-v8-003',
        timestampEpochSec: staleTs,
        payload,
        signature: staleSig,
      });
      assert.equal(expiredRes.status, 400);
    } finally {
      __resetDemoReplayCacheForTests();
      if (prevEnv === undefined) delete process.env.NTRIP_ENV;
      else process.env.NTRIP_ENV = prevEnv;
      if (prevSecret === undefined) delete process.env.NTRIP_INTEGRATION_HMAC_SECRET;
      else process.env.NTRIP_INTEGRATION_HMAC_SECRET = prevSecret;
      if (prevRealDb === undefined) delete process.env.ENABLE_REAL_DATABASE;
      else process.env.ENABLE_REAL_DATABASE = prevRealDb;
      if (prevDemo === undefined) delete process.env.ALLOW_DEMO_DATA;
      else process.env.ALLOW_DEMO_DATA = prevDemo;
    }
  });

  await test('9. V8.0 routes, AdminRouteGuard, migrations 0010/0011, .gitignore & consolidation docs', () => {
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('path="unified"'));
    assert.ok(appSrc.includes('path="business"'));
    assert.ok(appSrc.includes('path="admin/testing-center" element={<AdminRouteGuard>'));
    assert.ok(appSrc.includes('path="admin/commercial-activation" element={<AdminRouteGuard>'));

    const sql10 = fs.readFileSync(path.resolve(root, 'supabase/migrations/0010_ntrip_v80_unified_foundation.sql'), 'utf8');
    assert.ok(!sql10.toUpperCase().includes('DROP TABLE'));
    assert.ok(sql10.includes('ENABLE ROW LEVEL SECURITY'));

    const sql11 = fs.readFileSync(
      path.resolve(root, 'supabase/migrations/0011_ntrip_v80_hardening_replay_and_isolation.sql'),
      'utf8'
    );
    assert.ok(!sql11.toUpperCase().includes('DROP TABLE'));
    assert.ok(sql11.includes('ntrip_record_integration_webhook_atomic'));
    assert.ok(sql11.includes('REVOKE ALL ON FUNCTION public.ntrip_record_integration_webhook_atomic'));
    assert.ok(sql11.includes('GRANT EXECUTE ON FUNCTION public.ntrip_record_integration_webhook_atomic'));
    assert.ok(sql11.includes('service_role'));

    const gitignore = fs.readFileSync(path.resolve(root, '.gitignore'), 'utf8');
    for (const pat of ['test-results/', 'playwright-report/', 'blob-report/', 'public/assets/aistudio/Paste_*']) {
      assert.ok(gitignore.includes(pat), `Missing .gitignore entry: ${pat}`);
    }
    assert.equal(fs.existsSync(path.resolve(root, 'test-results')), false, 'Stale test-results/ must be removed');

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

  await test('10. Business Local OS transactional guards (folio idempotency, exact split, spa conflict, workshop cap)', () => {
    const store = useBusinessOSStore.getState();
    store.resetSyntheticOps();

    // Room folio idempotency
    const beforeFolio = useBusinessOSStore.getState().rooms.find((r) => r.id === 'rm-101')!.folioVnd;
    assert.equal(store.postRoomFolioCharge('rm-101', 150_000, 'Minibar', 'idem-minibar-1'), true);
    assert.equal(store.postRoomFolioCharge('rm-101', 150_000, 'Minibar', 'idem-minibar-1'), false);
    const afterFolio = useBusinessOSStore.getState().rooms.find((r) => r.id === 'rm-101')!.folioVnd;
    assert.equal(afterFolio, beforeFolio + 150_000);

    // Exact integer split bill
    const split = splitBillExactVnd(265_000, 3);
    assert.equal(split.length, 3);
    assert.ok(split.every((v) => Number.isInteger(v)));
    assert.equal(split.reduce((acc, v) => acc + v, 0), 265_000);

    // Spa therapist & room conflict detection
    const therapistConflict = store.bookSpaAppointment({
      client: 'Conflict T',
      service: 'Test',
      therapist: 'Staff-01',
      room: 'R-Z',
      startIso: '2026-12-30T14:30:00Z',
      endIso: '2026-12-30T15:00:00Z',
      time: '14:30',
    });
    assert.equal(therapistConflict.ok, false);
    assert.equal(therapistConflict.reason, 'THERAPIST_CONFLICT');

    const roomConflict = store.bookSpaAppointment({
      client: 'Conflict R',
      service: 'Test',
      therapist: 'Staff-99',
      room: 'R-A',
      startIso: '2026-12-30T14:30:00Z',
      endIso: '2026-12-30T15:00:00Z',
      time: '14:30',
    });
    assert.equal(roomConflict.ok, false);
    assert.equal(roomConflict.reason, 'ROOM_CONFLICT');

    const adjacentOk = store.bookSpaAppointment({
      client: 'Adjacent OK',
      service: 'Test',
      therapist: 'Staff-01',
      room: 'R-A',
      startIso: '2026-12-30T15:30:00Z',
      endIso: '2026-12-30T16:30:00Z',
      time: '15:30',
    });
    assert.equal(adjacentOk.ok, true);

    // Workshop QR check-in strictly capped at booked
    let checkins = 0;
    for (let i = 0; i < 10; i++) {
      if (store.checkInWorkshopSeat('ws-01')) checkins += 1;
    }
    assert.equal(checkins, 3); // started at 6/9 booked -> only 3 more allowed
    assert.equal(useBusinessOSStore.getState().workshops.find((w) => w.id === 'ws-01')!.checkedIn, 9);

    store.resetSyntheticOps();
  });

  await test('11. 20 concurrent overlapping booking attempts respect capacity=2 (zero oversell)', async () => {
    const existing: Array<{ id: string; startIso: string; endIso: string; quantity: number }> = [];
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        Promise.resolve().then(() => {
          const candidate = {
            id: `req-${i}`,
            startIso: '2026-12-30T18:00:00Z',
            endIso: '2026-12-30T20:00:00Z',
            quantity: 1,
          };
          const check = checkHalfOpenAvailability(2, existing, candidate);
          if (check.valid && !check.conflict) {
            existing.push(candidate);
            return true;
          }
          return false;
        })
      )
    );
    const admitted = results.filter(Boolean).length;
    assert.equal(admitted, 2);
    assert.equal(existing.length, 2);
  });

  await test('12. Six-language Intl formatters, untranslated merchant flag & ko-KR/es-419 core overlay', () => {
    for (const loc of UNIFIED_LOCALES_6) {
      assert.ok(formatDateV8('2026-12-30T10:30:00Z', loc.code).length > 3);
      assert.ok(formatTimeV8('2026-12-30T10:30:00Z', loc.code).length > 3);
      assert.ok(formatNumberV8(1_250_000, loc.code).length > 4);
      assert.ok(
        formatAddressV8({ street: '12 Tran Phu', city: 'Da Lat', country: 'VN' }, loc.code).includes('Da Lat')
      );
    }
    assert.ok(compareStringsV8('alpha', 'beta', 'en') < 0);

    // Merchant field missing Korean translation must flag untranslated honestly
    const fallback = resolveMultilingualField({ 'vi-VN': 'Cà phê rừng thông' }, 'ko-KR', 'vi-VN');
    assert.equal(fallback.isUntranslatedFallback, true);
    assert.equal(fallback.resolvedLocale, 'vi-VN');
    assert.ok(fallback.noticeLabel && fallback.noticeLabel.length > 0);
    assert.equal(fallback.text, 'Cà phê rừng thông');

    const direct = resolveMultilingualField(
      { 'vi-VN': 'Cà phê rừng thông', 'ko-KR': '소나무 숲 카페' },
      'ko-KR',
      'vi-VN'
    );
    assert.equal(direct.isUntranslatedFallback, false);
    assert.equal(direct.noticeLabel, null);

    // Core overlay parity between ko-KR & es-419, zero empty values
    const koKeys = Object.keys(CORE_OVERLAY_KO_ES['ko-KR']).sort();
    const esKeys = Object.keys(CORE_OVERLAY_KO_ES['es-419']).sort();
    assert.deepEqual(koKeys, esKeys);
    assert.ok(koKeys.length >= 60);
    for (const k of koKeys) {
      assert.ok(CORE_OVERLAY_KO_ES['ko-KR'][k as keyof typeof CORE_OVERLAY_KO_ES['ko-KR']].trim().length > 0);
      assert.ok(CORE_OVERLAY_KO_ES['es-419'][k as keyof typeof CORE_OVERLAY_KO_ES['es-419']].trim().length > 0);
    }
  });

  console.log(`\nNTrip V8.0 Unified Verification: ${passed}/${total} passed`);
})();
