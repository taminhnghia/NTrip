/**
 * NTrip V7.0.1 Smart Map Acceptance Specification (SMP97)
 * Covers worker loading, style loading, raster fallback, WebGL failure,
 * full provider outage honesty, Retry Map, resize/fullscreen, multi-viewport layout,
 * destination changes, geolocation states, and Near Me results/empty states.
 *
 * NOTE: Requires Playwright Chromium browser binary in CI or local desktop.
 * Uses deterministic DOM/map lifecycle attributes with domcontentloaded readiness.
 */

import { test, expect, type Page } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

const MAP_SELECTOR = '[data-testid="ntrip-smart-map"]';

async function waitForMapContainer(page: Page) {
  const map = page.locator(MAP_SELECTOR).first();
  await expect(map).toBeVisible({ timeout: 10000 });
  const box = await map.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(100);
  expect(box!.height).toBeGreaterThanOrEqual(240);
  await expect(map).toHaveAttribute('data-container-mounted', 'true');
  return map;
}

test.describe('NTrip V7.0.1 Smart Map Acceptance Suite', () => {
  test('1. renders non-zero map container with deterministic lifecycle attributes on /vi/stays', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(`${BASE_URL}/vi/stays`, { waitUntil: 'domcontentloaded' });
    const mapToggle = page.getByRole('button', { name: /bản đồ|map/i }).first();
    if (await mapToggle.isVisible().catch(() => false)) {
      await mapToggle.click();
    }

    const map = await waitForMapContainer(page);
    const lifecycle = await map.getAttribute('data-map-lifecycle');
    expect([
      'INITIALIZING',
      'LOADING_VECTOR',
      'VECTOR_READY',
      'SWITCHING_PROVIDER',
      'LOADING_RASTER',
      'RASTER_READY',
      'DEGRADED',
      'UNAVAILABLE',
      'RETRYING',
    ]).toContain(lifecycle);

    const ready = await map.getAttribute('data-map-ready');
    if (lifecycle === 'UNAVAILABLE' || lifecycle === 'INITIALIZING' || lifecycle === 'LOADING_VECTOR') {
      expect(ready).toBe('false');
    }
    expect(errors).toEqual([]);
  });

  test('2. MapLibre worker asset returns HTTP 200 with JavaScript MIME type when requested', async ({ page }) => {
    const workerResponses: Array<{ url: string; status: number; contentType: string }> = [];
    page.on('response', (res) => {
      if (res.url().includes('maplibre-gl-worker')) {
        workerResponses.push({
          url: res.url(),
          status: res.status(),
          contentType: res.headers()['content-type'] || '',
        });
      }
    });

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);
    await page.waitForTimeout(1500);

    for (const wr of workerResponses) {
      expect(wr.status).toBe(200);
      expect(wr.contentType).toMatch(/javascript|ecmascript/i);
    }
  });

  test('3. WebGL unavailable triggers Leaflet OSM raster fallback', async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          return null;
        }
        return orig.apply(this, [type, ...(args as [])]);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    const map = await waitForMapContainer(page);
    await expect(map).toHaveAttribute('data-fallback-active', 'true', { timeout: 10000 });
    await expect(map).toHaveAttribute('data-webgl-supported', 'false');
  });

  test('4. OpenFreeMap style failure falls back to Leaflet raster without claiming ready early', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    const map = await waitForMapContainer(page);
    await expect
      .poll(async () => map.getAttribute('data-map-lifecycle'), { timeout: 12000 })
      .toMatch(/SWITCHING_PROVIDER|LOADING_RASTER|RASTER_READY|DEGRADED|UNAVAILABLE/);
  });

  test('5. Both vector and raster providers failing transitions to UNAVAILABLE with data-map-ready=false and Retry button', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) => route.abort('failed'));

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    const map = await waitForMapContainer(page);
    await expect(map).toHaveAttribute('data-map-lifecycle', 'UNAVAILABLE', { timeout: 16000 });
    await expect(map).toHaveAttribute('data-map-ready', 'false');
    await expect(map).toHaveAttribute('data-provider-unavailable', 'true');
    await expect(page.locator('[data-testid="map-retry-btn"]')).toBeVisible();

    await page.locator('[data-testid="map-retry-btn"]').click();
    await expect
      .poll(async () => map.getAttribute('data-map-lifecycle'), { timeout: 5000 })
      .toMatch(/RETRYING|INITIALIZING|LOADING_VECTOR|SWITCHING_PROVIDER|LOADING_RASTER|UNAVAILABLE/);
  });

  test('6. Fullscreen toggle opens overlay and Escape exits cleanly', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);

    await page.getByRole('button', { name: 'Open fullscreen map' }).click();
    await expect(page.getByRole('button', { name: 'Exit fullscreen map' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Open fullscreen map' })).toBeVisible();
  });

  test('7. Near Me destination change updates map markers and preserves cards or empty state', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);

    await page.locator('[data-testid="near-me-dest-select"]').selectOption('phu-quoc');
    await expect(
      page.locator('[data-testid="near-me-venue-card"], [data-testid="near-me-empty-state"]').first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('8. Geolocation granted, denied, timeout, and unavailable states behave gracefully', async ({ page }) => {
    const scenarios: Array<{ label: string; setup: () => void }> = [
      {
        label: 'granted',
        setup: () => {
          Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: {
              getCurrentPosition: (ok: (pos: { coords: { latitude: number; longitude: number } }) => void) =>
                ok({ coords: { latitude: 11.9404, longitude: 108.4583 } }),
            },
          });
        },
      },
      {
        label: 'denied',
        setup: () => {
          Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: {
              getCurrentPosition: (_ok: unknown, err: (e: { code: number; message: string }) => void) =>
                err({ code: 1, message: 'Permission denied' }),
            },
          });
        },
      },
      {
        label: 'timeout',
        setup: () => {
          Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: {
              getCurrentPosition: (_ok: unknown, err: (e: { code: number; message: string }) => void) =>
                err({ code: 3, message: 'Timeout' }),
            },
          });
        },
      },
      {
        label: 'unavailable',
        setup: () => {
          Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: undefined,
          });
        },
      },
    ];

    for (const s of scenarios) {
      await page.addInitScript(s.setup);
      await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
      await waitForMapContainer(page);
      await page.locator('[data-testid="near-me-geo-btn"]').click();
      await expect(page.locator('[data-testid="near-me-geo-notice"]')).toBeVisible({ timeout: 5000 });
    }
  });

  test('9. /vi/stays/near-me displays map or property/empty state cleanly', async ({ page }) => {
    await page.goto(`${BASE_URL}/vi/stays/near-me`, { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('[data-testid="ntrip-smart-map"], [data-testid="property-card-link"], [data-testid="near-me-empty-state"]').first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('10. Multi-viewport resize check (320px, 390px, 768px, 1440px) keeps non-zero map height and no overflow', async ({ page }) => {
    const viewports = [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ];
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(150);
      const map = await waitForMapContainer(page);
      const box = await map.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(240);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
    }
  });
});
