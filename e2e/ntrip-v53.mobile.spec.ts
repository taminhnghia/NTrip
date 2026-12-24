import { expect, test, type Page } from '@playwright/test';

/**
 * NTrip V5.3.2 — Mobile & Tablet Responsive Transaction Suite (320px, 390px, 768px)
 * Executed via: `npm run test:mobile` (project: mobile, isolated report in playwright-report/mobile).
 * Requires Playwright Chromium (configured in .github/workflows/ci-e2e.yml).
 */

const CONSUMER_ROUTES = [
  '/vi',
  '/vi/discover',
  '/vi/near-me',
  '/vi/multi-service',
  '/vi/stays',
  '/vi/coffee/mist-roasters-da-lat-demo',
  '/vi/wellness/botanical-calm-spa-hoi-an-demo',
  '/vi/rentals/honda-vision-110-da-lat',
  '/vi/transfers/lien-khuong-airport-to-da-lat-sedan',
  '/vi/pass',
  '/vi/center',
];

async function resetOnceBeforeHydration(page: Page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('__ntrip_v53_mobile_clean')) {
      localStorage.clear();
      sessionStorage.clear();
      sessionStorage.setItem('__ntrip_v53_mobile_clean', '1');
    }
  });
}

test.describe('NTrip V5.3.2 — Mobile & Tablet Responsive Transaction Flows', () => {
  test.beforeEach(async ({ page }) => {
    await resetOnceBeforeHydration(page);
  });

  test('390px mobile exposes 5 consumer bottom tabs without horizontal overflow across routes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of CONSUMER_ROUTES) {
      await page.goto(route);
      await expect(page.locator('nav[aria-label="Mobile navigation"]')).toBeVisible();
      await expect(page.locator('nav[aria-label="Mobile navigation"] a')).toHaveCount(5);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Horizontal overflow on ${route} at 390px`).toBeLessThanOrEqual(2);
    }
  });

  test('320px compact mobile avoids horizontal overflow on primary booking routes', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const route of ['/vi/discover', '/vi/multi-service', '/vi/stays', '/vi/pass', '/vi/center']) {
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Horizontal overflow on ${route} at 320px`).toBeLessThanOrEqual(2);
    }
  });

  test('768px tablet layout avoids horizontal overflow across primary routes', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    for (const route of ['/vi/discover', '/vi/multi-service', '/vi/stays', '/vi/partner', '/vi/admin']) {
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Horizontal overflow on ${route} at 768px`).toBeLessThanOrEqual(2);
    }
  });

  test('390px accommodation detail exposes enabled reserve action', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/stays');
    const firstStay = page.getByTestId('property-card-link').first();
    await expect(firstStay).toBeVisible();
    await firstStay.click();
    await expect(page).toHaveURL(/\/vi\/stays\/.+/);
    const reserveBtn = page.getByTestId('property-mobile-book-now-btn');
    await expect(reserveBtn).toBeVisible();
    await expect(reserveBtn).toBeEnabled();
  });

  test('390px cafe direct checkout completes and persists booking URL', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/coffee/mist-roasters-da-lat-demo');
    await page.getByTestId('venue-book-now-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-checkout/);
    await page.getByTestId('service-checkout-confirm-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-bookings\/.+/);
  });

  test('390px spa booking bumps guest count to 2 and opens checkout', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/wellness/botanical-calm-spa-hoi-an-demo');
    const guestInput = page.locator('input[type="number"]').first();
    await guestInput.fill('2');
    await page.getByTestId('venue-book-now-btn').click();
    await expect(page).toHaveURL(/\/vi\/service-checkout/);
  });

  test('390px vehicle rental displays refundable deposit and adds to cart', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/rentals/honda-vision-110-da-lat');
    await expect(page.locator('body')).toContainText(/cọc|deposit/i);
    await page.getByRole('button', { name: /Thêm vào giỏ|Add to cart/i }).first().click();
    await page.goto('/vi/cart');
    await expect(page.locator('body')).toContainText(/Honda Vision/i);
  });

  test('390px transfer round-trip splits into exactly 2 legs', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/transfers/lien-khuong-airport-to-da-lat-sedan');
    await expect(page.getByTestId('transfer-leg-row')).toHaveCount(1);
    await page.getByTestId('transfer-roundtrip-checkbox').check();
    await expect(page.getByTestId('transfer-leg-row')).toHaveCount(2);
  });

  test('390px multi-service quote -> hold -> confirm completes order to timeline', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await page.getByTestId('ms-lock-quote-btn').click();
    await expect(page.getByTestId('ms-quote-countdown')).toBeVisible();
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeEnabled();
    await page.getByTestId('ms-confirm-order-btn').click();
    await expect(page).toHaveURL(/\/vi\/timeline/);
    const raw = await page.evaluate(() => localStorage.getItem('ntrip-v35-store-v1'));
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!) as { state?: { structuredOrders?: Array<{ masterOrderId: string }> } };
    expect(parsed.state?.structuredOrders?.length).toBe(1);
    await expect(page.locator('body')).toContainText(parsed.state!.structuredOrders![0].masterOrderId);
  });

  test('390px gift pass issue and redeem decrements 2/2 -> 1/2', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/pass');
    await page.getByTestId('gift-recipient-input').fill('Mobile V53');
    await page.getByTestId('gift-issue-btn').click();
    const card = page.getByTestId('gift-pass-card').first();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('2/2');
    await card.getByTestId('gift-redeem-btn').click();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('1/2');
  });
});
