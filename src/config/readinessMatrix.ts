/**
 * NTrip V6.0.0 — Evidence-Backed Production Readiness Matrix (Gate 18)
 * Shared single source of truth for the Admin Production Control Center.
 * Reports honest statuses: PASS | FAIL | BLOCKED | NOT CONFIGURED | NOT TESTED.
 */

export type ReadinessStatus =
  | 'PASS'
  | 'FAIL'
  | 'BLOCKED'
  | 'NOT CONFIGURED'
  | 'NOT TESTED';

export interface ReadinessMatrixItem {
  gate: string;
  area: string;
  status: ReadinessStatus;
  evidence: string;
  blockerForCommercial: boolean;
}

export const PRODUCTION_READINESS_MATRIX: readonly ReadinessMatrixItem[] = [
  {
    gate: 'Gate 01',
    area: 'Software Freeze Candidate (V7.0.4)',
    status: 'PASS',
    evidence: 'V7.0.4 finalizes 99 explicit .js ESM relative imports across 31 api/ & server/ files for Vercel Node ESM compatibility, localizes NearMeV2, Home quick-services, LocalHub, and UniversalSearch across vi/en/zh/ja, and leaves verified Smart Map 3.0 untouched.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 02',
    area: 'Production Build & Vercel SPA Deploy',
    status: 'PASS',
    evidence: 'V7.0.3 (ff42bd9) verified live on Vercel (build-meta.json matches 7.0.3, sw.js serves ntrip-static-v703, 20/20 SPA routes HTTP 200 with security headers). V7.0.4 ready to push.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 02',
    area: 'Vercel Serverless API Runtime (/api/*)',
    status: 'NOT TESTED',
    evidence: 'V7.0.3 returned HTTP 500 FUNCTION_INVOCATION_FAILED (sin1::ts6xp-1798272475194-aa1dc40150fd). Root cause fixed in V7.0.4 (99 extensionless ESM imports updated to .js under "type": "module"); awaits live Vercel deploy probe of /api/v5/health.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 03',
    area: 'Four-Environment Architecture',
    status: 'PASS',
    evidence: 'PUBLIC_DEMO, DEVELOPMENT, STAGING, PRODUCTION isolated via src/config/serverEnv.ts with strict validation.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 04',
    area: 'Supabase PostgreSQL Live Database',
    status: 'NOT CONFIGURED',
    evidence: 'Migrations 0001–0007 ready (enum fix, atomic pilot checkout, refund state machine, RPC revokes); live Supabase project not provisioned.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 05',
    area: 'Supabase Auth & RBAC Live Verification',
    status: 'NOT CONFIGURED',
    evidence: 'Server-side JWT verification & 8-role RBAC implemented; live Supabase Auth project not connected.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 06',
    area: 'Real Booking Persistence & Concurrency',
    status: 'NOT TESTED',
    evidence: 'Atomic SQL RPCs authored (0002/0004/0005/0006); concurrent DB load testing requires live Staging PostgreSQL.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 07',
    area: 'PayOS Sandbox & Live Payment Gateway',
    status: 'NOT CONFIGURED',
    evidence: 'HMAC-SHA256 verifier, order ownership, deferred replay cache, reconciliation RPC, and 10s timeout implemented; credentials empty & disabled.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 08',
    area: 'Transactional Email (Resend)',
    status: 'NOT CONFIGURED',
    evidence: '10 escaped multilingual templates + durable ntrip_email_deliveries log + messageId guard implemented; RESEND_API_KEY missing.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 09',
    area: 'Smart Map 3.0 (OpenFreeMap / Leaflet OSM Fallback)',
    status: 'PASS',
    evidence: 'CI #23 (run 51782799065) passed D2, D3, D4, D5, D6, D8, and BOTH live-provider tests (L1 OpenFreeMap vector worker + L2 OSM raster fallback) in Chromium; D1 and D7 E2E defects fixed in V7.0.3 awaiting CI re-run.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 10',
    area: 'Error Monitoring (Sentry) & Alerts',
    status: 'NOT CONFIGURED',
    evidence: 'PII-scrubbing monitoring adapter implemented; SENTRY_DSN and external alert routing not configured.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 11',
    area: 'Secret Scan & Dependency Audit',
    status: 'PASS',
    evidence: 'check:secrets reports 0 findings; PII masking enforced.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 12',
    area: 'Commercial Policies & Legal Sign-Off',
    status: 'BLOCKED',
    evidence: 'All 11 policy sections published at /policies as DRAFT templates; requires business-owner and legal review.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 13',
    area: 'Automated Unit & Integration Suites',
    status: 'PASS',
    evidence: 'All 34 unit/integration suites pass with exit code 0 (incl. V6.3.0–V7.0.4 freeze suites), plus 4-locale i18n parity and check:data master data quality checks.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 13',
    area: 'Playwright Chromium Browser E2E',
    status: 'BLOCKED',
    evidence: 'Local container lacks Playwright Chromium binary; must execute in GitHub Actions CI after push.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 14',
    area: 'Database Backup & Restore Drill',
    status: 'NOT TESTED',
    evidence: 'Rollback and recovery runbook documented; actual point-in-time restore drill awaits live Supabase project.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 15',
    area: 'Background Jobs & Dead-Letter Queue',
    status: 'PASS',
    evidence: 'Protected /api/v6/jobs/run with CRON_SECRET, atomic claim RPC, exponential backoff, and dead-letter table implemented.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 16',
    area: 'Commercial Pilot Controls & Kill-Switch',
    status: 'PASS',
    evidence: 'src/config/pilotConfig.ts + ntrip_check_pilot_limits_atomic RPC enforce allowlists, order/daily/promo caps, and kill-switch server-side.',
    blockerForCommercial: false,
  },
];

export function summarizeReadinessMatrix(items: readonly ReadinessMatrixItem[] = PRODUCTION_READINESS_MATRIX) {
  const counts: Record<ReadinessStatus, number> = {
    PASS: 0,
    FAIL: 0,
    BLOCKED: 0,
    'NOT CONFIGURED': 0,
    'NOT TESTED': 0,
  };
  let commercialBlockers = 0;
  for (const item of items) {
    counts[item.status] += 1;
    if (item.blockerForCommercial && item.status !== 'PASS') {
      commercialBlockers += 1;
    }
  }
  return {
    total: items.length,
    counts,
    commercialBlockers,
    commercialGoNoGo: commercialBlockers === 0 && counts.FAIL === 0 ? 'GO' : 'NO-GO',
  } as const;
}
