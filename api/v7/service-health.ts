/**
 * NTrip V7.3.2 — Zero-Cost Infrastructure & Service Health Endpoint
 * - Fail-closed in PRODUCTION: requires admin, super_admin, or finance Bearer token.
 * - Reports honest status (no fabricated quota percentages or secret values).
 * - Unconfigured optional services report DISABLED cleanly without crashing.
 */

import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../server/lib/auth.js';
import { getReleaseVersion } from '../../server/lib/releaseInfo.js';
import { sendJson, withApiHandler } from '../_utils.js';

export type HealthServiceStatus = 'ACTIVE' | 'CONFIGURED_UNVERIFIED' | 'DISABLED' | 'ALERT';

export interface ServiceHealthItem {
  id: string;
  name: string;
  category: 'infrastructure' | 'open_map' | 'optional_free' | 'commercial_locked';
  tier: 'FREE_OPEN' | 'FREE_TIER' | 'LOCKED';
  status: HealthServiceStatus;
  quotaNote: string;
  policyNote: string;
  lastError?: string | null;
}

export default withApiHandler(['GET'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['admin', 'super_admin', 'finance']);
  }

  const nominatimUrl = (process.env.NOMINATIM_BASE_URL || process.env.VITE_MAP_NOMINATIM_URL || '').trim();
  const osrmUrl = (process.env.OSRM_BASE_URL || process.env.VITE_MAP_OSRM_URL || '').trim();
  const hasCustomTiles = Boolean((process.env.VITE_MAP_OSM_TILE_URL || '').trim());

  const services: ServiceHealthItem[] = [
    {
      id: 'supabase',
      name: 'Supabase PostgreSQL & Auth',
      category: 'infrastructure',
      tier: 'FREE_TIER',
      status: config.supabase.configured
        ? config.flags.enableRealDatabase && config.flags.enableRealAuth
          ? 'CONFIGURED_UNVERIFIED'
          : 'DISABLED'
        : 'DISABLED',
      quotaNote: 'Free plan limits managed in Supabase dashboard (no live usage telemetry queried).',
      policyNote: config.isProduction && !config.supabase.configured ? 'Missing SUPABASE_URL / keys in Production.' : 'Independent project; PostGIS migration 0009 is optional & idempotent.',
      lastError: config.isProduction && !config.supabase.configured ? 'MISSING_SUPABASE_CREDENTIALS_IN_PRODUCTION' : null,
    },
    {
      id: 'vercel',
      name: 'Vercel Hosting & Serverless',
      category: 'infrastructure',
      tier: 'FREE_TIER',
      status: 'ACTIVE',
      quotaNote: 'Hobby/existing plan limits managed in Vercel dashboard.',
      policyNote: `Runtime environment: ${config.environment}; allowDemoData=${String(config.allowDemoData)}.`,
      lastError: config.validationErrors.includes('ENVIRONMENT_MODE_MISMATCH') ? 'ENVIRONMENT_MODE_MISMATCH' : null,
    },
    {
      id: 'github',
      name: 'GitHub Repository & Actions',
      category: 'infrastructure',
      tier: 'FREE_TIER',
      status: 'ACTIVE',
      quotaNote: 'CI minutes tracked in GitHub Actions settings.',
      policyNote: 'Automated secret scan, version sync, i18n check, and map tests.',
    },
    {
      id: 'open_tiles',
      name: 'OpenFreeMap / OpenStreetMap Tiles',
      category: 'open_map',
      tier: 'FREE_OPEN',
      status: 'ACTIVE',
      quotaNote: 'Public fair-use; zero API key or credit card required.',
      policyNote: hasCustomTiles ? 'Using custom/self-hosted tile URL.' : 'MapLibre + OpenFreeMap vector primary; Leaflet + OSM raster fallback.',
    },
    {
      id: 'nominatim',
      name: 'Nominatim Geocoding (OSM)',
      category: 'open_map',
      tier: 'FREE_OPEN',
      status: 'ACTIVE',
      quotaNote: 'Throttled >= 1.1s/req with 30-min cache (no autocomplete/bulk scraping).',
      policyNote: nominatimUrl ? 'Using configured self-hosted/custom Nominatim URL.' : 'Public OSM Nominatim via /api/v7/map/geocode with compliant User-Agent.',
    },
    {
      id: 'osrm',
      name: 'OSRM Road Routing',
      category: 'open_map',
      tier: 'FREE_OPEN',
      status: 'ACTIVE',
      quotaNote: 'Cached 10 min; max 12 waypoints; straight-line fallback on outage.',
      policyNote: osrmUrl ? 'Using configured self-hosted/custom OSRM URL.' : 'Public OSRM demo server via /api/v7/map/route (swappable to self-host).',
    },
    {
      id: 'resend',
      name: 'Resend Email (Free Tier)',
      category: 'optional_free',
      tier: 'FREE_TIER',
      status: config.email.enabled && config.email.configured ? 'CONFIGURED_UNVERIFIED' : 'DISABLED',
      quotaNote: 'Free tier quota managed in Resend dashboard.',
      policyNote: config.email.enabled ? 'Transactional sending enabled.' : 'Intentionally DISABLED until sending domain verified.',
    },
    {
      id: 'gemini',
      name: 'Gemini API (Free Tier)',
      category: 'optional_free',
      tier: 'FREE_TIER',
      status: config.ai.configured ? 'CONFIGURED_UNVERIFIED' : 'DISABLED',
      quotaNote: 'No billing card required when staying strictly on Free Tier.',
      policyNote: config.ai.configured ? 'Server-side GEMINI_API_KEY detected.' : 'Local deterministic NAVI catalog assistant active; API disabled.',
    },
    {
      id: 'sentry',
      name: 'Sentry Error Tracking (Free Tier)',
      category: 'optional_free',
      tier: 'FREE_TIER',
      status: config.sentry.enabled && config.sentry.dsn ? 'CONFIGURED_UNVERIFIED' : 'DISABLED',
      quotaNote: 'Free tier event quota managed in Sentry dashboard.',
      policyNote: config.sentry.enabled ? 'PII-scrubbing error adapter configured.' : 'SENTRY_DSN not configured; adapter safely disabled.',
    },
    {
      id: 'payos',
      name: 'PayOS Payments (Commercial Gate)',
      category: 'commercial_locked',
      tier: 'LOCKED',
      status: config.payos.enabled && config.payos.configured ? 'CONFIGURED_UNVERIFIED' : 'DISABLED',
      quotaNote: 'Zero automatic charges; commercial activation requires owner approval.',
      policyNote: 'ENABLE_REAL_PAYMENTS remains false during zero-cost testing.',
    },
  ];

  const hasAlert = services.some((s) => s.status === 'ALERT' || Boolean(s.lastError));

  sendJson(res, 200, {
    ok: true,
    correlationId,
    version: getReleaseVersion(),
    environment: config.environment,
    zeroCostPolicy: {
      paidMapProvidersDisabled: true,
      autoBillingDisabled: true,
      googleMapsAllowed: false,
      mapboxAllowed: false,
    },
    overallStatus: hasAlert ? 'ATTENTION_REQUIRED' : 'HEALTHY_ZERO_COST',
    validationErrors: config.validationErrors,
    checkedAtIso: new Date().toISOString(),
    services,
  });
});
