import { useState, type FormEvent } from 'react';
import { CalendarCheck2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { StandardQrCode } from '@/components/common/DraftQrPreview';
import { BUSINESS_OS_LIVE_COPY } from '@/core/v8/businessOsLiveI18n';
import { formatCurrencyV8, type CurrencyV8 } from '@/core/v8/currencyV8';
import type { UnifiedLocaleCode } from '@/core/v8/i18nV8';
import { NTRIP_OFFICIAL_DOMAIN } from '@/core/v8/ntripOneCore';
import type {
  BosBookingRecord,
  BosBookingStatus,
  BosServiceKind,
} from '@/services/businessOsApiClient';

interface DraftLine {
  id: string;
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
  serverBookings: BosBookingRecord[];
  backendState: 'idle' | 'live' | 'unconfigured' | 'unauthorized';
  syncing: boolean;
  lastSyncedAt: string | null;
  onSyncNow: () => void;
  onNotify: (msg: string) => void;
}

const NEXT_STATUS_MAP: Partial<Record<BosBookingStatus, BosBookingStatus>> = {
  REQUESTED: 'CONFIRMED',
  CONFIRMED: 'CHECKED_IN',
  CHECKED_IN: 'IN_SERVICE',
  IN_SERVICE: 'COMPLETED',
  COMPLETED: 'RECONCILED',
};

export function MultiServiceBookingPanel({
  v8Locale,
  currency,
  isExperience,
  isSignedIn,
  serverBookings,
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
    { value: 'STAFF', label: copy.serviceKindSpa, defaultPrice: 250_000 },
    { value: 'VEHICLE', label: copy.serviceKindVehicle, defaultPrice: 220_000 },
    { value: 'TOUR', label: copy.serviceKindTour, defaultPrice: 450_000 },
    { value: 'WORKSHOP', label: copy.serviceKindWorkshop, defaultPrice: 320_000 },
  ];

  const [customerName, setCustomerName] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    {
      id: 'ln-1',
      serviceKind: 'TABLE',
      title: 'T04 · Window Table',
      quantity: 1,
      unitPriceVnd: 0,
      startTime: '18:00',
      endTime: '19:30',
    },
    {
      id: 'ln-2',
      serviceKind: 'MENU_ITEM',
      title: '2x Specialty Coffee',
      quantity: 1,
      unitPriceVnd: 98_000,
      startTime: '18:00',
      endTime: '19:30',
    },
  ]);

  const [localBookings, setLocalBookings] = useState<LocalBookingRecord[]>([]);
  const activeBookings: BosBookingRecord[] = backendState === 'live' ? serverBookings : localBookings;

  const totalDraftVnd = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceVnd, 0);

  const addLine = () => {
    const idx = lines.length + 1;
    setLines((prev) => [
      ...prev,
      {
        id: `ln-${Date.now()}-${idx}`,
        serviceKind: 'SPA_ROOM',
        title: 'Wellness Session',
        quantity: 1,
        unitPriceVnd: 350_000,
        startTime: '19:30',
        endTime: '20:30',
      },
    ]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const safeName = customerName.trim() || 'Guest';
    if (lines.length === 0) return;

    // Local half-open interval overlap check for identical timed resources
    const hasConflict = activeBookings.some((bk) => {
      if (bk.status === 'CANCELLED' || bk.status === 'RECONCILED') return false;
      if (!('items' in bk)) return false;
      const existingItems = (bk as LocalBookingRecord).items;
      return lines.some((nl) =>
        existingItems.some(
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

    if (!isExperience && backendState !== 'live') {
      onNotify(isSignedIn ? copy.backendBadgeUnconfigured : copy.signInRequiredMsg);
      return;
    }

    const ref = `NTR-MB-${String(Date.now()).slice(-6)}`;
    const created: LocalBookingRecord = {
      id: `bk-${Date.now()}`,
      booking_ref: ref,
      organization_id: 'pilot-local-org',
      branch_id: 'branch-dalat-main',
      customer_name: safeName,
      status: 'REQUESTED',
      total_vnd: totalDraftVnd,
      qr_token: `${ref}-${Math.random().toString(36).slice(2, 10)}`,
      data_provenance: isExperience ? 'SYNTHETIC_EXPERIENCE' : 'LIVE_PILOT',
      created_at: new Date().toISOString(),
      items: lines.map((l) => ({ ...l })),
    };

    setLocalBookings((prev) => [created, ...prev]);
    setCustomerName('');
    onNotify(`${copy.bookingCreatedMsg}: ${ref}`);
  };

  const advanceLocalStatus = (id: string, target?: BosBookingStatus) => {
    setLocalBookings((prev) =>
      prev.map((bk) => {
        if (bk.id !== id) return bk;
        const next = target ?? NEXT_STATUS_MAP[bk.status];
        return next ? { ...bk, status: next } : bk;
      })
    );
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
    <div className="space-y-5">
      {/* Backend Connection & Cross-Device Sync Bar */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${badgeClass}`}>
            <CalendarCheck2 className="h-3.5 w-3.5" />
            {badgeLabel}
          </div>
          {lastSyncedAt && (
            <div className="text-[11px] text-[#64748B] tabular-nums">
              {copy.lastSyncedLabel}: {lastSyncedAt.slice(11, 19)} UTC
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onSyncNow}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#CBD5E1] hover:border-[#0066FF] bg-white text-xs font-semibold text-[#10233F] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? copy.syncingLabel : copy.syncNowBtn}
        </button>
      </div>

      {/* Multi-Service Atomic Composer */}
      <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#10233F]">{copy.multiBookingTitle}</h2>
          <p className="text-xs text-[#64748B]">{copy.multiBookingSubtitle}</p>
        </div>

        <input
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder={copy.customerNamePlaceholder}
          className="w-full sm:max-w-sm h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs text-[#10233F]"
        />

        <div className="space-y-2.5">
          {lines.map((line) => (
            <div
              key={line.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
            >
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

              <div className="sm:col-span-3 grid grid-cols-2 gap-1.5">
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

              <div className="sm:col-span-3 flex items-center gap-1.5">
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
          ))}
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
              className="h-10 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold"
            >
              {copy.createBookingBtn}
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

                  {nextStatus && backendState !== 'live' && (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => advanceLocalStatus(bk.id, nextStatus)}
                        className="h-9 px-3 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold"
                      >
                        {copy.advanceStatusBtn}
                      </button>
                      {bk.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => advanceLocalStatus(bk.id, 'CANCELLED')}
                          className="h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:text-red-600"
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
    </div>
  );
}
