import { expect, test } from '@playwright/test';

/**
 * NTrip V5.2.0 — Focused Mobile Viewport Suite (320px & 390px)
 * Executed via: `npm run test:mobile` (project: mobile).
 * Requires Playwright Chromium (configured in .github/workflows/ci-e2e.yml).
 */

const MOBILE_CONSUMER_ROUTES = [
  '/vi',
  '/vi/discover',
  '/vi/near-me',
  '/vi/multi-service',
  '/vi/transfers/lien-khuong-airport-to-da-lat-sedan',
  '/vi/pass',
  '/vi/center',
];

test.describe('NTrip V5.2.0 — Mobile Responsive & Transaction Flows', () => {
  test('390px viewport exposes 5 consumer bottom navigation tabs without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of MOBILE_CONSUMER_ROUTES) {
      await page.goto(route);
      await expect(page.locator('nav[aria-label="Mobile navigation"]')).toBeVisible();
      await expect(page.locator('nav[aria-label="Mobile navigation"] a')).toHaveCount(5);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Horizontal overflow on ${route} at 390px`).toBeLessThanOrEqual(2);
    }
  });

  test('320px compact viewport avoids horizontal overflow on key consumer routes', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const route of ['/vi/discover', '/vi/multi-service', '/vi/pass', '/vi/center']) {
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Horizontal overflow on ${route} at 320px`).toBeLessThanOrEqual(2);
    }
  });

  test('390px mobile transfer round-trip toggle splits into 2 legs', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/transfers/lien-khuong-airport-to-da-lat-sedan');
    await expect(page.getByTestId('transfer-leg-row')).toHaveCount(1);
    await page.getByTestId('transfer-roundtrip-checkbox').check();
    await expect(page.getByTestId('transfer-leg-row')).toHaveCount(2);
  });

  test('390px mobile multi-service lock quote enables confirm button', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/multi-service');
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeDisabled();
    await page.getByTestId('ms-lock-quote-btn').click();
    await expect(page.getByTestId('ms-quote-countdown')).toBeVisible();
    await expect(page.getByTestId('ms-confirm-order-btn')).toBeEnabled();
  });

  test('390px mobile gift pass issue and redeem decrements entitlement', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/pass');
    await page.getByTestId('gift-recipient-input').fill('Mobile Guest');
    await page.getByTestId('gift-issue-btn').click();
    const card = page.getByTestId('gift-pass-card').first();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('2/2');
    await card.getByTestId('gift-redeem-btn').click();
    await expect(card.getByTestId('gift-pass-remaining')).toContainText('1/2');
  });
});
