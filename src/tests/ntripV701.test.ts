/**
 * NTrip V7.0.1 Verification Suite (SMP91–100: Critical Map Recovery & Final Software Acceptance)
 * Verifies version/SW parity, explicit MapLibre v6 worker URL wiring, 9-state lifecycle,
 * Promise-based cluster expansion, Leaflet tileload honesty, Vercel .mjs MIME/rewrite rules,
 * E2E acceptance spec coverage, and setup/acceptance documentation integrity.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo';

const root = process.cwd();
let passed = 0;
let total = 0;

function test(name: string, fn: () => void) {
  total += 1;
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

const mapSrc = fs.readFileSync(path.resolve(root, 'src/components/maps/NTripSmartMapCanvas.tsx'), 'utf8');
const mapProviderSrc = fs.readFileSync(path.resolve(root, 'src/components/maps/MapProvider.tsx'), 'utf8');
const vercelSrc = fs.readFileSync(path.resolve(root, 'vercel.json'), 'utf8');
const swSrc = fs.readFileSync(path.resolve(root, 'public/sw.js'), 'utf8');
const e2eMapSrc = fs.readFileSync(path.resolve(root, 'e2e/ntrip-map-acceptance.spec.ts'), 'utf8');
const viteEnvSrc = fs.readFileSync(path.resolve(root, 'src/vite-env.d.ts'), 'utf8');

test('1. Release version and SW cache match 7.0.1+ / ntrip-static-v7xx', () => {
  const meta = readReleaseMetadata(root);
  assert.match(meta.version, /^(7\.0\.[1-9]\d*|7\.[1-9]\.\d+|8\.\d+\.\d+)$/);
  assert.match(meta.swCacheName, /^ntrip-static-v7\d{2,}$/);
  assert.ok(swSrc.includes(`CACHE_NAME = '${meta.swCacheName}'`));
});

test('2. MapLibre v6 explicit ES-module worker URL import & setWorkerUrl wired', () => {
  assert.ok(mapSrc.includes("maplibre-gl/dist/maplibre-gl-worker.mjs?url"));
  assert.ok(mapSrc.includes('setWorkerUrl'));
  assert.ok(mapSrc.includes('WORKER_URL'));
  assert.ok(viteEnvSrc.includes("maplibre-gl/dist/maplibre-gl-worker.mjs?url"));
});

test('3. All 9 deterministic lifecycle states are implemented', () => {
  const states = [
    'INITIALIZING',
    'LOADING_VECTOR',
    'VECTOR_READY',
    'SWITCHING_PROVIDER',
    'LOADING_RASTER',
    'RASTER_READY',
    'DEGRADED',
    'UNAVAILABLE',
    'RETRYING',
  ];
  for (const s of states) {
    assert.ok(mapSrc.includes(`'${s}'`), `Missing lifecycle state: ${s}`);
  }
});

test('4. data-map-ready is strictly gated on VECTOR_READY or RASTER_READY (never engine !== initializing)', () => {
  assert.ok(!mapSrc.includes("engine !== 'initializing' ? 'true' : 'false'"));
  assert.ok(mapSrc.includes("lifecycle === 'VECTOR_READY' || lifecycle === 'RASTER_READY'"));
  assert.ok(mapSrc.includes("data-map-ready={isInteractiveReady ? 'true' : 'false'}"));
});

test('5. Deterministic diagnostic data attributes are exposed', () => {
  for (const attr of [
    'data-map-engine=',
    'data-map-lifecycle=',
    'data-map-ready=',
    'data-container-mounted=',
    'data-style-loaded=',
    'data-tiles-loaded=',
    'data-tile-errors=',
    'data-worker-status=',
    'data-fallback-active=',
    'data-provider-unavailable=',
    'data-webgl-supported=',
    'data-marker-count=',
  ]) {
    assert.ok(mapSrc.includes(attr), `Missing attribute ${attr}`);
  }
});

test('6. MapLibre v6 Promise-based getClusterExpansionZoom replaces removed callback form', () => {
  assert.ok(mapSrc.includes('Promise.resolve(src.getClusterExpansionZoom(clusterId))'));
  assert.ok(!mapSrc.includes('getClusterExpansionZoom(clusterId, (err'));
});

test('7. Single-flight fallback, generation token, WebGL context-loss & retry guards exist', () => {
  assert.ok(mapSrc.includes('initGenRef'));
  assert.ok(mapSrc.includes('fallbackStartedRef'));
  assert.ok(mapSrc.includes('webglcontextlost'));
  assert.ok(mapSrc.includes('MAX_VECTOR_AUTO_RETRIES'));
  assert.ok(mapSrc.includes('data-testid="map-retry-btn"'));
});

test('8. Leaflet fallback listens to loading, tileload, and tileerror events instead of instant ready', () => {
  assert.ok(mapSrc.includes("tileLayer.on('loading'"));
  assert.ok(mapSrc.includes("tileLayer.on('tileload'"));
  assert.ok(mapSrc.includes("tileLayer.on('tileerror'"));
  assert.ok(mapSrc.includes("'RASTER_READY'"));
  assert.ok(mapSrc.includes("invalidateSize({ animate: false })"));
});

test('9. ResizeObserver, delayed resize timers, non-zero container min-height & center sync exist', () => {
  assert.ok(mapSrc.includes('ResizeObserver'));
  assert.ok(mapSrc.includes('min-h-[260px]'));
  assert.ok(mapSrc.includes('min-h-[240px]'));
  assert.ok(mapSrc.includes('lastViewKeyRef'));
  assert.ok(mapSrc.includes('buildCircleGeoJson'));
  assert.ok(mapSrc.includes("'ntrip-radius'"));
});

test('10. Dev-only diagnostic panel is gated behind import.meta.env.DEV', () => {
  assert.ok(mapSrc.includes('import.meta.env.DEV'));
  assert.ok(mapSrc.includes('data-testid="map-diagnostics-panel"'));
});

test('11. DemoMapProvider passes geolocation timeout and maximumAge options', () => {
  assert.ok(mapProviderSrc.includes('timeout: 8000'));
  assert.ok(mapProviderSrc.includes('maximumAge: 60000'));
});

test('12. vercel.json excludes .mjs from SPA rewrite and serves JavaScript MIME header', () => {
  const cfg = JSON.parse(vercelSrc) as {
    rewrites: Array<{ source: string }>;
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  assert.ok(cfg.rewrites[0].source.includes('mjs'));
  const mjsHeader = cfg.headers.find((h) => h.source.includes('.mjs'));
  assert.ok(mjsHeader, 'Missing .mjs Content-Type header rule');
  const ct = mjsHeader!.headers.find((h) => h.key.toLowerCase() === 'content-type');
  assert.ok(ct && ct.value.includes('javascript'));
});

test('13. Playwright map acceptance spec covers core scenarios without networkidle', () => {
  assert.ok(!e2eMapSrc.includes('networkidle'));
  assert.ok(e2eMapSrc.includes('maplibre-gl-worker'));
  assert.ok(e2eMapSrc.includes('webglcontextlost') || e2eMapSrc.includes('webgl2'));
  assert.ok(e2eMapSrc.includes('UNAVAILABLE'));
  assert.ok(e2eMapSrc.includes('map-retry-btn'));
  assert.ok(e2eMapSrc.includes('Escape'));
  assert.ok(e2eMapSrc.includes('320'));
  assert.ok(e2eMapSrc.includes('390'));
  assert.ok(e2eMapSrc.includes('768'));
  assert.ok(e2eMapSrc.includes('1440'));
});

test('14. Master setup & activation checklist docs remain intact alongside V7.0.1 acceptance report', () => {
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_MASTER_SERVICE_SETUP.md')));
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md')));
  assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_V701_FINAL_ACCEPTANCE.md')));
});

console.log(`\nNTrip V7.0.1 Verification: ${passed}/${total} passed`);
if (passed !== total) process.exit(1);
