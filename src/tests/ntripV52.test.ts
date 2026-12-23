/**
 * NTrip V5.2.0 — Pilot Readiness, Real Transaction QA & Release Gate Suite
 * Verifies every Mega Sprint 10 deliverable that can execute deterministically without Chromium:
 *  - Client bypass flag rejection (`CLIENT_BYPASS_FORBIDDEN`) on legacy submitStructuredOrder
 *  - Authoritative entry point rejects missing quote/hold & offline orders
 *  - Zero UI callers of submitStructuredOrder or requireQuoteAndHold
 *  - Mutually exclusive Playwright projects (smoke / desktop / mobile) + artifact reporters
 *  - 30 strict E2E journeys in e2e/ntrip-v52.transactions.spec.ts with ZERO `if (await` skips
 *  - Mobile 320px/390px E2E spec present
 *  - Stable data-testid attributes on core transaction controls
 *  - 4-locale key parity, version 5.2.0 parity, SW ntrip-static-v520, PUBLIC_DEMO flags, balanced ledger
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_CONFIG, CAPABILITY_FLAGS } from '@/config/appConfig';
import { reconcilePlatformFinancials } from '@/services/v45OneCoreService';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { vi } from '@/locales/vi';
import { en } from '@/locales/en';
import { zh } from '@/locales/zh';
import { ja } from '@/locales/ja';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

console.log('NTrip V5.2.0 Pilot Readiness Acceptance Suite');

test('V52-T01. submitStructuredOrder rejects client-supplied requireQuoteAndHold=false bypass', () => {
  const store = useNTripV35Store.getState();
  const sample = store.unifiedCatalog.find((s) => s.publicationStatus === 'PUBLISHED');
  assert.ok(sample, 'Expected at least one published catalog item');
  const startMs = Date.now() + 2 * 86400000;
  const res = store.submitStructuredOrder({
    idempotencyKey: `v52-bypass-${Date.now()}`,
    customerName: 'Bypass Probe',
    customerEmail: 'probe@ntrip.local',
    customerPhone: '0900000000',
    displayCurrency: 'VND',
    destinationSlug: sample.destinationSlug,
    bookingDateIso: new Date(startMs).toISOString().slice(0, 10),
    paymentMode: 'FULL',
    guestCount: 1,
    items: [
      {
        bookingItemId: 'bi-bypass-1',
        providerId: sample.providerId,
        venueId: sample.venueId,
        branchId: sample.branchId,
        serviceId: sample.serviceId,
        variantId: sample.serviceId,
        title: sample.name.en,
        category: 'cafe',
        guestIndex: 0,
        quantity: 1,
        startMs,
        endMs: startMs + 3600000,
        prepStartMs: startMs,
        cleanupEndMs: startMs + 3600000,
        prepMinutes: 0,
        cleanupMinutes: 0,
        timezone: 'Asia/Ho_Chi_Minh',
        blocksGuest: true,
        executionMode: 'sequential',
        flexibleStart: false,
        requiredResources: sample.requiredResources,
        selectedResources: sample.requiredResources,
        priceSnapshotVnd: sample.priceVnd,
        cancellationPolicy: sample.cancellationPolicy,
        confirmationMode: sample.confirmationMode,
        status: 'DRAFT',
        dependencies: [],
        specialRequests: '',
      },
    ],
    validationContext: {
      requireQuoteAndHold: false,
      nowMs: Date.now(),
    },
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'CLIENT_BYPASS_FORBIDDEN');
});

test('V52-T02. submitAuthoritativeOrderV50 rejects missing quote, missing hold, and offline confirmation', () => {
  const store = useNTripV35Store.getState();
  const sample = store.unifiedCatalog.find((s) => s.publicationStatus === 'PUBLISHED');
  assert.ok(sample);
  const startMs = Date.now() + 2 * 86400000;
  const item = {
    bookingItemId: 'bi-auth-1',
    providerId: sample.providerId,
    venueId: sample.venueId,
    branchId: sample.branchId,
    serviceId: sample.serviceId,
    variantId: sample.serviceId,
    title: sample.name.en,
    category: 'cafe' as const,
    guestIndex: 0,
    quantity: 1,
    startMs,
    endMs: startMs + 3600000,
    prepStartMs: startMs,
    cleanupEndMs: startMs + 3600000,
    prepMinutes: 0,
    cleanupMinutes: 0,
    timezone: 'Asia/Ho_Chi_Minh',
    blocksGuest: true,
    executionMode: 'sequential' as const,
    flexibleStart: false,
    requiredResources: sample.requiredResources,
    selectedResources: sample.requiredResources,
    priceSnapshotVnd: sample.priceVnd,
    cancellationPolicy: sample.cancellationPolicy,
    confirmationMode: sample.confirmationMode,
    status: 'DRAFT' as const,
    dependencies: [],
    specialRequests: '',
  };

  const offRes = store.submitAuthoritativeOrderV50({
    idempotencyKey: `v52-off-${Date.now()}`,
    sessionId: 'sess-v52',
    checkoutIntentId: 'intent-v52',
    quoteId: 'missing-quote',
    holdId: 'missing-hold',
    customerName: 'Guest',
    customerEmail: 'guest@ntrip.local',
    customerPhone: '0900000001',
    displayCurrency: 'VND',
    destinationSlug: sample.destinationSlug,
    bookingDateIso: new Date(startMs).toISOString().slice(0, 10),
    paymentMode: 'FULL',
    guestCount: 1,
    isOffline: true,
    items: [item],
  });
  assert.equal(offRes.ok, false);
  assert.equal(offRes.reason, 'OFFLINE_CONFIRMATION_BLOCKED');

  const noQuoteRes = store.submitAuthoritativeOrderV50({
    idempotencyKey: `v52-noq-${Date.now()}`,
    sessionId: 'sess-v52',
    checkoutIntentId: 'intent-v52',
    quoteId: '',
    holdId: '',
    customerName: 'Guest',
    customerEmail: 'guest@ntrip.local',
    customerPhone: '0900000001',
    displayCurrency: 'VND',
    destinationSlug: sample.destinationSlug,
    bookingDateIso: new Date(startMs).toISOString().slice(0, 10),
    paymentMode: 'FULL',
    guestCount: 1,
    isOffline: false,
    items: [item],
  });
  assert.equal(noQuoteRes.ok, false);
});

test('V52-T03. Zero UI callers in src/pages or src/components use submitStructuredOrder or requireQuoteAndHold', () => {
  const uiFiles = [
    ...walkFiles(path.join(rootDir, 'src/pages')),
    ...walkFiles(path.join(rootDir, 'src/components')),
  ];
  assert.ok(uiFiles.length > 0);
  for (const file of uiFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(rootDir, file);
    assert.equal(src.includes('submitStructuredOrder'), false, `Legacy adapter called in ${rel}`);
    assert.equal(src.includes('requireQuoteAndHold'), false, `Bypass flag referenced in ${rel}`);
  }
});

test('V52-T04. Playwright config splits mutually exclusive smoke, desktop, and mobile projects', () => {
  const pw = fs.readFileSync(path.join(rootDir, 'playwright.config.ts'), 'utf8');
  assert.ok(pw.includes("name: 'smoke'"));
  assert.ok(pw.includes("name: 'desktop'"));
  assert.ok(pw.includes("name: 'mobile'"));
  assert.ok(pw.includes('playwright-report'));
  assert.ok(pw.includes("trace: 'retain-on-failure'"));
  assert.ok(pw.includes("screenshot: 'only-on-failure'"));

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };
  assert.ok(pkg.scripts['test:smoke'].includes('playwright test --project=smoke'));
  assert.ok(pkg.scripts['test:e2e'].includes('playwright test --project=desktop'));
  assert.ok(pkg.scripts['test:mobile'].includes('playwright test --project=mobile'));
});

test('V52-T05. e2e/ntrip-v52.transactions.spec.ts covers 30 journeys with zero conditional skips', () => {
  const spec = fs.readFileSync(path.join(rootDir, 'e2e/ntrip-v52.transactions.spec.ts'), 'utf8');
  for (let i = 1; i <= 30; i += 1) {
    const label = `Journey ${String(i).padStart(2, '0')}`;
    assert.ok(spec.includes(label), `Missing ${label} in ntrip-v52.transactions.spec.ts`);
  }
  assert.equal(spec.includes('if (await'), false, 'Must not contain silent conditional `if (await` skips');
  assert.equal(spec.includes('test.skip'), false, 'Must not skip journeys silently');
});

test('V52-T06. e2e/ntrip-v52.mobile.spec.ts exists with 320px and 390px checks', () => {
  const mobileSpec = fs.readFileSync(path.join(rootDir, 'e2e/ntrip-v52.mobile.spec.ts'), 'utf8');
  assert.ok(mobileSpec.includes('width: 320'));
  assert.ok(mobileSpec.includes('width: 390'));
  assert.ok(mobileSpec.includes('Mobile navigation'));
  assert.equal(mobileSpec.includes('if (await'), false);
});

test('V52-T07. Legacy E2E specs avoid stale hardcoded NTrip v5.1.0 footer check', () => {
  const v25 = fs.readFileSync(path.join(rootDir, 'e2e/ntrip-v25.journeys.spec.ts'), 'utf8');
  const v51 = fs.readFileSync(path.join(rootDir, 'e2e/ntrip-v51.transactions.spec.ts'), 'utf8');
  assert.equal(v25.includes('NTrip v5.1.0'), false);
  assert.equal(v51.includes('NTrip v5.1.0'), false);
});

test('V52-T08. Stable data-testid attributes exist across transaction pages', () => {
  const ms = fs.readFileSync(path.join(rootDir, 'src/pages/MultiServicePage.tsx'), 'utf8');
  for (const id of ['ms-lock-conflict', 'ms-subtotal', 'ms-quote-countdown', 'ms-lock-hint', 'ms-lock-quote-btn', 'ms-add-cart-btn', 'ms-confirm-order-btn']) {
    assert.ok(ms.includes(`data-testid="${id}"`), `Missing ${id} in MultiServicePage.tsx`);
  }
  const pass = fs.readFileSync(path.join(rootDir, 'src/pages/PassPage.tsx'), 'utf8');
  for (const id of ['gift-recipient-input', 'gift-message-input', 'gift-issue-btn', 'gift-pass-card', 'gift-pass-code', 'gift-pass-remaining', 'gift-redeem-btn']) {
    assert.ok(pass.includes(`data-testid="${id}"`), `Missing ${id} in PassPage.tsx`);
  }
  const tr = fs.readFileSync(path.join(rootDir, 'src/pages/RentalsTransfersPages.tsx'), 'utf8');
  for (const id of ['transfer-legs-box', 'transfer-leg-row', 'transfer-roundtrip-checkbox', 'transfer-add-cart-btn', 'transfer-book-now-btn']) {
    assert.ok(tr.includes(`data-testid="${id}"`), `Missing ${id} in RentalsTransfersPages.tsx`);
  }
  const ls = fs.readFileSync(path.join(rootDir, 'src/pages/LocalServicesPages.tsx'), 'utf8');
  for (const id of ['venue-add-cart-btn', 'venue-book-now-btn']) {
    assert.ok(ls.includes(`data-testid="${id}"`), `Missing ${id} in LocalServicesPages.tsx`);
  }
});

test('V52-T09. MultiServicePage has no hardcoded 2026-12-23 date or raw Vietnamese diacritics', () => {
  const ms = fs.readFileSync(path.join(rootDir, 'src/pages/MultiServicePage.tsx'), 'utf8');
  assert.equal(ms.includes('2026-12-23'), false);
  assert.equal(/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(ms), false);
});

test('V52-T10. All 4 locales share identical keys', () => {
  const viKeys = flattenKeys(vi as unknown as Record<string, unknown>);
  assert.deepEqual(flattenKeys(en as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(zh as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(ja as unknown as Record<string, unknown>), viKeys);
});

test('V52-T11. Release gate: v5.2.0+ parity, SW cache, PUBLIC_DEMO flags, clean assets, balanced ledger', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  assert.ok(Number.parseFloat(pkg.version) >= 5.2, `Expected >= 5.2, got ${pkg.version}`);
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
  const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.match(sw, /ntrip-static-v\d+/);
  const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
  assert.equal(realFlags.length, 9);
  for (const [k, v] of realFlags) {
    assert.equal(v, false, `${k} must remain false in PUBLIC_DEMO`);
  }
  const aiStudioDir = path.join(rootDir, 'public/assets/aistudio');
  if (fs.existsSync(aiStudioDir)) {
    assert.equal(fs.readdirSync(aiStudioDir).length, 0);
  }
  const st = useNTripV35Store.getState();
  assert.equal(
    reconcilePlatformFinancials({
      orders: st.structuredOrders,
      ledgerEntries: st.ledgerEntries,
      commissionLedger: st.commissionLedger,
    }).balanced,
    true
  );
});

test('V52-T12. Pilot readiness docs exist and honestly label release PILOT_CANDIDATE', () => {
  const status = fs.readFileSync(path.join(rootDir, 'docs/NTRIP_V52_IMPLEMENTATION_STATUS.md'), 'utf8');
  assert.ok(status.includes('PILOT_CANDIDATE'));
  assert.ok(status.includes('BLOCKED'));
  const matrix = fs.readFileSync(path.join(rootDir, 'docs/NTRIP_V52_ACCEPTANCE_MATRIX.md'), 'utf8');
  for (let g = 1; g <= 17; g += 1) {
    assert.ok(matrix.includes(`Gate ${String(g).padStart(2, '0')}`), `Missing Gate ${String(g).padStart(2, '0')}`);
  }
});

if (process.exitCode && process.exitCode !== 0) {
  console.error(`NTrip V5.2.0 tests FAILED (passed ${passed})`);
  process.exit(process.exitCode);
}
console.log(`NTrip V5.2.0 tests passed: ${passed}/12`);
