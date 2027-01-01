/**
 * NTRIP V8 Unified — P0 Auth, Session Cookie, CSRF & RBAC Test Suite
 * Note: Uses mocked fetch responses for Supabase HTTP endpoints (does NOT call live Production DB).
 */

import assert from 'node:assert/strict';
import {
  assertAuthorized,
  assertSameOriginOrCustomHeader,
  assertTenantAccess,
  buildClearSessionCookieHeaders,
  buildSessionCookieHeaders,
  extractSessionCookies,
  parseCookieHeader,
  refreshSupabaseSession,
  resolveRequestPrincipal,
  verifySupabaseBearerToken,
  type AuthenticatedPrincipal,
} from '../../server/lib/auth.js';
import sessionHandler from '../../api/v5/auth/session.js';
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

async function runSessionHandler(
  method: string,
  body?: Record<string, unknown>,
  headers: Record<string, string> = {}
): Promise<{ status: number; json: Record<string, unknown>; setCookies: string[] }> {
  let out = '';
  const setCookies: string[] = [];
  const req = {
    method,
    url: '/api/v5/auth/session',
    body,
    headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https', ...headers },
  };
  const res = {
    statusCode: 200,
    setHeader(key: string, val: string | string[]) {
      if (key.toLowerCase() === 'set-cookie') {
        if (Array.isArray(val)) setCookies.push(...val);
        else setCookies.push(val);
      }
    },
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
  await sessionHandler(req as never, res as never);
  return {
    status: res.statusCode,
    json: out ? (JSON.parse(out) as Record<string, unknown>) : {},
    setCookies,
  };
}

async function run() {
  console.log('NTRIP V8 Unified — P0 Auth, Session, Cross-Tenant & RBAC Suite');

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

  await test('V8AUTH-08. Cross-tenant & cross-account isolation blocks unauthorized business/account access', () => {
    const customerA: AuthenticatedPrincipal = {
      userId: 'user-a',
      email: 'a@ntrip.invalid',
      role: 'customer',
      organizationIds: [],
      emailVerified: true,
    };
    const partnerOrgA: AuthenticatedPrincipal = {
      userId: 'owner-org-a',
      email: 'owner-a@ntrip.invalid',
      role: 'partner_owner',
      organizationIds: ['org-roar-coffee'],
      emailVerified: true,
    };
    const superAdmin: AuthenticatedPrincipal = {
      userId: 'owner-tim',
      email: 'admin@ntrip.invalid',
      role: 'super_admin',
      organizationIds: [],
      emailVerified: true,
    };

    // Same user & same org allowed
    assert.doesNotThrow(() => assertTenantAccess(customerA, 'user-a', null));
    assert.doesNotThrow(() => assertTenantAccess(partnerOrgA, null, 'org-roar-coffee'));
    assert.doesNotThrow(() => assertTenantAccess(superAdmin, 'user-a', 'org-other'));

    // Cross-account & cross-organization strictly denied
    assert.throws(() => assertTenantAccess(customerA, 'user-b', null), /Cross-account/);
    assert.throws(() => assertTenantAccess(partnerOrgA, 'user-b', 'org-malay-house'), /cross-organization/);
    assert.throws(() => assertTenantAccess(customerA, null, 'org-roar-coffee'), /cross-organization/);
    assert.throws(() => assertAuthorized(partnerOrgA, ['admin', 'super_admin']), /Insufficient permissions/);
  });

  await test('V8AUTH-09. Missing DB profile row never downgrades server-signed super_admin app_metadata', async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/v1/user')) {
        return new Response(
          JSON.stringify({
            id: 'uid-sa-backfill',
            email: 'sa@ntrip.invalid',
            email_confirmed_at: '2026-12-01T00:00:00Z',
            user_metadata: { role: 'customer' },
            app_metadata: { role: 'super_admin' },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/rest/v1/ntrip_users')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    };
    const principal = await verifySupabaseBearerToken('sa-backfill-token-1234', prodConfig, mockFetch);
    assert.equal(principal.role, 'super_admin');
  });

  await test('V8AUTH-10. Invalid or expired Bearer token fails closed with 401 UNAUTHORIZED', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ message: 'invalid JWT' }), { status: 401 });
    await assert.rejects(
      () => verifySupabaseBearerToken('expired-bad-token-1234', prodConfig, mockFetch),
      /Invalid or expired access token/
    );
  });

  await test('V8AUTH-11. Session API handler POST sets HttpOnly cookies, GET restores & auto-refreshes, DELETE clears', async () => {
    const envKeys = [
      'NTRIP_ENV',
      'ALLOW_DEMO_DATA',
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'VOUCHER_SIGNING_SECRET',
      'ENABLE_REAL_AUTH',
      'ENABLE_REAL_DATABASE',
      'APP_URL',
      'ALLOWED_ORIGINS',
    ] as const;
    const saved = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
    const origFetch = globalThis.fetch;

    try {
      process.env.NTRIP_ENV = 'PRODUCTION';
      process.env.ALLOW_DEMO_DATA = 'false';
      process.env.SUPABASE_URL = 'https://test-proj.supabase.co';
      process.env.SUPABASE_ANON_KEY = 'anon-fixture-key';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-fixture-key';
      process.env.VOUCHER_SIGNING_SECRET = 'voucher-fixture-secret';
      process.env.ENABLE_REAL_AUTH = 'true';
      process.env.ENABLE_REAL_DATABASE = 'true';
      process.env.APP_URL = 'https://ntrip.asia';
      process.env.ALLOWED_ORIGINS = 'https://ntrip.asia';

      globalThis.fetch = async (input, init) => {
        const url = String(input);
        const auth = String((init?.headers as Record<string, string> | undefined)?.Authorization || '');
        if (url.includes('grant_type=refresh_token')) {
          return new Response(
            JSON.stringify({
              access_token: 'fresh-rotated-access-99999',
              refresh_token: 'fresh-rotated-refresh-99999',
              expires_in: 3600,
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/auth/v1/logout')) {
          return new Response(null, { status: 204 });
        }
        if (url.endsWith('/auth/v1/user')) {
          if (auth.includes('expired-cookie-token')) {
            return new Response(JSON.stringify({ error: 'expired' }), { status: 401 });
          }
          return new Response(
            JSON.stringify({
              id: 'uid-session-owner',
              email: 'owner@ntrip.invalid',
              email_confirmed_at: '2026-12-01T00:00:00Z',
              user_metadata: { role: 'customer', full_name: 'Owner Session' },
              app_metadata: { role: 'super_admin' },
            }),
            { status: 200 }
          );
        }
        if (url.includes('/rest/v1/ntrip_users')) {
          return new Response(
            JSON.stringify([
              { id: 'uid-session-owner', email: 'owner@ntrip.invalid', full_name: 'Owner DB', role: 'super_admin', email_verified: true },
            ]),
            { status: 200 }
          );
        }
        return new Response('not found', { status: 404 });
      };

      // POST without CSRF header or allowed Origin is rejected
      const csrfFail = await runSessionHandler(
        'POST',
        { accessToken: 'valid-login-access-token-123', refreshToken: 'valid-login-refresh-token-123' },
        { origin: 'https://attacker.invalid' }
      );
      assert.equal(csrfFail.status, 403);

      // POST with X-Requested-With returns both userId & id and sets HttpOnly cookies
      const loginRes = await runSessionHandler(
        'POST',
        { accessToken: 'valid-login-access-token-123', refreshToken: 'valid-login-refresh-token-123', expiresIn: 3600 },
        { 'x-requested-with': 'NTrip', origin: 'https://ntrip.asia' }
      );
      assert.equal(loginRes.status, 200);
      const userObj = loginRes.json.user as Record<string, unknown>;
      assert.equal(userObj.id, 'uid-session-owner');
      assert.equal(userObj.userId, 'uid-session-owner');
      assert.equal(userObj.role, 'super_admin');
      assert.equal(loginRes.setCookies.length, 2);

      // GET with expired access cookie + valid refresh cookie rotates tokens transparently
      const refreshRes = await runSessionHandler('GET', undefined, {
        cookie: 'ntrip_at=expired-cookie-token-12345; ntrip_rt=valid-login-refresh-token-123',
      });
      assert.equal(refreshRes.status, 200);
      assert.equal((refreshRes.json.user as Record<string, unknown>).role, 'super_admin');
      assert.ok(refreshRes.setCookies.some((c) => c.includes('fresh-rotated-access-99999')));

      // DELETE clears both cookies
      const logoutRes = await runSessionHandler('DELETE', undefined, {
        'x-requested-with': 'NTrip',
        origin: 'https://ntrip.asia',
        cookie: 'ntrip_at=fresh-rotated-access-99999',
      });
      assert.equal(logoutRes.status, 200);
      assert.ok(logoutRes.setCookies.every((c) => c.includes('Max-Age=0')));
    } finally {
      globalThis.fetch = origFetch;
      for (const k of envKeys) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
  });

  await test('V8AUTH-12. Cross-tenant check rejects forged organizationIds claim mismatch and protects unknown roles', () => {
    const unknownRole = mapServerRoleToUiRole('self_claimed_root');
    assert.equal(unknownRole, 'traveller');
    const staff: AuthenticatedPrincipal = {
      userId: 'staff-1',
      email: 'staff@ntrip.invalid',
      role: 'partner_staff',
      organizationIds: ['org-a'],
      emailVerified: true,
    };
    assert.throws(() => assertAuthorized(staff, ['partner_owner', 'admin', 'super_admin']), /Insufficient permissions/);
    assert.throws(() => assertTenantAccess(staff, 'other-user', 'org-b'), /cross-organization/);
  });

  console.log(`NTRIP V8 Auth, Cross-Tenant & RBAC Suite: ${passed}/12 PASSED`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
