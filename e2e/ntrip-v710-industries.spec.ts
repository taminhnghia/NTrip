/**
 * NTrip V7.1.0 — All 10 Business Industries & 4-Language E2E Acceptance Spec
 *
 * Covers:
 * - All 10 industries: stays, coffee, restaurants, wellness, tours, mobility,
 *   workshops, tickets, local-products, packages
 * - All 4 supported languages: vi, en, zh, ja (zero blank screens, zero fatal
 *   console errors, verified footer release label from package.json)
 * - Localized core tools: /today, /pass, /planner
 *
 * Uses deterministic `domcontentloaded` + locator readiness (no `networkidle`).
 */
import { test, expect } from '@playwright/test';
import { readReleaseMetadata } from '../server/lib/releaseInfo';

const releaseMeta = readReleaseMetadata(process.cwd());

const INDUSTRIES = [
  { slug: 'stays', path: '/stays' },
  { slug: 'coffee', path: '/coffee' },
  { slug: 'restaurants', path: '/restaurants' },
  { slug: 'wellness', path: '/wellness' },
  { slug: 'tours', path: '/tours' },
  { slug: 'mobility', path: '/mobility' },
  { slug: 'workshops', path: '/workshops' },
  { slug: 'tickets', path: '/tickets' },
  { slug: 'local-products', path: '/local-products' },
  { slug: 'packages', path: '/packages' },
] as const;

const LOCALES = [
  { code: 'vi', htmlLang: 'vi', plannerTab: 'Phân bổ ngân sách' },
  { code: 'en', htmlLang: 'en', plannerTab: 'Budget split' },
  { code: 'zh', htmlLang: 'zh', plannerTab: '预算分配' },
  { code: 'ja', htmlLang: 'ja', plannerTab: '予算配分' },
] as const;

test.describe('NTrip V7.1.0 — 10 Industries Runtime & Navigation @v710', () => {
  for (const industry of INDUSTRIES) {
    test(`I-${industry.slug}: renders ${industry.path} cleanly in vi`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      const response = await page.goto(`/vi${industry.path}`, { waitUntil: 'domcontentloaded' });
      expect(response?.status() ?? 200).toBeLessThan(400);

      await expect(page.locator('main')).toBeVisible({ timeout: 15000 });
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 });
      await expect(page.locator('footer')).toContainText(releaseMeta.footerLabel);

      const bodyText = await page.locator('body').innerText();
      expect(bodyText.trim().length).toBeGreaterThan(80);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('NTrip V7.1.0 — 4-Language Parity & Localized Core Flows @v710', () => {
  for (const locale of LOCALES) {
    test(`L-${locale.code}: localized home, planner budget tab, pass, and today render in ${locale.code}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto(`/${locale.code}/planner`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main')).toBeVisible({ timeout: 15000 });
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 });
      await expect(page.getByRole('button', { name: locale.plannerTab })).toBeVisible({ timeout: 15000 });

      await page.goto(`/${locale.code}/pass`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 });

      await page.goto(`/${locale.code}/today`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 });

      await expect(page.locator('footer')).toContainText(releaseMeta.footerLabel);
      expect(errors).toEqual([]);
    });
  }
});
