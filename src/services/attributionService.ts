import type { AttributionRecord, AttributionStatus } from '@/types';

export const DEFAULT_ATTRIBUTION_WINDOW_DAYS = 14;
export const DEFAULT_DEMO_COMMISSION_RATE = 5; // 5% simulated demo commission

export function buildAttributionDedupeKey(input: {
  reelId: string;
  creatorId: string;
  propertyId: string;
  bookingId?: string;
}): string {
  if (input.bookingId) {
    return `booking:${input.bookingId}::reel:${input.reelId}::creator:${input.creatorId}`;
  }
  return `click::reel:${input.reelId}::creator:${input.creatorId}::prop:${input.propertyId}`;
}

export function computeEstimatedCommissionVnd(
  bookingValueVnd: number,
  ratePercent: number = DEFAULT_DEMO_COMMISSION_RATE
): number {
  if (!Number.isFinite(bookingValueVnd) || bookingValueVnd <= 0) return 0;
  return Math.round((bookingValueVnd * Math.max(0, ratePercent)) / 100);
}

/**
 * Only COMPLETED, ELIGIBLE, or SETTLED bookings may accrue payable commission.
 * Cancelled, refunded, or pending bookings always yield 0 payable commission.
 */
export function computePayableCommissionVnd(
  status: AttributionStatus,
  estimatedCommissionVnd: number
): number {
  if (status === 'COMPLETED' || status === 'ELIGIBLE' || status === 'SETTLED') {
    return Math.max(0, estimatedCommissionVnd);
  }
  return 0;
}

export function createAttributionRecord(
  existing: AttributionRecord[],
  input: {
    reelId: string;
    reelSlug: string;
    creatorId: string;
    propertyId: string;
    bookingId?: string;
    bookingReference?: string;
    bookingValueVnd?: number;
    status?: AttributionStatus;
    windowDays?: number;
    commissionRatePercent?: number;
    nowMs?: number;
    note?: string;
  }
): { record: AttributionRecord; duplicate: boolean } {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const windowDays = input.windowDays ?? DEFAULT_ATTRIBUTION_WINDOW_DAYS;
  const rate = input.commissionRatePercent ?? DEFAULT_DEMO_COMMISSION_RATE;
  const dedupeKey = buildAttributionDedupeKey({
    reelId: input.reelId,
    creatorId: input.creatorId,
    propertyId: input.propertyId,
    bookingId: input.bookingId,
  });

  // Strict duplicate prevention
  const found = existing.find((r) => r.dedupeKey === dedupeKey);
  if (found) {
    return { record: found, duplicate: true };
  }

  const status: AttributionStatus = input.status ?? (input.bookingId ? 'BOOKED' : 'TRACKED');
  const bookingValueVnd = Math.max(0, input.bookingValueVnd ?? 0);
  const estimatedCommissionVnd = computeEstimatedCommissionVnd(bookingValueVnd, rate);
  const payableCommissionVnd = computePayableCommissionVnd(status, estimatedCommissionVnd);

  const record: AttributionRecord = {
    id: `attr-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    dedupeKey,
    reelId: input.reelId,
    reelSlug: input.reelSlug,
    creatorId: input.creatorId,
    propertyId: input.propertyId,
    bookingId: input.bookingId,
    bookingReference: input.bookingReference,
    status,
    commissionRatePercent: rate,
    bookingValueVnd,
    estimatedCommissionVnd,
    payableCommissionVnd,
    clickedAt: nowIso,
    expiresAt: new Date(nowMs + windowDays * 86400000).toISOString(),
    updatedAt: nowIso,
    windowDays,
    history: [{ status, at: nowIso, note: input.note ?? `status_${status.toLowerCase()}` }],
    isDemoSimulation: true,
  };

  return { record, duplicate: false };
}

export function transitionAttributionStatus(
  record: AttributionRecord,
  nextStatus: AttributionStatus,
  note: string,
  nowMs: number = Date.now()
): AttributionRecord {
  // Cancelled/refunded records never revert to payable without a new booking
  if ((record.status === 'CANCELLED' || record.status === 'REFUNDED') && nextStatus === 'ELIGIBLE') {
    return record;
  }
  const nowIso = new Date(nowMs).toISOString();
  const payable =
    nextStatus === 'CANCELLED' || nextStatus === 'REFUNDED'
      ? 0
      : computePayableCommissionVnd(nextStatus, record.estimatedCommissionVnd);

  return {
    ...record,
    status: nextStatus,
    payableCommissionVnd: payable,
    updatedAt: nowIso,
    history: [...record.history, { status: nextStatus, at: nowIso, note }],
  };
}

export function reverseAttributionForBooking(
  records: AttributionRecord[],
  bookingId: string,
  reason: 'CANCELLED' | 'REFUNDED' = 'CANCELLED',
  nowMs: number = Date.now()
): AttributionRecord[] {
  return records.map((r) =>
    r.bookingId === bookingId && r.status !== reason
      ? transitionAttributionStatus(r, reason, `reversed_on_booking_${reason.toLowerCase()}`, nowMs)
      : r
  );
}

export function isAttributionWithinWindow(record: AttributionRecord, nowMs: number = Date.now()): boolean {
  return new Date(record.expiresAt).getTime() > nowMs;
}
