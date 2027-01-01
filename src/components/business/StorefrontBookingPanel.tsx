import { useMemo, useState, type FormEvent } from 'react';
import { CalendarCheck2, Clock, RefreshCw, ShoppingBag } from 'lucide-react';
import { StandardQrCode } from '@/components/common/DraftQrPreview';
import { BUSINESS_OS_LIVE_COPY } from '@/core/v8/businessOsLiveI18n';
import { formatCurrencyV8, type CurrencyV8 } from '@/core/v8/currencyV8';
import type { UnifiedLocaleCode } from '@/core/v8/i18nV8';
import { NTRIP_OFFICIAL_DOMAIN } from '@/core/v8/ntripOneCore';
import {
  createServerMultiServiceBooking,
  fetchBranchAvailability,
  type BosOccupiedSlot,
  type BosResourceRecord,
} from '@/services/businessOsApiClient';
import {
  buildCanonicalBookingSignature,
  clearPendingIdempotencyKey,
  getOrCreatePendingIdempotencyKey,
  peekPendingIdempotencyKey,
} from '@/utils/bookingIdempotency';

interface StorefrontBookingPanelProps {
  partnerSlug: string;
  v8Locale: UnifiedLocaleCode;
  currency: CurrencyV8;
  isSignedIn: boolean;
  defaultOrgId?: string;
  defaultBranchId?: string;
}

interface SelectedSlotItem {
  key: string;
  resource: BosResourceRecord;
  startAt: string | null;
  endAt: string | null;
  label: string;
  quantity: number;
}

const DAILY_SLOTS = [
  { start: '09:00', end: '10:30' },
  { start: '11:00', end: '12:30' },
  { start: '14:00', end: '15:30' },
  { start: '16:00', end: '17:30' },
  { start: '18:00', end: '19:30' },
  { start: '20:00', end: '21:30' },
] as const;

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());
}

function toUtcIso(dateStr: string, hhmm: string): string {
  const [y, m, d] = dateStr.split('-').map((n) => Number(n));
  const [hh, mm] = hhmm.split(':').map((n) => Number(n));
  return new Date(Date.UTC(y || 2027, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0)).toISOString();
}

function computeRemainingCapacity(
  resource: BosResourceRecord,
  startIso: string,
  endIso: string,
  occupied: BosOccupiedSlot[]
): number {
  const used = occupied
    .filter(
      (slot) =>
        slot.resource_id === resource.id &&
        slot.start_at < endIso &&
        slot.end_at > startIso
    )
    .reduce((sum, slot) => sum + (Number(slot.quantity) || 0), 0);
  return Math.max(0, resource.capacity - used);
}

