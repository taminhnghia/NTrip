/**
 * NTRIP V8 Unified — P0 Auth, Session Cookie, CSRF & RBAC Test Suite
 * Note: Uses mocked fetch responses for Supabase HTTP endpoints (does NOT call live Production DB).
 */

import assert from 'node:assert/strict';
import {
  assertAuthorized,
  assertSameOriginOrCustomHeader,
  buildClearSessionCookieHeaders,
  buildSessionCookieHeaders,
  extractSessionCookies,
  parseCookieHeader,
  refreshSupabaseSession,
  resolveRequestPrincipal,
  verifySupabaseBearerToken,
} from '../../server/lib/auth.js';
import { loadServerConfig } from '../config/serverEnv.js';
import { mapServerRoleToUiRole } from '../pages/AuthPages';
import { getRoleLabelKey } from '../utils/roleLabel';
import { ROAR_COFFEE_PILOT } from '../core/v8/roarCoffeePilot';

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

const prodConfig = loadServerConfig({
  NTRIP_ENV: 'PRODUCTION',
  ALLOW_DEMO_DATA: 'false',
  SUPABASE_URL: 'https://test-proj.supabase.co',
  SUPABASE_ANON_KEY: 'anon-fixture-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-fixture-key',
  VOUCHER_SIGNING_SECRET: 'voucher-fixture-secret',
  ENABLE_REAL_AUTH: 'true',
  ENABLE_REAL_DATABASE: 'true',
  APP_URL: 'https://ntrip.asia',
  ALLOWED_ORIGINS: 'https://ntrip.asia,https://www.ntrip.asia',
});

