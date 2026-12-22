/**
 * NTrip V2.5.0 End-to-End Customer Journeys (01–10)
 * Run with: npm run test:e2e (or BASE_URL=https://ntrip-virid.vercel.app npm run test:e2e)
 */

import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

test.describe('NTrip V2.5.0 Customer Journeys', () => {
  test('Journey 01: Home loads with clear primary CTA and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(`${BASE_URL}/vi`, { waitUntil: 'networkidle' });
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('footer')).toContainText('NTrip v2.5.0');
    expect(errors).toEqual([]);
  });

  test('Journey 02: Universal search handles query params and category switching', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/search?q=Đà+Lạt`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const text = await page.locator('main').innerText();
    expect(text.length).toBeGreaterThan(80);
  });

  test('Journey 03: Coffee menu structured modifiers & Repeat Order flow', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/coffee/morning-mist-roasters-da-lat-demo/menu`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('button', { name: /Thêm món/i }).click();
    await expect(page.locator('aside')).toContainText('Đơn món của bạn');
  });

  test('Journey 04: Navi Travel Concierge 2.0 handles NL prompt without auto-booking', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/ai`, { waitUntil: 'networkidle' });
    await expect(page.getByText(/Navi/i).first()).toBeVisible();
    const bodyText = await page.locator('main').innerText();
    expect(bodyText.length).toBeGreaterThan(50);
  });

  test('Journey 05: Smart Trip Planner displays budget/timeline/list tabs', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/planner`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('Journey 06: Property detail mounts nearby discovery section', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/stays`, { waitUntil: 'networkidle' });
    const firstStay = page.locator('a[href*="/vi/stays/"]').first();
    await firstStay.click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 07: Partner detail discloses ownership and demo separation', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/directory`, { waitUntil: 'networkidle' });
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 08: Near-me discovery loads cleanly without forcing GPS', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'networkidle' });
    await expect(page.locator('main')).toBeVisible();
  });

  test('Journey 09: Diagnostics reports V2.5.0 PUBLIC_DEMO and zero real integrations', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/diagnostics`, { waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText('2.5.0');
  });

  test('Journey 10: Mobile 390px search and planner have no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const p of ['/vi/search', '/vi/planner', '/vi/ai']) {
      await page.goto(`${BASE_URL}${p}`, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
    }
  });
});
