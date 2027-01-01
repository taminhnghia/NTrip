/**
 * NTRIP V8.5 UNIFIED — Final Hotfix & Code Freeze Master Verification Suite
 * Covers:
 * 1. Canonical 12 connectors untouched + 3 V8.5 extended adapters = 15
 * 2. All 5 Customer Zero blueprints strictly DRAFT, payments OFF, integer VND, 6 languages
 * 3. Real ISO/IEC 18004 QR generation + real pixel-level decoding via `pngjs` + `jsqr`
 * 4. M16 lazy paginated generator exact target counts & reproducibility
 * 5. M18 Wiki + Business OS Live 6-language 100% key parity
 * 6. Hardened /api/v8/business-os endpoint tests (401/403 CSRF/503/400/201/200/409,
 *    server-authoritative pricing, SHA-256 fingerprint, branch∈org, RBAC, minimal PII,
 *    resource/KDS/ledger endpoints)
 * 7. Migration 0012 + 03_ROLLBACK_SAFE.sql static security & RLS checks
 * 8. Mandatory regression script wiring & tracker JSON integrity (M01..M20, Gates A..G)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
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
import {
  buildCanonicalBookingSignature,
  clearPendingIdempotencyKey,
  getOrCreatePendingIdempotencyKey,
  peekPendingIdempotencyKey,
} from '../utils/bookingIdempotency';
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

  await test('Real ISO/IEC 18004 QR generation + pixel decoding (pngjs + jsqr) for all 5 Customer Zero brands', async () => {
    const generated = new Set<string>();
    for (const bp of CUSTOMER_ZERO_BLUEPRINTS_V85) {
      const url = `https://ntrip.asia/vi/business?pilot=${bp.slug}`;
      const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
      assert.ok(qr.modules.size >= 21, `Invalid QR matrix size for ${bp.id}`);
      const dataUrl = await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 4, width: 256 });
      assert.ok(dataUrl.startsWith('data:image/png;base64,'));
      const pngBuffer = Buffer.from(dataUrl.replace('data:image/png;base64,', ''), 'base64');
      const png = PNG.sync.read(pngBuffer);
      const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
      assert.ok(decoded, `jsQR failed to decode PNG QR for ${bp.id}`);
      assert.equal(decoded.data, url, `Decoded QR URL mismatch for ${bp.id}`);
      generated.add(decoded.data);
    }
    assert.equal(generated.size, 5, 'All 5 Customer Zero QR PNGs must decode to unique official URLs');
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

  await test('Hardened /api/v8/business-os enforces CSRF, auth, server pricing, fingerprint, branch∈org, RBAC & minimal PII', async () => {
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
    const branchWrong = '99999999-9999-4999-8999-999999999999';
    const resourceTable = '44444444-4444-4444-8444-444444444444';
    const resourceMenu = '66666666-6666-4666-8666-666666666666';
    const bookingId = '55555555-5555-4555-8555-555555555555';
    const ticketId = '77777777-7777-4777-8777-777777777777';

    let currentMockRole = 'partner_owner';
    const seenIdem = new Set<string>();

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

      // 2. Cookie-authenticated POST without Origin or X-Requested-With -> 403 CSRF guard
      const csrfReject = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        { action: 'transition_booking', organizationId: orgA, bookingId, nextStatus: 'CONFIRMED' },
        { cookie: 'ntrip_at=cookie-token-1234567890' }
      );
      assert.equal(csrfReject.status, 403);

      // Mock Supabase Auth + DB tables/RPCs
      globalThis.fetch = async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';

        if (url.includes('/auth/v1/user')) {
          return new Response(
            JSON.stringify({
              id: currentMockRole === 'customer' ? 'user-customer-1' : 'user-partner-a',
              email: 'actor@pilot.invalid',
              email_confirmed_at: '2026-01-01T00:00:00Z',
              app_metadata: {
                role: currentMockRole,
                organization_ids: currentMockRole === 'customer' ? [] : [orgA],
              },
              user_metadata: { role: 'super_admin' }, // spoof attempt must be ignored
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/ntrip_users')) {
          return new Response(
            JSON.stringify([
              {
                id: currentMockRole === 'customer' ? 'user-customer-1' : 'user-partner-a',
                email: 'actor@pilot.invalid',
                role: currentMockRole,
                email_verified: true,
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/ntrip_branches')) {
          if (url.includes(branchWrong)) {
            return new Response(JSON.stringify([]), { status: 200 });
          }
          return new Response(JSON.stringify([{ id: branchA, organization_id: orgA }]), { status: 200 });
        }
        if (url.includes('/rest/v1/ntrip_bos_bookings')) {
          return new Response(
            JSON.stringify([
              {
                id: bookingId,
                booking_ref: 'NTR-BOS-TEST01',
                organization_id: orgA,
                branch_id: branchA,
                customer_name: 'Nguyen Van A',
                customer_contact: '0900000000',
                status: 'REQUESTED',
                total_vnd: 1548000,
                qr_token: 'tok-test',
                data_provenance: 'LIVE_PILOT',
                created_at: '2026-12-31T10:00:00Z',
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/ntrip_bos_resources')) {
          if (method === 'POST') {
            return new Response(JSON.stringify([{ id: resourceTable, resource_code: 'T04', base_price_vnd: 0 }]), {
              status: 201,
            });
          }
          if (method === 'PATCH') {
            return new Response(JSON.stringify([{ id: resourceTable, operational_status: 'MAINTENANCE' }]), {
              status: 200,
            });
          }
          return new Response(JSON.stringify([{ id: resourceTable, organization_id: orgA, branch_id: branchA }]), {
            status: 200,
          });
        }
        if (url.includes('/rest/v1/ntrip_bos_kitchen_tickets')) {
          if (method === 'POST') {
            return new Response(JSON.stringify([{ id: ticketId, status: 'NEW', table_code: 'T04' }]), { status: 201 });
          }
          if (method === 'PATCH') {
            return new Response(JSON.stringify([{ id: ticketId, status: 'PREPARING' }]), { status: 200 });
          }
          return new Response(JSON.stringify([{ id: ticketId, organization_id: orgA, status: 'NEW' }]), { status: 200 });
        }
        if (url.includes('/rest/v1/ntrip_bos_ledger_entries')) {
          if (method === 'POST') {
            return new Response(JSON.stringify([{ id: 'ledger-1', amount_vnd: 98000 }]), { status: 201 });
          }
          return new Response(JSON.stringify([{ id: 'ledger-1', organization_id: orgA, amount_vnd: 98000 }]), {
            status: 200,
          });
        }
        if (url.includes('/rpc/ntrip_bos_create_booking_atomic')) {
          const payload = JSON.parse(String(init?.body || '{}')) as {
            p_idempotency_key?: string;
            p_data_provenance?: string;
            p_payload_fingerprint?: string;
            p_items?: Array<Record<string, unknown>>;
          };
          assert.equal(payload.p_data_provenance, 'LIVE_PILOT');
          assert.match(payload.p_payload_fingerprint ?? '', /^[a-f0-9]{64}$/, 'Must send SHA-256 payload fingerprint');
          for (const it of payload.p_items ?? []) {
            assert.equal('unitPriceVnd' in it, false, 'Client unitPriceVnd must be stripped before RPC');
            assert.equal(typeof it.resourceId, 'string');
          }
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
            { status: 200 }
          );
        }
        if (url.includes('/rpc/ntrip_bos_transition_booking_atomic')) {
          const payload = JSON.parse(String(init?.body || '{}')) as { p_next_status?: string };
          return new Response(
            JSON.stringify({ bookingId, previousStatus: 'REQUESTED', status: payload.p_next_status, totalVnd: 1548000 }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify([]), { status: 200 });
      };

      const authHeader = { authorization: 'Bearer valid-mock-token-1234567890' };

      // 3. Cross-org GET denied (403)
      const crossRead = await callApi(businessOsHandler, 'GET', `/api/v8/business-os?orgId=${orgB}`, undefined, authHeader);
      assert.equal(crossRead.status, 403);

      // 4. Own-org GET succeeds (200) for partner_owner with contact + ledger
      const ownRead = await callApi(businessOsHandler, 'GET', `/api/v8/business-os?orgId=${orgA}`, undefined, authHeader);
      assert.equal(ownRead.status, 200);
      assert.equal(ownRead.json.provenance, 'LIVE_PILOT');
      assert.equal(ownRead.json.dataSource, 'supabase_live');
      assert.equal((ownRead.json.bookings as Array<Record<string, unknown>>)[0].customer_contact, '0900000000');
      assert.equal((ownRead.json.ledgerEntries as unknown[]).length, 1);

      // 5. Missing resourceId rejected (400)
      const missingRes = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        {
          action: 'create_booking',
          organizationId: orgA,
          branchId: branchA,
          customerName: 'Guest',
          idempotencyKey: 'idem-missing-res-01',
          items: [{ serviceKind: 'MENU_ITEM', quantity: 1 }],
        },
        authHeader
      );
      assert.equal(missingRes.status, 400);

      // 5b. Schedulable resource missing startAt/endAt MUST be rejected (400) — anti-bypass!
      for (const kind of ['ROOM', 'TABLE', 'SPA_ROOM', 'STAFF', 'VEHICLE', 'TOUR', 'WORKSHOP']) {
        const missingTime = await callApi(
          businessOsHandler,
          'POST',
          '/api/v8/business-os',
          {
            action: 'create_booking',
            organizationId: orgA,
            branchId: branchA,
            customerName: 'Bypass Attempt',
            idempotencyKey: `idem-notime-${kind}`,
            items: [{ resourceId: resourceTable, serviceKind: kind, quantity: 1 }],
          },
          authHeader
        );
        assert.equal(missingTime.status, 400, `${kind} without time window must return 400`);
      }

      // 5c. Storefront zero-PII availability GET endpoint
      globalThis.fetch = async (input, init) => {
        const url = String(input);
        if (url.includes('/rpc/ntrip_bos_get_availability')) {
          return new Response(
            JSON.stringify({
              resources: [{ id: resourceTable, resource_code: 'T04', resource_kind: 'TABLE', capacity: 2, base_price_vnd: 0 }],
              occupiedSlots: [{ resource_id: resourceTable, start_at: '2026-12-31T11:00:00Z', end_at: '2026-12-31T12:30:00Z', quantity: 1 }],
            }),
            { status: 200 }
          );
        }
        return origFetch(input, init);
      };
      // Temporarily test with dedicated availability mock then restore main mock below
      const availBad = await callApi(businessOsHandler, 'GET', `/api/v8/business-os?mode=availability&orgId=bad&branchId=${branchA}`);
      assert.equal(availBad.status, 400);
      const availOk = await callApi(
        businessOsHandler,
        'GET',
        `/api/v8/business-os?mode=availability&orgId=${orgA}&branchId=${branchA}&from=2026-12-31T00:00:00Z&to=2026-12-31T23:59:00Z`
      );
      assert.equal(availOk.status, 200);
      assert.equal(Array.isArray(availOk.json.resources), true);
      assert.equal(Array.isArray(availOk.json.occupiedSlots), true);
      assert.equal('bookings' in availOk.json, false);
      assert.equal('ledgerEntries' in availOk.json, false);
      assert.equal(JSON.stringify(availOk.json).includes('customer_contact'), false);
      assert.equal(JSON.stringify(availOk.json).includes('qr_token'), false);

      // Restore main mock fetch for remaining API checks
      globalThis.fetch = async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        if (url.includes('/auth/v1/user')) {
          return new Response(
            JSON.stringify({
              id: currentMockRole === 'customer' ? 'user-customer-1' : 'user-partner-a',
              email: 'actor@pilot.invalid',
              email_confirmed_at: '2026-01-01T00:00:00Z',
              app_metadata: { role: currentMockRole, organization_ids: currentMockRole === 'customer' ? [] : [orgA] },
              user_metadata: { role: 'super_admin' },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/ntrip_users')) {
          return new Response(
            JSON.stringify([{ id: currentMockRole === 'customer' ? 'user-customer-1' : 'user-partner-a', email: 'actor@pilot.invalid', role: currentMockRole, email_verified: true }]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/ntrip_branches')) {
          if (url.includes(branchWrong)) return new Response(JSON.stringify([]), { status: 200 });
          return new Response(JSON.stringify([{ id: branchA, organization_id: orgA }]), { status: 200 });
        }
        if (url.includes('/rest/v1/ntrip_bos_bookings')) {
          return new Response(
            JSON.stringify([{ id: bookingId, booking_ref: 'NTR-BOS-TEST01', organization_id: orgA, branch_id: branchA, customer_name: 'Nguyen Van A', customer_contact: '0900000000', status: 'REQUESTED', total_vnd: 1548000, qr_token: 'tok-test', data_provenance: 'LIVE_PILOT', created_at: '2026-12-31T10:00:00Z' }]),
            { status: 200 }
          );
        }
        if (url.includes('/rest/v1/ntrip_bos_resources')) {
          if (method === 'POST') return new Response(JSON.stringify([{ id: resourceTable, resource_code: 'T04', base_price_vnd: 0 }]), { status: 201 });
          if (method === 'PATCH') return new Response(JSON.stringify([{ id: resourceTable, operational_status: 'MAINTENANCE' }]), { status: 200 });
          return new Response(JSON.stringify([{ id: resourceTable, organization_id: orgA, branch_id: branchA }]), { status: 200 });
        }
        if (url.includes('/rest/v1/ntrip_bos_kitchen_tickets')) {
          if (method === 'POST') return new Response(JSON.stringify([{ id: ticketId, status: 'NEW', table_code: 'T04' }]), { status: 201 });
          if (method === 'PATCH') return new Response(JSON.stringify([{ id: ticketId, status: 'PREPARING' }]), { status: 200 });
          return new Response(JSON.stringify([{ id: ticketId, organization_id: orgA, status: 'NEW' }]), { status: 200 });
        }
        if (url.includes('/rest/v1/ntrip_bos_ledger_entries')) {
          if (method === 'POST') return new Response(JSON.stringify([{ id: 'ledger-1', amount_vnd: 98000 }]), { status: 201 });
          return new Response(JSON.stringify([{ id: 'ledger-1', organization_id: orgA, amount_vnd: 98000 }]), { status: 200 });
        }
        if (url.includes('/rpc/ntrip_bos_create_booking_atomic')) {
          const payload = JSON.parse(String(init?.body || '{}')) as {
            p_idempotency_key?: string;
            p_data_provenance?: string;
            p_payload_fingerprint?: string;
            p_items?: Array<Record<string, unknown>>;
          };
          assert.equal(payload.p_data_provenance, 'LIVE_PILOT');
          assert.match(payload.p_payload_fingerprint ?? '', /^[a-f0-9]{64}$/);
          for (const it of payload.p_items ?? []) {
            assert.equal('unitPriceVnd' in it, false);
            assert.equal(typeof it.resourceId, 'string');
          }
          if (payload.p_idempotency_key === 'idem-conflict-001') {
            return new Response(JSON.stringify({ message: 'BOOKING_RESOURCE_CONFLICT' }), { status: 409 });
          }
          const isDup = seenIdem.has(payload.p_idempotency_key || '');
          seenIdem.add(payload.p_idempotency_key || '');
          return new Response(
            JSON.stringify({ duplicate: isDup, bookingId, bookingRef: 'NTR-BOS-TEST01', status: 'REQUESTED', totalVnd: 1548000, qrToken: 'tok-test' }),
            { status: 200 }
          );
        }
        if (url.includes('/rpc/ntrip_bos_transition_booking_atomic')) {
          const payload = JSON.parse(String(init?.body || '{}')) as { p_next_status?: string };
          return new Response(JSON.stringify({ bookingId, previousStatus: 'REQUESTED', status: payload.p_next_status, totalVnd: 1548000 }), { status: 200 });
        }
        return new Response(JSON.stringify([]), { status: 200 });
      };

      // 6. Invalid time range -> 400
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
              startAt: '2026-12-31T12:00:00Z',
              endAt: '2026-12-31T11:00:00Z',
              quantity: 1,
            },
          ],
        },
        authHeader
      );
      assert.equal(badTime.status, 400);

      // 7. Multi-service create (201) strips client unitPriceVnd, replay (200), conflict (409)
      const multiBody = {
        action: 'create_booking',
        organizationId: orgA,
        branchId: branchA,
        customerName: 'Nguyen Van A',
        idempotencyKey: 'idem-multi-001',
        dataProvenance: 'COMMERCIAL',
        items: [
          {
            resourceId: resourceTable,
            serviceKind: 'TABLE',
            startAt: '2026-12-31T11:00:00Z',
            endAt: '2026-12-31T12:30:00Z',
            quantity: 1,
            unitPriceVnd: 1, // malicious client override MUST be stripped
          },
          { resourceId: resourceMenu, serviceKind: 'MENU_ITEM', quantity: 2, unitPriceVnd: 1 },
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

      // 8. Resource CRUD + branch∈org check
      const badBranchRes = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        {
          action: 'create_resource',
          organizationId: orgA,
          branchId: branchWrong,
          resourceCode: 'T09',
          resourceKind: 'TABLE',
          displayName: 'Wrong Branch Table',
          capacity: 4,
          basePriceVnd: 0,
        },
        authHeader
      );
      assert.equal(badBranchRes.status, 403);

      const okRes = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        {
          action: 'create_resource',
          organizationId: orgA,
          branchId: branchA,
          resourceCode: 'T04',
          resourceKind: 'TABLE',
          displayName: 'Window Table T04',
          capacity: 4,
          basePriceVnd: 0,
        },
        authHeader
      );
      assert.equal(okRes.status, 201);

      const updRes = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        { action: 'update_resource_status', organizationId: orgA, resourceId: resourceTable, operationalStatus: 'MAINTENANCE' },
        authHeader
      );
      assert.equal(updRes.status, 200);

      // 9. Kitchen tickets: valid create (201), invalid skip NEW->SERVED (409), valid NEW->PREPARING (200)
      const createTk = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        {
          action: 'create_kitchen_ticket',
          organizationId: orgA,
          branchId: branchA,
          bookingId,
          tableCode: 'T04',
          channel: 'QR_ORDER',
          itemsSummary: '2x Coffee',
          totalVnd: 98000,
          idempotencyKey: 'idem-kds-001',
        },
        authHeader
      );
      assert.equal(createTk.status, 201);

      const skipTk = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        { action: 'advance_kitchen_ticket', organizationId: orgA, ticketId, nextStatus: 'SERVED' },
        authHeader
      );
      assert.equal(skipTk.status, 409);

      const okTk = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        { action: 'advance_kitchen_ticket', organizationId: orgA, ticketId, nextStatus: 'PREPARING' },
        authHeader
      );
      assert.equal(okTk.status, 200);

      // 10. Post ledger (201)
      const okLedger = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        {
          action: 'post_ledger',
          organizationId: orgA,
          branchId: branchA,
          bookingId,
          source: 'MULTI_BOOKING',
          description: 'Settlement record',
          amountVnd: 98000,
          idempotencyKey: 'idem-ledger-001',
        },
        authHeader
      );
      assert.equal(okLedger.status, 201);

      // 11. Minimal PII + RBAC for customer role
      currentMockRole = 'customer';
      const custRead = await callApi(businessOsHandler, 'GET', '/api/v8/business-os', undefined, authHeader);
      assert.equal(custRead.status, 200);
      assert.equal('customer_contact' in (custRead.json.bookings as Array<Record<string, unknown>>)[0], false);
      assert.equal((custRead.json.resources as unknown[]).length, 0);
      assert.equal((custRead.json.ledgerEntries as unknown[]).length, 0);

      const custCreateRes = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        {
          action: 'create_resource',
          organizationId: orgA,
          branchId: branchA,
          resourceCode: 'X1',
          resourceKind: 'TABLE',
          displayName: 'Unauthorized',
          capacity: 2,
          basePriceVnd: 0,
        },
        authHeader
      );
      assert.equal(custCreateRes.status, 403);

      const custReconcile = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        { action: 'transition_booking', organizationId: orgA, bookingId, nextStatus: 'RECONCILED' },
        authHeader
      );
      assert.equal(custReconcile.status, 403);

      const custLedger = await callApi(
        businessOsHandler,
        'POST',
        '/api/v8/business-os',
        {
          action: 'post_ledger',
          organizationId: orgA,
          branchId: branchA,
          source: 'POS_ORDER',
          description: 'Denied',
          amountVnd: 1000,
          idempotencyKey: 'idem-cust-ledger',
        },
        authHeader
      );
      assert.equal(custLedger.status, 403);

      // 12. Unconfigured DB fails closed with 503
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

  await test('Persistent UI idempotency key preserves key on lost-response retry & rotates on payload change', () => {
    const scope = 'test-cz-roar-coffee';
    clearPendingIdempotencyKey(scope);
    const sig1 = buildCanonicalBookingSignature({
      organizationId: '11111111-1111-4111-8111-111111111111',
      branchId: '33333333-3333-4333-8333-333333333333',
      customerName: 'ROAR Guest',
      items: [
        {
          resourceId: '44444444-4444-4444-8444-444444444444',
          serviceKind: 'TABLE',
          startAt: '2027-01-01T11:00:00Z',
          endAt: '2027-01-01T12:30:00Z',
          quantity: 1,
        },
      ],
    });
    const first = getOrCreatePendingIdempotencyKey(scope, 'sf-bk', sig1);
    assert.equal(first.reused, false);
    assert.equal(peekPendingIdempotencyKey(scope, sig1), first.key);

    // Retry after lost response -> exact same key reused!
    const retry = getOrCreatePendingIdempotencyKey(scope, 'sf-bk', sig1);
    assert.equal(retry.reused, true);
    assert.equal(retry.key, first.key);

    // User changes payload (quantity 1 -> 2) -> rotates to new key!
    const sig2 = buildCanonicalBookingSignature({
      organizationId: '11111111-1111-4111-8111-111111111111',
      branchId: '33333333-3333-4333-8333-333333333333',
      customerName: 'ROAR Guest',
      items: [
        {
          resourceId: '44444444-4444-4444-8444-444444444444',
          serviceKind: 'TABLE',
          startAt: '2027-01-01T11:00:00Z',
          endAt: '2027-01-01T12:30:00Z',
          quantity: 2,
        },
      ],
    });
    const changed = getOrCreatePendingIdempotencyKey(scope, 'sf-bk', sig2);
    assert.equal(changed.reused, false);
    assert.notEqual(changed.key, first.key);

    clearPendingIdempotencyKey(scope);
    assert.equal(peekPendingIdempotencyKey(scope), null);
  });

  await test('Migration 0012 + 03_ROLLBACK_SAFE.sql enforce hardened SQL guarantees & matching 3-RPC signatures', () => {
    const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/0012_ntrip_v85_business_os_transactions.sql');
    const rbPath = path.resolve(process.cwd(), 'supabase/V85_BUSINESS_OS_UPGRADE/03_ROLLBACK_SAFE.sql');
    const sql = fs.readFileSync(sqlPath, 'utf-8');
    const rb = fs.readFileSync(rbPath, 'utf-8');
    const sqlNoComments = sql.replace(/--[^\n]*/g, '');
    const rbNoComments = rb.replace(/--[^\n]*/g, '');

    assert.ok(!/\bDROP\s+TABLE\b/i.test(sqlNoComments), 'Migration 0012 must never DROP TABLE');
    assert.ok(!/\bTRUNCATE\b/i.test(sqlNoComments), 'Migration 0012 must never TRUNCATE');
    assert.ok(!/\bDROP\s+TABLE\b/i.test(rbNoComments), 'Rollback script must never DROP TABLE');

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

    for (const marker of [
      'payload_fingerprint',
      'idempotency_actor_id',
      'pg_advisory_xact_lock',
      'BOOKING_TIME_WINDOW_REQUIRED',
      "service_kind = 'MENU_ITEM' OR (start_at IS NOT NULL AND end_at IS NOT NULL)",
      'ntrip_bos_get_availability',
      'ORDER BY rid ASC',
      '_bos_staged_items',
      'BRANCH_ORG_MISMATCH',
      'BOOKING_SERVICE_KIND_MISMATCH',
      'IDEMPOTENCY_PAYLOAD_MISMATCH',
      'IDEMPOTENCY_ACCESS_DENIED',
      'FOR UPDATE',
      'SECURITY DEFINER',
      'SET search_path = public, pg_temp',
      'FROM PUBLIC, anon, authenticated',
      'TO service_role',
    ]) {
      assert.ok(sql.includes(marker), `Migration 0012 missing hardened guard: ${marker}`);
    }

    const sig14 = 'public.ntrip_bos_create_booking_atomic(uuid,uuid,uuid,text,text,text,text,text,text,text,text,uuid,text,jsonb)';
    const sig6 = 'public.ntrip_bos_transition_booking_atomic(uuid,uuid,text,uuid,text,text)';
    const sig4 = 'public.ntrip_bos_get_availability(uuid,uuid,timestamptz,timestamptz)';
    assert.ok(rb.includes(sig14), '03_ROLLBACK_SAFE.sql must match 14-arg create RPC');
    assert.ok(rb.includes(sig6), '03_ROLLBACK_SAFE.sql must match 6-arg transition RPC');
    assert.ok(rb.includes(sig4), '03_ROLLBACK_SAFE.sql must match 4-arg availability RPC');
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

  console.log(`\nALL V8.5 FINAL HOTFIX CHECKS PASSED (${passed}/${total}).`);
})();
