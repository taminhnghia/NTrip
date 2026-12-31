import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, BarChart3, CheckCircle2, Database, Download, LogOut, RefreshCw, ShieldCheck, TriangleAlert, XCircle } from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { getInMemoryAccessToken, signOutSession } from '@/services/supabaseAuthClient';
import { useNTripStore } from '@/stores/useNTripStore';
import { useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { useNTripV6Store } from '@/stores/useNTripV6Store';
import { summarizeLedger } from '@/services/unifiedBookingEngine';
import { reconcilePlatformFinancials } from '@/services/v45OneCoreService';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { sanitizeCsvCell } from '@/utils/csv';
import {
  PRODUCTION_READINESS_MATRIX,
  summarizeReadinessMatrix,
  type ReadinessStatus,
} from '@/config/readinessMatrix';
import { ENV_WIZARD_ENTRIES } from '@/config/envWizard';
import {
  getCanonicalCatalogSummary,
  getCatalogCompletenessSummary,
} from '@/services/canonicalCatalogService';
import { ServiceActivationWizard } from '@/components/admin/ServiceActivationWizard';

type AdminTab = 'overview' | 'catalog' | 'control_center' | 'bi';

type ServiceConfigStatus =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED_UNVERIFIED'
  | 'VERIFIED'
  | 'FAILED'
  | 'OPTIONAL_DISABLED';

interface ControlCenterIntegration {
  key: string;
  label: string;
  state: 'verified' | 'configured' | 'implemented' | 'unavailable';
  configStatus?: ServiceConfigStatus;
  detail: string;
}

interface ControlCenterData {
  version: string;
  environment: string;
  commercialMode: string;
  featureFlags: Record<string, boolean>;
  integrations: ControlCenterIntegration[];
  checklist: Array<{ id: string; label: string; passed: boolean; blocking: boolean }>;
  checkedAtIso: string;
  source: 'live_api' | 'local_config_fallback';
}

function buildLocalControlCenterFallback(): ControlCenterData {
  return {
    version: APP_CONFIG.version,
    environment: APP_CONFIG.mode,
    commercialMode: APP_CONFIG.capabilityFlags.ENABLE_REAL_PAYMENTS ? 'COMMERCIAL_ACTIVE' : 'COMMERCIAL_DISABLED',
    featureFlags: { ...APP_CONFIG.capabilityFlags },
    integrations: [
      { key: 'database', label: 'Supabase PostgreSQL', state: APP_CONFIG.capabilityFlags.ENABLE_REAL_DATABASE ? 'configured' : 'implemented', configStatus: APP_CONFIG.capabilityFlags.ENABLE_REAL_DATABASE ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED', detail: APP_CONFIG.allowDemoData ? 'Migrations 0001–0008 ready; inactive in PUBLIC_DEMO.' : 'Migrations 0001–0008 ready; waiting for live server probe.' },
      { key: 'auth', label: 'Authentication (Supabase Auth)', state: APP_CONFIG.capabilityFlags.ENABLE_REAL_AUTH ? 'configured' : 'implemented', configStatus: APP_CONFIG.capabilityFlags.ENABLE_REAL_AUTH ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED', detail: APP_CONFIG.allowDemoData ? 'Demo role switcher active (PUBLIC_DEMO only); JWT verification ready server-side.' : 'Live Supabase Auth mode; server-side JWT & RBAC enforced.' },
      { key: 'payments', label: 'Payment Provider (PayOS)', state: APP_CONFIG.capabilityFlags.ENABLE_REAL_PAYMENTS ? 'configured' : 'unavailable', configStatus: APP_CONFIG.capabilityFlags.ENABLE_REAL_PAYMENTS ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED', detail: 'DB-authoritative webhook verifier ready; live payments disabled.' },
      { key: 'email', label: 'Transactional Email (Resend)', state: APP_CONFIG.capabilityFlags.ENABLE_REAL_EMAIL ? 'configured' : 'implemented', configStatus: APP_CONFIG.capabilityFlags.ENABLE_REAL_EMAIL ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED', detail: '10 escaped multilingual templates + Idempotency-Key ready; sending disabled.' },
      { key: 'maps', label: 'Smart Map 3.0 (OpenFreeMap / Leaflet OSM)', state: APP_CONFIG.capabilityFlags.ENABLE_REAL_MAPS ? 'configured' : 'implemented', configStatus: APP_CONFIG.capabilityFlags.ENABLE_REAL_MAPS ? 'CONFIGURED_UNVERIFIED' : 'OPTIONAL_DISABLED', detail: 'MapLibre GL JS + OpenFreeMap primary with Leaflet + OSM raster fallback; zero paid key required.' },
      { key: 'ai', label: 'NAVI AI Provider', state: APP_CONFIG.capabilityFlags.ENABLE_REAL_AI ? 'configured' : 'implemented', configStatus: APP_CONFIG.capabilityFlags.ENABLE_REAL_AI ? 'CONFIGURED_UNVERIFIED' : 'OPTIONAL_DISABLED', detail: 'Grounded local catalog concierge active (no fabricated live prices).' },
      { key: 'monitoring', label: 'Error Monitoring (Sentry)', state: 'unavailable', configStatus: 'NOT_CONFIGURED', detail: 'PII-scrubbing adapter implemented; SENTRY_DSN not configured.' },
      { key: 'ntripConnect', label: 'NTrip Connect (Optional)', state: 'implemented', configStatus: 'OPTIONAL_DISABLED', detail: 'Versioned HMAC v1.0 contract ready; NTrip stays independent.' },
      { key: 'jobs', label: 'Background Jobs', state: 'implemented', configStatus: 'NOT_CONFIGURED', detail: 'GET/POST Vercel Cron job runner ready (hold expiry, reconciliation).' },
    ],
    checklist: [
      { id: 'demo-mode', label: 'PUBLIC_DEMO isolated from production credentials', passed: APP_CONFIG.isDemoLike, blocking: false },
      { id: 'real-pay-off', label: 'Real payments disabled until sandbox/live gates pass', passed: !APP_CONFIG.capabilityFlags.ENABLE_REAL_PAYMENTS, blocking: true },
      { id: 'db-live', label: 'Live Supabase database connected', passed: APP_CONFIG.capabilityFlags.ENABLE_REAL_DATABASE, blocking: !APP_CONFIG.isDemoLike },
      { id: 'auth-live', label: 'Live Supabase Auth enabled', passed: APP_CONFIG.capabilityFlags.ENABLE_REAL_AUTH, blocking: !APP_CONFIG.isDemoLike },
      { id: 'monitoring-live', label: 'Live error monitoring configured', passed: false, blocking: false },
    ],
    checkedAtIso: new Date().toISOString(),
    source: 'local_config_fallback',
  };
}

export function AdminPortalPage() {
  const { t, lp } = useI18n();
  const navigate = useNavigate();
  const { format: fmt } = useCurrency();
  const clearAuthenticatedUser = useNTripStore((s) => s.clearAuthenticatedUser);
  const showToast = useNTripStore((s) => s.showToast);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [ccData, setCcData] = useState<ControlCenterData>(() => buildLocalControlCenterFallback());
  const [liveApiError, setLiveApiError] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);
  const [envGroupFilter, setEnvGroupFilter] = useState<string>('ALL');

  const handleAdminSignOut = async () => {
    await signOutSession();
    clearAuthenticatedUser();
    showToast(t('v73.msgSignedOut'));
    navigate(lp('/login'), { replace: true });
  };

  const bookings = useNTripStore((s) => s.bookings);
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const childReservations = useMarketplaceStore((s) => s.childReservations);
  const foodOrders = useNTripV2Store((s) => s.foodOrders);
  const spaAppointments = useNTripV2Store((s) => s.spaAppointments);
  const transferReservations = useNTripV2Store((s) => s.transferReservations);

  const structuredOrders = useNTripV35Store((s) => s.structuredOrders);
  const ledgerEntries = useNTripV35Store((s) => s.ledgerEntries);
  const commissionLedger = useNTripV35Store((s) => s.commissionLedger);
  const analyticsEvents = useNTripV35Store((s) => s.analyticsEvents);
  const auditLogs = useNTripV35Store((s) => s.auditLogs);
  const demoPartners = useNTripV35Store((s) => s.demoPartners);
  const referralAttributions = useNTripV35Store((s) => s.referralAttributions);
  const tickets = useNTripV6Store((s) => s.tickets);
  const surveys = useNTripV6Store((s) => s.surveys);
  const settlementRequests = useNTripV6Store((s) => s.settlementRequests);

  const probeControlCenter = async () => {
    setProbing(true);
    setLiveApiError(null);
    try {
      const token = getInMemoryAccessToken();
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch('/api/v6/control-center', { credentials: 'same-origin', headers });
      if (resp.ok) {
        const json = (await resp.json()) as ControlCenterData;
        if (json && Array.isArray(json.integrations)) {
          setCcData({ ...json, source: 'live_api' });
          return;
        }
      }
      if (!APP_CONFIG.allowDemoData) {
        setLiveApiError(t('v73.errProdApiDown'));
        return;
      }
      setCcData(buildLocalControlCenterFallback());
    } catch {
      if (!APP_CONFIG.allowDemoData) {
        setLiveApiError(t('v73.errProdApiDown'));
        return;
      }
      setCcData(buildLocalControlCenterFallback());
    } finally {
      setProbing(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'control_center') {
      void probeControlCenter();
    }
  }, [activeTab]);

  const reconciliation = useMemo(
    () =>
      reconcilePlatformFinancials({
        orders: structuredOrders,
        ledgerEntries,
        commissionLedger,
      }),
    [structuredOrders, ledgerEntries, commissionLedger]
  );

  const metrics = useMemo(() => {
    const ledger = summarizeLedger(ledgerEntries);
    const stayGbv = bookings.reduce((s, b) => s + (b.priceSnapshot.totalPayableVnd || 0), 0);
    const flexGbv = flexBookings.reduce((s, b) => s + (b.priceSnapshot.totalPayableVnd || 0), 0);
    const svcGbv = childReservations.reduce((s, b) => s + (b.totalVnd || 0), 0);
    const foodGbv = foodOrders.reduce((s, b) => s + (b.totalVnd || 0), 0);
    const spaGbv = spaAppointments.reduce((s, b) => s + (b.priceVnd || 0), 0);
    const trfGbv = transferReservations.reduce((s, b) => s + (b.totalPriceVnd || 0), 0);

    const totalGbv = ledger.totalChargesVnd + stayGbv + flexGbv + svcGbv + foodGbv + spaGbv + trfGbv;

    const allSubs = structuredOrders.flatMap((o) => o.subOrders);
    const cancelledCount = allSubs.filter((s) => s.confirmationStatus === 'CANCELLED').length;
    const confirmedCount = allSubs.filter((s) => s.confirmationStatus === 'CONFIRMED').length;
    const completedCount = allSubs.filter((s) => s.confirmationStatus === 'COMPLETED').length;
    const acceptedCount = confirmedCount + completedCount;
    const decidedCount = allSubs.filter(
      (s) => s.confirmationStatus === 'CONFIRMED' || s.confirmationStatus === 'COMPLETED' || s.confirmationStatus === 'REJECTED'
    ).length;

    const totalBookingCount =
      structuredOrders.length + bookings.length + flexBookings.length + childReservations.length + foodOrders.length + spaAppointments.length + transferReservations.length;
    const avgBookingValue = totalBookingCount > 0 ? Math.round(totalGbv / totalBookingCount) : 0;
    const refundRate = ledger.totalCollectedVnd > 0 ? Math.round((ledger.totalRefundedVnd / ledger.totalCollectedVnd) * 100) : 0;

    const countEvt = (type: string) => analyticsEvents.filter((e) => e.type === type).length;
    const checkoutStarts = countEvt('checkout_start');
    const checkoutCompletes = countEvt('booking_completed');
    const conversionRate = checkoutStarts > 0 ? Math.round((checkoutCompletes / checkoutStarts) * 100) : 0;

    const avgCsat =
      surveys.length > 0 ? (surveys.reduce((s, x) => s + x.csatScore, 0) / surveys.length).toFixed(1) : '—';

    return {
      totalGbv,
      ledger,
      totalBookingCount,
      confirmedCount,
      completedCount,
      cancelledCount,
      avgBookingValue,
      refundRate,
      conversionRate,
      avgCsat,
      cancelRate: allSubs.length > 0 ? Math.round((cancelledCount / allSubs.length) * 100) : 0,
      acceptRate: decidedCount > 0 ? Math.round((acceptedCount / decidedCount) * 100) : 0,
      funnel: [
        { label: 'Discovery View', count: countEvt('discovery_view') },
        { label: 'Service View', count: countEvt('service_view') },
        { label: 'Availability Check', count: countEvt('availability_check') },
        { label: 'Add to Cart', count: countEvt('add_to_cart') },
        { label: 'Checkout Start', count: checkoutStarts },
        { label: 'Booking Completed', count: checkoutCompletes },
      ],
      categories: [
        { key: 'Multi-Service Ledger (V4.0)', value: ledger.totalChargesVnd, count: structuredOrders.length },
        { key: 'Stays', value: stayGbv, count: bookings.length },
        { key: 'Flexible Stays', value: flexGbv, count: flexBookings.length },
        { key: 'Marketplace Services', value: svcGbv, count: childReservations.length },
        { key: 'Food / Cafe', value: foodGbv, count: foodOrders.length },
        { key: 'Spa / Wellness', value: spaGbv, count: spaAppointments.length },
        { key: 'Transfers', value: trfGbv, count: transferReservations.length },
      ],
    };
  }, [bookings, flexBookings, childReservations, foodOrders, spaAppointments, transferReservations, structuredOrders, ledgerEntries, analyticsEvents, surveys]);

  const handleExportCsv = () => {
    const header = ['entryId', 'masterOrderId', 'subOrderId', 'type', 'direction', 'amountVnd', 'createdAtIso'];
    const rows = ledgerEntries.map((e) =>
      [e.entryId, e.masterOrderId, e.subOrderId || '', e.type, e.direction, e.amountVnd, e.createdAtIso]
        .map(sanitizeCsvCell)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ntrip-demo-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stateStyle = (state: ControlCenterIntegration['state']) => {
    if (state === 'verified') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (state === 'configured') return 'bg-blue-50 text-blue-700 border-blue-200';
    if (state === 'implemented') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
  };

  const readinessSummary = useMemo(() => summarizeReadinessMatrix(PRODUCTION_READINESS_MATRIX), []);
  const catalogSummary = useMemo(() => getCanonicalCatalogSummary(), []);
  const completenessSummary = useMemo(() => getCatalogCompletenessSummary(), []);

  const readinessStatusStyle = (status: ReadinessStatus) => {
    if (status === 'PASS') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'FAIL') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (status === 'BLOCKED') return 'bg-amber-50 text-amber-800 border-amber-200';
    if (status === 'NOT CONFIGURED') return 'bg-slate-100 text-slate-700 border-slate-200';
    return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
            <ShieldCheck className="h-4 w-4" />
            {APP_CONFIG.mode} · V{APP_CONFIG.version} Admin &amp; Production Control Center
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">{t('v35.adminTitle')}</h1>
          <p className="text-sm text-[#64748B] max-w-2xl">{t('v35.adminSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={lp('/admin/service-health')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] hover:bg-[#F0FDFA] text-[#0F766E] px-3.5 py-2.5 text-xs font-semibold"
          >
            <Activity className="h-4 w-4" />
            {t('v732.healthLinkLabel')}
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl bg-[#10233F] hover:bg-[#172B4D] text-white px-4 py-2.5 text-xs font-semibold"
          >
            <Download className="h-4 w-4" />
            {t('v35.adminExportCsv')}
          </button>
          <button
            type="button"
            onClick={() => void handleAdminSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#172B4D] px-3.5 py-2.5 text-xs font-semibold"
          >
            <LogOut className="h-4 w-4" />
            {t('v73.signOut')}
          </button>
        </div>
      </div>

      {liveApiError && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center gap-2">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span>{liveApiError}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
        {[
          { id: 'overview' as const, label: 'Financial Ledger & Ops', icon: ShieldCheck },
          { id: 'catalog' as const, label: 'Catalog Completeness', icon: Database },
          { id: 'control_center' as const, label: 'Production Control Center', icon: Activity },
          { id: 'bi' as const, label: 'Executive BI', icon: BarChart3 },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === id ? 'bg-[#0066FF] text-white' : 'bg-white border border-[#E2E8F0] text-[#172B4D] hover:border-[#0066FF]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'catalog' && (
        <div data-testid="admin-catalog-completeness" className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Listings', value: completenessSummary.totalListings, tone: 'text-[#10233F]' },
              { label: 'Transaction Ready (Demo)', value: completenessSummary.byState.TRANSACTION_READY, tone: 'text-emerald-700' },
              { label: 'Discovery Only', value: completenessSummary.byState.DISCOVERY_ONLY, tone: 'text-sky-700' },
              { label: 'Profile Incomplete', value: completenessSummary.byState.PROFILE_INCOMPLETE, tone: 'text-amber-700' },
              { label: 'Temp Unavailable', value: completenessSummary.byState.TEMPORARILY_UNAVAILABLE, tone: 'text-orange-700' },
              { label: 'Suspended', value: completenessSummary.byState.SUSPENDED, tone: 'text-rose-700' },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                <div className="text-[11px] font-medium text-[#64748B]">{card.label}</div>
                <div className={`text-2xl font-bold tabular-nums mt-1 ${card.tone}`}>
                  {card.value.toLocaleString()}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Verification separation:</strong> {completenessSummary.byVerification.synthetic_demo.toLocaleString()} synthetic demo listings ·{' '}
              {completenessSummary.byVerification.verified_partner} verified real partners ·{' '}
              <strong>{completenessSummary.liveCheckoutCount} live-checkout eligible</strong> (strictly disabled in PUBLIC_DEMO).
            </span>
            <span className="font-semibold tabular-nums">Avg score: {completenessSummary.avgCompletenessScore}%</span>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Industry</th>
                  <th className="px-3 py-3 font-semibold text-right">Total</th>
                  <th className="px-3 py-3 font-semibold text-right text-emerald-700">Ready (Demo)</th>
                  <th className="px-3 py-3 font-semibold text-right text-sky-700">Discovery</th>
                  <th className="px-3 py-3 font-semibold text-right text-amber-700">Incomplete</th>
                  <th className="px-3 py-3 font-semibold text-right text-orange-700">Unavailable</th>
                  <th className="px-3 py-3 font-semibold text-right text-rose-700">Suspended</th>
                  <th className="px-4 py-3 font-semibold text-right">Avg %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {completenessSummary.byIndustry.map((row) => (
                  <tr key={row.industry} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 font-semibold text-[#10233F] capitalize">{row.industry.replace('_', ' ')}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{row.total}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">{row.transactionReady}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-sky-700">{row.discoveryOnly}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-amber-700">{row.profileIncomplete}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-orange-700">{row.temporarilyUnavailable}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">{row.suspended}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{row.avgCompletenessScore}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'control_center' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase text-[#00E0CE]">
                {ccData.environment} · {ccData.commercialMode} · {ccData.source === 'live_api' ? 'Live /api/v6/control-center probe' : 'Local config snapshot (API unavailable in static preview)'}
              </div>
              <div className="text-xl font-bold tabular-nums">NTrip v{ccData.version}</div>
              <div className="text-xs text-white/70">Checked: {ccData.checkedAtIso.slice(0, 19).replace('T', ' ')} UTC · Zero secrets exposed</div>
            </div>
            <button
              type="button"
              onClick={() => void probeControlCenter()}
              disabled={probing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-semibold"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
              Refresh Health Checks
            </button>
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">Integration Lifecycle Status (implemented vs configured vs verified vs unavailable)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ccData.integrations.map((item) => (
                <div key={item.key} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#10233F]">{item.label}</span>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-lg border ${stateStyle(item.state)}`}>
                      {item.configStatus ?? item.state}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#10233F]">Production Readiness Checklist</h2>
              <ul className="space-y-2 text-xs">
                {ccData.checklist.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-[#F1F5F9] last:border-0">
                    <span className="flex items-center gap-2 text-[#172B4D]">
                      {item.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : item.blocking ? (
                        <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                      ) : (
                        <TriangleAlert className="h-4 w-4 text-amber-500 shrink-0" />
                      )}
                      {item.label}
                    </span>
                    <span className="text-[11px] font-semibold text-[#64748B] shrink-0">
                      {item.passed ? 'PASS' : item.blocking ? 'BLOCKER' : 'PENDING'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#10233F]">Active Feature Flags (Server-Safe Booleans)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {Object.entries(ccData.featureFlags).map(([flag, val]) => (
                  <div key={flag} className="flex items-center justify-between rounded-lg bg-[#F6F8FC] px-3 py-2">
                    <span className="font-mono text-[11px] text-[#475569] truncate pr-2">{flag}</span>
                    <span className={`font-bold shrink-0 ${val ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {val ? 'ON' : 'OFF'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#10233F]">
                  Production Readiness Matrix (Evidence-Backed Gate Status)
                </h2>
                <p className="text-xs text-[#64748B]">
                  Commercial Go/No-Go: <strong>{readinessSummary.commercialGoNoGo}</strong> · {readinessSummary.commercialBlockers} blocking external gates remain.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                {(['PASS', 'FAIL', 'BLOCKED', 'NOT CONFIGURED', 'NOT TESTED'] as ReadinessStatus[]).map((st) => (
                  <span key={st} className={`px-2 py-1 rounded-lg border ${readinessStatusStyle(st)}`}>
                    {st}: {readinessSummary.counts[st]}
                  </span>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Gate</th>
                    <th className="py-2 pr-3 font-semibold">Area</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 font-semibold">Evidence / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {PRODUCTION_READINESS_MATRIX.map((row) => (
                    <tr key={`${row.gate}-${row.area}`}>
                      <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-[#475569] whitespace-nowrap">
                        {row.gate}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-[#10233F] whitespace-nowrap">
                        {row.area}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-lg border ${readinessStatusStyle(row.status)}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-[#64748B] leading-relaxed">{row.evidence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <ServiceActivationWizard
            integrations={ccData.integrations}
            controlCenterSource={ccData.source}
            onRefreshProbe={probeControlCenter}
            probing={probing}
          />

          <section data-testid="admin-env-wizard" className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#10233F]">
                  Environment Configuration Wizard (Exact Source-Extracted Names — Zero Secret Values)
                </h2>
                <p className="text-xs text-[#64748B]">
                  Configure SERVER variables exclusively in Vercel Project Settings. Never prefix secrets with VITE_. See docs/NTRIP_MASTER_SERVICE_SETUP.md.
                </p>
              </div>
              <select
                value={envGroupFilter}
                onChange={(e) => setEnvGroupFilter(e.target.value)}
                className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#172B4D]"
              >
                <option value="ALL">All Groups ({ENV_WIZARD_ENTRIES.length})</option>
                {Array.from(new Set(ENV_WIZARD_ENTRIES.map((e) => e.group))).map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Variable Name</th>
                    <th className="py-2 pr-3 font-semibold">Scope</th>
                    <th className="py-2 pr-3 font-semibold">Group</th>
                    <th className="py-2 pr-3 font-semibold">Prod Required</th>
                    <th className="py-2 font-semibold">Manual Setup Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {ENV_WIZARD_ENTRIES.filter((e) => envGroupFilter === 'ALL' || e.group === envGroupFilter).map((entry) => (
                    <tr key={entry.name}>
                      <td className="py-2 pr-3 font-mono text-[11px] font-semibold text-[#10233F] whitespace-nowrap">
                        {entry.name}
                        {entry.isSecret && <span className="ml-1.5 text-[10px] font-sans text-amber-700">[SECRET]</span>}
                      </td>
                      <td className="py-2 pr-3 text-[#475569] whitespace-nowrap">{entry.scope}</td>
                      <td className="py-2 pr-3 text-[#64748B] whitespace-nowrap">{entry.group}</td>
                      <td className="py-2 pr-3 font-semibold whitespace-nowrap">
                        {entry.requiredForProduction ? (
                          <span className="text-rose-700">YES</span>
                        ) : (
                          <span className="text-slate-500">Optional</span>
                        )}
                      </td>
                      <td className="py-2 text-[#64748B]">{entry.manualAction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'bi' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <strong>Data Scope Separation:</strong> Figures below reflect local <strong>{APP_CONFIG.mode}</strong> browser session records only — never mixed with commercial production analytics.
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Gross Booking Value (Demo)', value: fmt(metrics.totalGbv) },
              { label: 'Net Platform Revenue (Demo)', value: fmt(metrics.ledger.netCommissionVnd) },
              { label: 'Total Orders / Confirmed / Completed', value: `${metrics.totalBookingCount} / ${metrics.confirmedCount} / ${metrics.completedCount}` },
              { label: 'Average Booking Value', value: fmt(metrics.avgBookingValue) },
              { label: 'Cancellation Rate', value: `${metrics.cancelRate}%` },
              { label: 'Refund Rate', value: `${metrics.refundRate}%` },
              { label: 'Checkout Conversion Rate', value: `${metrics.conversionRate}%` },
              { label: 'Support Tickets / Avg CSAT', value: `${tickets.length} / ${metrics.avgCsat}` },
              { label: 'Outstanding Provider Liabilities', value: fmt(metrics.ledger.outstandingBalanceVnd) },
              { label: 'Affiliate Settlement Requests', value: String(settlementRequests.length) },
              { label: 'Active Demo Partners', value: String(demoPartners.length) },
              { label: 'Referral Attributions', value: String(referralAttributions.length) },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
                <div className="text-[11px] font-medium text-[#64748B]">{card.label}</div>
                <div className="text-lg font-bold text-[#10233F] tabular-nums">{card.value}</div>
              </div>
            ))}
          </div>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">Metric Definitions (Audit Reference)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Metric</th>
                    <th className="py-2 font-semibold">Definition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {[
                    ['GBV', 'Sum of confirmed + completed booking totals prior to refunds.'],
                    ['Net Platform Revenue', 'Retained commission minus reversed commissions and payment fees.'],
                    ['Cancellation Rate', 'Cancelled sub-orders ÷ total sub-orders × 100.'],
                    ['Refund Rate', 'Total refunded amount ÷ total collected amount × 100.'],
                    ['Conversion Rate', 'Completed bookings ÷ checkout starts × 100.'],
                    ['Outstanding Liabilities', 'Collected balance owed to providers pending manual settlement.'],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td className="py-2 pr-4 font-semibold text-[#10233F]">{k}</td>
                      <td className="py-2 text-[#64748B]">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: t('v35.adminGbv'), value: fmt(metrics.totalGbv) },
              { label: t('v35.adminCollected'), value: fmt(metrics.ledger.totalCollectedVnd) },
              { label: t('v35.adminOutstanding'), value: fmt(metrics.ledger.outstandingBalanceVnd) },
              { label: t('v40.adminReceivableCancelled'), value: fmt(metrics.ledger.receivableCancelledVnd) },
              { label: t('v35.adminRefunded'), value: fmt(metrics.ledger.totalRefundedVnd) },
              { label: t('v35.adminNetRetained'), value: fmt(metrics.ledger.netRetainedVnd) },
              { label: t('v35.adminNetCommission'), value: fmt(metrics.ledger.netCommissionVnd) },
              { label: `${t('v35.adminCancelRate')} / ${t('v35.adminAcceptRate')}`, value: `${metrics.cancelRate}% / ${metrics.acceptRate}%` },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
                <div className="text-[11px] font-medium text-[#64748B]">{card.label}</div>
                <div className="text-lg font-bold text-[#10233F] tabular-nums">{card.value}</div>
              </div>
            ))}
          </div>

          {/* Authoritative Reconciliation Check (07Q) */}
          <section
            className={`rounded-2xl border p-4 text-xs flex flex-wrap items-center justify-between gap-3 ${
              reconciliation.balanced
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="font-bold">
              {reconciliation.balanced ? t('v45.reconBalanced') : t('v45.reconDiscrepancy')}
            </div>
            <div className="tabular-nums flex flex-wrap gap-x-4 gap-y-1">
              <span>Sub-orders: {fmt(reconciliation.subOrderChargesSumVnd)}</span>
              <span>Ledger: {fmt(reconciliation.ledgerChargesVnd)}</span>
              <span>Referrals: {referralAttributions.length}</span>
              <span>Comm remaining: {fmt(reconciliation.commissionRemainingVnd)}</span>
            </div>
          </section>

          {/* Canonical Ecosystem Catalog Summary (Reconciled Demo Dataset) */}
          <section
            data-testid="admin-canonical-catalog-summary"
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#10233F]">
                Canonical Ecosystem Catalog (Reconciled Demo Dataset)
              </h2>
              <span className="text-[11px] font-semibold text-[#64748B]">
                {catalogSummary.destinations} destinations + {catalogSummary.catalogListings.toLocaleString()} listings ={' '}
                {catalogSummary.totalRecords.toLocaleString()} total records
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-center">
              {[
                { label: 'Destinations', value: catalogSummary.destinations },
                { label: 'Catalog Listings', value: catalogSummary.catalogListings },
                { label: 'Total Records', value: catalogSummary.totalRecords },
                { label: 'Providers', value: catalogSummary.providers },
                { label: 'Branches', value: catalogSummary.branches },
                { label: 'Services', value: catalogSummary.services },
                { label: 'Products', value: catalogSummary.products },
                { label: 'Packages', value: catalogSummary.packages },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-[#F6F8FC] p-2.5 space-y-0.5">
                  <div className="text-[10px] font-medium text-[#64748B]">{stat.label}</div>
                  <div className="text-base font-bold text-[#10233F] tabular-nums">{stat.value.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Measurable Conversion Funnel */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">{t('v40.adminFunnelTitle')}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {metrics.funnel.map((step) => (
                <div key={step.label} className="rounded-xl bg-[#F6F8FC] p-3 text-center space-y-1">
                  <div className="text-[11px] text-[#64748B]">{step.label}</div>
                  <div className="text-lg font-bold text-[#0066FF] tabular-nums">{step.count}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Commission Ledger */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">
              {t('v40.adminCommissionTitle')} ({commissionLedger.length})
            </h2>
            {commissionLedger.length === 0 ? (
              <p className="text-xs text-[#64748B]">0</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Sub-Order</th>
                      <th className="py-2 pr-3 font-semibold">Creator</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 pr-3 font-semibold text-right">Original</th>
                      <th className="py-2 pr-3 font-semibold text-right">Reversed</th>
                      <th className="py-2 font-semibold text-right">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
                    {commissionLedger.map((c) => (
                      <tr key={c.allocationId}>
                        <td className="py-2 pr-3 font-mono text-[11px]">{c.subOrderId}</td>
                        <td className="py-2 pr-3">{c.creatorId}</td>
                        <td className="py-2 pr-3 font-semibold text-[#0066FF]">{c.status}</td>
                        <td className="py-2 pr-3 text-right">{fmt(c.originalCommissionVnd)}</td>
                        <td className="py-2 pr-3 text-right text-[#DC2626]">{fmt(c.reversedCommissionVnd)}</td>
                        <td className="py-2 text-right font-bold">{fmt(c.remainingCommissionVnd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Category Breakdown */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F] flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#0066FF]" />
              {t('v35.adminCategoryBreakdown')}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Category</th>
                    <th className="py-2 pr-4 font-semibold text-right">Records</th>
                    <th className="py-2 font-semibold text-right">GBV (Demo)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
                  {metrics.categories.map((row) => (
                    <tr key={row.key}>
                      <td className="py-2.5 pr-4 font-medium text-[#172B4D]">{row.key}</td>
                      <td className="py-2.5 pr-4 text-right text-[#64748B]">{row.count}</td>
                      <td className="py-2.5 text-right font-semibold text-[#10233F]">{fmt(row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Partners & Ledger & Audit */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">
              {t('v35.adminPartnersTitle')} ({demoPartners.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {demoPartners.map((p) => (
                <div key={p.partnerId} className="rounded-xl bg-[#F6F8FC] p-3 text-xs space-y-0.5">
                  <div className="font-bold text-[#10233F]">{p.businessName}</div>
                  <div className="text-[#64748B]">{p.category.toUpperCase()} · {p.destinationSlug}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">{t('v35.adminLedgerTitle')} ({ledgerEntries.length})</h2>
            {ledgerEntries.length === 0 ? (
              <p className="text-xs text-[#64748B]">{t('v35.adminNoLedger')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Order</th>
                      <th className="py-2 pr-3 font-semibold">Type</th>
                      <th className="py-2 pr-3 font-semibold">Dir</th>
                      <th className="py-2 pr-3 font-semibold text-right">Amount</th>
                      <th className="py-2 font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
                    {ledgerEntries.slice(0, 50).map((e) => (
                      <tr key={e.entryId}>
                        <td className="py-2 pr-3 font-mono text-[11px] text-[#475569]">{e.masterOrderId}</td>
                        <td className="py-2 pr-3 font-semibold text-[#10233F]">{e.type}</td>
                        <td className="py-2 pr-3 text-[#64748B]">{e.direction}</td>
                        <td className="py-2 pr-3 text-right font-bold text-[#10233F]">{fmt(e.amountVnd)}</td>
                        <td className="py-2 text-[#64748B]">{e.createdAtIso.slice(0, 19).replace('T', ' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">{t('v40.adminAuditTitle')} ({auditLogs.length})</h2>
            <div className="space-y-1.5 text-xs max-h-60 overflow-y-auto">
              {auditLogs.slice(0, 30).map((log) => (
                <div key={log.logId} className="rounded-lg bg-[#F6F8FC] px-3 py-2 flex flex-wrap justify-between gap-2">
                  <span><strong>{log.action}</strong> · {log.targetId} — {log.detail}</span>
                  <span className="text-[#64748B] tabular-nums">{log.createdAtIso.slice(0, 19).replace('T', ' ')}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
