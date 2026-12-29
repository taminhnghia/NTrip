/**
 * NTrip V7.3.2 — Zero-Cost Open Map Provider Adapter (NESTRA-aligned)
 * - Zero Google Maps, Google Places API, or Mapbox dependencies.
 * - Swappable provider interface supporting OpenFreeMap, OpenStreetMap, Nominatim, OSRM,
 *   and future self-hosted instances via environment variables.
 * - Strict policy compliance:
 *     * Nominatim is called ONLY on explicit user submit (never keystroke autocomplete or bulk scraping).
 *     * Minimum 1.1s interval throttle + TTL caching in memory & sessionStorage.
 *     * OSRM routing gracefully degrades to explicitly labeled straight-line distance when unavailable.
 */

import { MAP_CONFIG, computeStraightLineDistanceKm } from '@/config/mapConfig';
import { validateLatLng, type GeoCoordinates } from '@/services/geocodingAdapter';

export type RoutingProfile = 'driving' | 'cycling' | 'foot';

export interface GeocodePlaceResult {
  query: string;
  displayName: string;
  coordinates: GeoCoordinates;
  provider: 'nominatim_proxy' | 'local_gazetteer' | 'cache';
  isApproximate: boolean;
  attribution: string;
}

export interface RouteResult {
  ok: true;
  provider: 'osrm_proxy' | 'osrm_public' | 'straight_line_fallback';
  profile: RoutingProfile;
  distanceKm: number;
  durationMin: number | null;
  coordinates: GeoCoordinates[];
  isRoadRoute: boolean;
  attribution: string;
  notice?: string;
}

export type GeolocationOutcome =
  | { status: 'granted'; coords: GeoCoordinates }
  | { status: 'denied' | 'timeout' | 'unavailable'; message: string };

export interface OpenMapProviderContract {
  readonly id: 'open_stack' | 'self_hosted';
  readonly tileAttribution: string;
  geocodeOnSubmit(query: string): Promise<
    | { ok: true; results: GeocodePlaceResult[]; cacheHit: boolean }
    | { ok: false; reason: 'empty_query' | 'rate_limited' | 'not_found' | 'provider_unavailable' }
  >;
  reverseGeocode(coords: GeoCoordinates): Promise<
    | { ok: true; result: GeocodePlaceResult; cacheHit: boolean }
    | { ok: false; reason: 'invalid_coords' | 'rate_limited' | 'provider_unavailable' }
  >;
  computeRoute(stops: GeoCoordinates[], profile?: RoutingProfile): Promise<RouteResult>;
}

const GEOCODE_CACHE_TTL_MS = 30 * 60 * 1000;
const ROUTE_CACHE_TTL_MS = 10 * 60 * 1000;
const MIN_NOMINATIM_INTERVAL_MS = 1100;
const MIN_OSRM_INTERVAL_MS = 800;
const SESSION_CACHE_PREFIX = 'ntrip_openmap_cache_v1:';

const geocodeCache = new Map<string, { ts: number; data: GeocodePlaceResult[] }>();
const reverseCache = new Map<string, { ts: number; data: GeocodePlaceResult }>();
const routeCache = new Map<string, { ts: number; data: RouteResult }>();

let lastNominatimCallMs = 0;
let lastOsrmCallMs = 0;

