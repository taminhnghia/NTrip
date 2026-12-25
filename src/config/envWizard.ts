/**
 * NTrip V6.1.0 — Environment Configuration Wizard Spec
 * Derived strictly from .env.example and src/config/serverEnv.ts.
 * NEVER includes, reads, or renders secret values.
 */

export interface EnvWizardEntry {
  name: string;
  scope: 'CLIENT' | 'SERVER';
  group: 'Core' | 'Supabase' | 'PayOS' | 'Email' | 'Security' | 'Monitoring' | 'Pilot' | 'Jobs' | 'Optional';
  requiredEnv: 'ALL' | 'STAGING+PRODUCTION' | 'PRODUCTION' | 'OPTIONAL';
  requiredForProduction: boolean;
  isSecret: boolean;
  dashboardUrl?: string;
  manualAction: string;
}

export const ENV_WIZARD_ENTRIES: readonly EnvWizardEntry[] = [
  { name: 'VITE_APP_MODE', scope: 'CLIENT', group: 'Core', requiredEnv: 'ALL', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://vercel.com/dashboard', manualAction: 'Set to PRODUCTION on prod deployment; STAGING on staging; PUBLIC_DEMO on demo.' },
  { name: 'VITE_DATA_MODE', scope: 'CLIENT', group: 'Core', requiredEnv: 'ALL', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://vercel.com/dashboard', manualAction: 'Set to live (must not be demo in PRODUCTION).' },
  { name: 'VITE_SITE_URL', scope: 'CLIENT', group: 'Core', requiredEnv: 'ALL', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://vercel.com/dashboard', manualAction: 'Set canonical HTTPS URL for SEO and hreflang.' },
  { name: 'NTRIP_ENV', scope: 'SERVER', group: 'Core', requiredEnv: 'ALL', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://vercel.com/dashboard', manualAction: 'Set authoritative server environment name.' },
  { name: 'ALLOWED_ORIGINS', scope: 'SERVER', group: 'Security', requiredEnv: 'STAGING+PRODUCTION', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://vercel.com/dashboard', manualAction: 'Comma-separated HTTPS origins allowed for CORS & PayOS redirects.' },
  { name: 'ALLOW_DEMO_DATA', scope: 'SERVER', group: 'Core', requiredEnv: 'PRODUCTION', requiredForProduction: true, isSecret: false, manualAction: 'Must be false in PRODUCTION.' },
  { name: 'ENABLE_REAL_DATABASE', scope: 'SERVER', group: 'Supabase', requiredEnv: 'STAGING+PRODUCTION', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://supabase.com/dashboard', manualAction: 'Enable only after migrations 0001, 0002, 0004, 0005, 0006, 0007 succeed.' },
  { name: 'SUPABASE_URL', scope: 'SERVER', group: 'Supabase', requiredEnv: 'STAGING+PRODUCTION', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://supabase.com/dashboard', manualAction: 'Independent NTrip Supabase project URL (never shared with NTrip Pro).' },
  { name: 'SUPABASE_ANON_KEY', scope: 'SERVER', group: 'Supabase', requiredEnv: 'STAGING+PRODUCTION', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://supabase.com/dashboard', manualAction: 'Copy from Supabase API settings for JWT verification.' },
  { name: 'SUPABASE_SERVICE_ROLE_KEY', scope: 'SERVER', group: 'Supabase', requiredEnv: 'STAGING+PRODUCTION', requiredForProduction: true, isSecret: true, dashboardUrl: 'https://supabase.com/dashboard', manualAction: 'Server-only key; never prefix with VITE_.' },
  { name: 'ENABLE_REAL_AUTH', scope: 'SERVER', group: 'Supabase', requiredEnv: 'STAGING+PRODUCTION', requiredForProduction: true, isSecret: false, dashboardUrl: 'https://supabase.com/dashboard', manualAction: 'Enables server-side Bearer JWT & RBAC checks.' },
  { name: 'VOUCHER_SIGNING_SECRET', scope: 'SERVER', group: 'Security', requiredEnv: 'STAGING+PRODUCTION', requiredForProduction: true, isSecret: true, manualAction: 'Generate with openssl rand -hex 32.' },
  { name: 'CRON_SECRET', scope: 'SERVER', group: 'Jobs', requiredEnv: 'STAGING+PRODUCTION', requiredForProduction: true, isSecret: true, manualAction: 'Server-only Bearer token protecting GET/POST /api/v6/jobs/run.' },
  { name: 'ENABLE_REAL_PAYMENTS', scope: 'SERVER', group: 'PayOS', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, dashboardUrl: 'https://my.payos.vn', manualAction: 'Keep false until PayOS sandbox webhook + replay + mismatch + retry tests pass.' },
  { name: 'PAYOS_CLIENT_ID', scope: 'SERVER', group: 'PayOS', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: true, dashboardUrl: 'https://my.payos.vn', manualAction: 'Copy from PayOS merchant dashboard (my.payos.vn).' },
  { name: 'PAYOS_API_KEY', scope: 'SERVER', group: 'PayOS', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: true, dashboardUrl: 'https://my.payos.vn', manualAction: 'Server-only API key from PayOS merchant channel.' },
  { name: 'PAYOS_CHECKSUM_KEY', scope: 'SERVER', group: 'PayOS', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: true, dashboardUrl: 'https://my.payos.vn', manualAction: 'HMAC-SHA256 signing & webhook verification secret.' },
  { name: 'ENABLE_REAL_EMAIL', scope: 'SERVER', group: 'Email', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, dashboardUrl: 'https://resend.com/domains', manualAction: 'Enable after Resend domain SPF/DKIM verification completes.' },
  { name: 'RESEND_API_KEY', scope: 'SERVER', group: 'Email', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: true, dashboardUrl: 'https://resend.com/api-keys', manualAction: 'Server-only Resend API key.' },
  { name: 'EMAIL_FROM', scope: 'SERVER', group: 'Email', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, dashboardUrl: 'https://resend.com/domains', manualAction: 'Verified sender address (e.g. no-reply@ntrip.vn).' },
  { name: 'SENTRY_DSN', scope: 'SERVER', group: 'Monitoring', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: true, dashboardUrl: 'https://sentry.io', manualAction: 'Optional server-side PII-scrubbed monitoring DSN.' },
  { name: 'ENABLE_PILOT_MODE', scope: 'SERVER', group: 'Pilot', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, manualAction: 'Emergency pilot kill-switch; always forced false in PUBLIC_DEMO.' },
  { name: 'PILOT_APPROVED_PROVIDER_IDS', scope: 'SERVER', group: 'Pilot', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, manualAction: 'Comma-separated allowlisted partner IDs.' },
  { name: 'PILOT_MAX_SINGLE_ORDER_VND', scope: 'SERVER', group: 'Pilot', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, manualAction: 'Default 15000000 VND single-order cap.' },
  { name: 'PILOT_MAX_DAILY_VOLUME_VND', scope: 'SERVER', group: 'Pilot', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, manualAction: 'Default 100000000 VND daily volume cap.' },
  { name: 'PILOT_PROMO_BUDGET_CAP_VND', scope: 'SERVER', group: 'Pilot', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, manualAction: 'Default 20000000 VND promo cap.' },
  { name: 'ENABLE_NTRIP_PRO_SYNC', scope: 'SERVER', group: 'Optional', requiredEnv: 'OPTIONAL', requiredForProduction: false, isSecret: false, manualAction: 'Optional HMAC sync; leave false for standalone NTrip.' },
];
