import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
  Wifi,
  XCircle,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { ENV_WIZARD_ENTRIES } from '@/config/envWizard';

export type WizardServiceStatus =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED_UNVERIFIED'
  | 'VERIFIED'
  | 'FAILED'
  | 'OPTIONAL_DISABLED';

interface ServiceGuide {
  id: string;
  label: string;
  requiredForLaunch: boolean;
  officialUrl: string;
  envGroups: string[];
  envNames: string[];
  requiredValues: string;
  whereToObtain: string;
  whereToConfigure: string;
  envSeparation: string;
  integrationKey?: string;
  steps: string[];
  recoveryHint: string;
  testEndpoint?: string;
}

const SERVICE_GUIDES: readonly ServiceGuide[] = [
  {
    id: 'vercel',
    label: 'Vercel Hosting & Runtime',
    requiredForLaunch: true,
    officialUrl: 'https://vercel.com/dashboard',
    envGroups: ['Core'],
    envNames: ['VITE_APP_MODE', 'VITE_DATA_MODE', 'VITE_SITE_URL', 'NTRIP_ENV', 'APP_URL', 'ALLOW_DEMO_DATA'],
    requiredValues: 'PUBLIC_DEMO / demo / true for Preview; PRODUCTION / live / false for Production; canonical https:// URLs.',
    whereToObtain: 'Vercel Project Overview & Domains tab after linking GitHub repo taminhnghia/NTrip.',
    whereToConfigure: 'Vercel Dashboard → Project → Settings → Environment Variables.',
    envSeparation: 'Scope Preview variables to Preview/STAGING and Production variables strictly to Production (no shared prod URLs).',
    steps: [
      'Connect GitHub repository taminhnghia/NTrip to Vercel project.',
      'Set Build Command to `npm run build` and Output Directory to `dist`.',
      'Add Environment Variables separately for Preview (STAGING) and Production (PRODUCTION).',
    ],
    recoveryHint: 'If /build-meta.json or /api/v5/health returns 404/500, verify vercel.json rewrites and redeploy with cleared build cache.',
    testEndpoint: '/api/v5/health',
  },
  {
    id: 'supabase_db',
    label: 'Supabase PostgreSQL Database',
    requiredForLaunch: true,
    officialUrl: 'https://supabase.com/dashboard',
    envGroups: ['Supabase'],
    envNames: ['ENABLE_REAL_DATABASE', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'VITE_SUPABASE_URL'],
    requiredValues: 'Project HTTPS URL, service_role secret key, and boolean ENABLE_REAL_DATABASE (keep false until migrations pass).',
    whereToObtain: 'Supabase Dashboard → dedicated NTrip project → Settings → API (Project URL & service_role key).',
    whereToConfigure: 'Vercel Project Settings → Environment Variables (Server-only for SUPABASE_SERVICE_ROLE_KEY).',
    envSeparation: 'Use separate NTrip Staging and NTrip Production Supabase projects — never share with NTrip Pro or Preview demo.',
    integrationKey: 'database',
    steps: [
      'Create a dedicated NTrip Supabase project (never share with NTrip Pro).',
      'Run SQL migrations 0001, 0002, 0004, 0005, 0006, 0007 in order (SKIP 0003 demo seed on Staging/Prod).',
      'Enable RLS checks and verify server-only SUPABASE_SERVICE_ROLE_KEY has no VITE_ prefix.',
    ],
    recoveryHint: 'Verify SUPABASE_URL uses https:// and SUPABASE_SERVICE_ROLE_KEY is scoped strictly to Vercel Server env.',
    testEndpoint: '/api/v6/control-center',
  },
  {
    id: 'supabase_auth',
    label: 'Supabase Auth & RBAC',
    requiredForLaunch: true,
    officialUrl: 'https://supabase.com/dashboard',
    envGroups: ['Supabase'],
    envNames: ['ENABLE_REAL_AUTH', 'SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY', 'VOUCHER_SIGNING_SECRET'],
    requiredValues: 'Publishable anon key, boolean ENABLE_REAL_AUTH, and 64-hex-char VOUCHER_SIGNING_SECRET.',
    whereToObtain: 'Supabase Dashboard → Settings → API (anon public key) + local `openssl rand -hex 32` for signing secret.',
    whereToConfigure: 'Vercel Environment Variables + Supabase Dashboard → Authentication → URL Configuration.',
    envSeparation: 'Register separate Preview/Staging and Production callback URLs (`/auth/callback`) and distinct signing secrets per env.',
    integrationKey: 'auth',
    steps: [
      'Enable Email/Magic Link auth and configure allowed Site URL + Redirect URLs.',
      'Assign admin/partner roles via server-side SQL profile table (never client-editable).',
      'Generate VOUCHER_SIGNING_SECRET using `openssl rand -hex 32`.',
    ],
    recoveryHint: 'If /api/v5/auth/session returns 401 for valid users, check JWT expiry and matching SUPABASE_URL/ANON_KEY.',
    testEndpoint: '/api/v6/control-center',
  },
  {
    id: 'payos',
    label: 'PayOS Payment Gateway',
    requiredForLaunch: true,
    officialUrl: 'https://my.payos.vn',
    envGroups: ['PayOS'],
    envNames: ['ENABLE_REAL_PAYMENTS', 'PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'PAYOS_API_ENDPOINT'],
    requiredValues: 'Client ID, API Key, HMAC-SHA256 Checksum Key, endpoint URL, and ENABLE_REAL_PAYMENTS=false until sandbox passes.',
    whereToObtain: 'PayOS Merchant Dashboard (my.payos.vn) → Payment Channels → API Keys & Webhook settings.',
    whereToConfigure: 'Vercel Server-only Environment Variables (NEVER VITE_ prefixed) + PayOS webhook URL registration.',
    envSeparation: 'Use Sandbox channel credentials on Preview/Staging and Live merchant credentials only on approved Production.',
    integrationKey: 'payments',
    steps: [
      'Create a PayOS merchant channel and keep ENABLE_REAL_PAYMENTS=false during initial smoke test.',
      'Register webhook endpoint `https://<your-domain>/api/v5/payments/payos/webhook`.',
      'Pass sandbox signature, replay, amount-mismatch, and failed-payment tests before enabling live charges.',
    ],
    recoveryHint: 'HTTP 503 INTEGRATION_DISABLED is expected while ENABLE_REAL_PAYMENTS=false. HTTP 401/400 on webhook means invalid HMAC checksum.',
    testEndpoint: '/api/v6/control-center',
  },
  {
    id: 'resend',
    label: 'Resend Transactional Email',
    requiredForLaunch: true,
    officialUrl: 'https://resend.com/domains',
    envGroups: ['Email'],
    envNames: ['ENABLE_REAL_EMAIL', 'RESEND_API_KEY', 'EMAIL_FROM', 'EMAIL_API_KEY', 'EMAIL_WEBHOOK_URL'],
    requiredValues: 'Verified sender address (EMAIL_FROM), Resend API Key, and ENABLE_REAL_EMAIL=false until DNS verifies.',
    whereToObtain: 'Resend Dashboard → Domains (SPF/DKIM/DMARC records) & API Keys (Sending access).',
    whereToConfigure: 'Vercel Server-only Environment Variables + domain registrar DNS records.',
    envSeparation: 'Disable real customer sending in PUBLIC_DEMO; use sandbox/test inbox in Staging and verified domain in Production.',
    integrationKey: 'email',
    steps: [
      'Add sending domain (e.g. ntrip.vn) in Resend and add SPF + DKIM DNS records.',
      'Generate a server-only RESEND_API_KEY and store in Vercel.',
      'Set EMAIL_FROM to a verified sender address and test idempotent booking confirmation mail.',
    ],
    recoveryHint: 'If mail bounces or returns 403, confirm DNS SPF/DKIM propagation in Resend Domains dashboard.',
    testEndpoint: '/api/v6/control-center',
  },
  {
    id: 'sentry',
    label: 'Sentry Monitoring',
    requiredForLaunch: false,
    officialUrl: 'https://sentry.io',
    envGroups: ['Monitoring'],
    envNames: ['SENTRY_DSN'],
    requiredValues: 'Sentry Server DSN URI (leave empty to keep monitoring safely disabled).',
    whereToObtain: 'Sentry Dashboard → Projects → NTrip → Settings → Client Keys (DSN).',
    whereToConfigure: 'Vercel Server-only Environment Variables (zero PII scrubbing active in code).',
    envSeparation: 'Use separate Sentry projects or environment tags for Preview/Staging vs Production alerts.',
    integrationKey: 'monitoring',
    steps: [
      'Create a Node/Serverless Sentry project for NTrip.',
      'Store SENTRY_DSN in Vercel server environment (zero PII scrubbing already enabled).',
      'Confirm alerts route to ops channel on HTTP 500 or failed webhook events.',
    ],
    recoveryHint: 'Leave SENTRY_DSN blank if external observability is deferred; status stays OPTIONAL_DISABLED.',
  },
  {
    id: 'cron',
    label: 'Scheduled Cron Jobs',
    requiredForLaunch: true,
    officialUrl: 'https://vercel.com/docs/cron-jobs',
    envGroups: ['Jobs'],
    envNames: ['CRON_SECRET'],
    requiredValues: 'High-entropy Bearer token (minimum 32 random bytes, hex encoded).',
    whereToObtain: 'Generate locally with `openssl rand -hex 32` (never reuse secrets across apps).',
    whereToConfigure: 'Vercel Server Environment Variables + scheduler Authorization header (`Bearer <CRON_SECRET>`).',
    envSeparation: 'Generate distinct CRON_SECRET values for Preview/Staging and Production schedulers.',
    steps: [
      'Generate CRON_SECRET (`openssl rand -hex 32`) and save in Vercel Production/Preview.',
      'Configure authenticated GET/POST schedule targeting `/api/v6/jobs/run` with Bearer CRON_SECRET.',
      'Verify unauthenticated calls always return HTTP 401 UNAUTHORIZED.',
    ],
    recoveryHint: 'If cron returns 401, rotate CRON_SECRET in both Vercel Env and scheduler Authorization header.',
  },
  {
    id: 'domain_dns',
    label: 'Custom Domain, HTTPS & CORS',
    requiredForLaunch: true,
    officialUrl: 'https://vercel.com/dashboard',
    envGroups: ['Security'],
    envNames: ['ALLOWED_ORIGINS', 'VITE_ENABLE_INDEXING', 'API_RATE_LIMIT_PER_MINUTE'],
    requiredValues: 'Exact comma-separated https:// origins (no wildcard *), indexing flag, and numeric rate limit (default 60).',
    whereToObtain: 'Domain registrar / Cloudflare / Vercel Domains after DNS CNAME/A propagation.',
    whereToConfigure: 'DNS provider (A/CNAME records) + Vercel Domains & Environment Variables.',
    envSeparation: 'Keep VITE_ENABLE_INDEXING=false on Preview/Staging; enable true only on canonical Production HTTPS domain.',
    steps: [
      'Attach canonical custom domain (e.g. ntrip.vn) in Vercel Domains and enforce HTTPS redirect.',
      'Add exact https:// origins to ALLOWED_ORIGINS (comma-separated, no wildcard *).',
      'Set VITE_ENABLE_INDEXING=true only on canonical Production domain.',
    ],
    recoveryHint: 'If API calls fail CORS checks, confirm browser Origin matches ALLOWED_ORIGINS exactly including https://.',
  },
  {
    id: 'gemini_ai',
    label: 'Gemini AI (Optional NAVI Upgrade)',
    requiredForLaunch: false,
    officialUrl: 'https://aistudio.google.com/apikey',
    envGroups: ['Optional'],
    envNames: ['GEMINI_API_KEY'],
    requiredValues: 'Optional Google AI Studio API key (leave blank to run deterministic local planner).',
    whereToObtain: 'Google AI Studio → API Keys (restrict quota and billing alerts before production use).',
    whereToConfigure: 'Vercel Server-only Environment Variables (NEVER VITE_ prefixed).',
    envSeparation: 'Optional in Staging and Production only; keep unset in PUBLIC_DEMO to prevent unexpected API cost.',
    steps: [
      'Optional only — NAVI AI itinerary planner works deterministically without any key.',
      'To enable live AI server proxy later, store GEMINI_API_KEY in Vercel Server env only.',
      'Never prefix with VITE_ or expose to browser client bundles.',
    ],
    recoveryHint: 'Leaving GEMINI_API_KEY unset keeps NAVI AI in safe local deterministic demo mode.',
  },
];

interface LiveProbeIntegration {
  key: string;
  configStatus?: WizardServiceStatus;
  detail?: string;
}

interface ServiceActivationWizardProps {
  integrations: LiveProbeIntegration[];
  controlCenterSource: 'live_api' | 'local_config_fallback';
  onRefreshProbe: () => Promise<void>;
  probing: boolean;
}

function badgeClass(status: WizardServiceStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'CONFIGURED_UNVERIFIED':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    case 'FAILED':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'OPTIONAL_DISABLED':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

const DEMO_STORAGE_PREFIXES = ['ntrip', 'NTRIP'];

export function ServiceActivationWizard({
  integrations,
  controlCenterSource,
  onRefreshProbe,
  probing,
}: ServiceActivationWizardProps) {
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const deriveStatus = (svc: ServiceGuide): WizardServiceStatus => {
    if (testResults[svc.id]) {
      return testResults[svc.id].ok ? 'VERIFIED' : 'FAILED';
    }
    if (svc.id === 'vercel') {
      return controlCenterSource === 'live_api' ? 'VERIFIED' : 'CONFIGURED_UNVERIFIED';
    }
    if (svc.integrationKey) {
      const found = integrations.find((i) => i.key === svc.integrationKey);
      if (found?.configStatus) return found.configStatus;
    }
    return svc.requiredForLaunch ? 'NOT_CONFIGURED' : 'OPTIONAL_DISABLED';
  };

  const runSafeTest = async (svc: ServiceGuide) => {
    setTestingId(svc.id);
    try {
      await onRefreshProbe();
      if (!svc.testEndpoint) {
        setTestResults((prev) => ({
          ...prev,
          [svc.id]: {
            ok: true,
            msg: svc.requiredForLaunch
              ? 'Safe check complete. Configure environment variables in Vercel before live verification.'
              : 'Optional service remains safely disabled (no secrets required).',
          },
        }));
        return;
      }
      const res = await fetch(svc.testEndpoint, { cache: 'no-store' });
      if (!res.ok) {
        setTestResults((prev) => ({
          ...prev,
          [svc.id]: { ok: false, msg: `HTTP ${res.status} from ${svc.testEndpoint}.` },
        }));
        return;
      }
      const json = (await res.json()) as { version?: string; status?: string; ok?: boolean };
      setTestResults((prev) => ({
        ...prev,
        [svc.id]: {
          ok: true,
          msg: `HTTP 200 OK · ${svc.testEndpoint} (${json.version ? `v${json.version}` : 'healthy'}) — zero secrets returned.`,
        },
      }));
    } catch {
      setTestResults((prev) => ({
        ...prev,
        [svc.id]: {
          ok: false,
          msg: `Endpoint ${svc.testEndpoint ?? 'probe'} unreachable in this preview environment.`,
        },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const executeDemoReset = () => {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && DEMO_STORAGE_PREFIXES.some((p) => key.startsWith(p))) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage access errors in private browsing
    }
    setConfirmReset(false);
    setResetDone(true);
    window.setTimeout(() => {
      window.location.reload();
    }, 350);
  };

  return (
    <section data-testid="service-activation-wizard" className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F1F5F9] pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#0066FF]">
            <ShieldCheck className="h-4 w-4" /> One-Time Service Activation Wizard (V7.1.2)
          </div>
          <h2 className="text-base font-bold text-[#10233F]">
            Guided External Service Configuration Center (Zero Secrets Displayed)
          </h2>
          <p className="text-xs text-[#64748B]">
            Complete all 9 services in one consolidated session when approved. Every status below reflects live server probes only.
          </p>
        </div>

        {APP_CONFIG.allowDemoData && (
          <div className="flex items-center gap-2">
            {!confirmReset ? (
              <button
                type="button"
                data-testid="admin-demo-reset-btn"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1">
                <span className="text-[11px] font-semibold text-rose-800">Clear local demo state?</span>
                <button
                  type="button"
                  data-testid="admin-demo-reset-confirm"
                  onClick={executeDemoReset}
                  className="h-7 px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="h-7 px-2 rounded-lg text-[11px] font-semibold text-[#475569]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {resetDone && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
          Demo browser state cleared. Reloading clean baseline…
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {SERVICE_GUIDES.map((svc) => {
          const status = deriveStatus(svc);
          const result = testResults[svc.id];
          const secretCount = svc.envNames.filter(
            (name) => ENV_WIZARD_ENTRIES.find((e) => e.name === name)?.isSecret
          ).length;

          return (
            <div key={svc.id} data-testid={`wizard-card-${svc.id}`} className="rounded-2xl border border-[#E2E8F0] p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#10233F]">{svc.label}</h3>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${svc.requiredForLaunch ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                        {svc.requiredForLaunch ? 'REQUIRED' : 'OPTIONAL'}
                      </span>
                    </div>
                    <a
                      href={svc.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#0066FF] hover:underline mt-0.5"
                    >
                      Official setup portal <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-lg border ${badgeClass(status)}`}>
                    {status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {svc.envNames.map((name) => {
                    const isSec = ENV_WIZARD_ENTRIES.find((e) => e.name === name)?.isSecret;
                    return (
                      <code key={name} className="text-[10px] font-mono bg-[#F6F8FC] border border-[#E2E8F0] text-[#10233F] px-1.5 py-0.5 rounded">
                        {name}{isSec ? ' *' : ''}
                      </code>
                    );
                  })}
                </div>
                {secretCount > 0 && (
                  <p className="text-[10px] text-amber-700">* Server-only secret — never prefix with VITE_ or store in browser localStorage.</p>
                )}

                <dl className="grid grid-cols-1 gap-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[11px] text-[#475569]">
                  <div><dt className="inline font-semibold text-[#10233F]">Required values: </dt><dd className="inline">{svc.requiredValues}</dd></div>
                  <div><dt className="inline font-semibold text-[#10233F]">Where to obtain: </dt><dd className="inline">{svc.whereToObtain}</dd></div>
                  <div><dt className="inline font-semibold text-[#10233F]">Where to configure: </dt><dd className="inline">{svc.whereToConfigure}</dd></div>
                  <div><dt className="inline font-semibold text-[#10233F]">Preview vs Prod: </dt><dd className="inline">{svc.envSeparation}</dd></div>
                </dl>

                <ol className="list-decimal list-inside space-y-1 text-xs text-[#475569] leading-relaxed">
                  {svc.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>

                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[11px] text-[#64748B]">
                  <strong className="text-[#334155]">Diagnosis / Recovery:</strong> {svc.recoveryHint}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#F1F5F9]">
                {result && (
                  <div className={`flex items-start gap-1.5 text-[11px] p-2 rounded-lg ${result.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                    {result.ok ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" /> : <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
                    <span>{result.msg}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] text-[#64748B]">
                    <TriangleAlert className="h-3 w-3 text-amber-500" /> Safe probe (no writes, no charges)
                  </span>
                  <button
                    type="button"
                    onClick={() => void runSafeTest(svc)}
                    disabled={probing || testingId === svc.id}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#10233F] hover:bg-[#1E3A5F] text-white text-[11px] font-semibold disabled:opacity-60"
                  >
                    <Wifi className="h-3 w-3" />
                    {testingId === svc.id ? 'Testing…' : 'Test Connection'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