function readSessionCache<T>(key: string, ttlMs: number): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: T };
    if (Date.now() - parsed.ts > ttlMs) {
      window.sessionStorage.removeItem(SESSION_CACHE_PREFIX + key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSessionCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeGeocodeKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildRouteCacheKey(stops: GeoCoordinates[], profile: RoutingProfile): string {
  const pts = stops.map((s) => `${s.lat.toFixed(4)},${s.lng.toFixed(4)}`).join(';');
  return `route:${profile}:${pts}`;
}

export function buildStraightLineFallbackRoute(
  stops: GeoCoordinates[],
  profile: RoutingProfile,
  notice?: string
): RouteResult {
  const validStops = stops.filter((s) => validateLatLng(s.lat, s.lng).valid);
  let totalKm = 0;
  for (let i = 1; i < validStops.length; i += 1) {
    totalKm += computeStraightLineDistanceKm(validStops[i - 1], validStops[i]);
  }
  const avgSpeedKmh = profile === 'foot' ? 4.5 : profile === 'cycling' ? 14 : 32;
  const estDurationMin = totalKm > 0 ? Math.round((totalKm / avgSpeedKmh) * 60) : 0;

  return {
    ok: true,
    provider: 'straight_line_fallback',
    profile,
    distanceKm: Number(totalKm.toFixed(2)),
    durationMin: estDurationMin,
    coordinates: validStops,
    isRoadRoute: false,
    attribution: 'Straight-line (Haversine) estimate — road routing temporarily unavailable',
    notice: notice ?? 'OSRM routing unavailable; displaying straight-line distance estimate.',
  };
}

/**
 * Policy-safe Nominatim search (submit-only — NEVER attach to onChange autocomplete).
 * Routes through /api/v7/map/geocode so User-Agent, throttling, and caching stay server-enforced.
 */
export const openMapProvider: OpenMapProviderContract = {
  id:
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_MAP_OSM_TILE_URL
      ? 'self_hosted'
      : 'open_stack',
  tileAttribution: MAP_CONFIG.attributionText,

  async geocodeOnSubmit(rawQuery: string) {
    const query = normalizeGeocodeKey(rawQuery);
    if (!query || query.length < 2) return { ok: false, reason: 'empty_query' };

    const memHit = geocodeCache.get(query);
    if (memHit && Date.now() - memHit.ts <= GEOCODE_CACHE_TTL_MS) {
      return {
        ok: true,
        results: memHit.data.map((r) => ({ ...r, provider: 'cache' as const })),
        cacheHit: true,
      };
    }

    const sessionHit = readSessionCache<GeocodePlaceResult[]>(`geo:${query}`, GEOCODE_CACHE_TTL_MS);
    if (sessionHit) {
      geocodeCache.set(query, { ts: Date.now(), data: sessionHit });
      return { ok: true, results: sessionHit, cacheHit: true };
    }

    const now = Date.now();
    if (now - lastNominatimCallMs < MIN_NOMINATIM_INTERVAL_MS) {
      return { ok: false, reason: 'rate_limited' };
    }
    lastNominatimCallMs = now;

    try {
      const resp = await fetch(`/api/v7/map/geocode?q=${encodeURIComponent(query)}&limit=5`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (resp.status === 429) return { ok: false, reason: 'rate_limited' };
      if (!resp.ok) return { ok: false, reason: 'provider_unavailable' };
      const body = (await resp.json()) as {
        ok?: boolean;
        results?: Array<{ displayName: string; lat: number; lng: number }>;
      };
      if (!body.ok || !Array.isArray(body.results) || body.results.length === 0) {
        return { ok: false, reason: 'not_found' };
      }
      const mapped: GeocodePlaceResult[] = body.results
        .filter((r) => validateLatLng(r.lat, r.lng).valid)
        .map((r) => ({
          query,
          displayName: r.displayName,
          coordinates: { lat: r.lat, lng: r.lng },
          provider: 'nominatim_proxy',
          isApproximate: false,
          attribution: '© OpenStreetMap contributors (Nominatim)',
        }));
      if (mapped.length === 0) return { ok: false, reason: 'not_found' };
      geocodeCache.set(query, { ts: Date.now(), data: mapped });
      writeSessionCache(`geo:${query}`, mapped);
      return { ok: true, results: mapped, cacheHit: false };
    } catch {
      return { ok: false, reason: 'provider_unavailable' };
    }
  },

  async reverseGeocode(coords: GeoCoordinates) {
    if (!validateLatLng(coords.lat, coords.lng).valid) {
      return { ok: false, reason: 'invalid_coords' };
    }
    const key = `rev:${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
    const memHit = reverseCache.get(key);
    if (memHit && Date.now() - memHit.ts <= GEOCODE_CACHE_TTL_MS) {
      return { ok: true, result: { ...memHit.data, provider: 'cache' }, cacheHit: true };
    }

    const now = Date.now();
    if (now - lastNominatimCallMs < MIN_NOMINATIM_INTERVAL_MS) {
      return { ok: false, reason: 'rate_limited' };
    }
    lastNominatimCallMs = now;

    try {
      const resp = await fetch(
        `/api/v7/map/geocode?mode=reverse&lat=${encodeURIComponent(String(coords.lat))}&lng=${encodeURIComponent(String(coords.lng))}`,
        { method: 'GET', headers: { Accept: 'application/json' } }
      );
      if (resp.status === 429) return { ok: false, reason: 'rate_limited' };
      if (!resp.ok) return { ok: false, reason: 'provider_unavailable' };
      const body = (await resp.json()) as {
        ok?: boolean;
        results?: Array<{ displayName: string; lat: number; lng: number }>;
      };
      const first = body.results?.[0];
      if (!body.ok || !first) return { ok: false, reason: 'provider_unavailable' };
      const result: GeocodePlaceResult = {
        query: `${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`,
        displayName: first.displayName,
        coordinates: { lat: first.lat, lng: first.lng },
        provider: 'nominatim_proxy',
        isApproximate: false,
        attribution: '© OpenStreetMap contributors (Nominatim)',
      };
      reverseCache.set(key, { ts: Date.now(), data: result });
      return { ok: true, result, cacheHit: false };
    } catch {
      return { ok: false, reason: 'provider_unavailable' };
    }
  },

  async computeRoute(stops: GeoCoordinates[], profile: RoutingProfile = 'driving') {
    const validStops = stops.filter((s) => validateLatLng(s.lat, s.lng).valid).slice(0, 12);
    if (validStops.length < 2) {
      return buildStraightLineFallbackRoute(validStops, profile, 'At least two valid points are required for routing.');
    }

    const cacheKey = buildRouteCacheKey(validStops, profile);
    const memHit = routeCache.get(cacheKey);
    if (memHit && Date.now() - memHit.ts <= ROUTE_CACHE_TTL_MS) {
      return memHit.data;
    }

    const sessionHit = readSessionCache<RouteResult>(cacheKey, ROUTE_CACHE_TTL_MS);
    if (sessionHit) {
      routeCache.set(cacheKey, { ts: Date.now(), data: sessionHit });
      return sessionHit;
    }

    const now = Date.now();
    if (now - lastOsrmCallMs < MIN_OSRM_INTERVAL_MS) {
      return buildStraightLineFallbackRoute(validStops, profile, 'Routing throttled; showing straight-line distance.');
    }
    lastOsrmCallMs = now;

    const coordsParam = validStops.map((s) => `${s.lng.toFixed(6)},${s.lat.toFixed(6)}`).join(';');
    try {
      const resp = await fetch(
        `/api/v7/map/route?coords=${encodeURIComponent(coordsParam)}&profile=${encodeURIComponent(profile)}`,
        { method: 'GET', headers: { Accept: 'application/json' } }
      );
      if (!resp.ok) {
        return buildStraightLineFallbackRoute(validStops, profile);
      }
      const body = (await resp.json()) as {
        ok?: boolean;
        distanceKm?: number;
        durationMin?: number | null;
        coordinates?: Array<{ lat: number; lng: number }>;
      };
      if (!body.ok || !Array.isArray(body.coordinates) || body.coordinates.length < 2) {
        return buildStraightLineFallbackRoute(validStops, profile);
      }
      const result: RouteResult = {
        ok: true,
        provider: 'osrm_proxy',
        profile,
        distanceKm: Number((body.distanceKm ?? 0).toFixed(2)),
        durationMin: typeof body.durationMin === 'number' ? Math.round(body.durationMin) : null,
        coordinates: body.coordinates.filter((c) => validateLatLng(c.lat, c.lng).valid),
        isRoadRoute: true,
        attribution: 'Routing via OSRM · © OpenStreetMap contributors',
      };
      routeCache.set(cacheKey, { ts: Date.now(), data: result });
      writeSessionCache(cacheKey, result);
      return result;
    } catch {
      return buildStraightLineFallbackRoute(validStops, profile);
    }
  },
};

export function requestBrowserGeolocation(): Promise<GeolocationOutcome> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({ status: 'unavailable', message: 'Geolocation not supported by this browser.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          status: 'granted',
          coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        });
      },
      (err) => {
        if (err.code === 1) {
          resolve({ status: 'denied', message: 'Location permission denied.' });
        } else if (err.code === 3) {
          resolve({ status: 'timeout', message: 'Location request timed out.' });
        } else {
          resolve({ status: 'unavailable', message: 'Location temporarily unavailable.' });
        }
      },
      { timeout: 8000, maximumAge: 60000, enableHighAccuracy: false }
    );
  });
}

export function clearOpenMapCaches(): void {
  geocodeCache.clear();
  reverseCache.clear();
  routeCache.clear();
  lastNominatimCallMs = 0;
  lastOsrmCallMs = 0;
}