async function run() {
  console.log('NTRIP V8 Unified — P0 Auth, Session & RBAC Suite');

  await test('V8AUTH-01. Authoritative DB super_admin reconciles cleanly and ignores spoofed user_metadata.role', async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/v1/user')) {
        return new Response(
          JSON.stringify({
            id: 'uid-owner-1',
            email: 'owner@ntrip.invalid',
            email_confirmed_at: '2026-12-01T00:00:00Z',
            user_metadata: { role: 'customer', full_name: 'Auth Name' },
            app_metadata: { role: 'super_admin', organization_ids: [] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/ntrip_users')) {
        return new Response(
          JSON.stringify([
            {
              id: 'uid-owner-1',
              email: 'owner@ntrip.invalid',
              full_name: 'Platform Owner',
              phone: '0900000000',
              role: 'super_admin',
              email_verified: true,
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('not found', { status: 404 });
    };

    const principal = await verifySupabaseBearerToken('valid-test-access-token-123', prodConfig, mockFetch);
    assert.equal(principal.userId, 'uid-owner-1');
    assert.equal(principal.role, 'super_admin');
    assert.equal(principal.fullName, 'Platform Owner');
    assert.equal(principal.emailVerified, true);
    assert.equal(mapServerRoleToUiRole(principal.role), 'super_admin');
  });

  await test('V8AUTH-02. Spoofed user_metadata.role=super_admin stays customer when app_metadata and DB are customer', async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/v1/user')) {
        return new Response(
          JSON.stringify({
            id: 'uid-cust-1',
            email: 'cust@ntrip.invalid',
            email_confirmed_at: '2026-12-01T00:00:00Z',
            user_metadata: { role: 'super_admin' },
            app_metadata: { role: 'customer' },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/rest/v1/ntrip_users')) {
        return new Response(
          JSON.stringify([{ id: 'uid-cust-1', email: 'cust@ntrip.invalid', role: 'customer', email_verified: true }]),
          { status: 200 }
        );
      }
      return new Response('not found', { status: 404 });
    };

    const principal = await verifySupabaseBearerToken('valid-cust-access-token-123', prodConfig, mockFetch);
    assert.equal(principal.role, 'customer');
    assert.throws(() => assertAuthorized(principal, ['admin', 'super_admin']), /Insufficient permissions/);
    assert.throws(() => assertAuthorized(null, ['admin', 'super_admin']), /Authentication required/);
  });

  await test('V8AUTH-03. HttpOnly session cookies emit Secure; SameSite=None; Partitioned in production and clear cleanly', () => {
    const cookies = buildSessionCookieHeaders(
      { accessToken: 'access-token-sample-123456', refreshToken: 'refresh-token-sample-123456', expiresIn: 3600 },
      true
    );
    assert.equal(cookies.length, 2);
    for (const c of cookies) {
      assert.ok(c.includes('HttpOnly'));
      assert.ok(c.includes('Secure'));
      assert.ok(c.includes('SameSite=None'));
      assert.ok(c.includes('Partitioned'));
      assert.ok(c.includes('Path=/'));
    }
    const header = cookies.map((c) => c.split(';')[0]).join('; ');
    const parsed = extractSessionCookies(header);
    assert.equal(parsed.accessToken, 'access-token-sample-123456');
    assert.equal(parsed.refreshToken, 'refresh-token-sample-123456');

    const cleared = buildClearSessionCookieHeaders(true);
    assert.ok(cleared.every((c) => c.includes('Max-Age=0') && c.includes('HttpOnly')));
    assert.deepEqual(parseCookieHeader('bad-cookie; a=hello%20world'), { a: 'hello world' });
  });

  await test('V8AUTH-04. resolveRequestPrincipal authenticates via HttpOnly cookie when Authorization header is absent', async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/v1/user')) {
        return new Response(
          JSON.stringify({
            id: 'uid-cookie-1',
            email: 'admin@ntrip.invalid',
            email_confirmed_at: '2026-12-01T00:00:00Z',
            app_metadata: { role: 'admin' },
          }),
          { status: 200 }
        );
      }
      return new Response('[]', { status: 200 });
    };
    const principal = await resolveRequestPrincipal(
      { cookie: 'ntrip_at=cookie-access-token-999999' },
      prodConfig,
      mockFetch
    );
    assert.ok(principal);
    assert.equal(principal.userId, 'uid-cookie-1');
    assert.equal(principal.role, 'admin');
  });

  await test('V8AUTH-05. CSRF guard rejects cross-origin session mutation without allowed Origin or X-Requested-With', () => {
    assert.throws(
      () => assertSameOriginOrCustomHeader({ origin: 'https://evil.example' }, prodConfig),
      /Cross-origin/
    );
    assert.doesNotThrow(() =>
      assertSameOriginOrCustomHeader({ origin: 'https://ntrip.asia' }, prodConfig)
    );
    assert.doesNotThrow(() =>
      assertSameOriginOrCustomHeader({ 'x-requested-with': 'NTrip' }, prodConfig)
    );
  });

  await test('V8AUTH-06. Refresh token flow rotates tokens via Supabase token endpoint', async () => {
    const mockFetch: typeof fetch = async (input) => {
      assert.ok(String(input).includes('grant_type=refresh_token'));
      return new Response(
        JSON.stringify({
          access_token: 'new-rotated-access-token-123',
          refresh_token: 'new-rotated-refresh-token-123',
          expires_in: 3600,
        }),
        { status: 200 }
      );
    };
    const refreshed = await refreshSupabaseSession('old-refresh-token-123', prodConfig, mockFetch);
    assert.ok(refreshed);
    assert.equal(refreshed.accessToken, 'new-rotated-access-token-123');
    assert.equal(refreshed.refreshToken, 'new-rotated-refresh-token-123');
  });

  await test('V8AUTH-07. Role labels map cleanly and ROAR Coffee pilot stays DRAFT with live payments OFF', () => {
    assert.equal(getRoleLabelKey('super_admin'), 'v90.roleSuperAdmin');
    assert.equal(getRoleLabelKey('traveller'), 'v90.roleTraveller');
    assert.equal(ROAR_COFFEE_PILOT.publicationStatus, 'DRAFT_NOT_PUBLISHED');
    assert.equal(ROAR_COFFEE_PILOT.realPaymentsEnabled, false);
    assert.ok(ROAR_COFFEE_PILOT.menuItems.every((m) => Number.isInteger(m.priceVnd) && m.priceVnd > 0));
  });

  console.log(`NTRIP V8 Auth & RBAC Suite: ${passed}/7 PASSED`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
