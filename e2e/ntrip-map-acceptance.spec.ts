/**
 * NTrip V7.0.2 Smart Map Acceptance Specification (SMP102, SMP103, SMP105, SMP106)
 *
 * Clearly separates two execution tiers:
 * - @map-deterministic: Mandatory CI release gate using mocked provider fixtures (zero flakiness
 *   from external OpenFreeMap/OSM rate-limits or outages).
 * - @map-live: Separate live-provider verification against real OpenFreeMap & OpenStreetMap
 *   endpoints, requiring real worker requests (non-empty list!), HTTP 200 JS MIME, actual
 *   rendered tiles, screenshots, and honest reporting of external outages.
 *
 * Uses deterministic DOM/map lifecycle attributes with domcontentloaded readiness.
 */

import { test, expect, type Page, type TestInfo } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const MAP_SELECTOR = '[data-testid="ntrip-smart-map"]';

// Valid 1x1 PNG tile (solid soft blue-gray) used ONLY in deterministic mocked-raster tests
const MOCK_TILE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

interface NetworkDiagnostics {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: Array<{ url: string; reason: string }>;
  workerResponses: Array<{ url: string; status: number; contentType: string }>;
}

function attachDiagnostics(page: Page): NetworkDiagnostics {
  const diag: NetworkDiagnostics = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    workerResponses: [],
  };
  page.on('console', (msg) => {
    if (msg.type() === 'error') diag.consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => diag.pageErrors.push(err.message));
  page.on('requestfailed', (req) => {
    diag.failedRequests.push({
      url: req.url(),
      reason: req.failure()?.errorText || 'failed',
    });
  });
  page.on('response', (res) => {
    if (res.url().includes('maplibre-gl-worker')) {
      diag.workerResponses.push({
        url: res.url(),
        status: res.status(),
        contentType: res.headers()['content-type'] || '',
      });
    }
  });
  return diag;
}

async function saveDiagnostics(testInfo: TestInfo, page: Page, diag: NetworkDiagnostics, label: string) {
  const mapEl = page.locator(MAP_SELECTOR).first();
  const attrs = (await mapEl.count())
    ? {
        engine: await mapEl.getAttribute('data-map-engine'),
        lifecycle: await mapEl.getAttribute('data-map-lifecycle'),
        ready: await mapEl.getAttribute('data-map-ready'),
        engineInitialized: await mapEl.getAttribute('data-engine-initialized'),
        styleLoaded: await mapEl.getAttribute('data-style-loaded'),
        basemapSourceReady: await mapEl.getAttribute('data-basemap-source-ready'),
        mapRendered: await mapEl.getAttribute('data-map-rendered'),
        markersRendered: await mapEl.getAttribute('data-markers-rendered'),
        tilesLoaded: await mapEl.getAttribute('data-tiles-loaded'),
        tileErrors: await mapEl.getAttribute('data-tile-errors'),
        workerStatus: await mapEl.getAttribute('data-worker-status'),
        fallbackActive: await mapEl.getAttribute('data-fallback-active'),
        webglSupported: await mapEl.getAttribute('data-webgl-supported'),
      }
    : null;

  await testInfo.attach(`${label}-diagnostics.json`, {
    body: JSON.stringify({ url: page.url(), attrs, ...diag }, null, 2),
    contentType: 'application/json',
  });
}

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

