/**
 * NTrip V5.4.0 — Production Foundation Test Suite (12 tests)
 * Covers: Environment isolation, Supabase SQL migrations & RLS, RBAC & tenant isolation,
 * server-authoritative pricing/hold/expiry/booking ref/QR signing, rate limiting, PII masking, secret scanning.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getPublicHealthMetadata, loadServerConfig, resolveServerEnvironment } from '../config/serverEnv';
import {
  assertAuthorized,
  assertTenantAccess,
  buildAuditEvent,
  extractBearerToken,
  verifySupabaseBearerToken,
  type AuthenticatedPrincipal,
} from '../../server/lib/auth';
import { maskEmail, maskIp, maskPhone, maskSecret } from '../../server/lib/errors';
import {
  IssueQuoteSchema,
  assertNoInventoryOverlap,
  calculateCancellationRefundVnd,
  computeAuthoritativeTotalsVnd,
  expireStaleBlocks,
  generateBookingReference,
  signVoucherToken,
  verifyVoucherToken,
  type TimeIntervalBlock,
} from '../../server/lib/pricingAndInventory';
import { createInMemoryRateLimiter } from '../../server/lib/rateLimit';
import { scanDirectoryForSecrets } from '../../scripts/scan-secrets';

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
  console.log('NTrip V5.4.0 — Production Foundation Suite');

  await test('V54-01. Environment isolation supports PUBLIC_DEMO, DEVELOPMENT, STAGING, PRODUCTION', () => {
    assert.equal(resolveServerEnvironment(undefined), 'PUBLIC_DEMO');
    assert.equal(resolveServerEnvironment('DEMO'), 'PUBLIC_DEMO');
    assert.equal(resolveServerEnvironment('development'), 'DEVELOPMENT');
    assert.equal(resolveServerEnvironment('staging'), 'STAGING');
    assert.equal(resolveServerEnvironment('production'), 'PRODUCTION');
    assert.equal(resolveServerEnvironment('invalid'), 'PUBLIC_DEMO');

    const demoCfg = loadServerConfig({
      NTRIP_ENV: 'PUBLIC_DEMO',
      ENABLE_REAL_PAYMENTS: 'true',
      ENABLE_REAL_AUTH: 'true',
      ENABLE_REAL_DATABASE: 'true',
      PAYOS_CLIENT_ID: 'cid',
      PAYOS_API_KEY: 'ak',
      PAYOS_CHECKSUM_KEY: 'ck',
    });
    assert.equal(demoCfg.flags.enableRealPayments, false);
    assert.equal(demoCfg.flags.enableRealAuth, false);
    assert.equal(demoCfg.flags.enableRealDatabase, false);
  });

  await test('V54-02. PRODUCTION rejects missing Supabase/voucher secrets and demo data contamination', () => {
    const prodCfg = loadServerConfig({
      NTRIP_ENV: 'PRODUCTION',
      ALLOW_DEMO_DATA: 'true',
      VITE_DATA_MODE: 'demo',
    });
    assert.equal(prodCfg.isProduction, true);
    assert.equal(prodCfg.allowDemoData, false);
    assert.ok(prodCfg.validationErrors.includes('MISSING_SUPABASE_CREDENTIALS_IN_PRODUCTION'));
    assert.ok(prodCfg.validationErrors.includes('MISSING_VOUCHER_SIGNING_SECRET_IN_PRODUCTION'));
    assert.ok(prodCfg.validationErrors.includes('DEMO_DATA_FORBIDDEN_IN_PRODUCTION'));
    assert.ok(prodCfg.validationErrors.includes('DEMO_DATA_MODE_FORBIDDEN_IN_PRODUCTION'));
  });

  await test('V54-03. Public health metadata leaks zero secret values', () => {
    const cfg = loadServerConfig({
      NTRIP_ENV: 'STAGING',
      SUPABASE_SERVICE_ROLE_KEY: 'super-secret-role-key',
      PAYOS_CHECKSUM_KEY: 'super-secret-checksum',
      VOUCHER_SIGNING_SECRET: 'super-secret-voucher',
    });
    const text = JSON.stringify(getPublicHealthMetadata(cfg, '5.5.0'));
    assert.ok(!text.includes('super-secret'));
    assert.ok(text.includes('"version":"5.5.0"'));
  });

  await test('V54-04. Supabase SQL migrations define schema, exclusion overlap constraint, RLS, and append-only triggers', () => {
    const m1 = fs.readFileSync(path.resolve('supabase/migrations/0001_ntrip_core_schema.sql'), 'utf8');
    const m2 = fs.readFileSync(path.resolve('supabase/migrations/0002_ntrip_rls_and_transactions.sql'), 'utf8');
    const m3 = fs.readFileSync(path.resolve('supabase/migrations/0003_ntrip_seed_dev_only.sql'), 'utf8');
    assert.ok(m1.includes('ex_ntrip_no_overlap_blocks'));
    assert.ok(m1.includes('trg_ntrip_ledger_immutable'));
    assert.ok(m1.includes('trg_ntrip_audit_immutable'));
    assert.ok(m1.includes('ntrip_service_variants'));
    assert.ok(m1.includes('ntrip_payment_webhook_events'));
    assert.ok(m2.includes('ENABLE ROW LEVEL SECURITY'));
    assert.ok(m2.includes('ntrip_create_hold_atomic'));
    assert.ok(m2.includes('ntrip_expire_stale_holds'));
    assert.ok(m3.includes('strictly forbidden in PRODUCTION'));
  });

  await test('V54-05. RBAC and cross-tenant authorization block unauthorized access', () => {
    const customer: AuthenticatedPrincipal = {
      userId: 'u-1',
      email: 'c@example.com',
      role: 'customer',
      organizationIds: [],
      emailVerified: true,
    };
    const partnerA: AuthenticatedPrincipal = {
      userId: 'u-2',
      email: 'p@example.com',
      role: 'partner_owner',
      organizationIds: ['org-A'],
      emailVerified: true,
    };
    const admin: AuthenticatedPrincipal = {
      userId: 'u-3',
      email: 'a@example.com',
      role: 'admin',
      organizationIds: [],
      emailVerified: true,
    };

    assert.throws(() => assertAuthorized(null, ['customer']), /Authentication required/);
    assert.throws(() => assertAuthorized(customer, ['admin', 'finance']), /Insufficient permissions/);
    assert.doesNotThrow(() => assertAuthorized(admin, ['admin', 'finance']));
    assert.throws(() => assertTenantAccess(customer, 'u-other', 'org-A'), /Cross-account/);
    assert.throws(() => assertTenantAccess(partnerA, 'u-other', 'org-B'), /Cross-account/);
    assert.doesNotThrow(() => assertTenantAccess(partnerA, null, 'org-A'));
  });

  await test('V54-06. verifySupabaseBearerToken fails closed when auth is unconfigured', async () => {
    assert.equal(extractBearerToken('Bearer abcdefghijklm'), 'abcdefghijklm');
    assert.equal(extractBearerToken('Basic xyz'), null);
    const demoCfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO' });
    await assert.rejects(
      () => verifySupabaseBearerToken('some-valid-length-token', demoCfg),
      /not configured/
    );
  });

  await test('V54-07. Zod quote schema rejects float prices, negative quantities, and invalid intervals', () => {
    const bad = IssueQuoteSchema.safeParse({
      sessionId: 'sess-1234',
      checkoutIntentId: 'int-1234',
      guestCount: 2,
      items: [
        {
          serviceId: 'svc-1',
          variantId: 'var-1',
          category: 'accommodation',
          quantity: 1,
          unitPriceVnd: 100.5,
          startMs: 2000,
          endMs: 1000,
        },
      ],
    });
    assert.equal(bad.success, false);
  });

  await test('V54-08. Server authoritative totals compute integer VND accurately without overflow or negative net', () => {
    const totals = computeAuthoritativeTotalsVnd(
      [
        {
          serviceId: 's1',
          variantId: 'v1',
          category: 'vehicle',
          quantity: 2,
          unitPriceVnd: 185_000,
          depositVnd: 500_000,
          startMs: 1000,
          endMs: 86_401_000,
        },
      ],
      999_999
    );
    assert.equal(totals.subtotalVnd, 370_000);
    assert.equal(totals.discountVnd, 370_000);
    assert.equal(totals.netServiceTotalVnd, 0);
    assert.equal(totals.depositVnd, 1_000_000);
    assert.equal(totals.finalPayableVnd, 1_000_000);
  });

  await test('V54-09. Inventory overlap prevention and stale hold expiry recovery work accurately', () => {
    const blocks: TimeIntervalBlock[] = [
      { blockId: 'b1', resourceId: 'res-1', startMs: 1000, endMs: 5000, status: 'CONFIRMED' },
      { blockId: 'b2', resourceId: 'res-2', startMs: 1000, endMs: 5000, status: 'ACTIVE', expiresAtMs: 2000 },
    ];
    assert.throws(() => assertNoInventoryOverlap(blocks, 'res-1', 4000, 6000, 1500), /already held or booked/);
    // Back-to-back half-open interval [5000, 8000) is allowed
    assert.doesNotThrow(() => assertNoInventoryOverlap(blocks, 'res-1', 5000, 8000, 1500));
    // Expired hold on res-2 is recovered cleanly
    assert.equal(expireStaleBlocks(blocks, 2500), 1);
    assert.equal(blocks[1].status, 'EXPIRED');
    assert.doesNotThrow(() => assertNoInventoryOverlap(blocks, 'res-2', 1500, 4000, 2500));
  });

  await test('V54-10. Booking references, signed QR tokens, and refund policy enforce integrity', () => {
    const ref = generateBookingReference();
    assert.match(ref, /^NTR-\d{8}-[A-F0-9]{6}$/);
    const token = signVoucherToken(ref, 450_000, 'unit-test-voucher-secret');
    assert.equal(verifyVoucherToken(ref, 450_000, token, 'unit-test-voucher-secret'), true);
    assert.equal(verifyVoucherToken(ref, 450_001, token, 'unit-test-voucher-secret'), false);
    assert.equal(verifyVoucherToken(ref, 450_000, 'tampered', 'unit-test-voucher-secret'), false);

    assert.equal(calculateCancellationRefundVnd({ collectedVnd: 1_000_000, hoursBeforeStart: 30, policy: 'FREE_24H' }), 1_000_000);
    assert.equal(calculateCancellationRefundVnd({ collectedVnd: 1_000_000, hoursBeforeStart: 5, policy: 'FREE_24H' }), 0);
    assert.equal(calculateCancellationRefundVnd({ collectedVnd: 1_000_000, hoursBeforeStart: 20, policy: 'FLEXIBLE_50' }), 500_000);
    assert.equal(calculateCancellationRefundVnd({ collectedVnd: 1_000_000, hoursBeforeStart: 72, policy: 'NON_REFUNDABLE' }), 0);
  });

  await test('V54-11. Rate limiter blocks bursts and PII/audit masking redacts sensitive fields', () => {
    const rl = createInMemoryRateLimiter();
    assert.equal(rl.hit('k1', 2, 60_000, 1000).allowed, true);
    assert.equal(rl.hit('k1', 2, 60_000, 1100).allowed, true);
    const blocked = rl.hit('k1', 2, 60_000, 1200);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);

    assert.equal(maskEmail('alice@example.com'), 'a***@example.com');
    assert.equal(maskPhone('0901234567'), '******4567');
    assert.equal(maskIp('203.0.113.42'), '203.0.*.*');
    assert.equal(maskSecret('abcdef1234'), 'ab***34');
    const ev = buildAuditEvent({
      principal: null,
      action: 'TEST',
      targetType: 'order',
      targetId: 'o1',
      ip: '198.51.100.12',
      metadata: { apiKey: 'secret', customerEmail: 'bob@example.com' },
    });
    assert.equal(ev.metadata.apiKey, '[REDACTED]');
    assert.equal(ev.metadata.customerEmail, 'b***@example.com');
  });

  await test('V54-12. Automated secret scanner finds zero hardcoded credentials across src/, api/, server/, supabase/', () => {
    const findings = scanDirectoryForSecrets(process.cwd());
    assert.deepEqual(findings, []);
  });

  console.log(`ALL ${passed} V5.4.0 TESTS PASSED.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
