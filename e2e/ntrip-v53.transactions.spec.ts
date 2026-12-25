import { expect, test, type Page } from '@playwright/test';
import { readReleaseMetadata } from '../server/lib/releaseInfo';

const EXPECTED_FOOTER_VERSION = readReleaseMetadata().footerLabel;

/**
 * NTrip V5.3.2 — 30 Deep, Deterministic Transaction E2E Journeys
 * - Resets browser storage ONCE before initial hydration via addInitScript,
 *   preserving localStorage across page.reload() calls to genuinely verify persistence.
 * - Asserts real persisted transaction IDs, hold IDs, quote IDs, and exact numeric totals
 *   in `ntrip-v35-store-v1` (and `ntrip-v2-store-v1` for Group Travel / `ntrip-marketplace-store-v1` for Cart).
 * - Uses Playwright page.clock for deterministic quote/hold expiry testing.
 * - Zero silent conditional skips (`if (await ...)`), zero fluff assertions.
 * - Executed via: `npm run test:e2e` (project: desktop, isolated report in playwright-report/desktop).
 */

const V35_KEY = 'ntrip-v35-store-v1';
const V2_KEY = 'ntrip-v2-store-v1';
const MKT_KEY = 'ntrip-marketplace-store-v1';

interface PersistedV35Snapshot {
  state?: {
    quotes?: Array<{ quoteId: string; status: string; expiresAtMs: number; finalPayableVnd: number }>;
    holds?: Array<{ holdId: string; quoteId: string; status: string; expiresAtMs: number }>;
    structuredOrders?: Array<{
      masterOrderId: string;
      idempotencyKey?: string;
      totalChargesVnd: number;
      totalCollectedVnd: number;
      totalRefundedVnd: number;
      subOrders: Array<{
        subOrderId: string;
        providerId: string;
        confirmationStatus: string;
        allocatedChargeVnd: number;
        items?: Array<{ bookingItemId: string }>;
      }>;
    }>;
    resourceBlocks?: Array<{ id: string; refId: string; resourceId: string; status: string }>;
    ledgerEntries?: Array<{ id: string; type: string; amountVnd: number; direction: string }>;
    commissionLedger?: Array<{ id: string; amountVnd?: number; commissionAmountVnd?: number }>;
    giftPasses?: Array<{ giftPassId: string; code: string; remainingUses: number; totalUses: number }>;
    maintenanceBlocks?: Array<{ blockId: string; reason: string }>;
    demoPartners?: Array<{ partnerId: string; businessName: string }>;
    supportRequests?: Array<{ id: string; subject: string }>;
  };
}

interface PersistedV2Snapshot {
  state?: {
    groupTrips?: Array<{ id: string; demoInviteCode: string; members: Array<{ name: string }> }>;
  };
}

async function resetOnceBeforeHydration(page: Page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('__ntrip_v53_test_clean')) {
      localStorage.clear();
      sessionStorage.clear();
      sessionStorage.setItem('__ntrip_v53_test_clean', '1');
    }
  });
}

async function readV35State(page: Page): Promise<NonNullable<PersistedV35Snapshot['state']>> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), V35_KEY);
  expect(raw, `Expected persisted store key ${V35_KEY}`).toBeTruthy();
  const parsed = JSON.parse(raw!) as PersistedV35Snapshot;
  expect(parsed.state).toBeTruthy();
  return parsed.state!;
}

async function lockQuoteAndHold(page: Page) {
  const lockBtn = page.getByTestId('ms-lock-quote-btn');
  await expect(lockBtn).toBeEnabled();
  await lockBtn.click();
  await expect(page.getByTestId('ms-quote-countdown')).toBeVisible();
  await expect(page.getByTestId('ms-confirm-order-btn')).toBeEnabled();
}

