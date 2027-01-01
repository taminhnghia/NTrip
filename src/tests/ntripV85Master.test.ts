/**
 * NTRIP V8.5 UNIFIED — Final Production Closure Master Verification Suite
 * Covers:
 * 1. Canonical 12 connectors untouched + 3 V8.5 extended adapters = 15
 * 2. All 5 Customer Zero blueprints strictly DRAFT, payments OFF, integer VND, 6 languages
 * 3. Real ISO/IEC 18004 standard scannable QR code generation via `qrcode` (no fake matrix)
 * 4. M16 lazy paginated generator exact target counts & reproducibility
 * 5. M18 Wiki + Business OS Live 6-language 100% key parity
 * 6. Real /api/v8/business-os endpoint tests (401/503/403/400/201/200/409, multi-service, lifecycle, tenant isolation)
 * 7. Migration 0012 additive SQL static security & RLS checks
 * 8. Mandatory regression script wiring & tracker JSON integrity (M01..M20, Gates A..G)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import businessOsHandler from '../../api/v8/business-os.js';
import { TIM_ECOSYSTEM_CONNECTORS } from '../core/v8/ntripOneCore';
import {
  EXTENDED_ECOSYSTEM_ADAPTERS_V85,
  getAllEcosystemConnectorsV85,
} from '../core/v8/ecosystemAdaptersV85';
import {
  CUSTOMER_ZERO_BLUEPRINTS_V85,
  CUSTOMER_ZERO_UI_COPY_V85,
} from '../core/v8/customerZeroBlueprints';
import {
  generateMasterDataRecordV85,
  getMasterDataPageV85,
  getMasterDataSummaryV85,
  MASTER_DATA_COUNTS_V85,
} from '../core/v8/masterDataGeneratorV85';
import { WIKI_ARTICLES_V85, WIKI_COPY_V85 } from '../core/v8/wikiI18nV85';
import { BUSINESS_OS_LIVE_COPY } from '../core/v8/businessOsLiveI18n';
import type { UnifiedLocaleCode } from '../core/v8/i18nV8';

const LOCALES: readonly UnifiedLocaleCode[] = ['vi-VN', 'en', 'zh-CN', 'ja-JP', 'ko-KR', 'es-419'];

let passed = 0;
let total = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  total += 1;
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

async function callApi(
  handler: (req: never, res: never) => unknown | Promise<unknown>,
  method: string,
  url: string,
  body?: Record<string, unknown>,
  headers: Record<string, string> = {}
): Promise<{ status: number; json: Record<string, unknown> }> {
  let out = '';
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
      out = JSON.stringify(payload);
      return this;
    },
    end(chunk?: string) {
      if (chunk) out += chunk;
      return this;
    },
  };
  await handler(req as never, res as never);
  return { status: res.statusCode, json: out ? (JSON.parse(out) as Record<string, unknown>) : {} };
}

(async () => {
  await test('Canonical 12 connectors untouched + 3 V8.5 extended adapters = 15', () => {
    assert.equal(TIM_ECOSYSTEM_CONNECTORS.length, 12);
    assert.equal(EXTENDED_ECOSYSTEM_ADAPTERS_V85.length, 3);
    assert.deepEqual(
      EXTENDED_ECOSYSTEM_ADAPTERS_V85.map((a) => a.id),
      ['bizbox', 'nexa', 'vista24']
    );
    for (const adapter of EXTENDED_ECOSYSTEM_ADAPTERS_V85) {
      assert.ok(adapter.connectionStatus === 'UNCONFIGURED' || adapter.connectionStatus === 'CONTRACT_READY');
    }
    assert.equal(getAllEcosystemConnectorsV85().length, 15);
  });

  await test('All 5 Customer Zero blueprints strictly DRAFT, payments OFF, integer VND, 6 languages', () => {
    assert.equal(CUSTOMER_ZERO_BLUEPRINTS_V85.length, 5);
    assert.deepEqual(
      CUSTOMER_ZERO_BLUEPRINTS_V85.map((b) => b.id),
      ['roar-coffee', 'malay-house', 'vivora', 'bakera', 'nestra']
    );
    const roar = CUSTOMER_ZERO_BLUEPRINTS_V85.find((b) => b.id === 'roar-coffee');
    assert.ok(roar);
    assert.equal(roar.legalEntityNote, 'Công ty Cổ phần Đầu tư AG');

    for (const bp of CUSTOMER_ZERO_BLUEPRINTS_V85) {
      assert.equal(bp.provenance, 'SYNTHETIC_PILOT');
      assert.equal(bp.publicationStatus, 'DRAFT_NOT_PUBLISHED');
      assert.equal(bp.realPaymentsEnabled, false);
      assert.ok(bp.contactEmail.endsWith('.invalid'));
      assert.equal(bp.promoDraft.status, 'DRAFT_ONLY');
      assert.equal(bp.promoDraft.active, false);
      for (const loc of LOCALES) {
        assert.ok(bp.tagline[loc].trim().length > 0);
        assert.ok(bp.workflowSummary[loc].trim().length > 0);
        assert.ok(bp.promoDraft.title[loc].trim().length > 0);
        assert.ok(CUSTOMER_ZERO_UI_COPY_V85[loc].copyLinkBtn.trim().length > 0);
        assert.ok(CUSTOMER_ZERO_UI_COPY_V85[loc].qrOfflineNote.includes('ISO/IEC 18004'));
      }
      assert.ok(bp.offerings.length >= 2);
      for (const item of bp.offerings) {
        assert.ok(Number.isInteger(item.priceVnd) && item.priceVnd > 0);
        for (const loc of LOCALES) {
          assert.ok(item.name[loc].trim().length > 0);
          assert.ok(item.description[loc].trim().length > 0);
        }
      }
    }
  });

  await test('Real ISO/IEC 18004 scannable QR generation via qrcode for all 5 Customer Zero brands', async () => {
    const generated = new Set<string>();
    for (const bp of CUSTOMER_ZERO_BLUEPRINTS_V85) {
      const url = `https://ntrip.asia/vi/business?pilot=${bp.slug}`;
      const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
      assert.ok(qr.modules.size >= 21, `Invalid QR matrix size for ${bp.id}`);
      const dataUrl = await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 2, width: 256 });
      assert.ok(dataUrl.startsWith('data:image/png;base64,'));
      generated.add(dataUrl);
    }
    assert.equal(generated.size, 5, 'Every Customer Zero blueprint must generate a unique scannable QR code');
  });

  await test('M16 lazy paginated generator matches exact target counts & reproducibility', () => {
    assert.deepEqual(MASTER_DATA_COUNTS_V85, {
      provinces: 34,
      destinations: 500,
      attractions: 1000,
      stays: 300,
      restaurants_cafes: 500,
      tours_experiences: 300,
      transport_services: 200,
      spa_local_services: 200,
      storefront_templates: 100,
      products_services: 5000,
    });
    const summary = getMasterDataSummaryV85();
    assert.equal(summary.totalRecords, 8134);
    assert.equal(summary.lazyPaginated, true);
    const p1a = getMasterDataPageV85('products_services', 1, 25);
    const p1b = getMasterDataPageV85('products_services', 1, 25);
    assert.deepEqual(p1a, p1b);
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const rec = generateMasterDataRecordV85('attractions', i);
      assert.equal(rec.provenance, 'SYNTHETIC_EXPERIENCE');
      assert.ok(rec.contactEmail.endsWith('.invalid'));
      ids.add(rec.id);
    }
    assert.equal(ids.size, 100);
  });

  await test('M18 Wiki & Business OS Live 6-language dictionaries maintain 100% key parity', () => {
    const wikiKeys = Object.keys(WIKI_COPY_V85.en).sort();
    const liveKeys = Object.keys(BUSINESS_OS_LIVE_COPY.en).sort();
    for (const loc of LOCALES) {
      assert.deepEqual(Object.keys(WIKI_COPY_V85[loc]).sort(), wikiKeys);
      assert.deepEqual(Object.keys(BUSINESS_OS_LIVE_COPY[loc]).sort(), liveKeys);
      assert.equal(Object.keys(BUSINESS_OS_LIVE_COPY[loc].statusLabels).length, 7);
    }
    assert.equal(WIKI_ARTICLES_V85.length, 5);
  });

  await test('Real /api/v8/business-os enforces fail-closed auth, RBAC, tenant isolation, idempotency & overlap conflict', async () => {
    const prevEnv = process.env.NTRIP_ENV;
    const prevAuth = process.env.ENABLE_REAL_AUTH;
    const prevDb = process.env.ENABLE_REAL_DATABASE;
    const prevUrl = process.env.SUPABASE_URL;
    const prevAnon = process.env.SUPABASE_ANON_KEY;
    const prevSvc = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const prevPay = process.env.ENABLE_REAL_PAYMENTS;
    const origFetch = globalThis.fetch;

    const orgA = '11111111-1111-4111-8111-111111111111';
    const orgB = '22222222-2222-4222-8222-222222222222';
    const branchA = '33333333-3333-4333-8333-333333333333';
    const resourceTable = '44444444-4444-4444-8444-444444444444';
    const bookingId = '55555555-5555-4555-8555-555555555555';

    try {
      process.env.NTRIP_ENV = 'PRODUCTION';
      process.env.ENABLE_REAL_PAYMENTS = 'false';
      process.env.ENABLE_REAL_AUTH = 'true';
      process.env.ENABLE_REAL_DATABASE = 'true';
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_ANON_KEY = 'anon-key-placeholder-test';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-placeholder-test';

      // 1. Unauthenticated -> 401
      const unauth = await callApi(businessOsHandler, 'GET', '/api/v8/business-os');
      assert.equal(unauth.status, 401);

      // Mock Supabase Auth + DB RPCs for partner_owner of orgA
      const seenIdem = new Set<string>();
      globalThis.fetch = async (input, init) => {
        const url = String(input);
        if (url.includes('/auth/v1/user')) {
          return new Response(
            JSON.stringify({
              id: 'user-partner-a',
              email: 'owner@pilot.invalid',
              email_confirmed_at: '2026-01-01T00:00:00Z',
              app_metadata: { role: 'partner_owner', organization_ids: [orgA] },
              user_metadata: { role: 'super_admin' }, // spoof attempt must be ignored
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/ntrip_users')) {
          return new Response(
            JSON.stringify([{ id: 'user-partner-a', email: 'owner@pilot.invalid', role: 'partner_owner', email_verified: true }]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rpc/ntrip_bos_create_booking_atomic')) {
          const payload = JSON.parse(String(init?.body || '{}')) as { p_idempotency_key?: string; p_data_provenance?: string };
          assert.equal(payload.p_data_provenance, 'LIVE_PILOT', 'Server must lock provenance to LIVE_PILOT when payments OFF');
          if (payload.p_idempotency_key === 'idem-conflict-001') {
            return new Response(JSON.stringify({ message: 'BOOKING_RESOURCE_CONFLICT' }), { status: 409 });
          }
          const isDup = seenIdem.has(payload.p_idempotency_key || '');
          seenIdem.add(payload.p_idempotency_key || '');
          return new Response(
            JSON.stringify({
              duplicate: isDup,
              bookingId,
              bookingRef: 'NTR-BOS-TEST01',
              status: 'REQUESTED',
              totalVnd: 1548000,
              qrToken: 'tok-test',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rpc/ntrip_bos_transition_booking_atomic')) {
          const payload = JSON.parse(String(init?.body || '{}')) as { p_next_status?: string };
          return new Response(
            JSON.stringify({ bookingId, previousStatus: 'REQUESTED', status: payload.p_next_status, totalVnd: 1548000 }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      };

      const authHeader = { authorization: 'Bearer valid-mock-token-1234567890' };

      // 2. Cross-org GET denied (403)
      const crossRead = await callApi(businessOsHandler, 'GET', `/api/v8/business-os?orgId=${orgB}`, undefined, authHeader);
      assert.equal(crossRead.status, 403);

      // 3. Own-org GET succeeds (200) and reports LIVE_PILOT provenance
      const ownRead = await callApi(businessOsHandler, 'GET', `/api/v8/business-os?orgId=${orgA}`, undefined, authHeader);
      assert.equal(ownRead.status, 200);
      assert.equal(ownRead.json.provenance, 'LIVE_PILOT');
      assert.equal(ownRead.json.dataSource, 'supabase_live');

      // 4. Invalid time range (endAt <= startAt) -> 400
      const badTime = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        {
          action: 'create_booking',
          organizationId: orgA,
          branchId: branchA,
          customerName: 'Test Guest',
          idempotencyKey: 'idem-bad-time-001',
          items: [
            {
              resourceId: resourceTable,
              serviceKind: 'TABLE',
              title: 'T01',
              startAt: '2026-12-31T12:00:00Z',
              endAt: '2026-12-31T11:00:00Z',
              quantity: 1,
              unitPriceVnd: 0,
            },
          ],
        },
        authHeader
      );
      assert.equal(badTime.status, 400);

      // 5. Multi-service create (201) + idempotent replay (200) + overlap conflict (409)
      const multiBody = {
        action: 'create_booking',
        organizationId: orgA,
        branchId: branchA,
        customerName: 'Nguyen Van A',
        idempotencyKey: 'idem-multi-001',
        dataProvenance: 'COMMERCIAL', // spoofed escalation must be ignored by server
        items: [
          {
            resourceId: resourceTable,
            serviceKind: 'TABLE',
            title: 'Window Table T04',
            startAt: '2026-12-31T11:00:00Z',
            endAt: '2026-12-31T12:30:00Z',
            quantity: 1,
            unitPriceVnd: 0,
          },
          { serviceKind: 'MENU_ITEM', title: '2x Salted Coffee', quantity: 1, unitPriceVnd: 98000 },
          { serviceKind: 'ROOM', title: 'Deluxe Pine', quantity: 1, unitPriceVnd: 1450000 },
        ],
      };
      const firstCreate = await callApi(businessOsHandler, 'POST', '/api/v8/business-os', multiBody, authHeader);
      assert.equal(firstCreate.status, 201);
      assert.equal(firstCreate.json.provenance, 'LIVE_PILOT');

      const replayCreate = await callApi(businessOsHandler, 'POST', '/api/v8/business-os', multiBody, authHeader);
      assert.equal(replayCreate.status, 200);

      const conflictCreate = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        { ...multiBody, idempotencyKey: 'idem-conflict-001' },
        authHeader
      );
      assert.equal(conflictCreate.status, 409);

      // 6. Cross-org transition denied (403) & own-org transition succeeds (200)
      const crossTransition = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        { action: 'transition_booking', organizationId: orgB, bookingId, nextStatus: 'CONFIRMED' },
        authHeader
      );
      assert.equal(crossTransition.status, 403);

      const ownTransition = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        { action: 'transition_booking', organizationId: orgA, bookingId, nextStatus: 'CONFIRMED' },
        authHeader
      );
      assert.equal(ownTransition.status, 200);

      // 7. Unconfigured DB fails closed with 503
      process.env.ENABLE_REAL_DATABASE = 'false';
      const unconfigured = await callApi(businessOsHandler, 'GET', '/api/v8/business-os', undefined, authHeader);
      assert.equal(unconfigured.status, 503);
    } finally {
      globalThis.fetch = origFetch;
      if (prevEnv === undefined) delete process.env.NTRIP_ENV; else process.env.NTRIP_ENV = prevEnv;
      if (prevAuth === undefined) delete process.env.ENABLE_REAL_AUTH; else process.env.ENABLE_REAL_AUTH = prevAuth;
      if (prevDb === undefined) delete process.env.ENABLE_REAL_DATABASE; else process.env.ENABLE_REAL_DATABASE = prevDb;
      if (prevUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = prevUrl;
      if (prevAnon === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = prevAnon;
      if (prevSvc === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = prevSvc;
      if (prevPay === undefined) delete process.env.ENABLE_REAL_PAYMENTS; else process.env.ENABLE_REAL_PAYMENTS = prevPay;
    }
  });

  await test('Migration 0012 is additive, idempotent, RLS-locked & service_role restricted', () => {
    const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/0012_ntrip_v85_business_os_transactions.sql');
    const sql = fs.readFileSync(sqlPath, 'utf-8');
    const sqlNoComments = sql.replace(/--[^\n]*/g, '');
    assert.ok(!/\bDROP\s+TABLE\b/i.test(sqlNoComments), 'Migration 0012 must never DROP TABLE');
    assert.ok(!/\bTRUNCATE\b/i.test(sqlNoComments), 'Migration 0012 must never TRUNCATE');
    for (const tbl of [
      'ntrip_bos_resources',
      'ntrip_bos_bookings',
      'ntrip_bos_booking_items',
      'ntrip_bos_kitchen_tickets',
      'ntrip_bos_ledger_entries',
      'ntrip_bos_audit_events',
    ]) {
      assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS public.${tbl}`));
      assert.ok(sql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY`));
    }
    assert.ok(sql.includes('FOR UPDATE'));
    assert.ok(sql.includes('SECURITY DEFINER'));
    assert.ok(sql.includes('SET search_path = public, pg_temp'));
    assert.ok(sql.includes('FROM PUBLIC, anon, authenticated'));
    assert.ok(sql.includes('TO service_role'));
  });

  await test('package.json wires all V8/V8.5 suites into mandatory test:integration regression', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8')) as {
      scripts: { 'test:integration': string };
    };
    assert.ok(pkg.scripts['test:integration'].includes('ntripV8AuthSession.test.ts'));
    assert.ok(pkg.scripts['test:integration'].includes('ntripV8BusinessOs.test.ts'));
    assert.ok(pkg.scripts['test:integration'].includes('ntripV85Master.test.ts'));
  });

  await test('M20 docs/NTRIP_IMPLEMENTATION_TRACKER.json contains M01..M20 and Gates A..G', () => {
    const tracker = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'docs/NTRIP_IMPLEMENTATION_TRACKER.json'), 'utf-8')
    ) as {
      packageVersionLock: string;
      safetyLocks: Record<string, boolean>;
      items: Array<{ id: string }>;
      gates: Record<string, string>;
    };
    assert.equal(tracker.packageVersionLock, '7.3.0');
    assert.equal(tracker.safetyLocks.payosLive, false);
    assert.equal(tracker.safetyLocks.realPayments, false);
    assert.equal(tracker.safetyLocks.commercialActivation, false);
    assert.equal(tracker.safetyLocks.searchIndexing, false);
    assert.equal(tracker.items.length, 20);
    for (let i = 1; i <= 20; i++) {
      const id = `M${String(i).padStart(2, '0')}`;
      assert.ok(tracker.items.some((item) => item.id === id), `Missing tracker item ${id}`);
    }
    assert.equal(Object.keys(tracker.gates).length, 7);
  });

  console.log(`\nALL V8.5 FINAL CLOSURE CHECKS PASSED (${passed}/${total}).`);
})();
