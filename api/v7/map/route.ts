/**
 * NTrip V7.3.2 — Policy-Safe OSRM Routing Proxy (Zero-Cost Open Map)
 * - Supports driving, cycling, and foot profiles (2 to 12 waypoints).
 * - In-memory TTL caching (10 min) + lightweight rate guard.
 * - Base URL can be swapped to a self-hosted OSRM instance via OSRM_BASE_URL.
 */

import { ApiError } from '../../../server/lib/errors.js';
import { sendJson, withApiHandler } from '../../_utils.js';

interface CachedRouteEntry {
  ts: number;
  distanceKm: number;
  durationMin: number | null;
  coordinates: Array<{ lat: number; lng: number }>;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const MIN_INTERVAL_MS = 500;
const cache = new Map<string, CachedRouteEntry>();
let lastUpstreamMs = 0;

function resolveOsrmBaseUrl(): string {
  const configured = (process.env.OSRM_BASE_URL || process.env.VITE_MAP_OSRM_URL || '').trim();
  if (configured.startsWith('https://')) return configured.replace(/\/+$/, '');
  return 'https://router.project-osrm.org';
}

function parseCoords(raw: string): Array<{ lng: number; lat: number }> {
  return raw
    .split(';')
    .map((pair) => pair.trim().split(','))
    .map(([lngStr, latStr]) => ({ lng: Number(lngStr), lat: Number(latStr) }))
    .filter(
      (p) =>
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lng) &&
        p.lat >= -90 &&
        p.lat <= 90 &&
        p.lng >= -180 &&
        p.lng <= 180
    );
}

export default withApiHandler(['GET'], async ({ req, res, correlationId }) => {
  const rawCoords = typeof req.query?.coords === 'string' ? req.query.coords.trim() : '';
  const rawProfile = typeof req.query?.profile === 'string' ? req.query.profile.trim().toLowerCase() : 'driving';
  const profile = rawProfile === 'cycling' || rawProfile === 'foot' ? rawProfile : 'driving';

  const points = parseCoords(rawCoords);
  if (points.length < 2 || points.length > 12) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Provide between 2 and 12 valid lng,lat waypoints separated by ;.');
  }

  const normalizedCoords = points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
  const cacheKey = `${profile}:${normalizedCoords}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts <= CACHE_TTL_MS) {
    res.setHeader('Cache-Control', 'public, max-age=600');
    sendJson(res, 200, {
      ok: true,
      correlationId,
      provider: 'osrm',
      profile,
      cacheHit: true,
      attribution: 'Routing via OSRM · © OpenStreetMap contributors',
      ...cached,
    });
    return;
  }

  const now = Date.now();
  if (now - lastUpstreamMs < MIN_INTERVAL_MS) {
    sendJson(res, 429, {
      ok: false,
      correlationId,
      code: 'RATE_LIMITED',
      message: 'Routing rate limit reached; retry shortly.',
    });
    return;
  }
  lastUpstreamMs = now;

  const upstreamUrl = `${resolveOsrmBaseUrl()}/route/v1/${profile}/${normalizedCoords}?overview=simplified&geometries=geojson&steps=false`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const resp = await fetch(upstreamUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      sendJson(res, 503, {
        ok: false,
        correlationId,
        code: 'ROUTING_UNAVAILABLE',
        message: 'OSRM routing service is temporarily unavailable.',
      });
      return;
    }

    const data = (await resp.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: Array<[number, number]> };
      }>;
    };
    const route = data.routes?.[0];
    const lineCoords = route?.geometry?.coordinates ?? [];
    if (data.code !== 'Ok' || !route || lineCoords.length < 2) {
      sendJson(res, 503, {
        ok: false,
        correlationId,
        code: 'NO_ROUTE_FOUND',
        message: 'No road route could be calculated for these points.',
      });
      return;
    }

    const entry: CachedRouteEntry = {
      ts: Date.now(),
      distanceKm: Number(((route.distance ?? 0) / 1000).toFixed(2)),
      durationMin: typeof route.duration === 'number' ? Math.round(route.duration / 60) : null,
      coordinates: lineCoords
        .slice(0, 300)
        .map(([lng, lat]) => ({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) })),
    };

    if (cache.size > 300) cache.clear();
    cache.set(cacheKey, entry);

    res.setHeader('Cache-Control', 'public, max-age=600');
    sendJson(res, 200, {
      ok: true,
      correlationId,
      provider: 'osrm',
      profile,
      cacheHit: false,
      attribution: 'Routing via OSRM · © OpenStreetMap contributors',
      distanceKm: entry.distanceKm,
      durationMin: entry.durationMin,
      coordinates: entry.coordinates,
    });
  } catch {
    sendJson(res, 503, {
      ok: false,
      correlationId,
      code: 'ROUTING_UNAVAILABLE',
      message: 'Could not reach OSRM routing service.',
    });
  }
});
