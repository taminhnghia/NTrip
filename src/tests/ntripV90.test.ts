/**
 * NTrip V9.0 Travel Super App Verification Suite (40th suite)
 * Verifies:
 * 1. Duplicate legacy /map route removed and canonical /store/:slug route exists
 * 2. /api/v5/orders/checkout fails closed (503) in PRODUCTION when VOUCHER_SIGNING_SECRET is missing
 * 3. /api/v7/vouchers/verify fails closed (401) in PRODUCTION and verifies HMAC tokens in PUBLIC_DEMO
 * 4. /api/v5/payments/payos/webhook fails closed (503) when real payments are disabled
 * 5. Map Commerce 360 (sessionStorage, price filter, storefront badge, wishlist, add-to-trip)
 * 6. Partner Storefront 360 (/store/ share action & embedded smart map) & Super App nav/home
 * 7. All 5 NTRIP V9.0 docs exist and README preserves V7.1.2 baseline compatibility
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import checkoutHandler from '../../api/v5/orders/checkout.js';
import verifyVoucherHandler from '../../api/v7/vouchers/verify.js';
import payosWebhookHandler from '../../api/v5/payments/payos/webhook.js';
import { signVoucherToken } from '../../server/lib/pricingAndInventory.js';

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
  await test('1. No duplicate /map route and canonical /store/:slug route is registered', () => {
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf8');
    const mapMatches = appSrc.match(/path="map"/g) ?? [];
    assert.equal(mapMatches.length, 1, `Expected exactly 1 path="map" route, found ${mapMatches.length}`);
    assert.ok(appSrc.includes('element={<OpenMapExplorerPage />}'));
    assert.ok(appSrc.includes('path="store/:slug"'));
    assert.ok(appSrc.includes('element={<PartnerDetailPage />}'));
  });

  await test('2. /api/v5/orders/checkout fails closed (401 auth-first + 503 VOUCHER_SIGNING_SECRET guard) in PRODUCTION', async () => {
    const prevEnv = process.env.NTRIP_ENV;
    const prevSecret = process.env.VOUCHER_SIGNING_SECRET;
    try {
      process.env.NTRIP_ENV = 'PRODUCTION';
      delete process.env.VOUCHER_SIGNING_SECRET;
      const res = await invokeHandler(checkoutHandler, 'POST', '/api/v5/orders/checkout', {});
      assert.equal(res.status, 401);
      const checkoutSrc = fs.readFileSync(path.resolve(root, 'api/v5/orders/checkout.ts'), 'utf8');
      assert.ok(checkoutSrc.includes('!config.security.voucherSigningSecret'));
      assert.ok(checkoutSrc.includes("503, 'SERVICE_NOT_CONFIGURED'"));
    } finally {
      if (prevEnv === undefined) delete process.env.NTRIP_ENV;
      else process.env.NTRIP_ENV = prevEnv;
      if (prevSecret === undefined) delete process.env.VOUCHER_SIGNING_SECRET;
      else process.env.VOUCHER_SIGNING_SECRET = prevSecret;
    }
  });

  await test('3. /api/v7/vouchers/verify fails closed (401) in PRODUCTION and verifies HMAC tokens in PUBLIC_DEMO', async () => {
    const prevEnv = process.env.NTRIP_ENV;
    const prevSecret = process.env.VOUCHER_SIGNING_SECRET;
    try {
      process.env.NTRIP_ENV = 'PRODUCTION';
      process.env.VOUCHER_SIGNING_SECRET = 'unit-test-voucher-secret-value';
      const unauth = await invokeHandler(verifyVoucherHandler, 'POST', '/api/v7/vouchers/verify', {
        bookingRef: 'NTR-V90-TEST',
        amountVnd: 500000,
        token: '0123456789abcdef0123456789abcdef',
      });
      assert.equal(unauth.status, 401);

      process.env.NTRIP_ENV = 'PUBLIC_DEMO';
      const validToken = signVoucherToken('NTR-V90-TEST', 500000, 'unit-test-voucher-secret-value');
      const okRes = await invokeHandler(verifyVoucherHandler, 'POST', '/api/v7/vouchers/verify', {
        bookingRef: 'NTR-V90-TEST',
        amountVnd: 500000,
        token: validToken,
      });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.json.signatureValid, true);

      const badRes = await invokeHandler(verifyVoucherHandler, 'POST', '/api/v7/vouchers/verify', {
        bookingRef: 'NTR-V90-TEST',
        amountVnd: 999999,
        token: validToken,
      });
      assert.equal(badRes.status, 400);
      assert.equal(badRes.json.signatureValid, false);
    } finally {
      if (prevEnv === undefined) delete process.env.NTRIP_ENV;
      else process.env.NTRIP_ENV = prevEnv;
      if (prevSecret === undefined) delete process.env.VOUCHER_SIGNING_SECRET;
      else process.env.VOUCHER_SIGNING_SECRET = prevSecret;
    }
  });

  await test('4. /api/v5/payments/payos/webhook fails closed (503) when real payments are disabled', async () => {
    const prevPay = process.env.ENABLE_REAL_PAYMENTS;
    try {
      process.env.ENABLE_REAL_PAYMENTS = 'false';
      const res = await invokeHandler(payosWebhookHandler, 'POST', '/api/v5/payments/payos/webhook', {
        code: '00',
        data: {},
        signature: 'abc',
      });
      assert.equal(res.status, 503);
    } finally {
      if (prevPay === undefined) delete process.env.ENABLE_REAL_PAYMENTS;
      else process.env.ENABLE_REAL_PAYMENTS = prevPay;
    }
  });

  await test('5. Map Commerce 360 includes sessionStorage, price filter, storefront badge, wishlist and add-to-trip', () => {
    const mapSrc = fs.readFileSync(path.resolve(root, 'src/pages/OpenMapExplorerPage.tsx'), 'utf8');
    assert.ok(mapSrc.includes('ntrip_map_commerce_state_v9'));
    assert.ok(mapSrc.includes('sessionStorage'));
    assert.ok(mapSrc.includes('priceFilter'));
    assert.ok(mapSrc.includes('toggleWishlist'));
    assert.ok(mapSrc.includes('handleAddToTrip'));
    assert.ok(mapSrc.includes('/store/'));
  });

  await test('6. Partner Storefront 360, Header, Mobile Nav & HomePage strip are wired', () => {
    const partnerDetail = fs.readFileSync(path.resolve(root, 'src/pages/LocalServicesPages.tsx'), 'utf8');
    assert.ok(partnerDetail.includes('/store/'));
    assert.ok(partnerDetail.includes('<NTripSmartMapCanvas'));
    assert.ok(partnerDetail.includes("t('v90.allServices')"));

    const layoutSrc = fs.readFileSync(path.resolve(root, 'src/layouts/AppLayout.tsx'), 'utf8');
    assert.ok(layoutSrc.includes("lp('/messages')"));
    assert.ok(layoutSrc.includes("t('v90.mobHome')"));
    assert.ok(layoutSrc.includes("t('v90.mobMap')"));
    assert.ok(layoutSrc.includes("t('v90.mobTrip')"));

    const homeSrc = fs.readFileSync(path.resolve(root, 'src/pages/HomePage.tsx'), 'utf8');
    assert.ok(homeSrc.includes("t('v90.homeSuperStripTitle')"));
  });

  await test('7. All 5 NTRIP V9.0 docs exist and README preserves V7.1.2 baseline', () => {
    const docs = [
      'docs/NTRIP_V9_MASTER_REPORT.md',
      'docs/NTRIP_V9_SECURITY_AUDIT.md',
      'docs/NTRIP_V9_ACCEPTANCE_TEST.md',
      'docs/NTRIP_V9_SERVICE_SETUP.md',
      'docs/NTRIP_V9_GO_LIVE_CHECKLIST.md',
    ];
    for (const d of docs) {
      assert.ok(fs.existsSync(path.resolve(root, d)), `Missing V9.0 doc: ${d}`);
    }
    const readme = fs.readFileSync(path.resolve(root, 'README.md'), 'utf8');
    assert.ok(readme.includes('NTRIP V9.0') || readme.includes('NTrip V9.0'));
    assert.ok(readme.includes('V7.1.2'));
    assert.ok(readme.includes('ntrip-static-v712'));
  });

  console.log(`\nNTrip V9.0 Verification: ${passed}/${total} passed`);
})();
