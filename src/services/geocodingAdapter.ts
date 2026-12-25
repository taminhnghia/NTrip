/**
 * NTrip Smart Geo Engine 3.0 — Geocoding Adapter & Coordinate Validation
 * - Enforces valid WGS-84 coordinates (and optional Vietnam bounding sanity check).
 * - Implements in-memory TTL caching and client rate-limiting to respect public geocoder
 *   usage policies (explicitly forbids unrestricted public Nominatim autocomplete/bulk scraping).
 */

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface GeocodingResult {
  query: string;
  coordinates: GeoCoordinates;
  displayName: string;
  provider: 'local_gazetteer' | 'configured_provider';
  isApproximate: boolean;
  cachedAtMs: number;
}

export interface CoordinateValidationResult {
  valid: boolean;
  inVietnamBounds: boolean;
  error?: 'invalid_number' | 'lat_out_of_range' | 'lng_out_of_range';
}

export const VIETNAM_BOUNDS = {
  minLat: 8.18,
  maxLat: 23.39,
  minLng: 102.14,
  maxLng: 109.46,
} as const;

export function validateLatLng(lat: number, lng: number): CoordinateValidationResult {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { valid: false, inVietnamBounds: false, error: 'invalid_number' };
  }
  if (lat < -90 || lat > 90) {
    return { valid: false, inVietnamBounds: false, error: 'lat_out_of_range' };
  }
  if (lng < -180 || lng > 180) {
    return { valid: false, inVietnamBounds: false, error: 'lng_out_of_range' };
  }
  const inVietnamBounds =
    lat >= VIETNAM_BOUNDS.minLat - 0.5 &&
    lat <= VIETNAM_BOUNDS.maxLat + 0.5 &&
    lng >= VIETNAM_BOUNDS.minLng - 0.5 &&
    lng <= VIETNAM_BOUNDS.maxLng + 0.5;
  return { valid: true, inVietnamBounds };
}

/**
 * Policy-safe geocoding adapter with caching and strict rate limiting.
 * Does NOT call public Nominatim autocomplete directly on keystroke.
 */
export class SafeGeocodingAdapter {
  private readonly cache = new Map<string, GeocodingResult>();
  private readonly cacheTtlMs: number;
  private readonly minIntervalMs: number;
  private lastRequestMs = 0;

  constructor(options?: { cacheTtlMs?: number; minIntervalMs?: number }) {
    this.cacheTtlMs = options?.cacheTtlMs ?? 15 * 60 * 1000;
    this.minIntervalMs = options?.minIntervalMs ?? 1100; // >=1 req/sec policy guard
  }

  private normalizeQuery(q: string): string {
    return q.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  getCached(query: string, nowMs = Date.now()): GeocodingResult | null {
    const key = this.normalizeQuery(query);
    const hit = this.cache.get(key);
    if (!hit) return null;
    if (nowMs - hit.cachedAtMs > this.cacheTtlMs) {
      this.cache.delete(key);
      return null;
    }
    return hit;
  }

  canExecuteLiveRequest(nowMs = Date.now()): boolean {
    return nowMs - this.lastRequestMs >= this.minIntervalMs;
  }

  async resolveFromGazetteer(
    query: string,
    gazetteer: Array<{ name: string; aliases?: string[]; lat: number; lng: number }>,
    nowMs = Date.now()
  ): Promise<{ ok: true; result: GeocodingResult; cacheHit: boolean } | { ok: false; reason: 'empty_query' | 'rate_limited' | 'not_found' }> {
    const normalized = this.normalizeQuery(query);
    if (!normalized) return { ok: false, reason: 'empty_query' };

    const cached = this.getCached(normalized, nowMs);
    if (cached) return { ok: true, result: cached, cacheHit: true };

    if (!this.canExecuteLiveRequest(nowMs)) {
      return { ok: false, reason: 'rate_limited' };
    }
    this.lastRequestMs = nowMs;

    const match = gazetteer.find((entry) => {
      const n = this.normalizeQuery(entry.name);
      if (n.includes(normalized) || normalized.includes(n)) return true;
      return (entry.aliases ?? []).some((a) => this.normalizeQuery(a).includes(normalized));
    });

    if (!match) return { ok: false, reason: 'not_found' };

    const result: GeocodingResult = {
      query: normalized,
      coordinates: { lat: match.lat, lng: match.lng },
      displayName: match.name,
      provider: 'local_gazetteer',
      isApproximate: true,
      cachedAtMs: nowMs,
    };
    this.cache.set(normalized, result);
    return { ok: true, result, cacheHit: false };
  }

  clearCache(): void {
    this.cache.clear();
    this.lastRequestMs = 0;
  }
}

export const defaultGeocodingAdapter = new SafeGeocodingAdapter();