test.describe('@map-deterministic NTrip V7.0.3 Deterministic Map Acceptance', () => {
  test('D1. renders non-zero map container and separated readiness attributes on /vi/stays', async ({ page }, testInfo) => {
    const diag = attachDiagnostics(page);
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );

    await page.goto(`${BASE_URL}/vi/stays`, { waitUntil: 'domcontentloaded' });

    const mapToggle = page.locator('[data-testid="stays-view-map-btn"]');
    await expect(mapToggle).toBeVisible({ timeout: 10000 });
    await mapToggle.click();
    await expect(mapToggle).toHaveAttribute('aria-pressed', 'true');

    const map = await waitForMapContainer(page);
    await expect(map).toHaveAttribute('data-map-lifecycle', 'RASTER_READY', { timeout: 14000 });
    await expect(map).toHaveAttribute('data-map-rendered', 'true');
    await expect(map).toHaveAttribute('data-markers-rendered', 'true');
    await expect(map).toHaveAttribute('data-map-ready', 'true');
    expect(Number(await map.getAttribute('data-marker-count'))).toBeGreaterThan(0);
    expect(diag.pageErrors).toEqual([]);

    await saveDiagnostics(testInfo, page, diag, 'd1-stays');
    await testInfo.attach('d1-stays-map.png', {
      body: await map.screenshot(),
      contentType: 'image/png',
    });
  });

  test('D2. WebGL unavailable triggers Leaflet fallback and renders mocked raster tiles to RASTER_READY', async ({ page }, testInfo) => {
    const diag = attachDiagnostics(page);
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          return null;
        }
        return orig.apply(this, [type, ...(args as [])]);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    const map = await waitForMapContainer(page);
    await expect(map).toHaveAttribute('data-fallback-active', 'true', { timeout: 10000 });
    await expect(map).toHaveAttribute('data-webgl-supported', 'false');
    await expect(map).toHaveAttribute('data-map-lifecycle', 'RASTER_READY', { timeout: 10000 });
    await expect(map).toHaveAttribute('data-map-rendered', 'true');
    await expect(map).toHaveAttribute('data-markers-rendered', 'true');
    await expect(map).toHaveAttribute('data-map-ready', 'true');
    const tilesLoaded = Number(await map.getAttribute('data-tiles-loaded'));
    expect(tilesLoaded).toBeGreaterThan(0);

    // Verify zoom & reset controls function on Leaflet fallback
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await page.getByRole('button', { name: 'Reset map view' }).click();

    await saveDiagnostics(testInfo, page, diag, 'd2-webgl-leaflet-ready');
    await testInfo.attach('d2-leaflet-mocked.png', {
      body: await map.screenshot(),
      contentType: 'image/png',
    });
  });

  test('D3. OpenFreeMap failure falls back to Leaflet and reaches RASTER_READY with mocked OSM tiles', async ({ page }, testInfo) => {
    const diag = attachDiagnostics(page);
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    const map = await waitForMapContainer(page);
    await expect(map).toHaveAttribute('data-map-lifecycle', 'RASTER_READY', { timeout: 14000 });
    await expect(map).toHaveAttribute('data-fallback-active', 'true');
    await expect(map).toHaveAttribute('data-map-rendered', 'true');
    await expect(map).toHaveAttribute('data-map-ready', 'true');
    await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible({ timeout: 5000 });
    await saveDiagnostics(testInfo, page, diag, 'd3-style-fail-leaflet-ready');
  });

  test('D4. Total vector + raster outage reports UNAVAILABLE, data-map-ready=false, and supports Retry', async ({ page }, testInfo) => {
    const diag = attachDiagnostics(page);
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) => route.abort('failed'));

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    const map = await waitForMapContainer(page);
    await expect(map).toHaveAttribute('data-map-lifecycle', 'UNAVAILABLE', { timeout: 16000 });
    await expect(map).toHaveAttribute('data-map-ready', 'false');
    await expect(map).toHaveAttribute('data-map-rendered', 'false');
    await expect(map).toHaveAttribute('data-provider-unavailable', 'true');
    await expect(page.locator('[data-testid="map-retry-btn"]')).toBeVisible();

    await page.locator('[data-testid="map-retry-btn"]').click();
    await expect
      .poll(async () => map.getAttribute('data-map-lifecycle'), { timeout: 5000 })
      .toMatch(/RETRYING|INITIALIZING|LOADING_VECTOR|SWITCHING_PROVIDER|LOADING_RASTER|UNAVAILABLE/);

    await saveDiagnostics(testInfo, page, diag, 'd4-total-outage');
    await testInfo.attach('d4-unavailable.png', {
      body: await map.screenshot(),
      contentType: 'image/png',
    });
  });

  test('D5. Fullscreen toggle opens overlay and Escape exits cleanly', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);

    await page.getByRole('button', { name: 'Open fullscreen map' }).click();
    await expect(page.getByRole('button', { name: 'Exit fullscreen map' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Open fullscreen map' })).toBeVisible();
  });

  test('D6. Near Me destination change updates markers and preserves cards or empty state', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);

    await page.locator('[data-testid="near-me-dest-select"]').selectOption('phu-quoc');
    await expect(
      page.locator('[data-testid="near-me-venue-card"], [data-testid="near-me-empty-state"]').first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('D7a. Geolocation granted updates coordinates, radius, and results without showing an error notice', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (ok: (pos: { coords: { latitude: number; longitude: number } }) => void) =>
            ok({ coords: { latitude: 11.9404, longitude: 108.4583 } }),
        },
      });
    });

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);
    await page.locator('[data-testid="near-me-geo-btn"]').click();

    await expect(page.locator('[data-geo-state="granted"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-geo-state="granted"]')).toHaveAttribute('data-user-coords', '11.9404,108.4583');
    await expect(page.locator('[data-testid="near-me-geo-granted"]')).toBeVisible();
    await expect(page.locator('[data-testid="near-me-geo-granted"]')).toContainText('11.9404, 108.4583');
    await expect(page.locator('[data-testid="near-me-geo-notice"]')).toHaveCount(0);
    await expect(
      page.locator('[data-testid="near-me-venue-card"], [data-testid="near-me-empty-state"]').first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('D7b. Geolocation denied displays localized fallback notice and allows manual destination selection', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: unknown, err: (e: { code: number; message: string }) => void) =>
            err({ code: 1, message: 'Permission denied' }),
        },
      });
    });

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);
    await page.locator('[data-testid="near-me-geo-btn"]').click();

    await expect(page.locator('[data-geo-state="denied"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="near-me-geo-notice"]')).toBeVisible();
    await expect(page.locator('[data-testid="near-me-geo-notice"]')).toContainText('từ chối');
    await page.locator('[data-testid="near-me-dest-select"]').selectOption('phu-quoc');
    await expect(
      page.locator('[data-testid="near-me-venue-card"], [data-testid="near-me-empty-state"]').first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('D7c. Geolocation timeout displays localized fallback notice and allows manual destination selection', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: unknown, err: (e: { code: number; message: string }) => void) =>
            err({ code: 3, message: 'Timeout' }),
        },
      });
    });

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);
    await page.locator('[data-testid="near-me-geo-btn"]').click();

    await expect(page.locator('[data-geo-state="timeout"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="near-me-geo-notice"]')).toBeVisible();
    await expect(page.locator('[data-testid="near-me-geo-notice"]')).toContainText('quá thời gian');
    await page.locator('[data-testid="near-me-dest-select"]').selectOption('da-nang');
    await expect(
      page.locator('[data-testid="near-me-venue-card"], [data-testid="near-me-empty-state"]').first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('D7d. Geolocation unavailable displays localized fallback notice and allows manual destination selection', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: undefined,
      });
    });

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    await waitForMapContainer(page);
    await page.locator('[data-testid="near-me-geo-btn"]').click();

    await expect(page.locator('[data-geo-state="unavailable"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="near-me-geo-notice"]')).toBeVisible();
    await expect(page.locator('[data-testid="near-me-geo-notice"]')).toContainText('không hỗ trợ');
    await page.locator('[data-testid="near-me-dest-select"]').selectOption('ha-noi');
    await expect(
      page.locator('[data-testid="near-me-venue-card"], [data-testid="near-me-empty-state"]').first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('D8. Multi-viewport resize check (320px, 390px, 768px, 1440px) keeps non-zero map height and no overflow', async ({ page }, testInfo) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: MOCK_TILE_PNG })
    );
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
      if (vp.width === 390) {
        await testInfo.attach('d8-mobile-390.png', {
          body: await map.screenshot(),
          contentType: 'image/png',
        });
      }
    }
  });
});

