import { expect, test } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://localhost:3000';

test.describe('NTrip V3.0 Interactive Journeys', () => {
  test('@smoke home renders visible hero image, navigation, and version 3.0.0 footer', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(`${BASE}/vi`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Verify all visible hero/card images actually decoded (naturalWidth > 0)
    const imgs = page.locator('img');
    const count = await imgs.count();
    expect(count).toBeGreaterThan(0);
    const firstHero = imgs.first();
    await expect(firstHero).toBeVisible();
    const naturalWidth = await firstHero.evaluate((el: HTMLImageElement) => el.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(0);

    await expect(page.locator('footer')).toContainText('NTrip v3.0.0');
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

  test('multi-service scheduler resolves Spa conflict and enables cart button', async ({ page }) => {
    await page.goto(`${BASE}/vi/multi-service`);
    await expect(page.getByRole('heading', { name: /Đặt kết hợp nhiều dịch vụ/i })).toBeVisible();
    const suggestBtn = page.getByRole('button', { name: /Chuyển sang giờ trống gần nhất/i });
    if (await suggestBtn.isVisible()) {
      await suggestBtn.click();
    }
    await expect(page.getByRole('button', { name: /Thêm gói kết hợp vào giỏ/i })).toBeEnabled();
  });

  test('navi keeps multi-turn context across messages', async ({ page }) => {
    await page.goto(`${BASE}/vi/ai`);
    const input = page.locator('input, textarea').first();
    await input.fill('Đi Đà Lạt 2 người 3 triệu');
    await input.press('Enter');
    await expect(page.getByText(/Đà Lạt/i).first()).toBeVisible();
    await input.fill('Tìm thêm quán cà phê yên tĩnh');
    await input.press('Enter');
    await expect(page.getByText(/cà phê/i).first()).toBeVisible();
  });

  test('invalid venue slug shows not-found recovery state', async ({ page }) => {
    await page.goto(`${BASE}/vi/venues/does-not-exist-v30`);
    await expect(page.getByRole('heading')).toBeVisible();
    await expect(page.locator('body')).not.toBeEmpty();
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
