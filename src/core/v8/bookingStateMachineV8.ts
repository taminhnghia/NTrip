/**
 * NTRIP V8.0 UNIFIED — Universal 14-State Booking Machine & Half-Open Availability Engine
 * Strictly validates actor, tenant scope, state transitions, dates, and peak concurrency.
 */

import type { UnifiedRole } from './ntripOneCore';

export type BookingStateV8 =
  | 'draft'
  | 'held'
  | 'pending_confirmation'
  | 'pending_payment'
  | 'confirmed'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'no_show'
  | 'refund_requested'
  | 'refunded'
  | 'disputed';

export const BOOKING_STATES_V8: readonly BookingStateV8[] = [
  'draft',
  'held',
  'pending_confirmation',
  'pending_payment',
  'confirmed',
  'checked_in',
  'in_progress',
  'completed',
  'cancelled',
  'expired',
  'no_show',
  'refund_requested',
  'refunded',
  'disputed',
] as const;

export const ALLOWED_TRANSITIONS_V8: Record<BookingStateV8, readonly BookingStateV8[]> = {
  draft: ['held', 'pending_confirmation', 'pending_payment', 'cancelled'],
  held: ['pending_payment', 'pending_confirmation', 'confirmed', 'expired', 'cancelled'],
  pending_confirmation: ['pending_payment', 'confirmed', 'cancelled', 'expired'],
  pending_payment: ['confirmed', 'cancelled', 'expired'],
  confirmed: ['checked_in', 'cancelled', 'no_show', 'refund_requested', 'disputed'],
  checked_in: ['in_progress', 'completed', 'disputed'],
  in_progress: ['completed', 'disputed'],
  completed: ['refund_requested', 'disputed'],
  cancelled: ['refund_requested'],
  expired: [],
  no_show: ['refund_requested', 'disputed'],
  refund_requested: ['refunded', 'disputed', 'confirmed'],
  refunded: [],
  disputed: ['refunded', 'completed', 'cancelled'],
};

const PRIVILEGED_ONLY_TARGETS = new Set<BookingStateV8>([
  'confirmed',
  'checked_in',
  'in_progress',
  'completed',
  'no_show',
  'refunded',
]);

const MERCHANT_OR_ADMIN_ROLES = new Set<UnifiedRole>([
  'business_owner',
  'branch_manager',
  'front_desk',
  'cashier',
  'service_staff',
  'finance_staff',
  'support_agent',
  'platform_admin',
  'super_admin',
]);

const FINANCE_OR_ADMIN_ROLES = new Set<UnifiedRole>([
  'finance_staff',
  'platform_admin',
  'super_admin',
]);

export interface BookingTransitionInput {
  from: BookingStateV8;
  to: BookingStateV8;
  actorRole: UnifiedRole;
  actorTenantId?: string;
  bookingTenantId: string;
  isOwnerCustomer?: boolean;
}

export interface BookingTransitionResult {
  ok: boolean;
  code: 'OK' | 'INVALID_TRANSITION' | 'FORBIDDEN_ROLE' | 'TENANT_MISMATCH';
  message: string;
}

export function validateBookingTransition(input: BookingTransitionInput): BookingTransitionResult {
  const allowedNext = ALLOWED_TRANSITIONS_V8[input.from];
  if (!allowedNext || !allowedNext.includes(input.to)) {
    return {
      ok: false,
      code: 'INVALID_TRANSITION',
      message: `Transition ${input.from} -> ${input.to} is not permitted.`,
    };
  }

  const isPlatformAdmin = input.actorRole === 'platform_admin' || input.actorRole === 'super_admin';

  if (input.actorRole === 'customer') {
    if (!input.isOwnerCustomer) {
      return { ok: false, code: 'FORBIDDEN_ROLE', message: 'Customer does not own this booking.' };
    }
    if (PRIVILEGED_ONLY_TARGETS.has(input.to)) {
      return {
        ok: false,
        code: 'FORBIDDEN_ROLE',
        message: `Customers cannot transition booking directly to "${input.to}".`,
      };
    }
    return { ok: true, code: 'OK', message: 'Transition authorized.' };
  }

  if (!isPlatformAdmin && input.actorTenantId !== input.bookingTenantId) {
    return {
      ok: false,
      code: 'TENANT_MISMATCH',
      message: 'Cross-tenant booking mutation rejected.',
    };
  }

  if (input.to === 'refunded' && !FINANCE_OR_ADMIN_ROLES.has(input.actorRole)) {
    return {
      ok: false,
      code: 'FORBIDDEN_ROLE',
      message: 'Only finance or platform admin may mark a booking refunded.',
    };
  }

  if (PRIVILEGED_ONLY_TARGETS.has(input.to) && !MERCHANT_OR_ADMIN_ROLES.has(input.actorRole)) {
    return {
      ok: false,
      code: 'FORBIDDEN_ROLE',
      message: `Role "${input.actorRole}" cannot transition booking to "${input.to}".`,
    };
  }

  return { ok: true, code: 'OK', message: 'Transition authorized.' };
}

