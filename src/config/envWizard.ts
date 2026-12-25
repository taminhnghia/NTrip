/**
 * NTrip V6.0.1 — Environment Configuration Wizard Spec
 * Derived strictly from .env.example and src/config/serverEnv.ts.
 * NEVER includes, reads, or renders secret values.
 */

export interface EnvWizardEntry {
  name: string;
  scope: 'CLIENT' | 'SERVER';
  group: 'Core' | 'Supabase' | 'PayOS' | 'Email' | 'Security' | 'Monitoring' | 'Pilot' | 'Jobs' | 'Optional';
  requiredForProduction: boolean;
  isSecret: boolean;
  manualAction: string;
}

export const ENV_WIZARD_ENTRIES: readonly EnvWizardEntry[] = [
  { name: 'VITE_APP_MODE', scope: 'CLIENT', group: 'Core', requiredForProduction: true, isSecret: false, manualAction: 'Set to PRODUCTION on prod deployment; PUBLIC_DEMO on demo.' },
  { name: 'VITE_DATA_MODE', scope: 'CLIENT', group: 'Core', requiredForProduction: true, isSecret: false, manualAction: 'Set to live (must not be demo in PRODUCTION).' },
  { name: 'VITE_SITE_URL', scope: 'CLIENT', group: 'Core', requiredForProduction: true, isSecret: false, manualAction: 'Set canonical HTTPS URL for SEO and hreflang.' },
  { name: 'NTRIP_ENV', scope: 'SERVER', group: 'Core', requiredForProduction: true, isSecret: false, manualAction: 'Set authoritative server environment name.' },
  { name: 'ALLOWED_ORIGINS', scope: 'SERVER', group: 'Security', requiredForProduction: true, isSecret: false, manualAction: 'Comma-separated HTTPS origins allowed for CORS & PayOS redirects.' },
  { name: 'ALLOW_DEMO_DATA', scope: 'SERVER', group: 'Core', requiredForProduction: true, isSecret: false, manualAction: 'Must be false in PRODUCTION.' },
  { name: 'ENABLE_REAL_DATABASE', scope: 'SERVER', group: 'Supabase', requiredForProduction: true, isSecret: false, manualAction: 'Enable only after migrations 0001, 0002, 0004, 0005, 0006 succeed.' },
  { name: 'SUPABASE_URL', scope: 'SERVER', group: 'Supabase', requiredForProduction: true, isSecret: false, manualAction: 'Independent NTrip Supabase project URL (not shared with NTrip Pro).' },
  { name: 'SUPABASE_ANON_KEY', scope: 'SERVER', group: 'Supabase', requiredForProduction: true, isSecret: false, manualAction: 'Copy from Supabase API settings for JWT verification.' },
  { name: 'SUPABASE_SERVICE_ROLE_KEY', scope: 'SERVER', group: 'Supabase', requiredForProduction: true, isSecret: true, manualAction: 'Server-only key; never prefix with VITE_.' },
  { name: 'ENABLE_REAL_AUTH', scope: 'SERVER', group: 'Supabase', requiredForProduction: true, isSecret: false, manualAction: 'Enables server-side Bearer JWT & RBAC checks.' },
  { name: 'VOUCHER_SIGNING_SECRET', scope: 'SERVER', group: 'Security', requiredForProduction: true, isSecret: true, manualAction: 'Generate with openssl rand -hex 32.' },
  { name: 'CRON_SECRET', scope: 'SERVER', group: 'Jobs', requiredForProduction: true, isSecret: true, manualAction: 'Server-only Bearer token protecting POST /api/v6/jobs/run.' },
  { name: 'ENABLE_REAL_PAYMENTS', scope: 'SERVER', group: 'PayOS', requiredForProduction: false, isSecret: false, manualAction: 'Keep false until PayOS sandbox webhook + replay + mismatch tests pass.' },
  { name: 'PAYOS_CLIENT_ID', scope: 'SERVER', group: 'PayOS', requiredForProduction: false, isSecret: true, manualAction: 'Copy from PayOS merchant dashboard (my.payos.vn).' },
  { name: 'PAYOS_API_KEY', scope: 'SERVER', group: 'PayOS', requiredForProduction: false, isSecret: true, manualAction: 'Server-only API key from PayOS merchant channel.' },
  { name: 'PAYOS_CHECKSUM_KEY', scope: 'SERVER', group: 'PayOS', requiredForProduction: false, isSecret: true, manualAction: 'HMAC-SHA256 signing & webhook verification secret.' },
  { name: 'ENABLE_REAL_EMAIL', scope: 'SERVER', group: 'Email', requiredForProduction: false, isSecret: false, manualAction: 'Enable after Resend domain SPF/DKIM verification completes.' },
  { name: 'RESEND_API_KEY', scope: 'SERVER', group: 'Email', requiredForProduction: false, isSecret: true, manualAction: 'Server-only Resend API key.' },
  { name: 'EMAIL_FROM', scope: 'SERVER', group: 'Email', requiredForProduction: false, isSecret: false, manualAction: 'Verified sender address (e.g. no-reply@ntrip.vn).' },
  { name: 'SENTRY_DSN', scope: 'SERVER', group: 'Monitoring', requiredForProduction: false, isSecret: true, manualAction: 'Optional server-side PII-scrubbed monitoring DSN.' },
  { name: 'ENABLE_PILOT_MODE', scope: 'SERVER', group: 'Pilot', requiredForProduction: false, isSecret: false, manualAction: 'Emergency pilot kill-switch; always forced false in PUBLIC_DEMO.' },
  { name: 'PILOT_APPROVED_PROVIDER_IDS', scope: 'SERVER', group: 'Pilot', requiredForProduction: false, isSecret: false, manualAction: 'Comma-separated allowlisted partner IDs.' },
  { name: 'PILOT_MAX_SINGLE_ORDER_VND', scope: 'SERVER', group: 'Pilot', requiredForProduction: false, isSecret: false, manualAction: 'Default 15000000 VND single-order cap.' },
  { name: 'PILOT_MAX_DAILY_VOLUME_VND', scope: 'SERVER', group: 'Pilot', requiredForProduction: false, isSecret: false, manualAction: 'Default 100000000 VND daily volume cap.' },
  { name: 'PILOT_PROMO_BUDGET_CAP_VND', scope: 'SERVER', group: 'Pilot', requiredForProduction: false, isSecret: false, manualAction: 'Default 20000000 VND promo cap.' },
  { name: 'ENABLE_NTRIP_PRO_SYNC', scope: 'SERVER', group: 'Optional', requiredForProduction: false, isSecret: false, manualAction: 'Optional HMAC sync; leave false for standalone NTrip.' },
];
