/**
 * NTrip V2.5.0 Playwright Smoke Test Specification (@smoke)
 * Run with: BASE_URL=https://ntrip-virid.vercel.app npm run test:smoke
 * (or omit BASE_URL to target http://localhost:3000).
 */

import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const CORE_ROUTES: Array<{ path: string; expectedHeading?: string }> = [
  { path: '/vi' },
  { path: '/vi/search', expectedHeading: 'Tìm kiếm' },
  { path: '/vi/stays' },
  { path: '/vi/stays/hourly' },
  { path: '/vi/stays/near-me' },
  { path: '/vi/mobility' },
  { path: '/vi/rentals' },
  { path: '/vi/rentals/electric' },
  { path: '/vi/transfers/airport' },
  { path: '/vi/local' },
  { path: '/vi/near-me' },
  { path: '/vi/coffee' },
  { path: '/vi/coffee/mist-roasters-da-lat-demo/menu' },
  { path: '/vi/restaurants' },
  { path: '/vi/wellness' },
  { path: '/vi/workshops' },
  { path: '/vi/workshops/coffee-brewing-dalat-demo' },
  { path: '/vi/tours' },
  { path: '/vi/tickets' },
  { path: '/vi/packages' },
  { path: '/vi/combo-builder' },
  { path: '/vi/group-travel' },
  { path: '/vi/trip-wallet' },
  { path: '/vi/rewards' },
  { path: '/vi/vouchers' },
  { path: '/vi/reels' },
  { path: '/vi/planner' },
  { path: '/vi/ai' },
  { path: '/vi/directory' },
  { path: '/vi/about' },
  { path: '/vi/diagnostics' },
  { path: '/vi/nonexistent-venue-check-404' },
];

test.describe('@smoke NTrip V2.5.0 Content-Aware Smoke Checks', () => {
  for (const route of CORE_ROUTES) {
    test(`@smoke loads ${route.path} with content and zero uncaught errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      const response = await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'domcontentloaded' });
      expect(response?.status() ?? 200).toBeLessThan(400);
      expect(page.url()).toContain('/vi');

      // Deterministic readiness check (avoid networkidle hanging on external map tiles)
      await expect(page.locator('main, [role="main"], h1').first()).toBeVisible({ timeout: 10000 });
      const bodyText = await page.locator('body').innerText();
      expect(bodyText.trim().length).toBeGreaterThan(40);
      if (route.expectedHeading) {
        await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(route.expectedHeading);
      }
      if (route.path === '/vi/stays/near-me') {
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 10000 });
        await expect(
          page.locator('[data-testid="ntrip-smart-map"], [data-testid="property-card-link"], [data-testid="near-me-empty-state"]').first()
        ).toBeVisible({ timeout: 10000 });
      }
      if (route.path === '/vi/near-me') {
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 10000 });
        await expect(page.locator('[data-testid="ntrip-smart-map"]').first()).toBeVisible({ timeout: 10000 });
        await expect(
          page.locator('[data-testid="near-me-venue-card"], [data-testid="near-me-empty-state"]').first()
        ).toBeVisible({ timeout: 10000 });
      }
      expect(errors).toEqual([]);
    });
  }

  test('@smoke /vi/near-me supports manual destination switching and geolocation denied fallback', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: unknown, err: (e: { code: number; message: string }) => void) => {
            err({ code: 1, message: 'Permission denied' });
          },
        },
      });
    });
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-testid="ntrip-smart-map"]').first()).toBeVisible({ timeout: 10000 });
    await page.locator('[data-testid="near-me-geo-btn"]').click();
    await expect(page.locator('[data-testid="near-me-geo-notice"]')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-testid="near-me-dest-select"]').selectOption('phu-quoc');
    await expect(
      page.locator('[data-testid="near-me-venue-card"], [data-testid="near-me-empty-state"]').first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('@smoke invalid venue slug shows EntityNotFound instead of silent fallback', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/venues/khong-ton-tai-slug-999`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Không tìm thấy địa điểm này')).toBeVisible({ timeout: 10000 });
  });

  test('@smoke footer displays dynamic version badge and demo notice', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('footer')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('footer')).toContainText('NTrip v');
    await expect(page.locator('footer')).toContainText('Phiên bản trải nghiệm');
  });

  test('@smoke mobile viewport 390px renders without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/vi`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main, [role="main"], h1').first()).toBeVisible({ timeout: 10000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  });
});
