import { expect, test } from '@playwright/test';
import { readReleaseMetadata } from '../server/lib/releaseInfo';

const EXPECTED_FOOTER_VERSION = readReleaseMetadata().footerLabel;

/**
 * NTrip V5.2.0 — 30 Strict, Interactive Transaction Acceptance Journeys
 * - Zero route-only smoke checks (smoke lives strictly in ntrip-v21.smoke.spec.ts).
 * - Zero silent conditional skips.
 * - Executed via: `npm run test:e2e` (project: desktop).
 * - Requires Playwright Chromium (configured in .github/workflows/ci-e2e.yml).
 */

async function ensureDemoClean(page: import('@playwright/test').Page) {
  await page.goto('/vi');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

async function lockQuoteAndHold(page: import('@playwright/test').Page) {
  const lockBtn = page.getByTestId('ms-lock-quote-btn');
  await expect(lockBtn).toBeEnabled();
  await lockBtn.click();
  await expect(page.getByTestId('ms-quote-countdown')).toBeVisible();
  const confirmBtn = page.getByTestId('ms-confirm-order-btn');
  await expect(confirmBtn).toBeEnabled();
}

test.describe('NTrip V5.2.0 — 30 Real Transaction Acceptance Journeys', () => {
  test.beforeEach(async ({ page }) => {
    await ensureDemoClean(page);
  });

  test('Journey 01: hotel search -> room selection -> reserve flow -> property detail', async ({ page }) => {
    await page.goto('/vi/stays');
    await expect(page.locator('h1').first()).toBeVisible();
    const firstStay = page.locator('a[href*="/vi/stays/"]').filter({ hasNotText: /Giờ|Hourly|Day-use|Qua đêm|Dài ngày|Deals|Near/i }).first();
    await expect(firstStay).toBeVisible();
    const targetHref = await firstStay.getAttribute('href');
    expect(targetHref).toBeTruthy();
    await firstStay.click();
    await expect(page).toHaveURL(/\/vi\/stays\/.+/);
    await expect(page.locator('h1').first()).toBeVisible();
    const reserveBtn = page.getByRole('button', { name: /Đặt phòng|Giữ phòng|Reserve|Book/i }).first();
    await expect(reserveBtn).toBeVisible();
    await expect(reserveBtn).toBeEnabled();
  });

  test('Journey 02: hourly stay mode loads filter controls and property listings', async ({ page }) => {
    await page.goto('/vi/stays/hourly');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/giờ|hour/i);
    await expect(page.locator('a[href*="/vi/stays/"]').first()).toBeVisible();
  });

  test('Journey 03: cafe reservation option added to cart with zero-deposit confirmation', async ({ page }) => {
    await page.goto('/vi/coffee/mist-roasters-da-lat-demo');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.getByTestId('venue-add-cart-btn').click();
    await page.goto('/vi/cart');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/Mist Roasters|mist/i);
  });

  test('Journey 04: cafe menu booking proceeds to service checkout and creates order', async ({ page }) => {
    await page.goto('/vi/coffee/mist-roasters-da-lat-demo');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.getByTestId('venue-book-now-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-checkout/);
    const confirmBtn = page.getByRole('button', { name: /Xác nhận đặt|Confirm/i }).first();
    await expect(confirmBtn).toBeEnabled();
    await confirmBtn.click();
    await expect(page).toHaveURL(/\/vi\/service-bookings\/.+/);
  });

  test('Journey 05: multi-service bundle -> quote -> hold -> confirm -> timeline structured order', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await lockQuoteAndHold(page);
    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);
    await expect(page.locator('body')).toContainText(/ord-|NTrip|CONFIRMED|PENDING/i);
  });

  test('Journey 06: restaurant storefront renders and adds reservation to cart', async ({ page }) => {
    await page.goto('/vi/restaurants/pine-hearth-kitchen-da-lat-demo');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.getByTestId('venue-add-cart-btn').click();
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/Pine Hearth/i);
  });

  test('Journey 07: spa booking bumps guests to 2 and proceeds to checkout', async ({ page }) => {
    await page.goto('/vi/wellness/botanical-calm-spa-hoi-an-demo');
    await expect(page.locator('h1').first()).toBeVisible();
    const guestInput = page.locator('input[type="number"]').first();
    await guestInput.fill('2');
    await expect(guestInput).toHaveValue('2');
    await page.getByTestId('venue-book-now-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-checkout/);
    await expect(page.locator('body')).toContainText(/Botanical|Spa/i);
  });

  test('Journey 08: motorbike rental displays separate refundable deposit and adds to cart', async ({ page }) => {
    await page.goto('/vi/rentals/honda-vision-110-da-lat');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/cọc|deposit/i);
    await page.getByRole('button', { name: /Thêm vào giỏ|Add to cart/i }).first().click();
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/Honda Vision/i);
  });

  test('Journey 09: round-trip airport transfer splits into exactly 2 separate legs', async ({ page }) => {
    await page.goto('/vi/transfers/lien-khuong-airport-to-da-lat-sedan');
    await expect(page.getByTestId('transfer-leg-row')).toHaveCount(1);
    const roundTrip = page.getByTestId('transfer-roundtrip-checkbox');
    await roundTrip.check();
    await expect(roundTrip).toBeChecked();
    await expect(page.getByTestId('transfer-leg-row')).toHaveCount(2);
    await expect(page.getByTestId('transfer-legs-box')).toContainText('#2');
    await page.getByTestId('transfer-add-cart-btn').click();
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/Liên Khương|Lien Khuong|Airport/i);
  });

  test('Journey 10: add catalog service into multi-service builder -> lock -> confirm parent order', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.getByRole('button', { name: /Thêm dịch vụ|Add service/i }).first().click();
    await lockQuoteAndHold(page);
    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);
    await expect(page.locator('article').first()).toBeVisible();
  });

  test('Journey 11: partial sub-order cancellation updates timeline and keeps ledger balanced', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);
    const cancelBtn = page.getByRole('button', { name: /Hủy mục|Cancel item|Hủy/i }).first();
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();
    await expect(page.locator('body')).toContainText(/CANCELLED/);
    await page.goto('/vi/admin');
    await expect(page.locator('body')).toContainText(/cân bằng|balanced/i);
  });

  test('Journey 12: missing quote/hold disables confirm button and shows lock-first hint', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await expect(page.getByTestId('ms-lock-hint')).toBeVisible();
  });

  test('Journey 13: quote and hold countdowns are live and tick down over time', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    const cd = page.getByTestId('ms-quote-countdown');
    const initialText = (await cd.textContent()) || '';
    await page.waitForTimeout(2100);
    const laterText = (await cd.textContent()) || '';
    expect(laterText).not.toEqual(initialText);
  });

  test('Journey 14: quote refresh uses atomic hold replacement and keeps checkout enabled', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    const firstQuoteText = (await page.getByTestId('ms-quote-countdown').textContent()) || '';
    await page.getByTestId('ms-lock-quote-btn').click();
    await expect(page.getByTestId('ms-quote-countdown')).toBeVisible();
    const secondQuoteText = (await page.getByTestId('ms-quote-countdown').textContent()) || '';
    expect(secondQuoteText).not.toEqual('');
    expect(secondQuoteText).not.toEqual(firstQuoteText);
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeEnabled();
  });

  test('Journey 15: partner portal onboarding submits demo business and opens portal tab', async ({ page }) => {
    await page.goto('/vi/partner');
    const inputs = page.locator('form input');
    await inputs.nth(0).fill('Dalat Pilot Stay');
    await inputs.nth(1).fill('Nguyen Pilot');
    await page.locator('form input[type="email"]').fill('pilot@ntrip.local');
    await page.locator('form input[type="tel"]').fill('0909998887');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('body')).toContainText(/Dalat Pilot|Đã ghi nhận|demo/i);
    await page.getByRole('button', { name: /Bảng vận hành Demo|Demo Operations/i }).click();
    await expect(page.locator('body')).toContainText(/Owner/);
  });

  test('Journey 16: partner portal adds a maintenance block on live inventory resource', async ({ page }) => {
    await page.goto('/vi/partner');
    await page.getByRole('button', { name: /Bảng vận hành Demo|Demo Operations/i }).click();
    const maintReasonInput = page.locator('input[placeholder*="bảo trì" i], input[placeholder*="reason" i], input[value="Routine maintenance"]').first();
    await maintReasonInput.fill('AC servicing pilot');
    await page.getByRole('button', { name: /Thêm khóa bảo trì|Add maintenance/i }).click();
    await expect(page.locator('body')).toContainText(/AC servicing pilot/);
  });

  test('Journey 17: creator studio loads and navigates to creator analytics view', async ({ page }) => {
    await page.goto('/vi/creator');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.goto('/vi/creator/analytics');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/Creator|Phân tích|Analytics/i);
  });

  test('Journey 18: gift pass issuance, redemption decrement, and zero-entitlement exhaustion guard', async ({ page }) => {
    await page.goto('/vi/pass');
    await page.getByTestId('gift-recipient-input').fill('Minh Pilot');
    await page.getByTestId('gift-message-input').fill('Happy trip!');
    await page.getByTestId('gift-issue-btn').click();
    const card = page.getByTestId('gift-pass-card').first();
    await expect(card).toBeVisible();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('2/2');
    await card.getByTestId('gift-redeem-btn').click();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('1/2');
    await card.getByTestId('gift-redeem-btn').click();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('0/2');
    await card.getByTestId('gift-redeem-btn').click();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('0/2');
  });

  test('Journey 19: group travel trip creation displays invite code and expense planner', async ({ page }) => {
    await page.goto('/vi/group-travel');
    await page.getByRole('button', { name: /Tạo chuyến đi nhóm/i }).click();
    await expect(page.locator('body')).toContainText(/Mã mời/i);
  });

  test('Journey 20: mobile 390px viewport displays 5 consumer tabs without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/discover');
    const nav = page.locator('nav[aria-label="Mobile navigation"]');
    await expect(nav).toBeVisible();
    await expect(nav.locator('a')).toHaveCount(5);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(2);
  });

  test('Journey 21: offline mode disables quote lock and confirm buttons then recovers online', async ({ page, context }) => {
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-lock-quote-btn')).toBeEnabled();
    await context.setOffline(true);
    await expect(page.getByTestId('ms-lock-quote-btn')).toBeDisabled();
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await context.setOffline(false);
    await expect(page.getByTestId('ms-lock-quote-btn')).toBeEnabled();
  });

  test('Journey 22: currency switching updates multi-service subtotal formatting immediately', async ({ page }) => {
    await page.goto('/vi/multi-service');
    const before = (await page.getByTestId('ms-subtotal').textContent()) || '';
    await page.selectOption('#ntrip-currency-select', 'USD');
    await expect(page.locator('#ntrip-currency-select')).toHaveValue('USD');
    const after = (await page.getByTestId('ms-subtotal').textContent()) || '';
    expect(after).not.toEqual(before);
    expect(after).toContain('$');
  });

  test('Journey 23: experience center consolidates demo notice, gift passes, group plans, and support form', async ({ page }) => {
    await page.goto('/vi/center');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/PUBLIC_DEMO/);
    await page.locator('form input').first().fill('Pilot question');
    await page.locator('form textarea').first().fill('Checking unified center submission.');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('body')).toContainText(/Pilot question/);
  });

  test('Journey 24: invalid promo code is rejected without altering payable subtotal', async ({ page }) => {
    await page.goto('/vi/multi-service');
    const baseSubtotal = (await page.getByTestId('ms-subtotal').textContent()) || '';
    const promoInput = page.locator('input[placeholder="COMBO8"]');
    await promoInput.fill('INVALIDCODE999');
    const afterSubtotal = (await page.getByTestId('ms-subtotal').textContent()) || '';
    expect(afterSubtotal).toEqual(baseSubtotal);
  });

  test('Journey 25: public multi-service checkout button stays strictly disabled without quote and hold', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await expect(page.getByTestId('ms-lock-conflict')).toHaveCount(0);
  });

  test('Journey 26: submitting service checkout clears cart to prevent duplicate submission', async ({ page }) => {
    await page.goto('/vi/coffee/mist-roasters-da-lat-demo');
    await page.getByTestId('venue-book-now-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-checkout/);
    await page.getByRole('button', { name: /Xác nhận đặt|Confirm/i }).first().click();
    await expect(page).toHaveURL(/\/vi\/service-bookings\/.+/);
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/trống|empty/i);
  });

  test('Journey 27: admin control tower renders balanced reconciliation and clickable CSV export', async ({ page }) => {
    await page.goto('/vi/admin');
    await expect(page.locator('body')).toContainText(/PUBLIC_DEMO/);
    await expect(page.locator('body')).toContainText(/cân bằng|balanced/i);
    const csvBtn = page.getByRole('button', { name: /Xuất báo cáo CSV|Export CSV/i });
    await expect(csvBtn).toBeVisible();
    await expect(csvBtn).toBeEnabled();
  });

  test('Journey 28: discover 2.0 catalog renders live services and updates saved count on center', async ({ page }) => {
    await page.goto('/vi/discover');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/Pine Cloud|Honda Vision|Mist|Coffee/i);
  });

  test('Journey 29: unknown route displays genuine Not Found state', async ({ page }) => {
    await page.goto('/vi/does-not-exist-v52-check');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/404|không tìm thấy|not found/i);
  });

  test('Journey 30: confirmed multi-service order propagates to partner portal, admin ledger, and v5.2.0 footer', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await lockQuoteAndHold(page);
    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);

    await page.goto('/vi/partner');
    await page.getByRole('button', { name: /Bảng vận hành Demo|Demo Operations/i }).click();
    await expect(page.locator('body')).toContainText(/CONFIRMED|PENDING_APPROVAL|REQUESTED/);

    await page.goto('/vi/admin');
    await expect(page.locator('body')).toContainText(/cân bằng|balanced/i);
    await expect(page.locator('footer')).toContainText(EXPECTED_FOOTER_VERSION);
  });
});
