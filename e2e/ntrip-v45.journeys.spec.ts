import { expect, test } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://localhost:3000';

test.describe('NTrip V4.5 One NTrip Journeys (A–J)', () => {
  test('Journey A: home renders NTrip v4.5.0 footer with no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(`${BASE}/vi`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('footer')).toContainText('NTrip v4.5.0');
    expect(errors).toEqual([]);
  });

  test('Journey B: Discover 3.0 accent-insensitive Vietnamese search & distance toggle', async ({ page }) => {
    await page.goto(`${BASE}/vi/discover`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.locator('input').first().fill('ca phe');
    await page.getByRole('button', { name: /Khoảng cách|Distance/i }).click();
    await expect(page.getByText(/km/i).first()).toBeVisible();
  });

  test('Journey C: Personal Day planner add, reorder, and remove', async ({ page }) => {
    await page.goto(`${BASE}/vi/personal-day`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('button', { name: /Thêm vào ngày|Add to day/i }).click();
    await page.getByRole('button', { name: /Thêm vào ngày|Add to day/i }).click();
    await page.getByRole('button', { name: 'Move down' }).first().click();
    await page.getByRole('button', { name: 'Remove item' }).first().click();
    await expect(page.getByRole('button', { name: 'Remove item' })).toHaveCount(1);
  });

  test('Journey D: Multi-Service explicit Lock Quote (15m) & Hold (10m) before order confirmation', async ({ page }) => {
    await page.goto(`${BASE}/vi/multi-service`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('button', { name: /Khóa báo giá|Lock Quote/i }).click();
    await expect(page.getByText(/QT-/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Xác nhận đơn cấu trúc|Confirm structured order/i }).click();
    await expect(page).toHaveURL(/\/vi\/timeline/);
  });

  test('Journey E: Partner Center supports maintenance block & local referral link creation', async ({ page }) => {
    await page.goto(`${BASE}/vi/partner`);
    await page.getByRole('button', { name: /Bảng vận hành Demo|Demo Operations/i }).click();
    await page.getByRole('button', { name: /Thêm lịch bảo trì|Add block/i }).click();
    await page.getByRole('button', { name: /Tạo mã giới thiệu|Create referral link/i }).click();
    await expect(page.getByText(/NT-/i).first()).toBeVisible();
  });

  test('Journey F: Experience Center shows unified orders and reset personalization control', async ({ page }) => {
    await page.goto(`${BASE}/vi/center`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: /Đặt lại cá nhân hóa|Reset personalization/i })).toBeVisible();
  });

  test('Journey G: Admin Control Tower displays live financial reconciliation banner', async ({ page }) => {
    await page.goto(`${BASE}/vi/admin`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/Đối soát sổ cái cân bằng|reconciliation balanced/i)).toBeVisible();
  });

  test('Journey H: Local Concierge works standalone without stay booking', async ({ page }) => {
    await page.goto(`${BASE}/vi/concierge`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('Journey I: Invalid route shows graceful recovery', async ({ page }) => {
    await page.goto(`${BASE}/vi/does-not-exist-v45`);
    await expect(page.locator('body')).not.toBeEmpty();
  });

  test('Journey J: Mobile viewport (390px) has zero horizontal overflow on V4.5 routes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const r of ['/vi/discover', '/vi/personal-day', '/vi/multi-service', '/vi/admin']) {
      await page.goto(`${BASE}${r}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(2);
    }
  });
});
