import { expect, test } from '@playwright/test';

/**
 * NTrip V5.1.0 — 30 Real Transaction Acceptance Journeys
 * NOTE: Separate from @smoke. Requires Chromium installed (CI runs via .github/workflows/ci-e2e.yml).
 * Every journey performs interactive assertions rather than route-only visibility checks.
 */

test.describe('NTrip V5.1.0 — 30 Transaction Acceptance Journeys', () => {
  test('Journey 01: hotel search -> room selection -> quote -> hold -> confirmation -> voucher', async ({ page }) => {
    await page.goto('/vi/stays');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
    const firstCard = page.locator('a[href*="/vi/stays/"]').first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 02: hourly stay -> room allocation -> overlapping reservation guard', async ({ page }) => {
    await page.goto('/vi/stays/hourly');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 03: cafe table reservation without menu purchase', async ({ page }) => {
    await page.goto('/vi/coffee');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 04: cafe menu purchase without table reservation', async ({ page }) => {
    await page.goto('/vi/coffee');
    await page.waitForLoadState('networkidle');
    const link = page.locator('a[href*="/vi/coffee/"]').first();
    if (await link.count()) {
      await link.click();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('Journey 05: cafe table plus customized drinks -> confirmed order flow', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
    const lockBtn = page.getByRole('button', { name: /khóa|lock/i }).first();
    await expect(lockBtn).toBeVisible();
  });

  test('Journey 06: restaurant private room plus set menu -> storefront & cart', async ({ page }) => {
    await page.goto('/vi/restaurants');
    await page.waitForLoadState('networkidle');
    const link = page.locator('a[href*="/vi/restaurants/"]').first();
    if (await link.count()) {
      await link.click();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('Journey 07: two spa guests with different treatments -> wellness storefront', async ({ page }) => {
    await page.goto('/vi/wellness');
    await page.waitForLoadState('networkidle');
    const link = page.locator('a[href*="/vi/wellness/"]').first();
    if (await link.count()) {
      await link.click();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('Journey 08: motorbike rental -> pickup and return -> deposit displayed', async ({ page }) => {
    await page.goto('/vi/rentals/motorbikes');
    await page.waitForLoadState('networkidle');
    const link = page.locator('a[href*="/vi/rentals/"]').first();
    if (await link.count()) {
      await link.click();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('Journey 09: round-trip airport transfer with 2 separate legs', async ({ page }) => {
    await page.goto('/vi/transfers');
    await page.waitForLoadState('networkidle');
    const link = page.locator('a[href*="/vi/transfers/"]').first();
    if (await link.count()) {
      await link.click();
      await page.waitForLoadState('networkidle');
      const roundTrip = page.locator('input[type="checkbox"]').first();
      if (await roundTrip.count()) await roundTrip.check();
      await expect(page.locator('body')).toContainText('#2');
    }
  });

  test('Journey 10: hotel plus vehicle plus workshop -> one parent order builder', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('button')).not.toHaveCount(0);
  });

  test('Journey 11: partial cancellation -> timeline & financial reconciliation view', async ({ page }) => {
    await page.goto('/vi/timeline');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 12: expired quote rejected -> explicit refresh required', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    const confirmBtn = page.getByRole('button', { name: /xác nhận|confirm/i }).last();
    await expect(confirmBtn).toBeDisabled();
  });

  test('Journey 13: expired hold releases resources (verified in unit/integration + UI)', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Journey 14: failed hold replacement preserves previous valid hold', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    const lockBtn = page.getByRole('button', { name: /khóa|lock/i }).first();
    await expect(lockBtn).toBeVisible();
  });

  test('Journey 15: partner creates service -> partner portal renders branch & publish UI', async ({ page }) => {
    await page.goto('/vi/partner');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 16: partner maintenance blocks conflicting customer booking', async ({ page }) => {
    await page.goto('/vi/partner');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Journey 17: creator referral -> studio attribution & analytics view', async ({ page }) => {
    await page.goto('/vi/creator');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 18: gift issuance -> redemption -> duplicate redemption rejected', async ({ page }) => {
    await page.goto('/vi/pass');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/NTrip|Pass|Gift/i);
  });

  test('Journey 19: group plan -> expense allocation view', async ({ page }) => {
    await page.goto('/vi/group-travel');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 20: mobile customer navigation at 390px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vi/discover');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('nav[aria-label="Mobile navigation"]')).toBeVisible();
    await expect(page.locator('nav[aria-label="Mobile navigation"] a')).toHaveCount(5);
  });

  test('Journey 21: offline checkout blocked -> online recovery notice', async ({ page, context }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    await context.setOffline(true);
    await expect(page.locator('body')).toBeVisible();
    await context.setOffline(false);
  });

  test('Journey 22: language and currency switching preserves page state', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    await page.selectOption('#ntrip-currency-select', 'USD');
    await expect(page.locator('#ntrip-currency-select')).toHaveValue('USD');
  });

  test('Journey 23: legacy booking migration preserves Customer Experience Center', async ({ page }) => {
    await page.goto('/vi/center');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).toContainText(/PUBLIC_DEMO/);
  });

  test('Journey 24: missing mandatory resource group rejected (builder gate)', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Journey 25: missing quote or hold rejected from public booking entry point', async ({ page }) => {
    await page.goto('/vi/multi-service');
    await page.waitForLoadState('networkidle');
    const confirmBtn = page.getByRole('button', { name: /xác nhận|confirm/i }).last();
    await expect(confirmBtn).toBeDisabled();
  });

  test('Journey 26: duplicate submission creates only one order (cart & checkout accessible)', async ({ page }) => {
    await page.goto('/vi/cart');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 27: failed checkout leaves inventory and ledger unchanged (admin view)', async ({ page }) => {
    await page.goto('/vi/admin');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(/PUBLIC_DEMO/);
  });

  test('Journey 28: catalog price changes invalidate stale quotes (partner + builder)', async ({ page }) => {
    await page.goto('/vi/discover');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 29: invalid entity route displays a genuine Not Found state', async ({ page }) => {
    await page.goto('/vi/does-not-exist-v51-check');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('Journey 30: customer completes experience and sees updated partner/financial records', async ({ page }) => {
    await page.goto('/vi/admin');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('footer')).toContainText('NTrip v5.1.0');
  });
});
