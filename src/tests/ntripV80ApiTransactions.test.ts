/**
 * NTRIP V8.0 UNIFIED — Real API Security, Database Failure & Multi-Industry Transaction Suite (42nd suite)
 * ZERO mocked HTTP 200 responses — invokes actual serverless API handlers & stateful domain stores.
 */

import assert from 'node:assert/strict';
import platformStatusHandler from '../../api/v8/platform-status.js';
import integrationV12Handler, {
  __resetDemoReplayCacheForTests,
  computeIntegrationSignatureV12,
} from '../../api/v8/integration/v1-2.js';
import checkoutHandler from '../../api/v5/orders/checkout.js';
import verifyVoucherHandler from '../../api/v7/vouchers/verify.js';
import payosWebhookHandler from '../../api/v5/payments/payos/webhook.js';
import geocodeHandler from '../../api/v7/map/geocode.js';
import routeHandler from '../../api/v7/map/route.js';
import serviceHealthHandler from '../../api/v7/service-health.js';
import { splitBillExactVnd, useBusinessOSStore } from '../stores/useBusinessOSStore';
import { validateBookingTransition } from '../core/v8/bookingStateMachineV8';
import { searchCanonicalCatalog } from '../services/canonicalCatalogService';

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
  await test('1. Endpoint-level HMAC negative tests & simulated DB failure fail-closed (503)', async () => {
    const prevEnv = process.env.NTRIP_ENV;
    const prevSecret = process.env.NTRIP_INTEGRATION_HMAC_SECRET;
    const prevDb = process.env.ENABLE_REAL_DATABASE;
    const prevUrl = process.env.SUPABASE_URL;
    const prevAnon = process.env.SUPABASE_ANON_KEY;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const origFetch = globalThis.fetch;
    const secret = 'real-api-test-secret-0123456789abcdef';
    const nowSec = Math.floor(Date.now() / 1000);

    try {
      __resetDemoReplayCacheForTests();
      process.env.NTRIP_ENV = 'PRODUCTION';
      process.env.NTRIP_INTEGRATION_HMAC_SECRET = secret;
      process.env.ENABLE_REAL_DATABASE = 'true';
      process.env.SUPABASE_URL = 'https://example.supabase.co';
      process.env.SUPABASE_ANON_KEY = 'fake-anon-key-for-db-error-test';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake-service-role-for-db-error-test';

      // Simulate Supabase durable replay RPC returning HTTP 500 -> API MUST fail closed with 503
      globalThis.fetch = async () =>
        new Response(JSON.stringify({ error: 'db down' }), { status: 500, headers: { 'Content-Type': 'application/json' } });

      const payload = { bookingId: 'bk-db-fail', amountVnd: 250000 };
      const sig = computeIntegrationSignatureV12(secret, {
        timestampEpochSec: nowSec,
        nonce: 'nonce-db-fail-1',
        eventId: 'evt-db-fail-1',
        payload,
      });

      const dbFailRes = await callApi(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-db-fail-1',
        sourceSystem: 'ntrip-pro-os',
        nonce: 'nonce-db-fail-1',
        timestampEpochSec: nowSec,
        payload,
        signature: sig,
      });
      assert.equal(dbFailRes.status, 503);

      // Simulate durable replay RPC rejecting duplicate nonce -> API MUST return 409 IDEMPOTENCY_CONFLICT
      globalThis.fetch = async () =>
        new Response(JSON.stringify({ accepted: false, duplicate: true, reason: 'REPLAY_NONCE' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      const dupRes = await callApi(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-db-dup-1',
        sourceSystem: 'ntrip-pro-os',
        nonce: 'nonce-db-dup-1',
        timestampEpochSec: nowSec,
        payload,
        signature: computeIntegrationSignatureV12(secret, {
          timestampEpochSec: nowSec,
          nonce: 'nonce-db-dup-1',
          eventId: 'evt-db-dup-1',
          payload,
        }),
      });
      assert.equal(dupRes.status, 409);

      // Envelope-field swap tests: modifying sourceSystem, tenantId, or idempotencyKey MUST yield 401
      const boundPayload = { order: 'ord-99' };
      const boundSig = computeIntegrationSignatureV12(secret, {
        timestampEpochSec: nowSec,
        nonce: 'nonce-bound-1',
        eventId: 'evt-bound-1',
        sourceSystem: 'ntrip-pro-os',
        idempotencyKey: 'idem-bound-1',
        tenantId: 'tenant-A',
        payload: boundPayload,
      });

      const swapSource = await callApi(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-bound-1',
        sourceSystem: 'attacker-sys',
        tenantId: 'tenant-A',
        idempotencyKey: 'idem-bound-1',
        nonce: 'nonce-bound-1',
        timestampEpochSec: nowSec,
        payload: boundPayload,
        signature: boundSig,
      });
      assert.equal(swapSource.status, 401);

      const swapTenant = await callApi(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-bound-1',
        sourceSystem: 'ntrip-pro-os',
        tenantId: 'tenant-B',
        idempotencyKey: 'idem-bound-1',
        nonce: 'nonce-bound-1',
        timestampEpochSec: nowSec,
        payload: boundPayload,
        signature: boundSig,
      });
      assert.equal(swapTenant.status, 401);

      const swapIdem = await callApi(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-bound-1',
        sourceSystem: 'ntrip-pro-os',
        tenantId: 'tenant-A',
        idempotencyKey: 'idem-different',
        nonce: 'nonce-bound-1',
        timestampEpochSec: nowSec,
        payload: boundPayload,
        signature: boundSig,
      });
      assert.equal(swapIdem.status, 401);

      // 5-way concurrent nonce replay (durable store simulated atomically) -> strictly 1x 200, 4x 409
      const durableSet = new Set<string>();
      globalThis.fetch = async (_url, init) => {
        const b = JSON.parse(String(init?.body || '{}')) as { p_nonce_key?: string };
        const nk = b.p_nonce_key || '';
        if (durableSet.has(nk)) {
          return new Response(JSON.stringify({ accepted: false, duplicate: true, reason: 'REPLAY_NONCE' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        durableSet.add(nk);
        return new Response(JSON.stringify({ accepted: true, duplicate: false, reason: 'ACCEPTED' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };

      const race = await Promise.all(
        Array.from({ length: 5 }, () =>
          callApi(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
            eventId: 'evt-bound-1',
            sourceSystem: 'ntrip-pro-os',
            tenantId: 'tenant-A',
            idempotencyKey: 'idem-bound-1',
            nonce: 'nonce-bound-1',
            timestampEpochSec: nowSec,
            payload: boundPayload,
            signature: boundSig,
          })
        )
      );
      assert.equal(race.filter((r) => r.status === 200).length, 1);
      assert.equal(race.filter((r) => r.status === 409).length, 4);

      // Simulated server restart: clearing in-memory cache still rejects replay via durable store -> 409
      __resetDemoReplayCacheForTests();
      const postRestartReplay = await callApi(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'evt-bound-1',
        sourceSystem: 'ntrip-pro-os',
        tenantId: 'tenant-A',
        idempotencyKey: 'idem-bound-1',
        nonce: 'nonce-bound-1',
        timestampEpochSec: nowSec,
        payload: boundPayload,
        signature: boundSig,
      });
      assert.equal(postRestartReplay.status, 409);

      // Malformed body -> 400 VALIDATION_ERROR
      const malformedRes = await callApi(integrationV12Handler, 'POST', '/api/v8/integration/v1-2', {
        eventId: 'x',
      });
      assert.equal(malformedRes.status, 400);
    } finally {
      globalThis.fetch = origFetch;
      __resetDemoReplayCacheForTests();
      if (prevEnv === undefined) delete process.env.NTRIP_ENV;
      else process.env.NTRIP_ENV = prevEnv;
      if (prevSecret === undefined) delete process.env.NTRIP_INTEGRATION_HMAC_SECRET;
      else process.env.NTRIP_INTEGRATION_HMAC_SECRET = prevSecret;
      if (prevDb === undefined) delete process.env.ENABLE_REAL_DATABASE;
      else process.env.ENABLE_REAL_DATABASE = prevDb;
      if (prevUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = prevUrl;
      if (prevAnon === undefined) delete process.env.SUPABASE_ANON_KEY;
      else process.env.SUPABASE_ANON_KEY = prevAnon;
      if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    }
  });

  await test('2. Real checkout, voucher verify, PayOS webhook, map proxy & health API guards in PRODUCTION', async () => {
    const prevEnv = process.env.NTRIP_ENV;
    const prevPay = process.env.ENABLE_REAL_PAYMENTS;
    try {
      process.env.NTRIP_ENV = 'PRODUCTION';
      process.env.ENABLE_REAL_PAYMENTS = 'false';

      const checkoutUnauth = await callApi(checkoutHandler, 'POST', '/api/v5/orders/checkout', {});
      assert.equal(checkoutUnauth.status, 401);

      const voucherUnauth = await callApi(verifyVoucherHandler, 'POST', '/api/v7/vouchers/verify', { token: 'abc' });
      assert.equal(voucherUnauth.status, 401);

      const payosDisabled = await callApi(payosWebhookHandler, 'POST', '/api/v5/payments/payos/webhook', {});
      assert.equal(payosDisabled.status, 503);

      const geoBad = await callApi(geocodeHandler, 'GET', '/api/v7/map/geocode?q=');
      assert.equal(geoBad.status, 400);

      const routeBad = await callApi(routeHandler, 'GET', '/api/v7/map/route?from=bad&to=bad');
      assert.equal(routeBad.status, 400);

      const healthProd = await callApi(serviceHealthHandler, 'GET', '/api/v7/service-health');
      assert.ok([401, 403, 503].includes(healthProd.status));

      const statusRes = await callApi(platformStatusHandler, 'GET', '/api/v8/platform-status');
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.json.officialDomain, 'https://ntrip.asia');
      assert.equal(statusRes.json.indexingEnabled, false);
      assert.equal(statusRes.json.commercialActivated, false);
    } finally {
      if (prevEnv === undefined) delete process.env.NTRIP_ENV;
      else process.env.NTRIP_ENV = prevEnv;
      if (prevPay === undefined) delete process.env.ENABLE_REAL_PAYMENTS;
      else process.env.ENABLE_REAL_PAYMENTS = prevPay;
    }
  });

  await test('3. Map-to-storefront canonical catalog resolution across industries', () => {
    const all = searchCanonicalCatalog({ pageSize: 30 });
    assert.ok(all.items.length >= 10, 'Canonical catalog must resolve real items across industries');
    assert.ok(all.items.every((item) => item.id && item.title && typeof item.priceVnd === 'number'));
    const stays = searchCanonicalCatalog({ industry: 'stay', pageSize: 10 });
    assert.ok(stays.items.length >= 1);
  });

  await test('4. End-to-end stateful Business OS multi-industry transactions & tenant isolation', () => {
    const store = useBusinessOSStore.getState();
    store.resetSyntheticOps();

    // Accommodation folio idempotency
    assert.equal(store.postRoomFolioCharge('rm-101', 220_000, 'Late checkout', 'tx-folio-1'), true);
    assert.equal(store.postRoomFolioCharge('rm-101', 220_000, 'Late checkout', 'tx-folio-1'), false);

    // Restaurant / Café order -> kitchen lifecycle -> ledger provenance
    const initialTickets = useBusinessOSStore.getState().kitchenTickets.length;
    store.createKitchenOrder('T10', '2x Cold Brew, 1x Banh Mi', 185_000);
    const created = useBusinessOSStore.getState().kitchenTickets[0];
    assert.equal(useBusinessOSStore.getState().kitchenTickets.length, initialTickets + 1);
    assert.equal(created.status, 'NEW');
    store.advanceKitchenTicket(created.id);
    assert.equal(useBusinessOSStore.getState().kitchenTickets[0].status, 'PREPARING');
    store.advanceKitchenTicket(created.id);
    assert.equal(useBusinessOSStore.getState().kitchenTickets[0].status, 'READY');
    store.advanceKitchenTicket(created.id);
    assert.equal(useBusinessOSStore.getState().kitchenTickets[0].status, 'SERVED');

    // Exact split bill across 3 guests
    const split = splitBillExactVnd(185_000, 3);
    assert.equal(split.reduce((a, b) => a + b, 0), 185_000);

    // Spa conflict & valid adjacent slot
    assert.equal(
      store.bookSpaAppointment({
        client: 'Overlap',
        service: 'Facial',
        therapist: 'Staff-01',
        room: 'R-C',
        startIso: '2026-12-30T14:15:00Z',
        endIso: '2026-12-30T15:00:00Z',
        time: '14:15',
      }).reason,
      'THERAPIST_CONFLICT'
    );
    assert.equal(
      store.bookSpaAppointment({
        client: 'Valid Next',
        service: 'Facial',
        therapist: 'Staff-01',
        room: 'R-A',
        startIso: '2026-12-30T15:30:00Z',
        endIso: '2026-12-30T16:30:00Z',
        time: '15:30',
      }).ok,
      true
    );

    // Fleet status cycle
    const beforeFleet = useBusinessOSStore.getState().fleet[0].status;
    store.cycleFleetStatus('fl-01');
    assert.notEqual(useBusinessOSStore.getState().fleet[0].status, beforeFleet);

    // Workshop QR attendance strictly capped
    let okCount = 0;
    for (let i = 0; i < 15; i++) {
      if (store.checkInWorkshopSeat('ws-02')) okCount += 1;
    }
    assert.equal(okCount, 6); // ws-02 starts at 4/10 booked
    assert.equal(useBusinessOSStore.getState().workshops.find((w) => w.id === 'ws-02')!.checkedIn, 10);

    // All ledger entries tagged strictly SYNTHETIC_EXPERIENCE
    assert.ok(useBusinessOSStore.getState().ledger.every((e) => e.provenance === 'SYNTHETIC_EXPERIENCE'));

    // Cross-tenant booking mutation blocked
    const tenantBlocked = validateBookingTransition({
      from: 'confirmed',
      to: 'checked_in',
      actorRole: 'front_desk',
      actorTenantId: 'tenant-B',
      bookingTenantId: 'tenant-A',
    });
    assert.equal(tenantBlocked.ok, false);
    assert.equal(tenantBlocked.code, 'TENANT_MISMATCH');

    store.resetSyntheticOps();
  });

  console.log(`\nNTrip V8.0 Real API & Transaction Suite: ${passed}/${total} passed`);
})();
