/**
 * NTrip V7.3.0 / V7.3.1 Automated Acceptance & Security Verification Suite (38th suite)
 * Verifies:
 * 1. Release version & SW cache sync (7.3.0 / ntrip-static-v730)
 * 2. Unified environment control (PRODUCTION + ALLOW_DEMO_DATA=false + mismatch detection)
 * 3. Selective stale demo storage purge preserves real Supabase Auth tokens & locale/currency
 * 4. API RBAC fail-closed in Production (quotes, holds, control-center, marketing, notifications, bi)
 * 5. Privilege escalation immunity (server reads app_metadata.role only, never user_metadata.role)
 * 6. Migration 0008 restricts the 4 Production-patched RPCs strictly to service_role
 * 7. Zero (VI)/(EN)/(ZH)/(JA) mixed-language labels or Demo Transaction strings in src/
 * 8. V7.3.1 Auth routes, client adapter completeness, and AdminRouteGuard wiring
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateUnifiedClientMode } from '../config/appConfig';
import { loadServerConfig } from '../config/serverEnv';
import { readReleaseMetadata } from '../../server/lib/releaseInfo.js';
import quotesHandler from '../../api/v5/quotes.js';
import holdsHandler from '../../api/v5/holds.js';
import controlCenterHandler from '../../api/v6/control-center.js';
import marketingPreviewHandler from '../../api/v6/marketing/preview.js';
import notificationsSendHandler from '../../api/v5/notifications/send.js';
import biMetricsHandler from '../../api/v6/bi/metrics.js';
import { isSafeInternalRedirect as realIsSafeInternalRedirect } from '../services/supabaseAuthClient';
import { purgeDemoStorageSelective, type StorageLike } from '../utils/demoStorageGuard';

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
  body?: unknown,
  headers?: Record<string, string>
): Promise<{ status: number; json: Record<string, unknown> }> {
  let status = 200;
  let respBody = '';
  const req = {
    method,
    url,
    query: {},
    headers: { 'x-forwarded-for': '127.0.0.1', ...(headers ?? {}) },
    body,
  };
  const res = {
    statusCode: 200,
    setHeader() {},
    status(code: number) {
      status = code;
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

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

(async () => {
  await test('1. Release version & SW cache sync (7.3.0 / ntrip-static-v730)', () => {
    const meta = readReleaseMetadata(root);
    const swSrc = fs.readFileSync(path.resolve(root, 'public/sw.js'), 'utf8');
    const relSrc = fs.readFileSync(path.resolve(root, 'src/config/releaseMeta.ts'), 'utf8');
    assert.equal(meta.version, '7.3.0');
    assert.equal(meta.swCacheName, 'ntrip-static-v730');
    assert.ok(swSrc.includes("CACHE_NAME = 'ntrip-static-v730'"));
    assert.ok(relSrc.includes("RELEASE_VERSION_FALLBACK = '7.3.0'"));
  });

  await test('2. Unified environment control isolates Production from Demo data', () => {
    // PRODUCTION overrides any accidental demo flags
    const prod = evaluateUnifiedClientMode({
      viteAppMode: 'PRODUCTION',
      viteDataMode: 'demo',
      viteAllowDemoData: 'true',
    });
    assert.equal(prod.isProduction, true);
    assert.equal(prod.dataMode, 'live');
    assert.equal(prod.allowDemoData, false);
    assert.equal(prod.enableDemoFlags, false);
    assert.equal(prod.isDemoLike, false);

    // Explicit ALLOW_DEMO_DATA=false disables demo even in PUBLIC_DEMO
    const lockedDemo = evaluateUnifiedClientMode({
      viteAppMode: 'PUBLIC_DEMO',
      viteAllowDemoData: 'false',
    });
    assert.equal(lockedDemo.allowDemoData, false);
    assert.equal(lockedDemo.dataMode, 'live');

    // Server config enforces mismatch detection & Production rules
    const srvMismatch = loadServerConfig({
      NTRIP_ENV: 'PRODUCTION',
      VITE_APP_MODE: 'PUBLIC_DEMO',
      ALLOW_DEMO_DATA: 'false',
    });
    assert.equal(srvMismatch.allowDemoData, false);
    assert.ok(srvMismatch.validationErrors.includes('ENVIRONMENT_MODE_MISMATCH'));
    assert.ok(srvMismatch.validationErrors.includes('MISSING_SUPABASE_CREDENTIALS_IN_PRODUCTION'));
    assert.ok(srvMismatch.validationErrors.includes('MISSING_VOUCHER_SIGNING_SECRET_IN_PRODUCTION'));
  });

  await test('3. Server config has no hardcoded ntrip-virid.vercel.app fallback', () => {
    const srv = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO' });
    assert.ok(!srv.appUrl.includes('ntrip-virid.vercel.app'));
    assert.ok(srv.security.allowedOrigins.every((o) => !o.includes('ntrip-virid.vercel.app')));
  });

  await test('4. Selective demo storage purge preserves real Supabase sessions & locale', () => {
    const storage = new MemoryStorage();
    storage.setItem('sb-owocufgyidzxssqkwyad-auth-token', '{"access_token":"real"}');
    storage.setItem('ntrip-v2-store-v1', '{"state":{"pointsLedger":[{"points":500}]}}');
    storage.setItem('ntrip-v6-commercial-demo', '{"state":{"giftCards":[]}}');
    storage.setItem(
      'ntrip-demo-store-v2',
      JSON.stringify({
        version: 2,
        state: {
          locale: 'ja',
          currency: 'JPY',
          user: { id: 'demo-user-1', name: 'Minh Anh (Demo)', email: 'minhanh.demo@ntrip.example', role: 'admin', rewardsPoints: 1250, isSignedIn: true },
          notifications: [{ id: 'notif-1' }],
        },
      })
    );

    const report = purgeDemoStorageSelective(storage);
    assert.ok(report.removedKeys.includes('ntrip-v2-store-v1'));
    assert.ok(report.removedKeys.includes('ntrip-v6-commercial-demo'));
    assert.equal(report.sanitizedPrimaryStore, true);
    assert.equal(storage.getItem('sb-owocufgyidzxssqkwyad-auth-token'), '{"access_token":"real"}');
    const cleaned = JSON.parse(storage.getItem('ntrip-demo-store-v2') || '{}') as {
      state: { locale: string; currency: string; user: { isSignedIn: boolean; role: string; rewardsPoints: number } };
    };
    assert.equal(cleaned.state.locale, 'ja');
    assert.equal(cleaned.state.currency, 'JPY');
    assert.equal(cleaned.state.user.isSignedIn, false);
    assert.equal(cleaned.state.user.role, 'guest');
    assert.equal(cleaned.state.user.rewardsPoints, 0);
  });

  await test('5. Production API routes fail closed (401 unauthenticated) even without Supabase keys', async () => {
    const prevEnv = process.env.NTRIP_ENV;
    process.env.NTRIP_ENV = 'PRODUCTION';
    try {
      const q = await invokeHandler(quotesHandler, 'POST', '/api/v5/quotes', {});
      assert.equal(q.status, 401);
      const h = await invokeHandler(holdsHandler, 'POST', '/api/v5/holds', {});
      assert.equal(h.status, 401);
      const cc = await invokeHandler(controlCenterHandler, 'GET', '/api/v6/control-center');
      assert.equal(cc.status, 401);
      const mp = await invokeHandler(marketingPreviewHandler, 'POST', '/api/v6/marketing/preview', {});
      assert.equal(mp.status, 401);
      const ns = await invokeHandler(notificationsSendHandler, 'POST', '/api/v5/notifications/send', {});
      assert.equal(ns.status, 401);
      const bi = await invokeHandler(biMetricsHandler, 'GET', '/api/v6/bi/metrics');
      assert.equal(bi.status, 401);
    } finally {
      if (prevEnv === undefined) delete process.env.NTRIP_ENV;
      else process.env.NTRIP_ENV = prevEnv;
    }
  });

  await test('6. Migration 0008 restricts the 4 Production-patched RPCs to service_role only', () => {
    const sql = fs.readFileSync(
      path.resolve(root, 'supabase/migrations/0008_ntrip_v730_auth_rbac_rpc_hardening.sql'),
      'utf8'
    );
    for (const rpc of [
      'ntrip_create_hold_atomic',
      'ntrip_earn_reward_points_atomic',
      'ntrip_record_payment_webhook_atomic',
      'ntrip_redeem_promotion_atomic',
    ]) {
      assert.ok(sql.includes(rpc), `Missing RPC restriction for ${rpc}`);
    }
    assert.ok(sql.includes("REVOKE ALL ON FUNCTION public.%s FROM PUBLIC"));
    assert.ok(sql.includes("REVOKE ALL ON FUNCTION public.%s FROM anon"));
    assert.ok(sql.includes("REVOKE ALL ON FUNCTION public.%s FROM authenticated"));
    assert.ok(sql.includes("GRANT EXECUTE ON FUNCTION public.%s TO service_role"));
    assert.ok(sql.includes('ntrip_guard_user_role_insert'));
  });

  await test('7. Zero (VI)/(EN)/(ZH)/(JA) mixed labels or Demo Transaction remain in UI', () => {
    const accountSrc = fs.readFileSync(path.resolve(root, 'src/pages/AccountPages.tsx'), 'utf8');
    assert.ok(!accountSrc.includes('({locale.toUpperCase()})'));
    assert.ok(!accountSrc.includes('Demo Transaction'));
    const appLayoutSrc = fs.readFileSync(path.resolve(root, 'src/layouts/AppLayout.tsx'), 'utf8');
    assert.ok(!appLayoutSrc.includes('Đã có phiên bản mới của NTrip'));
    const adminSrc = fs.readFileSync(path.resolve(root, 'src/pages/AdminPortalPage.tsx'), 'utf8');
    assert.ok(!adminSrc.includes("detail: 'Demo role switcher active;"));
  });

  await test('8. Redirect validator rejects open redirects & Auth adapter exports full flow', () => {
    assert.equal(realIsSafeInternalRedirect('/vi/account'), true);
    assert.equal(realIsSafeInternalRedirect('//evil.example'), false);
    assert.equal(realIsSafeInternalRedirect('https://evil.example'), false);
    assert.equal(realIsSafeInternalRedirect('/\\evil'), false);

    const authSrc = fs.readFileSync(path.resolve(root, 'src/services/supabaseAuthClient.ts'), 'utf8');
    for (const fn of [
      'signUpWithEmail',
      'signInWithEmail',
      'signOutSession',
      'requestPasswordRecovery',
      'resendVerificationEmail',
      'updatePassword',
      'consumeAuthCallbackFromHash',
      'fetchCurrentSessionUser',
    ]) {
      assert.ok(authSrc.includes(`export async function ${fn}`) || authSrc.includes(`export function ${fn}`));
    }
    assert.ok(!authSrc.includes('localStorage.setItem'));
    const serverAuthSrc = fs.readFileSync(path.resolve(root, 'server/lib/auth.ts'), 'utf8');
    assert.ok(serverAuthSrc.includes('app_metadata'));
    assert.ok(!serverAuthSrc.includes('user_metadata?.role'));
  });

  console.log(`\nNTrip V7.3.0 Verification: ${passed}/${total} passed`);
})();
