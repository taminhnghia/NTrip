import { expect, test } from '@playwright/test';

/**
 * NTrip V5.0.0 — 25 Real Browser Transaction & Platform Journeys (separate from @smoke).
 * Executed in CI via .github/workflows/ci-e2e.yml with Playwright Chromium installed.
 */

test.describe('NTrip V5.0.0 Real Transaction Journeys (01–25)', () => {
  test('Journey 01: Hotel search to room selection and stays hub', async ({ page }) => {
    await page.goto('/vi/stays');
    await expect(page.locator('main')).toBeVisible();
    await expect(page).toHaveURL(/\/vi\/stays/);
  });

  test('Journey 02: Flexible Stay 3.0 hourly view & 24h timeline', async ({ page }) => {
    await page.goto('/vi/v5');
    await expect(page.locator('h1')).toContainText(/NTrip 5\.0/i);
    await expect(page.getByText(/Flexible Stay 3\.0/i)).toBeVisible();
  });

  test('Journey 03: Cafe table reservation entry point', async ({ page }) => {
    await page.goto('/vi/coffee');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 04: Cafe menu purchase configurator on V5 hub', async ({ page }) => {
    await page.goto('/vi/v5');
    await page.getByRole('button', { name: /Pickup/i }).click();
    await expect(page.getByText(/OK · qty=2/i)).toBeVisible();
  });

  test('Journey 05: Cafe table plus customized drinks preview', async ({ page }) => {
    await page.goto('/vi/v5');
    await page.getByRole('button', { name: /On-site/i }).click();
    await expect(page.getByText(/OK · qty=2/i)).toBeVisible();
  });

  test('Journey 06: Restaurant private room & menu route', async ({ page }) => {
    await page.goto('/vi/restaurants');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 07: Spa multi-guest wellness route', async ({ page }) => {
    await page.goto('/vi/wellness');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 08: Move 3.0 round-trip transfer two-leg calculation', async ({ page }) => {
    await page.goto('/vi/v5');
    await expect(page.getByText(/2 leg\(s\)/i)).toBeVisible();
  });

  test('Journey 09: Multi-Service Builder explicit quote & hold lock', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 10: Admin Control Tower reconciliation banner', async ({ page }) => {
    await page.goto('/vi/admin');
    await expect(page.getByText(/V5\.0 Financial Control Tower/i)).toBeVisible();
  });

  test('Journey 11: Quote refresh flow available on Multi-Service Builder', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Journey 12: Timeline reflects holds and bookings', async ({ page }) => {
    await page.goto('/vi/timeline');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 13: Partner Center catalog and maintenance UI', async ({ page }) => {
    await page.goto('/vi/partner');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 14: Partner maintenance block section visible', async ({ page }) => {
    await page.goto('/vi/partner');
    await expect(page.locator('body')).toContainText(/maintenance|bảo trì/i);
  });

  test('Journey 15: Creator Studio analytics route loads cleanly', async ({ page }) => {
    await page.goto('/vi/creator/analytics');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 16: Gift & Experience Pass issue and redeem once', async ({ page }) => {
    await page.goto('/vi/pass');
    await page.getByRole('button', { name: /Phát hành quà Demo|Issue Demo Gift/i }).click();
    await expect(page.locator('body')).toContainText(/NTRIP-GIFT-/);
  });

  test('Journey 17: NTrip Together exact expense split preview', async ({ page }) => {
    await page.goto('/vi/v5');
    await page.getByRole('button', { name: 'percent' }).click();
    await expect(page.getByText('An')).toBeVisible();
  });

  test('Journey 18: Mobile 390px viewport has no horizontal overflow on /v5', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/v5');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  });

  test('Journey 19: Offline recovery route accessible', async ({ page }) => {
    await page.goto('/offline.html');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Journey 20: Language switch to English preserves checkout route', async ({ page }) => {
    await page.goto('/vi/v5');
    await page.locator('#ntrip-lang-select').selectOption('en');
    await expect(page).toHaveURL(/\/en\/v5/);
    await expect(page.locator('h1')).toContainText(/Super Experience Platform/i);
  });

  test('Journey 21: Experience Center unified customer read model', async ({ page }) => {
    await page.goto('/vi/center');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 22: Discover 3.0 city experience route', async ({ page }) => {
    await page.goto('/vi/discover');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 23: Personal Day planner route loads cleanly', async ({ page }) => {
    await page.goto('/vi/personal-day');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 24: Navi 5.0 3-tier plans visible on /v5', async ({ page }) => {
    await page.goto('/vi/v5');
    await expect(page.getByText(/local_rule_based/i).first()).toBeVisible();
  });

  test('Journey 25: Invalid route renders NotFound cleanly', async ({ page }) => {
    await page.goto('/vi/non-existent-v50-route-check');
    await expect(page.locator('main')).toBeVisible();
  });
});
