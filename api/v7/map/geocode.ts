/**
 * NTrip V7.3.2 — Policy-Safe Nominatim Geocoding Proxy (Zero-Cost Open Map)
 * - Submit-only geocoding & reverse geocoding (strictly forbids autocomplete/bulk scraping).
 * - Enforces >= 1.1s server-side minimum interval and in-memory TTL caching (30 min).
 * - Sets compliant User-Agent per OpenStreetMap Nominatim Usage Policy.
 * - Base URL can be swapped to a self-hosted Nominatim instance via NOMINATIM_BASE_URL.
 */

import { ApiError } from '../../../server/lib/errors.js';
import { sendJson, withApiHandler } from '../../_utils.js';

interface CachedGeocodeEntry {
  ts: number;
  results: Array<{ displayName: string; lat: number; lng: number }>;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const MIN_INTERVAL_MS = 1100;
const cache = new Map<string, CachedGeocodeEntry>();
let lastUpstreamMs = 0;

function resolveNominatimBaseUrl(): string {
  const configured = (process.env.NOMINATIM_BASE_URL || process.env.VITE_MAP_NOMINATIM_URL || '').trim();
  if (configured.startsWith('https://')) return configured.replace(/\/+$/, '');
  return 'https://nominatim.openstreetmap.org';
}

function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export default withApiHandler(['GET'], async ({ req, res, correlationId }) => {
  const mode = typeof req.query?.mode === 'string' ? req.query.mode.trim().toLowerCase() : 'search';
  const baseUrl = resolveNominatimBaseUrl();
  const userAgent = `NTrip-OpenMap/7.3.2 (+${process.env.SITE_URL || 'https://ntrip.vn'})`;

  let cacheKey = '';
  let upstreamUrl = '';

  if (mode === 'reverse') {
    const lat = Number(req.query?.lat);
    const lng = Number(req.query?.lng);
    if (!isValidLatLng(lat, lng)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Valid lat and lng query parameters are required.');
    }
    cacheKey = `rev:${lat.toFixed(4)},${lng.toFixed(4)}`;
    upstreamUrl = `${baseUrl}/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&zoom=16&accept-language=vi,en`;
  } else {
    const rawQ = typeof req.query?.q === 'string' ? req.query.q.trim() : '';
    if (rawQ.length < 2 || rawQ.length > 160) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Query parameter q must be between 2 and 160 characters.');
    }
    const rawLimit = Number(req.query?.limit ?? 5);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(5, Math.floor(rawLimit))) : 5;
    cacheKey = `q:${rawQ.toLowerCase().replace(/\s+/g, ' ')}:${limit}`;
    upstreamUrl = `${baseUrl}/search?format=jsonv2&q=${encodeURIComponent(rawQ)}&limit=${limit}&countrycodes=vn&accept-language=vi,en`;
  }

  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts <= CACHE_TTL_MS) {
    res.setHeader('Cache-Control', 'public, max-age=1800');
    sendJson(res, 200, {
      ok: true,
      correlationId,
      provider: 'nominatim',
      cacheHit: true,
      attribution: '© OpenStreetMap contributors (Nominatim)',
      results: cached.results,
    });
    return;
  }

  const now = Date.now();
  if (now - lastUpstreamMs < MIN_INTERVAL_MS) {
    sendJson(res, 429, {
      ok: false,
      correlationId,
      code: 'RATE_LIMITED',
      message: 'Please wait a moment before sending another geocoding search.',
    });
    return;
  }
  lastUpstreamMs = now;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(upstreamUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': userAgent,
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      sendJson(res, 503, {
        ok: false,
        correlationId,
        code: 'GEOCODER_UNAVAILABLE',
        message: 'OpenStreetMap Nominatim is temporarily unavailable.',
      });
      return;
    }

    const payload = (await resp.json()) as unknown;
    const rawItems = Array.isArray(payload) ? payload : payload && typeof payload === 'object' ? [payload] : [];
    const results = rawItems
      .map((item) => {
        const obj = item as { display_name?: unknown; lat?: unknown; lon?: unknown };
        const lat = Number(obj.lat);
        const lng = Number(obj.lon);
        const displayName = typeof obj.display_name === 'string' ? obj.display_name.slice(0, 240) : '';
        return isValidLatLng(lat, lng) && displayName ? { displayName, lat, lng } : null;
      })
      .filter((x): x is { displayName: string; lat: number; lng: number } => Boolean(x));

    if (cache.size > 400) cache.clear();
    cache.set(cacheKey, { ts: Date.now(), results });

    res.setHeader('Cache-Control', 'public, max-age=1800');
    sendJson(res, 200, {
      ok: true,
      correlationId,
      provider: 'nominatim',
      cacheHit: false,
      attribution: '© OpenStreetMap contributors (Nominatim)',
      results,
    });
  } catch {
    sendJson(res, 503, {
      ok: false,
      correlationId,
      code: 'GEOCODER_UNAVAILABLE',
      message: 'Could not reach Nominatim geocoding service.',
    });
  }
});