test.describe('@map-live NTrip V7.0.2 Live Provider Map Verification', () => {
  test('L1. Live MapLibre vector worker MUST be requested, return 200 JS MIME, and load without worker errors', async ({ page }, testInfo) => {
    const diag = attachDiagnostics(page);
    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    const map = await waitForMapContainer(page);

    const webglOk = await page.evaluate(() => {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
    });
    test.skip(!webglOk, 'WebGL unavailable in this runner — live vector worker cannot execute here; verified via Leaflet fallback tests.');

    await expect
      .poll(async () => map.getAttribute('data-worker-status'), { timeout: 12000 })
      .toMatch(/loaded|error/);

    await saveDiagnostics(testInfo, page, diag, 'l1-live-vector-worker');

    // No false positives: require an actual worker network response when WebGL is supported
    expect(diag.workerResponses.length).toBeGreaterThan(0);
    for (const wr of diag.workerResponses) {
      expect(wr.status).toBe(200);
      expect(wr.contentType).toMatch(/javascript|ecmascript/i);
    }
    await expect(map).toHaveAttribute('data-worker-status', 'loaded');
    const workerErrors = diag.consoleErrors.filter((e) => e.toLowerCase().includes('worker'));
    expect(workerErrors).toEqual([]);

    await expect
      .poll(async () => map.getAttribute('data-map-lifecycle'), { timeout: 15000 })
      .toMatch(/VECTOR_READY|RASTER_READY|DEGRADED/);

    await testInfo.attach('l1-live-vector-map.png', {
      body: await map.screenshot(),
      contentType: 'image/png',
    });
  });

  test('L2. Live OpenStreetMap raster fallback renders real PNG tiles with non-zero naturalWidth', async ({ page }, testInfo) => {
    const diag = attachDiagnostics(page);
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort('failed'));

    await page.goto(`${BASE_URL}/vi/near-me`, { waitUntil: 'domcontentloaded' });
    const map = await waitForMapContainer(page);
    await expect(map).toHaveAttribute('data-fallback-active', 'true', { timeout: 12000 });
    await expect(map).toHaveAttribute('data-map-lifecycle', 'RASTER_READY', { timeout: 15000 });
    await expect(map).toHaveAttribute('data-map-rendered', 'true');
    await expect(map).toHaveAttribute('data-map-ready', 'true');

    const realTileCount = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('.leaflet-tile-pane img')) as HTMLImageElement[];
      return imgs.filter((img) => img.complete && img.naturalWidth > 0).length;
    });
    expect(realTileCount).toBeGreaterThan(0);

    await saveDiagnostics(testInfo, page, diag, 'l2-live-osm-fallback');
    await testInfo.attach('l2-live-osm-fallback.png', {
      body: await map.screenshot(),
      contentType: 'image/png',
    });
  });
});
