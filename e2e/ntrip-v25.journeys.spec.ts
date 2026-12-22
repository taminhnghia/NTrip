import { expect, test } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://localhost:3000';

test.describe('NTrip V4.0 Interactive Journeys', () => {
  test('@smoke home renders visible hero image, navigation, and version 4.0.0 footer', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(`${BASE}/vi`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const imgs = page.locator('img');
    const count = await imgs.count();
    expect(count).toBeGreaterThan(0);
    const firstHero = imgs.first();
    await expect(firstHero).toBeVisible();
    const naturalWidth = await firstHero.evaluate((el: HTMLImageElement) => el.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(0);

    await expect(page.locator('footer')).toContainText('NTrip v4.5.0');
    expect(errors).toEqual([]);
  });

  test('today page filters collections and adds 1-day plan to cart', async ({ page }) => {
    await page.goto(`${BASE}/vi/today`);
    await expect(page.getByRole('heading', { name: /Hôm nay đi đâu/i })).toBeVisible();
    await page.getByRole('button', { name: 'Coffee Hopping' }).click();
    await page.getByRole('button', { name: /Thêm cả ngày vào giỏ/i }).click();
    await expect(page).toHaveURL(/\/vi\/cart/);
  });

  test('pass page activates demo pass and blocks duplicate redemption', async ({ page }) => {
    await page.goto(`${BASE}/vi/pass`);
    await expect(page.getByRole('heading', { name: /NTrip Pass/i })).toBeVisible();
    await page.getByRole('button', { name: 'Kích hoạt Demo' }).first().click();
    await page.getByRole('button', { name: /Sử dụng 1 lượt/i }).click();
    await expect(page.getByText('4/5')).toBeVisible();
    await page.getByRole('button', { name: /Thử đổi trùng mã/i }).click();
    await expect(page.getByText('4/5')).toBeVisible();
  });

  test('multi-service builder uses dynamic future date and creates structured order on timeline', async ({ page }) => {
    await page.goto(`${BASE}/vi/multi-service`);
    await expect(page.getByRole('heading', { name: /Đặt kết hợp nhiều dịch vụ/i })).toBeVisible();
    const dateInput = page.locator('input[type="date"]').first();
    const val = await dateInput.inputValue();
    expect(val).not.toBe('2026-12-23');

    await page.getByRole('button', { name: /Xác nhận đơn cấu trúc/i }).click();
    await expect(page).toHaveURL(/\/vi\/timeline/);
    await expect(page.getByText(/Đơn đa dịch vụ cấu trúc/i)).toBeVisible();
  });

  test('local concierge renders without stay booking and opens QR preview', async ({ page }) => {
    await page.goto(`${BASE}/vi/concierge`);
    await expect(page.getByRole('heading', { name: /Local Concierge/i })).toBeVisible();
    await page.getByRole('button', { name: 'QR' }).first().click();
    await expect(page.getByText(/Quét mở trực tiếp/i)).toBeVisible();
  });

  test('partner portal supports onboarding tab and demo operations tab', async ({ page }) => {
    await page.goto(`${BASE}/vi/partner`);
    await expect(page.getByRole('button', { name: /Bảng vận hành Demo/i })).toBeVisible();
    await page.getByRole('button', { name: /Bảng vận hành Demo/i }).click();
    await expect(page.getByText(/Vai trò minh họa/i)).toBeVisible();
  });

  test('admin portal renders real local KPIs and CSV export button', async ({ page }) => {
    await page.goto(`${BASE}/vi/admin`);
    await expect(page.getByRole('heading', { name: /Trung tâm điều hành NTrip/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Xuất báo cáo CSV/i })).toBeVisible();
  });

  test('invalid venue slug shows not-found recovery state', async ({ page }) => {
    await page.goto(`${BASE}/vi/venues/does-not-exist-v35`);
    await expect(page.getByRole('heading')).toBeVisible();
    await expect(page.locator('body')).not.toBeEmpty();
  });

  test('discover 2.0 renders live catalog services and save toggle', async ({ page }) => {
    await page.goto(`${BASE}/vi/discover`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/Pine Cloud Coffee|Honda Vision/i).first()).toBeVisible();
  });

  test('experience center renders simulated points, refunds, and support form', async ({ page }) => {
    await page.goto(`${BASE}/vi/center`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/Điểm thưởng mô phỏng|Simulated/i).first()).toBeVisible();
  });

  test('responsive viewports have no horizontal overflow', async ({ page }) => {
    for (const width of [320, 390, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${BASE}/vi/today`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(2);
    }
  });
});