export function StorefrontBookingPanel({
  partnerSlug,
  v8Locale,
  currency,
  isSignedIn,
  defaultOrgId = '',
  defaultBranchId = '',
}: StorefrontBookingPanelProps) {
  const copy = BUSINESS_OS_LIVE_COPY[v8Locale];
  const todayStr = new Date().toISOString().slice(0, 10);

  const [orgId, setOrgId] = useState(defaultOrgId);
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [bookingDate, setBookingDate] = useState(todayStr);
  const [customerName, setCustomerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [state, setState] = useState<'idle' | 'live' | 'unconfigured'>('idle');
  const [resources, setResources] = useState<BosResourceRecord[]>([]);
  const [occupiedSlots, setOccupiedSlots] = useState<BosOccupiedSlot[]>([]);
  const [cart, setCart] = useState<SelectedSlotItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [retryPending, setRetryPending] = useState(false);
  const [confirmed, setConfirmed] = useState<{ bookingRef: string; totalVnd: number; qrToken: string; duplicate: boolean } | null>(null);

  const idemScope = `storefront:${partnerSlug}`;

  const totalVnd = useMemo(
    () => cart.reduce((sum, item) => sum + item.resource.base_price_vnd * item.quantity, 0),
    [cart]
  );

  const loadAvailability = async () => {
    if (!isUuid(orgId) || !isUuid(branchId)) {
      setStatusMsg(`${copy.bookingErrorMsg}: ${copy.orgIdLabel} / ${copy.branchIdLabel}`);
      return;
    }
    setLoading(true);
    setStatusMsg(null);
    const fromAt = toUtcIso(bookingDate, '00:00');
    const toAt = toUtcIso(bookingDate, '23:59');
    const res = await fetchBranchAvailability({ organizationId: orgId.trim(), branchId: branchId.trim(), fromAt, toAt });
    setLoading(false);
    if (res.ok && res.data) {
      setResources(res.data.resources);
      setOccupiedSlots(res.data.occupiedSlots);
      setState('live');
    } else {
      setState('unconfigured');
      setStatusMsg(res.status === 503 ? copy.storeUnconfiguredNote : `${copy.bookingErrorMsg}: ${res.message ?? res.status}`);
    }
  };

  const toggleSlot = (resource: BosResourceRecord, start: string, end: string) => {
    const startAt = toUtcIso(bookingDate, start);
    const endAt = toUtcIso(bookingDate, end);
    const key = `${resource.id}:${startAt}:${endAt}`;
    setCart((prev) => {
      if (prev.some((i) => i.key === key)) return prev.filter((i) => i.key !== key);
      return [...prev, { key, resource, startAt, endAt, label: `${start}-${end}`, quantity: 1 }];
    });
  };

  const addMenuItem = (resource: BosResourceRecord) => {
    const key = `${resource.id}:menu`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(resource.capacity, i.quantity + 1) } : i));
      }
      return [...prev, { key, resource, startAt: null, endAt: null, label: copy.serviceKindMenu, quantity: 1 }];
    });
  };

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setStatusMsg(copy.signInRequiredMsg);
      return;
    }
    if (state !== 'live' || cart.length === 0 || !customerName.trim()) return;

    const payloadItems = cart.map((item) => ({
      resourceId: item.resource.id,
      serviceKind: item.resource.resource_kind,
      startAt: item.startAt,
      endAt: item.endAt,
      quantity: item.quantity,
    }));
    const signature = buildCanonicalBookingSignature({
      organizationId: orgId.trim(),
      branchId: branchId.trim(),
      customerName: customerName.trim(),
      items: payloadItems,
    });
    const { key } = getOrCreatePendingIdempotencyKey(idemScope, 'sf-bk', signature);

    setSubmitting(true);
    setStatusMsg(null);
    const res = await createServerMultiServiceBooking({
      organizationId: orgId.trim(),
      branchId: branchId.trim(),
      customerName: customerName.trim(),
      idempotencyKey: key,
      items: payloadItems,
    });
    setSubmitting(false);

    if (res.ok && res.data?.result) {
      clearPendingIdempotencyKey(idemScope);
      setRetryPending(false);
      setConfirmed(res.data.result);
      setCart([]);
      setStatusMsg(
        res.data.result.duplicate
          ? `${copy.bookingRecoveredMsg}: ${res.data.result.bookingRef}`
          : `${copy.bookingCreatedMsg}: ${res.data.result.bookingRef}`
      );
      void loadAvailability();
      return;
    }

    if (res.status === 0 || res.status >= 500) {
      setRetryPending(true);
      setStatusMsg(copy.bookingRetryHint);
    } else if (res.status === 409) {
      clearPendingIdempotencyKey(idemScope);
      setRetryPending(false);
      setStatusMsg(copy.bookingOverlapMsg);
    } else {
      clearPendingIdempotencyKey(idemScope);
      setRetryPending(false);
      setStatusMsg(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? res.status}`);
    }
  };

  const hasPendingKey = Boolean(peekPendingIdempotencyKey(idemScope));

  return (
    <section className="rounded-3xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-base font-bold text-[#10233F]">
          <CalendarCheck2 className="h-5 w-5 text-[#0066FF]" />
          <span>{copy.storeBookingTitle}</span>
        </div>
        <p className="text-xs text-[#64748B]">{copy.storeBookingSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input
          value={orgId}
          onChange={(e) => setOrgId(e.target.value)}
          placeholder={copy.orgIdLabel}
          className="h-10 rounded-xl border border-[#CBD5E1] px-3 text-xs font-mono"
        />
        <input
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          placeholder={copy.branchIdLabel}
          className="h-10 rounded-xl border border-[#CBD5E1] px-3 text-xs font-mono"
        />
        <input
          type="date"
          value={bookingDate}
          onChange={(e) => setBookingDate(e.target.value)}
          aria-label={copy.storeDateLabel}
          className="h-10 rounded-xl border border-[#CBD5E1] px-3 text-xs tabular-nums"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadAvailability()}
          className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {copy.storeCheckSlotsBtn}
        </button>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            retryPending
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : confirmed
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]'
          }`}
        >
          {statusMsg}
        </div>
      )}

      {confirmed && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 flex flex-wrap items-center gap-4">
          <StandardQrCode
            value={`${NTRIP_OFFICIAL_DOMAIN}/${v8Locale === 'vi-VN' ? 'vi' : v8Locale}/bookings/${confirmed.bookingRef}?t=${confirmed.qrToken}`}
            size={84}
            label={`QR ${confirmed.bookingRef}`}
            downloadFileName={`${confirmed.bookingRef}.png`}
            showDownload
            downloadLabel={copy.qrDownloadLabel}
          />
          <div className="space-y-1 text-xs">
            <div className="font-mono font-bold text-[#10233F]">{confirmed.bookingRef}</div>
            <div className="font-semibold text-emerald-800 tabular-nums">
              {formatCurrencyV8(confirmed.totalVnd, currency, v8Locale).displayFormatted}
            </div>
            <div className="text-[#475569]">{copy.qrModalHint}</div>
          </div>
        </div>
      )}

      {state === 'live' && resources.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {resources.map((resource) => (
              <div key={resource.id} className="rounded-2xl border border-[#E2E8F0] p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#0066FF]">{resource.resource_code} · {resource.resource_kind}</div>
                    <div className="text-sm font-bold text-[#10233F] truncate">{resource.display_name}</div>
                  </div>
                  <span className="text-xs font-semibold text-[#10233F] tabular-nums shrink-0">
                    {formatCurrencyV8(resource.base_price_vnd, currency, v8Locale).displayFormatted}
                  </span>
                </div>

                {resource.resource_kind === 'MENU_ITEM' ? (
                  <button
                    type="button"
                    onClick={() => addMenuItem(resource)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#EFF6FF] text-[#0066FF] text-xs font-semibold"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    + {copy.addLineBtn}
                  </button>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {DAILY_SLOTS.map((slot) => {
                      const sIso = toUtcIso(bookingDate, slot.start);
                      const eIso = toUtcIso(bookingDate, slot.end);
                      const left = computeRemainingCapacity(resource, sIso, eIso, occupiedSlots);
                      const key = `${resource.id}:${sIso}:${eIso}`;
                      const selected = cart.some((c) => c.key === key);
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={left <= 0}
                          onClick={() => toggleSlot(resource, slot.start, slot.end)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium tabular-nums ${
                            left <= 0
                              ? 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] line-through'
                              : selected
                                ? 'border-[#0066FF] bg-[#0066FF] text-white'
                                : 'border-[#CBD5E1] bg-white text-[#10233F] hover:border-[#0066FF]'
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          <span>{slot.start}</span>
                          <span>({left > 0 ? `${left} ${copy.storeSlotLeft}` : copy.storeSlotFull})</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          {cart.length > 0 && (
            <form onSubmit={handleBook} className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3">
              <div className="text-xs font-bold text-[#10233F]">
                {copy.storeSelectedSlots} ({cart.length}) ·{' '}
                <span className="tabular-nums text-[#0066FF]">
                  {formatCurrencyV8(totalVnd, currency, v8Locale).displayFormatted}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={copy.customerNamePlaceholder}
                  required
                  className="flex-1 min-w-[200px] h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? copy.submittingLabel : hasPendingKey && retryPending ? copy.syncNowBtn : copy.storeSubmitBookingBtn}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
