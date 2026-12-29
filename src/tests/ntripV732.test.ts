/**
 * NTrip V7.3.2 Zero-Cost Infrastructure & Open Map Verification Suite (39th suite)
 * Verifies:
 * 1. Zero proprietary map vendor lock-in (no google_maps / mapbox in MapProviderAdapter or mapConfig)
 * 2. Open Map Provider adapter exports submit-only Nominatim, reverse lookup, OSRM routing & fallback
 * 3. Server map proxies (/api/v7/map/geocode, /api/v7/map/route) enforce strict input validation (400)
 * 4. /api/v7/service-health fails closed (401) in PRODUCTION and exposes zero-cost policy in PUBLIC_DEMO
 * 5. Optional PostGIS migration 0009 checks pg_available_extensions safely
 * 6. NTripSmartMapCanvas supports routeCoordinates while keeping ntrip-route excluded from basemap readiness
 * 7. /map, /admin/service-health, Partner location picker, and Planner itinerary map routes are wired
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import geocodeHandler from '../../api/v7/map/geocode.js';
import routeHandler from '../../api/v7/map/route.js';
import serviceHealthHandler from '../../api/v7/service-health.js';
import { buildExternalDirectionsUrl, buildExternalRouteUrl, MAP_CONFIG } from '../config/mapConfig';
import { buildStraightLineFallbackRoute, clearOpenMapCaches, openMapProvider } from '../services/openMapProvider';

const root = process.cwd();
let passed = 0;
let total = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function invokeHandler(
  handler: (req: never, res: never) => unknown | Promise<unknown>,
  method: string,
  url: string,
  query: Record<string, string> = {},
  headers: Record<string, string> = {}
): Promise<{ status: number; json: Record<string, unknown> }> {
  let respBody = '';
  const req = {
    method,
    url,
    query,
    headers: { 'x-forwarded-for': '127.0.0.1', ...headers },
  };
  const res = {
    statusCode: 200,
    setHeader() {},
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      respBody = JSON.stringify(payload);
      return this;
    },
    end(chunk?: string) {
      if (chunk) respBody += chunk;
      return this;
    },
  };
  await handler(req as never, res as never);
  return { status: res.statusCode, json: respBody ? (JSON.parse(respBody) as Record<string, unknown>) : {} };
}

(async () => {
  await test('1. Zero Google Maps / Mapbox lock-in in MapProviderAdapter and mapConfig', () => {
    const adapterSrc = fs.readFileSync(path.resolve(root, 'src/adapters/interfaces.ts'), 'utf8');
    assert.ok(!adapterSrc.includes("'google_maps'"));
    assert.ok(!adapterSrc.includes("'mapbox'"));
    assert.ok(adapterSrc.includes("'maplibre_openfreemap'"));
    assert.ok(adapterSrc.includes("'leaflet_osm'"));

    const mapCfgSrc = fs.readFileSync(path.resolve(root, 'src/config/mapConfig.ts'), 'utf8');
    assert.ok(!mapCfgSrc.includes('buildGoogleMapsDirectionsUrl'));
    assert.ok(MAP_CONFIG.nominatimBaseUrl.startsWith('https://'));
    assert.ok(MAP_CONFIG.osrmBaseUrl.startsWith('https://'));
    assert.ok(buildExternalDirectionsUrl(11.94, 108.45, 'Da Lat').includes('openstreetmap.org/directions'));
    assert.ok(
      buildExternalRouteUrl({ lat: 11.94, lng: 108.45 }, { lat: 11.95, lng: 108.46 }, 'foot').includes('fossgis_osrm_foot')
    );
  });

  await test('2. Open Map Provider computes honest straight-line fallback & validates empty queries', async () => {
    clearOpenMapCaches();
    const emptyRes = await openMapProvider.geocodeOnSubmit(' ');
    assert.equal(emptyRes.ok, false);
    if (!emptyRes.ok) assert.equal(emptyRes.reason, 'empty_query');

    const fallback = buildStraightLineFallbackRoute(
      [
        { lat: 11.9404, lng: 108.4583 },
        { lat: 11.9504, lng: 108.4683 },
      ],
      'driving'
    );
    assert.equal(fallback.isRoadRoute, false);
    assert.equal(fallback.provider, 'straight_line_fallback');
    assert.ok(fallback.distanceKm > 0);
    assert.equal(fallback.coordinates.length, 2);
  });

  await test('3. /api/v7/map/geocode and /api/v7/map/route validate bad inputs with 400', async () => {
    const gBad = await invokeHandler(geocodeHandler, 'GET', '/api/v7/map/geocode', { q: 'a' });
    assert.equal(gBad.status, 400);
    const gRevBad = await invokeHandler(geocodeHandler, 'GET', '/api/v7/map/geocode', {
      mode: 'reverse',
      lat: '999',
      lng: '108',
    });
    assert.equal(gRevBad.status, 400);

    const rBad = await invokeHandler(routeHandler, 'GET', '/api/v7/map/route', { coords: '108.45,11.94' });
    assert.equal(rBad.status, 400);
  });

  await test('4. /api/v7/service-health fails closed in PRODUCTION and exposes honest zero-cost state in PUBLIC_DEMO', async () => {
    const prevEnv = process.env.NTRIP_ENV;
    try {
      process.env.NTRIP_ENV = 'PRODUCTION';
      const prodRes = await invokeHandler(serviceHealthHandler, 'GET', '/api/v7/service-health');
      assert.equal(prodRes.status, 401);

      process.env.NTRIP_ENV = 'PUBLIC_DEMO';
      const demoRes = await invokeHandler(serviceHealthHandler, 'GET', '/api/v7/service-health');
      assert.equal(demoRes.status, 200);
      assert.equal(demoRes.json.ok, true);
      const policy = demoRes.json.zeroCostPolicy as {
        googleMapsAllowed: boolean;
        mapboxAllowed: boolean;
        autoBillingDisabled: boolean;
      };
      assert.equal(policy.googleMapsAllowed, false);
      assert.equal(policy.mapboxAllowed, false);
      assert.equal(policy.autoBillingDisabled, true);
      const services = demoRes.json.services as Array<{ id: string; status: string }>;
      assert.ok(services.some((s) => s.id === 'nominatim'));
      assert.ok(services.some((s) => s.id === 'osrm'));
      assert.ok(services.some((s) => s.id === 'payos' && s.status === 'DISABLED'));
    } finally {
      if (prevEnv === undefined) delete process.env.NTRIP_ENV;
      else process.env.NTRIP_ENV = prevEnv;
    }
  });

  await test('5. Optional PostGIS migration 0009 guards pg_available_extensions safely', () => {
    const sql = fs.readFileSync(
      path.resolve(root, 'supabase/migrations/0009_ntrip_v732_open_map_postgis_optional.sql'),
      'utf8'
    );
    assert.ok(sql.includes('pg_available_extensions'));
    assert.ok(sql.includes("name = 'postgis'"));
    assert.ok(sql.includes('ntrip_find_nearby_listings'));
  });

  await test('6. Smart Map canvas renders route polylines without skewing basemap tile readiness', () => {
    const canvas = fs.readFileSync(path.resolve(root, 'src/components/maps/NTripSmartMapCanvas.tsx'), 'utf8');
    assert.ok(canvas.includes('ntrip-route'));
    assert.ok(canvas.includes('buildRouteGeoJson'));
    assert.ok(canvas.includes("ev.sourceId !== 'ntrip-route'"));
    assert.ok(canvas.includes('L.polyline'));
  });

  await test('7. V7.3.2 routes, Partner picker, Itinerary map & doc are wired', () => {
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('path="map"'));
    assert.ok(appSrc.includes('path="admin/service-health"'));
    const partnerSrc = fs.readFileSync(path.resolve(root, 'src/pages/PartnerPage.tsx'), 'utf8');
    assert.ok(partnerSrc.includes('<PropertyLocationPicker'));
    const plannerSrc = fs.readFileSync(path.resolve(root, 'src/pages/PlannerPage.tsx'), 'utf8');
    assert.ok(plannerSrc.includes('<ItineraryMapView'));
    assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_V732_OPEN_MAP_INFRASTRUCTURE.md')));
  });

  console.log(`\nNTrip V7.3.2 Verification: ${passed}/${total} passed`);
})();
