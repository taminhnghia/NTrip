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
    area: 'Codebase Audit & API Hardening',
    status: 'PASS',
    evidence: 'PayOS create auth/origin/DB amount, webhook non-00 guard, cancel ID/prod fail-closed, 10s outbound timeout verified.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 02',
    area: 'Production Build & Vercel Config',
    status: 'PASS',
    evidence: 'Vite build + TypeScript strict check pass locally; vercel.json headers and SPA rewrites validated.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 02',
    area: 'Remote V6.0.0 Push & Vercel Deploy',
    status: 'BLOCKED',
    evidence: 'No .git remote or Vercel CLI token in this container; live Vercel site remains on baseline V5.3.2 (ca3f4cc).',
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
    evidence: 'Migrations 0001–0005 ready; SUPABASE_URL / ANON / SERVICE_ROLE keys not provisioned in environment.',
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
    evidence: 'Atomic SQL RPCs authored (0002/0004/0005); concurrent DB load testing requires live Staging PostgreSQL.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 07',
    area: 'PayOS Sandbox & Live Payment Gateway',
    status: 'NOT CONFIGURED',
    evidence: 'HMAC-SHA256 verifier, timing-safe compare, and DB-authoritative webhook hardened; credentials empty & disabled.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 08',
    area: 'Transactional Email (Resend)',
    status: 'NOT CONFIGURED',
    evidence: '10 escaped multilingual templates implemented; RESEND_API_KEY not configured, fallback logger active.',
    blockerForCommercial: true,
  },
  {
    gate: 'Gate 09',
    area: 'Geo / Maps Provider',
    status: 'PASS',
    evidence: 'Offline Haversine + clustering fallback works with zero paid keys; optional Google Maps server key unconfigured.',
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
    evidence: 'check:secrets reports 0 findings; npm audit reports 0 known vulnerabilities; PII masking enforced.',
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
    evidence: 'All 23 unit/integration suites pass with exit code 0, plus 4-locale i18n parity check.',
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
    area: 'Partner Onboarding & Manual Ops Workflow',
    status: 'PASS',
    evidence: 'Support Center (/support), Admin BI, CSV export sanitization, and manual payout guard implemented.',
    blockerForCommercial: false,
  },
  {
    gate: 'Gate 16',
    area: 'Commercial Pilot Controls & Kill-Switch',
    status: 'PASS',
    evidence: 'src/config/pilotConfig.ts enforces provider/category/destination allowlists, order/daily/promo caps, and kill-switch.',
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
