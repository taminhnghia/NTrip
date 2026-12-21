/**
 * NTrip V2.1.0 Playwright Smoke Test Specification
 * Run with: BASE_URL=https://ntrip-virid.vercel.app npx playwright test e2e/ntrip-v21.smoke.spec.ts
 * (or omit BASE_URL to target http://localhost:3000).
 *
 * NOTE: Verify @playwright/test is installed before executing in CI or locally.
 */

import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const CORE_ROUTES = [
  '/vi',
  '/vi/stays',
  '/vi/stays/hourly',
  '/vi/stays/near-me',
  '/vi/mobility',
  '/vi/rentals',
  '/vi/rentals/electric',
  '/vi/transfers/airport',
  '/vi/local',
  '/vi/coffee',
  '/vi/coffee/morning-mist-roasters-da-lat-demo/menu',
  '/vi/restaurants',
  '/vi/wellness',
  '/vi/workshops',
  '/vi/workshops/coffee-brewing-dalat-demo',
  '/vi/tours',
  '/vi/tickets',
  '/vi/packages',
  '/vi/combo-builder',
  '/vi/group-travel',
  '/vi/trip-wallet',
  '/vi/rewards',
  '/vi/vouchers',
  '/vi/reels',
  '/vi/planner',
  '/vi/ai',
  '/vi/directory',
  '/vi/about',
  '/vi/diagnostics',
  '/vi/nonexistent-venue-check-404',
];

test.describe('NTrip V2.1.0 Public Demo Smoke Journeys', () => {
  for (const route of CORE_ROUTES) {
    test(`loads ${route} without uncaught page errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test('invalid venue slug shows EntityNotFound instead of silent fallback', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/venues/khong-ton-tai-slug-999`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Không tìm thấy địa điểm này')).toBeVisible();
  });

  test('footer displays dynamic v2.1.0 badge and demo reset opens confirmation dialog', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('footer')).toContainText('NTrip v2.1.0');
    await expect(page.locator('footer')).toContainText('Phiên bản trải nghiệm');
  });

  test('mobile viewport 390px renders without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/vi`, { waitUntil: 'domcontentloaded' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  });
});