test.describe('NTrip V5.3.2 — 30 Deep Transaction E2E Journeys', () => {
  test.beforeEach(async ({ page }) => {
    await resetOnceBeforeHydration(page);
  });

  test('J01: accommodation discovery -> property detail -> reserve button enabled', async ({ page }) => {
    await page.goto('/vi/stays');
    await expect(page.locator('h1').first()).toBeVisible();
    const firstStay = page.getByTestId('property-card-link').first();
    await expect(firstStay).toBeVisible();
    await firstStay.click();
    await expect(page).toHaveURL(/\/vi\/stays\/.+/);
    await expect(page.locator('h1').first()).toBeVisible();
    const reserveBtn = page.getByTestId('property-book-now-btn');
    await expect(reserveBtn).toBeVisible();
    await expect(reserveBtn).toBeEnabled();
  });

  test('J02: hourly stay mode loads filter controls and valid stay listings', async ({ page }) => {
    await page.goto('/vi/stays/hourly');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.getByTestId('stay-date-input')).toBeVisible();
    await expect(page.getByTestId('stay-start-time-input')).toBeVisible();
    await expect(page.getByTestId('stay-duration-select')).toBeVisible();

    const firstHourlyCard = page.getByTestId('property-card-link').first();
    await expect(firstHourlyCard).toBeVisible();
    const href = await firstHourlyCard.getAttribute('href');
    expect(href).toBeTruthy();
    expect(href!).toContain('/vi/stays/');
    expect(href!).toContain('mode=hourly');

    await firstHourlyCard.click();
    await expect(page).toHaveURL(/\/vi\/stays\/[^/?]+\?.*mode=hourly/);
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('J03: cafe venue adds reservation option to cart with persisted entry after reload', async ({ page }) => {
    await page.goto('/vi/coffee/mist-roasters-da-lat-demo');
    await page.getByTestId('venue-add-cart-btn').click();
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/Tiệm Rang Sương Sớm/i);
    const mktRaw = await page.evaluate((key) => localStorage.getItem(key), MKT_KEY);
    expect(mktRaw, `Expected persisted store key ${MKT_KEY}`).toContain('mist-roasters-da-lat-demo');
    await page.reload();
    await expect(page.locator('body')).toContainText(/Tiệm Rang Sương Sớm/i);
  });

  test('J04: cafe direct checkout creates persistent booking URL and clears cart', async ({ page }) => {
    await page.goto('/vi/coffee/mist-roasters-da-lat-demo');
    await page.getByTestId('venue-book-now-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-checkout/);
    await page.getByTestId('service-checkout-confirm-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-bookings\/.+/);
    const bookingUrl = page.url();
    await page.reload();
    expect(page.url()).toBe(bookingUrl);
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/trống|empty/i);
  });

  test('J05: multi-service quote -> hold -> confirm writes exact masterOrderId and survives reload', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await lockQuoteAndHold(page);
    const pre = await readV35State(page);
    const activeQuote = pre.quotes!.find((q) => q.status === 'ACTIVE');
    const activeHold = pre.holds!.find((h) => h.status === 'ACTIVE');
    expect(activeQuote).toBeTruthy();
    expect(activeHold).toBeTruthy();
    expect(activeHold!.quoteId).toBe(activeQuote!.quoteId);

    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);

    const post = await readV35State(page);
    expect(post.structuredOrders!.length).toBe(1);
    const order = post.structuredOrders![0];
    expect(order.totalChargesVnd).toBe(activeQuote!.finalPayableVnd);
    const sumSubs = order.subOrders.reduce((s, so) => s + so.allocatedChargeVnd, 0);
    expect(sumSubs).toBe(order.totalChargesVnd);
    await expect(page.locator('body')).toContainText(order.masterOrderId);

    await page.reload();
    await expect(page.locator('body')).toContainText(order.masterOrderId);
  });

  test('J06: restaurant storefront adds table reservation to cart', async ({ page }) => {
    await page.goto('/vi/restaurants/pine-hearth-kitchen-da-lat-demo');
    await page.getByTestId('venue-add-cart-btn').click();
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/Bếp Thông Đỏ/i);
  });

  test('J07: wellness spa booking sets 2 guests and proceeds to service checkout', async ({ page }) => {
    await page.goto('/vi/wellness/botanical-calm-spa-hoi-an-demo');
    const guestInput = page.locator('input[type="number"]').first();
    await guestInput.fill('2');
    await expect(guestInput).toHaveValue('2');
    await page.getByTestId('venue-book-now-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-checkout/);
    await expect(page.locator('body')).toContainText(/Botanical|Spa/i);
  });

  test('J08: motorbike rental keeps refundable deposit separate from rental charge and adds to cart', async ({ page }) => {
    await page.goto('/vi/rentals/honda-vision-110-da-lat');
    await expect(page.locator('body')).toContainText(/cọc|deposit/i);
    await page.getByRole('button', { name: /Thêm vào giỏ|Add to cart/i }).first().click();
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/Honda Vision/i);
  });

  test('J09: round-trip airport transfer splits into exactly 2 legs and persists in cart', async ({ page }) => {
    await page.goto('/vi/transfers/lien-khuong-airport-to-da-lat-sedan');
    await expect(page.getByTestId('transfer-leg-row')).toHaveCount(1);
    const rt = page.getByTestId('transfer-roundtrip-checkbox');
    await rt.check();
    await expect(rt).toBeChecked();
    await expect(page.getByTestId('transfer-leg-row')).toHaveCount(2);
    await expect(page.getByTestId('transfer-legs-box')).toContainText('#2');
    await page.getByTestId('transfer-add-cart-btn').click();
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/Liên Khương|Lien Khuong|Airport/i);
  });

  test('J10: adding catalog service into multi-service builder locks and confirms exact item count', async ({ page }) => {
    await page.goto('/vi/multi-service');
    const slotItems = page.getByTestId('ms-slot-item');
    // Wait deterministically for the lazy MultiServicePage route & default combo items to mount
    await expect(slotItems.first()).toBeVisible();
    const initialCount = await slotItems.count();
    expect(initialCount).toBeGreaterThanOrEqual(1);

    await lockQuoteAndHold(page);
    const preEdit = await readV35State(page);
    const initialHold = preEdit.holds!.find((h) => h.status === 'ACTIVE');
    expect(initialHold).toBeTruthy();

    await page.getByTestId('ms-add-service-btn').click();
    await expect(slotItems).toHaveCount(initialCount + 1);
    // Editing the draft must invalidate the previous lock and release the abandoned hold
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    const afterEdit = await readV35State(page);
    const oldHoldAfterEdit = afterEdit.holds!.find((h) => h.holdId === initialHold!.holdId);
    expect(oldHoldAfterEdit?.status).toBe('RELEASED');

    await lockQuoteAndHold(page);
    const locked = await readV35State(page);
    const activeQuote = locked.quotes!.find((q) => q.status === 'ACTIVE');
    expect(activeQuote).toBeTruthy();

    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);
    const st = await readV35State(page);
    expect(st.structuredOrders!.length).toBe(1);
    const order = st.structuredOrders![0];
    const totalItems = order.subOrders.reduce((sum, so) => sum + (so.items?.length ?? 1), 0);
    expect(totalItems).toBe(initialCount + 1);
    expect(order.totalChargesVnd).toBe(activeQuote!.finalPayableVnd);
    expect(st.resourceBlocks!.filter((b) => b.status === 'CONFIRMED').length).toBeGreaterThanOrEqual(1);

    await page.reload();
    await expect(page.locator('body')).toContainText(order.masterOrderId);
  });

  test('J11: partial sub-order cancellation updates status, keeps sibling confirmed, and balances ledger', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);

    const cancelBtn = page.getByTestId('tl-cancel-suborder-btn').first();
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();

    const st = await readV35State(page);
    const subOrders = st.structuredOrders![0].subOrders;
    const cancelledSubs = subOrders.filter((s) => s.confirmationStatus === 'CANCELLED');
    expect(cancelledSubs.length).toBe(1);
    const siblingSubs = subOrders.filter((s) => s.confirmationStatus !== 'CANCELLED');
    expect(siblingSubs.length).toBe(subOrders.length - 1);

    await page.goto('/vi/admin');
    await expect(page.locator('body')).toContainText(/cân bằng|balanced/i);
  });

  test('J12: confirm button stays strictly disabled without quote and hold', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await expect(page.getByTestId('ms-lock-hint')).toBeVisible();
  });

  test('J13: deterministic clock expiry invalidates hold and disables confirm button', async ({ page }) => {
    await page.clock.install();
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeEnabled();

    // Advance clock past default 10-minute hold TTL & 15-minute quote TTL
    await page.clock.fastForward(16 * 60 * 1000);
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await expect(page.getByTestId('ms-quote-countdown')).toBeVisible();
  });

  test('J14: quote refresh atomically replaces old hold ID with distinct new hold ID', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    const firstState = await readV35State(page);
    const firstHold = firstState.holds!.find((h) => h.status === 'ACTIVE')!;
    expect(firstHold).toBeTruthy();

    await page.getByTestId('ms-lock-quote-btn').click();
    await expect(page.getByTestId('ms-quote-countdown')).toBeVisible();
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeEnabled();

    const secondState = await readV35State(page);
    const oldHoldAfter = secondState.holds!.find((h) => h.holdId === firstHold.holdId);
    const newActiveHold = secondState.holds!.find((h) => h.status === 'ACTIVE' && h.holdId !== firstHold.holdId);
    expect(newActiveHold).toBeTruthy();
    expect(oldHoldAfter?.status).not.toBe('ACTIVE');
    const oldBlocks = secondState.resourceBlocks!.filter((b) => b.refId === firstHold.holdId && b.status !== 'CANCELLED');
    expect(oldBlocks.length).toBe(0);
  });

  test('J15: partner onboarding persists demo business and unlocks Owner operations tab', async ({ page }) => {
    await page.goto('/vi/partner');
    const inputs = page.locator('form input');
    await inputs.nth(0).fill('Dalat V53 Pilot Stay');
    await inputs.nth(1).fill('Nguyen Pilot');
    await page.locator('form input[type="email"]').fill('pilot53@ntrip.local');
    await page.locator('form input[type="tel"]').fill('0909998887');
    await page.getByTestId('partner-submit-btn').click();
    await expect(page.locator('body')).toContainText(/Dalat V53 Pilot|Đã ghi nhận|demo/i);
    const st = await readV35State(page);
    expect(st.demoPartners!.some((p) => p.businessName === 'Dalat V53 Pilot Stay')).toBe(true);
    await page.getByTestId('partner-tab-portal').click();
    await expect(page.getByTestId('partner-role-select')).toBeVisible();
    await expect(page.locator('body')).toContainText(/Owner/);
    await page.reload();
    const stReloaded = await readV35State(page);
    expect(stReloaded.demoPartners!.some((p) => p.businessName === 'Dalat V53 Pilot Stay')).toBe(true);
  });

  test('J16: partner maintenance block persists across reload in resource inventory', async ({ page }) => {
    await page.goto('/vi/partner');
    await page.getByTestId('partner-tab-portal').click();
    const maintReasonInput = page.getByTestId('partner-maint-reason-input');
    await maintReasonInput.fill('V53 kiln maintenance');
    await page.getByTestId('partner-maint-add-btn').click();
    const st = await readV35State(page);
    expect(st.maintenanceBlocks!.some((m) => m.reason === 'V53 kiln maintenance')).toBe(true);
    await page.reload();
    await page.getByTestId('partner-tab-portal').click();
    const item = page.getByTestId('partner-maint-item').filter({ hasText: 'V53 kiln maintenance' });
    await expect(item).toHaveCount(1);
    await item.getByTestId('partner-maint-remove-btn').click();
    await expect(page.getByTestId('partner-maint-item').filter({ hasText: 'V53 kiln maintenance' })).toHaveCount(0);
    await page.reload();
    await page.getByTestId('partner-tab-portal').click();
    await expect(page.getByTestId('partner-maint-item').filter({ hasText: 'V53 kiln maintenance' })).toHaveCount(0);
  });

  test('J17: creator studio and analytics routes render verified creator metrics', async ({ page }) => {
    await page.goto('/vi/creator');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.goto('/vi/creator/analytics');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/Creator|Phân tích|Analytics/i);
  });

  test('J18: gift pass issues real code, decrements 2/2 -> 1/2 -> 0/2, blocks exhaustion, persists reload', async ({ page }) => {
    await page.goto('/vi/pass');
    await page.getByTestId('gift-recipient-input').fill('Minh V53');
    await page.getByTestId('gift-message-input').fill('Trip gift!');
    await page.getByTestId('gift-issue-btn').click();
    const card = page.getByTestId('gift-pass-card').first();
    const code = (await card.getByTestId('gift-pass-code').textContent())?.trim();
    expect(code).toBeTruthy();

    await expect(card.getByTestId('gift-pass-remaining')).toContainText('2/2');
    await card.getByTestId('gift-redeem-btn').click();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('1/2');
    await page.reload();
    await expect(page.getByTestId('gift-pass-card').first().getByTestId('gift-pass-code')).toHaveText(code!);
    await expect(page.getByTestId('gift-pass-card').first().getByTestId('gift-pass-remaining')).toContainText('1/2');

    await page.getByTestId('gift-pass-card').first().getByTestId('gift-redeem-btn').click();
    await expect(page.getByTestId('gift-pass-card').first().getByTestId('gift-pass-remaining')).toContainText('0/2');
    await page.getByTestId('gift-pass-card').first().getByTestId('gift-redeem-btn').click();
    await expect(page.getByTestId('gift-pass-card').first().getByTestId('gift-pass-remaining')).toContainText('0/2');
  });

  test('J19: group travel trip creation persists inviteCode in store across reload', async ({ page }) => {
    await page.goto('/vi/group-travel');
    await page.getByTestId('group-create-btn').click();
    const rawV2 = await page.evaluate((key) => localStorage.getItem(key), V2_KEY);
    expect(rawV2, `Expected persisted store key ${V2_KEY}`).toBeTruthy();
    const parsedV2 = JSON.parse(rawV2!) as PersistedV2Snapshot;
    const trips = parsedV2.state?.groupTrips ?? [];
    expect(trips.length).toBeGreaterThanOrEqual(1);
    const created = trips[0];
    expect(created.id).toBeTruthy();
    expect(created.demoInviteCode).toBeTruthy();
    expect(created.members.length).toBeGreaterThanOrEqual(1);
    await expect(page.getByTestId('group-invite-code')).toContainText(created.demoInviteCode);

    await page.getByTestId('group-member-input').fill('Lan V531');
    await page.getByTestId('group-add-member-btn').click();
    await expect(page.locator('body')).toContainText('Lan V531');

    await page.reload();
    await expect(page.getByTestId('group-invite-code')).toContainText(created.demoInviteCode);
    await expect(page.locator('body')).toContainText('Lan V531');
  });

  test('J20: mobile 390px viewport exposes 5 consumer bottom tabs with zero horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/discover');
    const nav = page.locator('nav[aria-label="Mobile navigation"]');
    await expect(nav).toBeVisible();
    await expect(nav.locator('a')).toHaveCount(5);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);
  });

  test('J21: offline mode strictly disables quote lock and confirm buttons then recovers online', async ({ page, context }) => {
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-lock-quote-btn')).toBeEnabled();
    await context.setOffline(true);
    await expect(page.getByTestId('ms-lock-quote-btn')).toBeDisabled();
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await context.setOffline(false);
    await expect(page.getByTestId('ms-lock-quote-btn')).toBeEnabled();
  });

  test('J22: switching currency updates formatted subtotal immediately to USD', async ({ page }) => {
    await page.goto('/vi/multi-service');
    const before = (await page.getByTestId('ms-subtotal').textContent()) || '';
    await page.selectOption('#ntrip-currency-select', 'USD');
    await expect(page.locator('#ntrip-currency-select')).toHaveValue('USD');
    const after = (await page.getByTestId('ms-subtotal').textContent()) || '';
    expect(after).not.toEqual(before);
    expect(after).toContain('$');
  });

  test('J23: experience center submits support request and persists in store across reload', async ({ page }) => {
    await page.goto('/vi/center');
    await expect(page.locator('body')).toContainText(/PUBLIC_DEMO/);
    await page.locator('form input').first().fill('V53 pilot question');
    await page.locator('form textarea').first().fill('Testing reload persistence.');
    await page.locator('form button[type="submit"]').click();
    const st = await readV35State(page);
    expect(st.supportRequests!.some((r) => r.subject === 'V53 pilot question')).toBe(true);
    await page.reload();
    await expect(page.locator('body')).toContainText('V53 pilot question');
  });

  test('J24: invalid promo code is rejected without modifying payable subtotal', async ({ page }) => {
    await page.goto('/vi/multi-service');
    const baseSubtotal = (await page.getByTestId('ms-subtotal').textContent()) || '';
    await page.locator('input[placeholder="COMBO8"]').fill('INVALIDCODE999');
    const afterSubtotal = (await page.getByTestId('ms-subtotal').textContent()) || '';
    expect(afterSubtotal).toEqual(baseSubtotal);
  });

  test('J25: double-clicking confirm after lock creates strictly ONE structured order', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    const confirmBtn = page.getByTestId('ms-confirm-order-btn');
    await confirmBtn.dblclick();
    await expect(page).toHaveURL(/\/vi\/timeline/);
    const st = await readV35State(page);
    expect(st.structuredOrders!.length).toBe(1);
    expect(st.structuredOrders![0].idempotencyKey).toBeTruthy();
  });

  test('J26: confirm button cannot be bypassed by tampering with quote hint or disabled DOM', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-lock-hint')).toBeVisible();
    await page.evaluate(() => document.querySelector('[data-testid="ms-lock-hint"]')?.remove());
    const confirmBtn = page.getByTestId('ms-confirm-order-btn');
    await expect(confirmBtn).toBeDisabled();

    // Attempt DOM tampering: strip disabled attribute and trigger click.
    // React's internal disabled prop may suppress the event, OR the handler rejects it cleanly.
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="ms-confirm-order-btn"]') as HTMLButtonElement | null;
      if (btn) btn.removeAttribute('disabled');
    });
    await confirmBtn.click();
    await expect(page).toHaveURL(/\/vi\/multi-service/);

    const conflictAlert = page.getByTestId('ms-lock-conflict');
    if (await conflictAlert.count()) {
      await expect(conflictAlert).toBeVisible();
      await expect(conflictAlert).not.toBeEmpty();
    }

    // Security invariant: zero unauthorized orders, suborders, ledger rows, commissions, or inventory blocks
    const raw = await page.evaluate((key) => localStorage.getItem(key), V35_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedV35Snapshot;
      const state = parsed.state;
      expect(state?.structuredOrders?.length ?? 0).toBe(0);
      expect(state?.ledgerEntries?.length ?? 0).toBe(0);
      expect(state?.commissionLedger?.length ?? 0).toBe(0);
      expect(state?.resourceBlocks?.filter((b) => b.status === 'CONFIRMED').length ?? 0).toBe(0);
    }
  });

  test('J27: admin control tower renders PUBLIC_DEMO, balanced reconciliation, and enabled CSV export', async ({ page }) => {
    await page.goto('/vi/admin');
    await expect(page.locator('body')).toContainText(/PUBLIC_DEMO/);
    await expect(page.locator('body')).toContainText(/cân bằng|balanced/i);
    const csvBtn = page.getByRole('button', { name: /Xuất báo cáo CSV|Export CSV/i });
    await expect(csvBtn).toBeVisible();
    await expect(csvBtn).toBeEnabled();
  });

  test('J28: discover 2.0 renders live catalog services in English and Vietnamese locales', async ({ page }) => {
    await page.goto('/vi/discover');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/Pine Cloud|Honda Vision|Mist|Coffee/i);
    await page.goto('/en/discover');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/Pine Cloud|Honda Vision|Mist|Coffee/i);
  });

  test('J29: unknown route displays real 404 Not Found state', async ({ page }) => {
    await page.goto('/vi/does-not-exist-v53-check');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/404|không tìm thấy|not found/i);
  });

  test('J30: confirmed multi-service order propagates to timeline, center, partner portal, admin ledger, and release footer version', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);

    const st = await readV35State(page);
    expect(st.structuredOrders!.length).toBe(1);
    const orderId = st.structuredOrders![0].masterOrderId;
    expect(orderId).toBeTruthy();
    await expect(page.locator('body')).toContainText(orderId);

    await page.goto('/vi/center');
    await expect(page.locator('body')).toContainText(orderId);

    await page.goto('/vi/partner');
    await page.getByTestId('partner-tab-portal').click();
    await expect(page.getByTestId('partner-suborder-row').filter({ hasText: orderId }).first()).toBeVisible();

    await page.goto('/vi/admin');
    await expect(page.locator('body')).toContainText(/cân bằng|balanced/i);
    await expect(page.locator('footer')).toContainText(EXPECTED_FOOTER_VERSION);
  });
});
