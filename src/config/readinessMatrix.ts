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
    area: 'Software Complete & Map CI Gate (V7.0.2)',
    status: 'PASS',
    evidence: 'SMP101–110 completed: isolated vector/raster attempt generation tokens & timers, absolute worker URL, honest non-faked tile counts, separated basemap/rendered/markers readiness, zero-false-positive E2E map tests, dedicated browser_map CI release gate, and verified V7.0.1 live Vercel worker MIME & SW headers.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 02',
    area: 'Production Build & Vercel Config',
    status: 'PASS',
    evidence: 'Clean npm ci --dry-run, Vite build (emitting MapLibre worker asset), strict TypeScript check, check:secrets, check:version, check:data, and vercel.json .mjs MIME/rewrite rules pass locally; live V7.0.1 worker asset returned HTTP 200 application/javascript.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 02',
    area: 'Remote V7.0.2 Push & Vercel Deploy',
    status: 'BLOCKED',
    evidence: 'No .git remote or Vercel CLI token in this container; live Vercel currently serves V7.0.1 (94a774e). Push V7.0.2 to update production alias.',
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
    status: 'NOT TESTED',
    evidence: 'Live OpenFreeMap style (HTTP 200), OSM tile (HTTP 200), and Vercel worker .mjs (HTTP 200 JS MIME) verified via HTTP probe; live Chromium browser rendering & screenshots remain NOT TESTED in this headless container (configured in browser_map CI job).',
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
    evidence: 'All 32 unit/integration suites pass with exit code 0 (incl. V6.3.0, V6.4.0, V6.5.0, V7.0.0, V7.0.1, and V7.0.2 SMP101–110 suites), plus 4-locale i18n parity and check:data master data quality checks.',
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