// ============================================================================
// Half-Open Interval [startMs, endMs) & Peak Concurrent Resource Consumption
// ============================================================================

export interface ResourceReservationSlice {
  id: string;
  startIso: string;
  endIso: string;
  quantity: number;
  bufferMinutesBefore?: number;
  bufferMinutesAfter?: number;
}

export interface IntervalCheckResult {
  valid: boolean;
  conflict: boolean;
  peakUsed: number;
  capacity: number;
  reason?: string;
}

export function checkHalfOpenAvailability(
  capacity: number,
  existing: readonly ResourceReservationSlice[],
  candidate: ResourceReservationSlice
): IntervalCheckResult {
  if (!Number.isInteger(capacity) || capacity <= 0) {
    return { valid: false, conflict: true, peakUsed: 0, capacity, reason: 'Invalid resource capacity.' };
  }
  const cStartRaw = Date.parse(candidate.startIso);
  const cEndRaw = Date.parse(candidate.endIso);
  if (!Number.isFinite(cStartRaw) || !Number.isFinite(cEndRaw) || cEndRaw <= cStartRaw) {
    return { valid: false, conflict: true, peakUsed: 0, capacity, reason: 'Invalid interval: end must be strictly after start.' };
  }
  if (!Number.isInteger(candidate.quantity) || candidate.quantity <= 0) {
    return { valid: false, conflict: true, peakUsed: 0, capacity, reason: 'Quantity must be a positive integer.' };
  }

  const cStart = cStartRaw - (candidate.bufferMinutesBefore ?? 0) * 60_000;
  const cEnd = cEndRaw + (candidate.bufferMinutesAfter ?? 0) * 60_000;

  // Sweep-line events on overlapping slices using strict half-open [start, end)
  const events: Array<{ time: number; delta: number }> = [
    { time: cStart, delta: candidate.quantity },
    { time: cEnd, delta: -candidate.quantity },
  ];

  for (const slice of existing) {
    const sRaw = Date.parse(slice.startIso);
    const eRaw = Date.parse(slice.endIso);
    if (!Number.isFinite(sRaw) || !Number.isFinite(eRaw) || eRaw <= sRaw) continue;
    const s = sRaw - (slice.bufferMinutesBefore ?? 0) * 60_000;
    const e = eRaw + (slice.bufferMinutesAfter ?? 0) * 60_000;
    if (e <= cStart || s >= cEnd) continue; // adjacent [10,12) and [12,14) do NOT overlap
    events.push({ time: Math.max(s, cStart), delta: slice.quantity });
    events.push({ time: Math.min(e, cEnd), delta: -slice.quantity });
  }

  // Sort by time; process releases (-delta) BEFORE acquisitions (+delta) at exact boundary
  events.sort((a, b) => (a.time !== b.time ? a.time - b.time : a.delta - b.delta));

  let current = 0;
  let peakUsed = 0;
  for (const ev of events) {
    current += ev.delta;
    if (current > peakUsed) peakUsed = current;
  }

  return {
    valid: true,
    conflict: peakUsed > capacity,
    peakUsed,
    capacity,
    reason: peakUsed > capacity ? `Peak concurrent demand ${peakUsed} exceeds capacity ${capacity}.` : undefined,
  };
}
