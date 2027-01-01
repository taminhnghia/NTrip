import { useMemo, useState, type FormEvent } from 'react';
import { CalendarCheck2, ChefHat, Plus, Receipt, RefreshCw, Trash2 } from 'lucide-react';
import { StandardQrCode } from '@/components/common/DraftQrPreview';
import { BUSINESS_OS_LIVE_COPY } from '@/core/v8/businessOsLiveI18n';
import { formatCurrencyV8, type CurrencyV8 } from '@/core/v8/currencyV8';
import type { UnifiedLocaleCode } from '@/core/v8/i18nV8';
import { NTRIP_OFFICIAL_DOMAIN } from '@/core/v8/ntripOneCore';
import {
  advanceServerKitchenTicket,
  createServerMultiServiceBooking,
  createServerResource,
  transitionServerBooking,
  type BosBookingRecord,
  type BosBookingStatus,
  type BosKitchenStatus,
  type BosKitchenTicketRecord,
  type BosLedgerEntryRecord,
  type BosResourceRecord,
  type BosServiceKind,
} from '@/services/businessOsApiClient';
import {
  buildCanonicalBookingSignature,
  clearPendingIdempotencyKey,
  getOrCreatePendingIdempotencyKey,
} from '@/utils/bookingIdempotency';

interface DraftLine {
  id: string;
  resourceId: string;
  serviceKind: BosServiceKind;
  title: string;
  quantity: number;
  unitPriceVnd: number;
  startTime: string;
  endTime: string;
}

interface LocalBookingRecord extends BosBookingRecord {
  items: DraftLine[];
}

interface MultiServiceBookingPanelProps {
  v8Locale: UnifiedLocaleCode;
  currency: CurrencyV8;
  isExperience: boolean;
  isSignedIn: boolean;
  serverOrgId: string | null;
  serverActorRole: string | null;
  serverBookings: BosBookingRecord[];
  serverResources: BosResourceRecord[];
  serverKitchenTickets: BosKitchenTicketRecord[];
  serverLedgerEntries: BosLedgerEntryRecord[];
  backendState: 'idle' | 'live' | 'unconfigured' | 'unauthorized';
  syncing: boolean;
  lastSyncedAt: string | null;
  onSyncNow: (orgId?: string, branchId?: string) => void;
  onNotify: (msg: string) => void;
}

const NEXT_STATUS_MAP: Partial<Record<BosBookingStatus, BosBookingStatus>> = {
  REQUESTED: 'CONFIRMED',
  CONFIRMED: 'CHECKED_IN',
  CHECKED_IN: 'IN_SERVICE',
  IN_SERVICE: 'COMPLETED',
  COMPLETED: 'RECONCILED',
};

const NEXT_KITCHEN_MAP: Partial<Record<BosKitchenStatus, BosKitchenStatus>> = {
  NEW: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
};

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());
}

function buildIsoFromTime(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const now = new Date();
  const hh = Math.max(0, Math.min(23, Number(hStr) || 0));
  const mm = Math.max(0, Math.min(59, Number(mStr) || 0));
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hh, mm, 0));
  return d.toISOString();
}

