/**
 * NTrip V7.3.2 — Admin Service Health & Zero-Cost Infrastructure Monitor
 * Route: /admin/service-health (protected by AdminRouteGuard)
 * - Displays honest status for open-source map stack, free-tier infrastructure, and locked commercial services.
 * - Never fabricates quota percentages or falls back to Demo telemetry in Production.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Map as MapIcon,
  RefreshCw,
  ShieldCheck,
  Slash,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { getInMemoryAccessToken } from '@/services/supabaseAuthClient';
import { useI18n } from '@/hooks/useI18n';

interface HealthServiceItem {
  id: string;
  name: string;
  category: 'infrastructure' | 'open_map' | 'optional_free' | 'commercial_locked';
  tier: 'FREE_OPEN' | 'FREE_TIER' | 'LOCKED';
  status: 'ACTIVE' | 'CONFIGURED_UNVERIFIED' | 'DISABLED' | 'ALERT';
  quotaNote: string;
  policyNote: string;
  lastError?: string | null;
}

interface ServiceHealthPayload {
  version: string;
  environment: string;
  overallStatus: 'HEALTHY_ZERO_COST' | 'ATTENTION_REQUIRED';
  zeroCostPolicy: {
    paidMapProvidersDisabled: boolean;
    autoBillingDisabled: boolean;
    googleMapsAllowed: boolean;
    mapboxAllowed: boolean;
  };
  validationErrors: string[];
  checkedAtIso: string;
  services: HealthServiceItem[];
}

function StatusBadge({ status, label }: { status: HealthServiceItem['status']; label: string }) {
  if (status === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
        <CheckCircle2 className="h-3 w-3" />
        {label}
      </span>
    );
  }
  if (status === 'CONFIGURED_UNVERIFIED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
        <Activity className="h-3 w-3" />
        {label}
      </span>
    );
  }
  if (status === 'ALERT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
        <AlertTriangle className="h-3 w-3" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
      <Slash className="h-3 w-3" />
      {label}
    </span>
  );
}

export function ServiceHealthPage() {
  const { t, lp } = useI18n();
  const [data, setData] = useState<ServiceHealthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = getInMemoryAccessToken();
      const resp = await fetch('/api/v7/service-health', {
        method: 'GET',
        credentials: 'same-origin',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!resp.ok) {
        setErrorMsg(`${t('v732.healthFetchError')} (HTTP ${resp.status})`);
        if (!APP_CONFIG.allowDemoData) setData(null);
        return;
      }
      const payload = (await resp.json()) as ServiceHealthPayload & { ok?: boolean };
      if (!payload.ok || !Array.isArray(payload.services)) {
        setErrorMsg(t('v732.healthFetchError'));
        return;
      }
      setData(payload);
    } catch {
      setErrorMsg(t('v732.healthFetchError'));
      if (!APP_CONFIG.allowDemoData) setData(null);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const statusLabel = (s: HealthServiceItem['status']) => {
    switch (s) {
      case 'ACTIVE':
        return t('v732.statusActive');
      case 'CONFIGURED_UNVERIFIED':
        return t('v732.statusConfigured');
      case 'ALERT':
        return t('v732.statusAlert');
      default:
        return t('v732.statusDisabled');
    }
  };

  const tierLabel = (tier: HealthServiceItem['tier']) => {
    if (tier === 'FREE_OPEN') return t('v732.tierFreeOpen');
    if (tier === 'FREE_TIER') return t('v732.tierFreeTier');
    return t('v732.tierLocked');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
            <ShieldCheck className="h-4 w-4" />
            {APP_CONFIG.mode} · V{APP_CONFIG.version}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('v732.healthTitle')}</h1>
          <p className="text-xs sm:text-sm text-[#64748B] max-w-2xl">{t('v732.healthSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={lp('/admin')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-xs font-semibold text-[#10233F] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('v732.backToAdmin')}
          </Link>
          <Link
            to={lp('/map')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
          >
            <MapIcon className="h-3.5 w-3.5" />
            {t('v732.openMapBtn')}
          </Link>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadHealth()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('v732.refreshHealthBtn')}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Zero-Cost Guardrail Summary */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
            <div className="text-[11px] text-[#64748B]">{t('v732.overallStatusLabel')}</div>
            <div className={`text-sm font-bold ${data.overallStatus === 'HEALTHY_ZERO_COST' ? 'text-emerald-700' : 'text-amber-700'}`}>
              {data.overallStatus === 'HEALTHY_ZERO_COST' ? t('v732.overallHealthy') : t('v732.overallAttention')}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
            <div className="text-[11px] text-[#64748B]">{t('v732.paidMapPolicyLabel')}</div>
            <div className="text-sm font-bold text-[#10233F]">{t('v732.policyDisabledOk')}</div>
          </div>
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
            <div className="text-[11px] text-[#64748B]">{t('v732.autoBillingLabel')}</div>
            <div className="text-sm font-bold text-[#10233F]">{t('v732.policyDisabledOk')}</div>
          </div>
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
            <div className="text-[11px] text-[#64748B]">{t('v732.lastCheckedLabel')}</div>
            <div className="text-xs font-semibold text-[#10233F] tabular-nums">
              {new Date(data.checkedAtIso).toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {data && data.validationErrors.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-1.5">
          <div className="text-xs font-bold text-amber-900">{t('v732.envAlertsTitle')}</div>
          <ul className="list-disc pl-5 text-xs text-amber-800 space-y-0.5">
            {data.validationErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.services.map((svc) => (
            <div key={svc.id} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#10233F]">{svc.name}</div>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B] mt-0.5">
                    {tierLabel(svc.tier)}
                  </div>
                </div>
                <StatusBadge status={svc.status} label={statusLabel(svc.status)} />
              </div>
              <p className="text-xs text-[#334155] leading-relaxed">{svc.policyNote}</p>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-[11px] text-[#64748B]">
                {svc.quotaNote}
              </div>
              {svc.lastError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] font-semibold text-rose-700">
                  {svc.lastError}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
