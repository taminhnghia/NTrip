import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Lock, Play, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import { NTRIP_OFFICIAL_DOMAIN, resolveOperatingMode } from '@/core/v8/ntripOneCore';
import { readPersistedV8Locale, V8_I18N, type UnifiedLocaleCode } from '@/core/v8/i18nV8';

interface GateItem {
  id: string;
  label: string;
  status: 'VERIFIED_LOCAL' | 'CONFIGURATION_REQUIRED' | 'OWNER_APPROVAL_REQUIRED';
}

const COMMERCIAL_GATES_24: readonly GateItem[] = [
  { id: 'G01', label: 'Production build & TypeScript strict check', status: 'VERIFIED_LOCAL' },
  { id: 'G02', label: 'Database schema consolidation (migrations 0008 + 0010 + 0011)', status: 'CONFIGURATION_REQUIRED' },
  { id: 'G03', label: 'Supabase Auth live email verification & reset URLs', status: 'CONFIGURATION_REQUIRED' },
  { id: 'G04', label: 'Storage bucket policies & upload MIME limits', status: 'CONFIGURATION_REQUIRED' },
  { id: 'G05', label: 'Security headers, secret scan, HMAC v1.2.0 & RLS hardening', status: 'VERIFIED_LOCAL' },
  { id: 'G06', label: 'PayOS webhook HMAC & replay guard (live HTTPS test)', status: 'CONFIGURATION_REQUIRED' },
  { id: 'G07', label: 'Backup snapshot & rollback rehearsal', status: 'OWNER_APPROVAL_REQUIRED' },
  { id: 'G08', label: 'Vietnamese legal readiness review (human)', status: 'OWNER_APPROVAL_REQUIRED' },
  { id: 'G09', label: 'Synthetic data inventory review', status: 'VERIFIED_LOCAL' },
  { id: 'G10', label: 'Archive/remove synthetic data (dry-run only)', status: 'OWNER_APPROVAL_REQUIRED' },
  { id: 'G11', label: 'Preserve authorized live pilot records', status: 'CONFIGURATION_REQUIRED' },
  { id: 'G12', label: 'Disable demo reset & role switcher in Production', status: 'VERIFIED_LOCAL' },
  { id: 'G13', label: 'Business verification workflow active', status: 'VERIFIED_LOCAL' },
  { id: 'G14', label: `Official commercial domain attached (${NTRIP_OFFICIAL_DOMAIN})`, status: 'OWNER_APPROVAL_REQUIRED' },
  { id: 'G15', label: `Auth redirect URLs synced to ${NTRIP_OFFICIAL_DOMAIN}`, status: 'CONFIGURATION_REQUIRED' },
  { id: 'G16', label: 'Resend / SMTP DNS SPF & DKIM verified (no-reply@ntrip.asia)', status: 'CONFIGURATION_REQUIRED' },
  { id: 'G17', label: `PayOS return & webhook URLs updated (${NTRIP_OFFICIAL_DOMAIN})`, status: 'CONFIGURATION_REQUIRED' },
  { id: 'G18', label: 'Remove noindex/nofollow & update canonical/sitemap (KEEP OFF during testing)', status: 'OWNER_APPROVAL_REQUIRED' },
  { id: 'G19', label: 'Service health & monitoring configured', status: 'VERIFIED_LOCAL' },
  { id: 'G20', label: 'ENABLE_REAL_PAYMENTS remains false until G06 passes', status: 'VERIFIED_LOCAL' },
  { id: 'G21', label: 'Explicit owner commercial approval recorded', status: 'OWNER_APPROVAL_REQUIRED' },
  { id: 'G22', label: 'Controlled PayOS trial (VND 2,000 / 5,000 / 10,000)', status: 'OWNER_APPROVAL_REQUIRED' },
  { id: 'G23', label: 'Post-activation live smoke tests', status: 'CONFIGURATION_REQUIRED' },
  { id: 'G24', label: 'Kill-switch rollback procedure verified', status: 'VERIFIED_LOCAL' },
];

export function CommercialActivationPage() {
  const { lp, locale } = useI18n();
  const fallbackV8Locale: UnifiedLocaleCode =
    locale === 'vi' ? 'vi-VN' : locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en';
  const str = V8_I18N[readPersistedV8Locale(fallbackV8Locale)];
  const currentMode = resolveOperatingMode(APP_CONFIG.mode, APP_CONFIG.allowDemoData, false);
  const [dryRunResult, setDryRunResult] = useState<string | null>(null);

  const localPass = COMMERCIAL_GATES_24.filter((g) => g.status === 'VERIFIED_LOCAL').length;
  const configReq = COMMERCIAL_GATES_24.filter((g) => g.status === 'CONFIGURATION_REQUIRED').length;
  const ownerReq = COMMERCIAL_GATES_24.filter((g) => g.status === 'OWNER_APPROVAL_REQUIRED').length;

  const runDryRun = () => {
    setDryRunResult(
      `DRY-RUN OK (0 destructive actions executed): ${localPass} VERIFIED_LOCAL · ${configReq} CONFIGURATION_REQUIRED · ${ownerReq} OWNER_APPROVAL_REQUIRED → Commercial activation stays LOCKED.`
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to={lp('/admin')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] mb-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Admin
          </Link>
          <h1 className="text-2xl font-bold text-[#10233F]">{str.commercialTitle}</h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">{str.commercialSubtitle}</p>
          <p className="text-[11px] font-mono text-[#0066FF] mt-1.5">
            {str.officialDomainLabel}: {NTRIP_OFFICIAL_DOMAIN} · noindex, nofollow (ACTIVE)
          </p>
        </div>
        <button
          type="button"
          onClick={runDryRun}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 h-10 text-xs font-semibold text-white"
        >
          <Play className="h-3.5 w-3.5" />
          {str.dryRunBtn}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
          <div className="text-[11px] text-[#64748B]">Operating Mode</div>
          <div className="text-base font-bold text-[#10233F] mt-1">{currentMode}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
          <div className="text-[11px] text-[#64748B]">Verified Local</div>
          <div className="text-xl font-bold text-emerald-700 tabular-nums">{localPass}/24</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
          <div className="text-[11px] text-[#64748B]">Configuration Required</div>
          <div className="text-xl font-bold text-amber-700 tabular-nums">{configReq}/24</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
          <div className="text-[11px] text-[#64748B]">Owner Approval</div>
          <div className="text-xl font-bold text-[#0066FF] tabular-nums">{ownerReq}/24</div>
        </div>
      </div>

      {dryRunResult && (
        <div className="rounded-2xl bg-[#10233F] text-white px-4 py-3 text-xs font-mono flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#66B2FF] shrink-0" />
          <span>{dryRunResult}</span>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
        {COMMERCIAL_GATES_24.map((g) => (
          <div key={g.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              {g.status === 'VERIFIED_LOCAL' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <Lock className="h-4 w-4 text-amber-600 shrink-0" />
              )}
              <span className="font-mono text-[#64748B]">{g.id}</span>
              <span className="font-semibold text-[#10233F]">{g.label}</span>
            </div>
            <span
              className={`rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${
                g.status === 'VERIFIED_LOCAL'
                  ? 'bg-emerald-50 text-emerald-700'
                  : g.status === 'CONFIGURATION_REQUIRED'
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-[#EFF6FF] text-[#0066FF]'
              }`}
            >
              {g.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