export function MultiServiceBookingPanel({
  v8Locale,
  currency,
  isExperience,
  isSignedIn,
  serverOrgId,
  serverActorRole,
  serverBookings,
  serverResources,
  serverKitchenTickets,
  serverLedgerEntries,
  backendState,
  syncing,
  lastSyncedAt,
  onSyncNow,
  onNotify,
}: MultiServiceBookingPanelProps) {
  const copy = BUSINESS_OS_LIVE_COPY[v8Locale];

  const serviceOptions: Array<{ value: BosServiceKind; label: string; defaultPrice: number }> = [
    { value: 'TABLE', label: copy.serviceKindTable, defaultPrice: 0 },
    { value: 'MENU_ITEM', label: copy.serviceKindMenu, defaultPrice: 55_000 },
    { value: 'ROOM', label: copy.serviceKindRoom, defaultPrice: 1_450_000 },
    { value: 'SPA_ROOM', label: copy.serviceKindSpa, defaultPrice: 580_000 },
    { value: 'STAFF', label: copy.serviceKindStaff, defaultPrice: 250_000 },
    { value: 'VEHICLE', label: copy.serviceKindVehicle, defaultPrice: 220_000 },
    { value: 'TOUR', label: copy.serviceKindTour, defaultPrice: 450_000 },
    { value: 'WORKSHOP', label: copy.serviceKindWorkshop, defaultPrice: 320_000 },
  ];

  const [manualOrgId, setManualOrgId] = useState('');
  const [manualBranchId, setManualBranchId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [retryPending, setRetryPending] = useState(false);
  const [transitioningId, setTransitioningId] = useState<string | null>(null);
  const [advancingTicketId, setAdvancingTicketId] = useState<string | null>(null);

  // Resource creation state (partner_owner / admin / super_admin in LIVE_PILOT)
  const [resCode, setResCode] = useState('');
  const [resKind, setResKind] = useState<BosServiceKind>('TABLE');
  const [resName, setResName] = useState('');
  const [resCapacity, setResCapacity] = useState('4');
  const [resPrice, setResPrice] = useState('0');
  const [creatingRes, setCreatingRes] = useState(false);

  const [lines, setLines] = useState<DraftLine[]>([
    {
      id: 'ln-1',
      resourceId: '',
      serviceKind: 'TABLE',
      title: 'T04 · Window Table',
      quantity: 1,
      unitPriceVnd: 0,
      startTime: '18:00',
      endTime: '19:30',
    },
    {
      id: 'ln-2',
      resourceId: '',
      serviceKind: 'MENU_ITEM',
      title: '2x Specialty Coffee',
      quantity: 1,
      unitPriceVnd: 98_000,
      startTime: '18:00',
      endTime: '19:30',
    },
  ]);

  const [localBookings, setLocalBookings] = useState<LocalBookingRecord[]>([]);

  const effectiveOrgId = (manualOrgId.trim() || serverOrgId || '').trim();
  const effectiveBranchId = (manualBranchId.trim() || serverResources[0]?.branch_id || '').trim();

  const bookableServerResources = useMemo(() => {
    return serverResources.filter((r) => {
      if (r.operational_status === 'MAINTENANCE' || r.operational_status === 'INACTIVE') return false;
      if (effectiveBranchId && r.branch_id !== effectiveBranchId) return false;
      return true;
    });
  }, [effectiveBranchId, serverResources]);

  const isLiveMode = !isExperience;
  const activeBookings: BosBookingRecord[] = isLiveMode ? serverBookings : backendState === 'live' ? serverBookings : localBookings;

  const isOwnerOrAdmin =
    serverActorRole === 'partner_owner' || serverActorRole === 'admin' || serverActorRole === 'super_admin';
  const isStaffOrHigher = isOwnerOrAdmin || serverActorRole === 'partner_staff' || serverActorRole === 'finance';

  const totalDraftVnd = useMemo(() => {
    if (isLiveMode) {
      return lines.reduce((sum, l) => {
        const matched = serverResources.find((r) => r.id === l.resourceId);
        return sum + l.quantity * (matched?.base_price_vnd ?? 0);
      }, 0);
    }
    return lines.reduce((sum, l) => sum + l.quantity * l.unitPriceVnd, 0);
  }, [isLiveMode, lines, serverResources]);

  const addLine = () => {
    const idx = lines.length + 1;
    const defaultRes = bookableServerResources[0];
    setLines((prev) => [
      ...prev,
      {
        id: `ln-${Date.now()}-${idx}`,
        resourceId: defaultRes?.id ?? '',
        serviceKind: defaultRes?.resource_kind ?? 'SPA_ROOM',
        title: defaultRes?.display_name ?? 'Wellness Session',
        quantity: 1,
        unitPriceVnd: defaultRes?.base_price_vnd ?? 350_000,
        startTime: '19:30',
        endTime: '20:30',
      },
    ]);
  };

  const handleCreateResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!isUuid(effectiveOrgId) || !isUuid(effectiveBranchId)) {
      onNotify(`${copy.bookingErrorMsg}: ${copy.orgIdLabel} / ${copy.branchIdLabel}`);
      return;
    }
    if (!resCode.trim() || !resName.trim()) return;
    setCreatingRes(true);
    const res = await createServerResource({
      organizationId: effectiveOrgId,
      branchId: effectiveBranchId,
      resourceCode: resCode.trim(),
      resourceKind: resKind,
      displayName: resName.trim(),
      capacity: Math.max(1, Math.round(Number(resCapacity) || 1)),
      basePriceVnd: Math.max(0, Math.round(Number(resPrice) || 0)),
    });
    setCreatingRes(false);
    if (res.ok && res.data?.resource) {
      setResCode('');
      setResName('');
      onNotify(`${copy.resourceCreatedMsg}: ${res.data.resource.resource_code}`);
      onSyncNow(effectiveOrgId, effectiveBranchId);
    } else {
      onNotify(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? 'FAILED'}`);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const safeName = customerName.trim();
    if (!safeName || lines.length === 0) return;

    // STRICT LIVE_PILOT PATH: server-authoritative only, zero local fake IDs or tokens
    if (isLiveMode) {
      if (!isSignedIn) {
        onNotify(copy.signInRequiredMsg);
        return;
      }
      if (backendState !== 'live') {
        onNotify(copy.backendBadgeUnconfigured);
        return;
      }
      if (!isUuid(effectiveOrgId) || !isUuid(effectiveBranchId)) {
        onNotify(`${copy.bookingErrorMsg}: ${copy.orgIdLabel} / ${copy.branchIdLabel}`);
        return;
      }
      const mappedItems = lines.map((l) => {
        const resRecord = serverResources.find((r) => r.id === l.resourceId);
        const kind = resRecord?.resource_kind ?? l.serviceKind;
        const startAt = kind === 'MENU_ITEM' ? null : l.startTime ? buildIsoFromTime(l.startTime) : null;
        const endAt = kind === 'MENU_ITEM' ? null : l.endTime ? buildIsoFromTime(l.endTime) : null;
        return {
          resourceId: resRecord?.id ?? l.resourceId,
          serviceKind: kind,
          startAt,
          endAt,
          quantity: Math.max(1, Math.round(l.quantity)),
        };
      });
      if (mappedItems.some((item) => !isUuid(item.resourceId))) {
        onNotify(copy.noResourcesHint);
        return;
      }
      if (
        mappedItems.some(
          (item) =>
            item.serviceKind !== 'MENU_ITEM' &&
            (!item.startAt || !item.endAt || Date.parse(item.endAt) <= Date.parse(item.startAt))
        )
      ) {
        onNotify(copy.bookingTimeWindowRequiredMsg);
        return;
      }

      const idemScope = `bos-multi:${effectiveOrgId}:${effectiveBranchId}`;
      const signature = buildCanonicalBookingSignature({
        organizationId: effectiveOrgId,
        branchId: effectiveBranchId,
        customerName: safeName,
        items: mappedItems,
      });
      const { key: idempotencyKey } = getOrCreatePendingIdempotencyKey(idemScope, 'bos-bk', signature);

      setSubmitting(true);
      const apiRes = await createServerMultiServiceBooking({
        organizationId: effectiveOrgId,
        branchId: effectiveBranchId,
        customerName: safeName,
        idempotencyKey,
        items: mappedItems,
      });
      setSubmitting(false);

      if (apiRes.ok && apiRes.data?.result) {
        clearPendingIdempotencyKey(idemScope);
        setRetryPending(false);
        setCustomerName('');
        onNotify(
          apiRes.data.result.duplicate
            ? `${copy.bookingRecoveredMsg}: ${apiRes.data.result.bookingRef}`
            : `${copy.bookingCreatedMsg}: ${apiRes.data.result.bookingRef}`
        );
        onSyncNow(effectiveOrgId, effectiveBranchId);
      } else if (apiRes.status === 0 || apiRes.status >= 500) {
        // Keep exact idempotency key so retry recovers or deduplicates cleanly
        setRetryPending(true);
        onNotify(copy.bookingRetryHint);
      } else if (apiRes.status === 409) {
        clearPendingIdempotencyKey(idemScope);
        setRetryPending(false);
        onNotify(copy.bookingOverlapMsg);
      } else {
        clearPendingIdempotencyKey(idemScope);
        setRetryPending(false);
        onNotify(`${copy.bookingErrorMsg}: ${apiRes.message ?? apiRes.errorCode ?? apiRes.status}`);
      }
      return;
    }

    // EXPERIENCE-ONLY local preview (clearly marked synthetic; never used in LIVE_PILOT)
    const hasConflict = localBookings.some((bk) => {
      if (bk.status === 'CANCELLED' || bk.status === 'RECONCILED') return false;
      return lines.some((nl) =>
        bk.items.some(
          (el) =>
            el.serviceKind === nl.serviceKind &&
            el.title.toLowerCase() === nl.title.toLowerCase() &&
            nl.serviceKind !== 'MENU_ITEM' &&
            el.startTime < nl.endTime &&
            el.endTime > nl.startTime
        )
      );
    });
    if (hasConflict) {
      onNotify(copy.bookingOverlapMsg);
      return;
    }

    const ref = `NTR-EXP-${String(Date.now()).slice(-6)}`;
    const created: LocalBookingRecord = {
      id: `exp-bk-${Date.now()}`,
      booking_ref: ref,
      organization_id: 'experience-local',
      branch_id: 'experience-branch',
      customer_name: safeName,
      status: 'REQUESTED',
      total_vnd: totalDraftVnd,
      qr_token: `exp-${Date.now()}`,
      data_provenance: 'SYNTHETIC_EXPERIENCE',
      created_at: new Date().toISOString(),
      items: lines.map((l) => ({ ...l })),
    };

    setLocalBookings((prev) => [created, ...prev]);
    setCustomerName('');
    onNotify(`${copy.bookingCreatedMsg}: ${ref}`);
  };

  const handleTransition = async (bk: BosBookingRecord, target: BosBookingStatus) => {
    if (isLiveMode) {
      setTransitioningId(bk.id);
      const res = await transitionServerBooking({
        organizationId: bk.organization_id,
        bookingId: bk.id,
        nextStatus: target,
      });
      setTransitioningId(null);
      if (res.ok) {
        onNotify(`${bk.booking_ref} → ${copy.statusLabels[target]}`);
        onSyncNow(effectiveOrgId || bk.organization_id, effectiveBranchId || bk.branch_id);
      } else {
        onNotify(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? res.status}`);
      }
      return;
    }

    setLocalBookings((prev) => prev.map((item) => (item.id === bk.id ? { ...item, status: target } : item)));
  };

  const handleAdvanceTicket = async (ticket: BosKitchenTicketRecord) => {
    const nextStatus = NEXT_KITCHEN_MAP[ticket.status];
    if (!nextStatus) return;
    setAdvancingTicketId(ticket.id);
    const res = await advanceServerKitchenTicket({
      organizationId: ticket.organization_id,
      ticketId: ticket.id,
      nextStatus,
    });
    setAdvancingTicketId(null);
    if (res.ok) {
      onSyncNow(effectiveOrgId || ticket.organization_id, effectiveBranchId || ticket.branch_id);
    } else {
      onNotify(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? res.status}`);
    }
  };

  const badgeClass =
    backendState === 'live'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : backendState === 'unconfigured'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]';

  const badgeLabel =
    backendState === 'live'
      ? copy.backendBadgeLive
      : backendState === 'unconfigured'
        ? copy.backendBadgeUnconfigured
        : copy.backendBadgeDemo;

  return (
    <div className="space-y-5 min-w-0">
      {/* Backend Connection & Cross-Device Sync Bar */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${badgeClass}`}>
              <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{badgeLabel}</span>
            </div>
            {lastSyncedAt && (
              <div className="text-[11px] text-[#64748B] tabular-nums">
                {copy.lastSyncedLabel}: {lastSyncedAt.slice(11, 19)} UTC
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onSyncNow(effectiveOrgId || undefined, effectiveBranchId || undefined)}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#CBD5E1] hover:border-[#0066FF] bg-white text-xs font-semibold text-[#10233F] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? copy.syncingLabel : copy.syncNowBtn}
          </button>
        </div>

        {isLiveMode && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#F1F5F9]">
            <label className="space-y-1 text-[11px] text-[#475569] min-w-0">
              <span className="font-medium">{copy.orgIdLabel}</span>
              <input
                value={manualOrgId || serverOrgId || ''}
                onChange={(e) => setManualOrgId(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                className="w-full h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-mono text-[#10233F]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[#475569] min-w-0">
              <span className="font-medium">{copy.branchIdLabel}</span>
              <input
                value={manualBranchId || serverResources[0]?.branch_id || ''}
                onChange={(e) => setManualBranchId(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                className="w-full h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-mono text-[#10233F]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Real Resource Registration (Owner/Admin in LIVE_PILOT) */}
      {isLiveMode && backendState === 'live' && isOwnerOrAdmin && (
        <form onSubmit={handleCreateResource} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#10233F]">{copy.createResourceTitle}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              value={resCode}
              onChange={(e) => setResCode(e.target.value)}
              placeholder={copy.resourceCodePlaceholder}
              required
              className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
            />
            <select
              value={resKind}
              onChange={(e) => setResKind(e.target.value as BosServiceKind)}
              className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs"
            >
              {serviceOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              placeholder={copy.resourceNamePlaceholder}
              required
              className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min={1}
                value={resCapacity}
                onChange={(e) => setResCapacity(e.target.value)}
                aria-label={copy.resourceCapacityPlaceholder}
                className="h-9 rounded-lg border border-[#CBD5E1] px-2 text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                step={1000}
                value={resPrice}
                onChange={(e) => setResPrice(e.target.value)}
                aria-label={copy.resourcePricePlaceholder}
                className="h-9 rounded-lg border border-[#CBD5E1] px-2 text-xs tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={creatingRes}
              className="h-9 px-3 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold disabled:opacity-50"
            >
              {copy.createResourceBtn}
            </button>
          </div>
        </form>
      )}

      {/* Multi-Service Atomic Composer */}
      <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#10233F]">{copy.multiBookingTitle}</h2>
          <p className="text-xs text-[#64748B]">{copy.multiBookingSubtitle}</p>
          {isLiveMode && <p className="text-[11px] font-medium text-[#0066FF]">{copy.serverPriceNote}</p>}
        </div>

        <input
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder={copy.customerNamePlaceholder}
          required
          className="w-full sm:max-w-sm h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs text-[#10233F]"
        />

        {isLiveMode && retryPending && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
            {copy.bookingRetryHint}
          </div>
        )}

        {isLiveMode && bookableServerResources.length === 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {copy.noResourcesHint}
          </div>
        )}

        <div className="space-y-2.5">
          {lines.map((line) => {
            const matchedRes = serverResources.find((r) => r.id === line.resourceId);
            return (
              <div
                key={line.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
              >
                {isLiveMode ? (
                  <select
                    value={line.resourceId}
                    onChange={(e) => {
                      const picked = serverResources.find((r) => r.id === e.target.value);
                      setLines((prev) =>
                        prev.map((l) =>
                          l.id === line.id
                            ? {
                                ...l,
                                resourceId: e.target.value,
                                serviceKind: picked?.resource_kind ?? l.serviceKind,
                                title: picked?.display_name ?? l.title,
                                unitPriceVnd: picked?.base_price_vnd ?? 0,
                              }
                            : l
                        )
                      );
                    }}
                    className="sm:col-span-5 h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs min-w-0"
                  >
                    <option value="">{copy.resourceSelectLabel}</option>
                    {bookableServerResources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.resource_code} · {r.display_name} ({formatCurrencyV8(r.base_price_vnd, currency, v8Locale).displayFormatted})
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <select
                      value={line.serviceKind}
                      onChange={(e) => {
                        const nextKind = e.target.value as BosServiceKind;
                        const meta = serviceOptions.find((o) => o.value === nextKind);
                        setLines((prev) =>
                          prev.map((l) =>
                            l.id === line.id
                              ? { ...l, serviceKind: nextKind, unitPriceVnd: meta?.defaultPrice ?? l.unitPriceVnd }
                              : l
                          )
                        );
                      }}
                      className="sm:col-span-3 h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs"
                    >
                      {serviceOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={line.title}
                      onChange={(e) =>
                        setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, title: e.target.value } : l)))
                      }
                      className="sm:col-span-3 h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs"
                    />
                  </>
                )}

                <div className={`${isLiveMode ? 'sm:col-span-4' : 'sm:col-span-3'} grid grid-cols-2 gap-1.5`}>
                  <input
                    type="time"
                    aria-label={copy.startTimeLabel}
                    value={line.startTime}
                    onChange={(e) =>
                      setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, startTime: e.target.value } : l)))
                    }
                    className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs tabular-nums"
                  />
                  <input
                    type="time"
                    aria-label={copy.endTimeLabel}
                    value={line.endTime}
                    onChange={(e) =>
                      setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, endTime: e.target.value } : l)))
                    }
                    className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs tabular-nums"
                  />
                </div>

                <div className="sm:col-span-3 flex items-center gap-1.5 min-w-0">
                  {isLiveMode ? (
                    <>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        aria-label={copy.qtyLabel}
                        value={line.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id ? { ...l, quantity: Math.max(1, Math.round(Number(e.target.value) || 1)) } : l
                            )
                          )
                        }
                        className="w-14 shrink-0 h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs tabular-nums"
                      />
                      <span className="flex-1 min-w-0 truncate text-[11px] font-semibold text-[#10233F] tabular-nums">
                        {formatCurrencyV8((matchedRes?.base_price_vnd ?? 0) * line.quantity, currency, v8Locale).displayFormatted}
                      </span>
                    </>
                  ) : (
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={line.unitPriceVnd}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, unitPriceVnd: Math.max(0, Math.round(Number(e.target.value) || 0)) } : l
                          )
                        )
                      }
                      className="flex-1 min-w-0 h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs tabular-nums"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                    disabled={lines.length <= 1}
                    aria-label={copy.removeLineBtn}
                    className="h-9 w-9 shrink-0 rounded-lg border border-[#CBD5E1] bg-white flex items-center justify-center text-[#64748B] hover:text-red-600 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F1F5F9]">
          <button
            type="button"
            onClick={addLine}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#CBD5E1] hover:border-[#0066FF] text-xs font-semibold text-[#10233F]"
          >
            <Plus className="h-3.5 w-3.5" />
            {copy.addLineBtn}
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-bold text-[#10233F] tabular-nums">
              {formatCurrencyV8(totalDraftVnd, currency, v8Locale).displayFormatted}
            </span>
            <button
              type="submit"
              disabled={submitting || (isLiveMode && (!isSignedIn || backendState !== 'live'))}
              className="h-10 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white text-xs font-semibold"
            >
              {submitting ? copy.submittingLabel : copy.createBookingBtn}
            </button>
          </div>
        </div>
      </form>

      {/* Lifecycle Queue with Standard Scannable QR */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#10233F]">{copy.bookingQueueTitle}</h3>

        {activeBookings.length === 0 ? (
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-6 text-center text-xs text-[#64748B]">
            {copy.emptyBookingsMsg}
          </div>
        ) : (
          <div className="space-y-3">
            {activeBookings.map((bk) => {
              const nextStatus = NEXT_STATUS_MAP[bk.status];
              const canAdvance =
                nextStatus &&
                (!isLiveMode ||
                  (nextStatus === 'RECONCILED'
                    ? serverActorRole === 'partner_owner' ||
                      serverActorRole === 'finance' ||
                      serverActorRole === 'admin' ||
                      serverActorRole === 'super_admin'
                    : isStaffOrHigher));
              const canCancel =
                bk.status !== 'COMPLETED' &&
                bk.status !== 'RECONCILED' &&
                bk.status !== 'CANCELLED' &&
                (!isLiveMode || isStaffOrHigher || bk.status === 'REQUESTED' || bk.status === 'CONFIRMED');
              const bookingQrUrl = `${NTRIP_OFFICIAL_DOMAIN}/${v8Locale === 'vi-VN' ? 'vi' : v8Locale}/bookings/${bk.booking_ref}?t=${bk.qr_token}`;
              return (
                <div
                  key={bk.id}
                  className="rounded-xl border border-[#E2E8F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <StandardQrCode
                      value={bookingQrUrl}
                      size={76}
                      label={`QR ${bk.booking_ref}`}
                      downloadFileName={`${bk.booking_ref}.png`}
                      showDownload
                      downloadLabel={copy.qrDownloadLabel}
                    />
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#10233F]">{bk.booking_ref}</span>
                        <span className="font-semibold text-[#0066FF]">{copy.statusLabels[bk.status]}</span>
                        <span className="text-[11px] font-mono text-[#64748B]">{bk.data_provenance}</span>
                      </div>
                      <div className="text-sm font-semibold text-[#10233F] truncate">{bk.customer_name}</div>
                      <div className="text-xs font-medium text-[#475569] tabular-nums">
                        {formatCurrencyV8(bk.total_vnd, currency, v8Locale).displayFormatted}
                      </div>
                      <div className="text-[11px] text-[#64748B]">{copy.qrModalHint}</div>
                    </div>
                  </div>

                  {(canAdvance || canCancel) && (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {canAdvance && nextStatus && (
                        <button
                          type="button"
                          disabled={transitioningId === bk.id}
                          onClick={() => void handleTransition(bk, nextStatus)}
                          className="h-9 px-3 rounded-lg bg-[#10233F] hover:bg-[#0066FF] disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          {copy.advanceStatusBtn}
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          disabled={transitioningId === bk.id}
                          onClick={() => void handleTransition(bk, 'CANCELLED')}
                          className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:text-red-600 disabled:opacity-50"
                        >
                          {copy.cancelStatusBtn}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Server-Synced Kitchen / KDS & Operational Ledger (Operators in LIVE_PILOT) */}
      {isLiveMode && backendState === 'live' && isStaffOrHigher && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3 min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-[#10233F]">
              <ChefHat className="h-4 w-4 text-[#0066FF]" />
              <span>{copy.kdsLiveTitle}</span>
            </div>
            {serverKitchenTickets.length === 0 ? (
              <p className="text-xs text-[#64748B]">{copy.emptyKitchenMsg}</p>
            ) : (
              <div className="space-y-2">
                {serverKitchenTickets.slice(0, 12).map((tk) => (
                  <div key={tk.id} className="rounded-xl border border-[#E2E8F0] p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#10233F] truncate">
                        {tk.table_code} · {tk.status}
                      </div>
                      <div className="text-[#64748B] truncate">{tk.items_summary}</div>
                    </div>
                    {NEXT_KITCHEN_MAP[tk.status] && (
                      <button
                        type="button"
                        disabled={advancingTicketId === tk.id}
                        onClick={() => void handleAdvanceTicket(tk)}
                        className="h-8 px-2.5 shrink-0 rounded-lg bg-[#10233F] text-white text-[11px] font-semibold disabled:opacity-50"
                      >
                        {copy.advanceTicketBtn}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3 min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-[#10233F]">
              <Receipt className="h-4 w-4 text-[#0066FF]" />
              <span>{copy.ledgerLiveTitle}</span>
            </div>
            {serverLedgerEntries.length === 0 ? (
              <p className="text-xs text-[#64748B]">{copy.emptyLedgerMsg}</p>
            ) : (
              <div className="divide-y divide-[#F1F5F9] text-xs">
                {serverLedgerEntries.slice(0, 12).map((entry) => (
                  <div key={entry.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[#0066FF]">{entry.source}</div>
                      <div className="text-[#10233F] truncate">{entry.description}</div>
                    </div>
                    <span className="font-semibold tabular-nums shrink-0 text-[#10233F]">
                      {formatCurrencyV8(entry.amount_vnd, currency, v8Locale).displayFormatted}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
