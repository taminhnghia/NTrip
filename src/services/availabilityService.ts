import { addDays, differenceInCalendarDays, isValid, parseISO } from 'date-fns';
import type {
  AvailabilityReasonCode,
  AvailabilityRequest,
  AvailabilityResult,
  CancellationPreview,
  DemoBooking,
  InventoryDate,
  InventoryHold,
  Property,
  RoomAllocation,
  RoomInventory,
  RoomType,
} from '@/types';
import { formatIsoDate, getNightsList, isWeekendNight, validateDateRange } from '@/utils/date';
import { getDiscountedNightlyPrice } from './pricingService';

export const DEFAULT_HOLD_DURATION_MS = 10 * 60 * 1000; // 10 minutes
export const INVENTORY_HORIZON_DAYS = 90;

/**
 * Generates deterministic rolling inventory relative to a reference date (defaults to today).
 * Ensures demo dates never expire and include realistic scenarios:
 * - Scenario B: sold-out middle night (day +5 on prop-2)
 * - Scenario E: min stay 2 nights on weekends/villas
 * - Scenario J: last available room (prop-3 room-1 day +3..+6)
 * - Maintenance & closed dates
 */
export function buildInitialInventoryMap(
  properties: Property[],
  referenceDate: Date = new Date()
): Record<string, RoomInventory> {
  const map: Record<string, RoomInventory> = {};

  for (let pIdx = 0; pIdx < properties.length; pIdx++) {
    const prop = properties[pIdx];
    for (let rIdx = 0; rIdx < prop.roomTypes.length; rIdx++) {
      const room = prop.roomTypes[rIdx];
      const key = makeInventoryKey(prop.id, room.id);
      const dates: RoomInventory['dates'] = {};
      const physical = Math.max(1, room.inventoryCount);

      for (let d = 0; d < INVENTORY_HORIZON_DAYS; d++) {
        const current = addDays(referenceDate, d);
        const iso = formatIsoDate(current);
        const weekend = isWeekendNight(current);

        let reservedCount = weekend && physical > 2 && (pIdx + d) % 3 === 0 ? 1 : 0;
        let blockedCount = 0;
        let maintenanceCount = 0;
        let closed = false;
        let minStayNights = room.minStayNights ?? prop.minStayNights ?? 1;
        const maxStayNights = room.maxStayNights ?? prop.maxStayNights ?? 30;
        let rateOverrideVnd: number | undefined;
        let seasonalMultiplier = prop.seasonalMultiplier;
        let promoPercent = prop.discountPercent;

        // Deterministic Scenario B: prop-2 first room sold out on day +5
        if (prop.id === 'prop-2' && rIdx === 0 && d === 5) {
          reservedCount = physical;
        }
        // Deterministic Scenario J: prop-3 first room has only 1 room left on days +2..+6
        if (prop.id === 'prop-3' && rIdx === 0 && d >= 2 && d <= 6) {
          reservedCount = Math.max(0, physical - 1);
        }
        // Deterministic maintenance block on periodic room dates (far enough not to block prop-1 default)
        if (pIdx >= 4 && pIdx % 7 === 0 && rIdx === 0 && d === 11) {
          maintenanceCount = physical;
        }
        // Deterministic closed date on periodic room dates
        if (pIdx >= 5 && pIdx % 9 === 0 && rIdx === 0 && d === 16) {
          closed = true;
        }
        // Higher weekend demand multiplier
        if (weekend && (prop.category === 'villa' || prop.category === 'resort')) {
          minStayNights = Math.max(minStayNights, 2);
        }
        // Special holiday/peak uplift example (day +20..+22)
        if (d >= 20 && d <= 22) {
          seasonalMultiplier = Number((seasonalMultiplier * 1.15).toFixed(2));
        }

        dates[iso] = {
          physicalCount: physical,
          reservedCount: Math.min(physical, reservedCount),
          heldCount: 0,
          blockedCount,
          maintenanceCount,
          closed,
          minStayNights,
          maxStayNights,
          rateOverrideVnd,
          seasonalMultiplier,
          promoPercent,
        };
      }

      map[key] = {
        propertyId: prop.id,
        roomId: room.id,
        physicalCount: physical,
        dates,
      };
    }
  }

  return map;
}

export function makeInventoryKey(propertyId: string, roomId: string): string {
  return `${propertyId}::${roomId}`;
}

export function computeDateAvailability(
  inv: RoomInventory | undefined,
  room: RoomType,
  isoDate: string,
  activeHolds: InventoryHold[],
  confirmedBookings: DemoBooking[],
  excludeHoldId?: string,
  nowMs: number = Date.now()
): InventoryDate {
  const physical = inv?.physicalCount ?? room.inventoryCount;
  const base = inv?.dates[isoDate];
  const baseReserved = base?.reservedCount ?? 0;
  const blocked = base?.blockedCount ?? 0;
  const maintenance = base?.maintenanceCount ?? 0;
  const closed = base?.closed ?? false;
  const minStayNights = base?.minStayNights ?? room.minStayNights ?? 1;
  const maxStayNights = base?.maxStayNights ?? room.maxStayNights ?? 30;

  // Dynamic confirmed overlapping bookings (check-in inclusive, check-out exclusive)
  // NOTE: Skip bookings that already mutated baseReserved or use booking-level count cleanly
  let dynamicConfirmed = 0;
  for (const b of confirmedBookings) {
    if (b.bookingStatus === 'CANCELLED' || b.bookingStatus === 'REFUNDED') continue;
    if (b.propertyId !== room.propertyId) continue;
    if (isoDate >= b.checkIn && isoDate < b.checkOut) {
      const allocs = b.allocations?.length
        ? b.allocations
        : [{ roomId: b.roomId, quantity: b.rooms }];
      for (const a of allocs) {
        if (a.roomId === room.id) dynamicConfirmed += a.quantity;
      }
    }
  }

  // Active non-expired holds (check-in inclusive, check-out exclusive)
  let heldCount = 0;
  for (const h of activeHolds) {
    if (h.status !== 'ACTIVE') continue;
    if (excludeHoldId && h.id === excludeHoldId) continue;
    if (new Date(h.expiresAt).getTime() <= nowMs) continue;
    if (h.propertyId !== room.propertyId) continue;
    if (isoDate >= h.checkIn && isoDate < h.checkOut) {
      for (const a of h.allocations) {
        if (a.roomId === room.id) heldCount += a.quantity;
      }
    }
  }

  const totalReserved = baseReserved + dynamicConfirmed;
  const availableCount = closed
    ? 0
    : Math.max(0, physical - totalReserved - heldCount - blocked - maintenance);

  return {
    date: isoDate,
    physicalCount: physical,
    reservedCount: totalReserved,
    heldCount,
    blockedCount: blocked,
    maintenanceCount: maintenance,
    closed,
    minStayNights,
    maxStayNights,
    availableCount,
    rateOverrideVnd: base?.rateOverrideVnd,
    seasonalMultiplier: base?.seasonalMultiplier,
    promoPercent: base?.promoPercent,
  };
}

export function checkAvailability(
  request: AvailabilityRequest,
  properties: Property[],
  inventoryMap: Record<string, RoomInventory>,
  holds: InventoryHold[],
  bookings: DemoBooking[],
  nowMs: number = Date.now(),
  skipSuggestions: boolean = false
): AvailabilityResult {
  const reasons: AvailabilityResult['reasons'] = [];
  const property = properties.find((p) => p.id === request.propertyId);

  if (!property) {
    return {
      available: false,
      nights: 0,
      reasons: [{ code: 'property_not_found' }],
      nightlyBreakdown: [],
      remainingAtBottleneck: 0,
    };
  }
  if (property.isActive === false) {
    reasons.push({ code: 'property_inactive' });
  }

  const dateCheck = validateDateRange(request.checkIn, request.checkOut);
  if (!dateCheck.valid) {
    return {
      available: false,
      nights: 0,
      reasons: [...reasons, { code: 'invalid_dates', detail: dateCheck.error }],
      nightlyBreakdown: [],
      remainingAtBottleneck: 0,
    };
  }

  const nightsList = getNightsList(request.checkIn, request.checkOut);
  const nights = nightsList.length;

  // Validate child ages when children > 0
  const childAges = request.childAges ?? [];
  if (request.children > 0) {
    for (const age of childAges) {
      if (!Number.isFinite(age) || age < 0 || age > 17) {
        reasons.push({ code: 'child_age_invalid', detail: age });
      }
    }
  }

  if (!request.allocations || request.allocations.length === 0) {
    return {
      available: false,
      nights,
      reasons: [...reasons, { code: 'invalid_quantity' }],
      nightlyBreakdown: [],
      remainingAtBottleneck: 0,
    };
  }

  // Merge duplicate room IDs safely to prevent double-checking blind spots
  const merged = new Map<string, number>();
  for (const alloc of request.allocations) {
    if (!Number.isInteger(alloc.quantity) || alloc.quantity <= 0) {
      reasons.push({ code: 'invalid_quantity', roomId: alloc.roomId, detail: alloc.quantity });
      continue;
    }
    merged.set(alloc.roomId, (merged.get(alloc.roomId) ?? 0) + alloc.quantity);
  }

  let totalAdultsCap = 0;
  let totalChildrenCap = 0;
  let totalGuestsCap = 0;
  let bottleneck = Number.POSITIVE_INFINITY;
  const nightlyBreakdown: AvailabilityResult['nightlyBreakdown'] = [];

  for (const [roomId, qty] of merged.entries()) {
    const room = property.roomTypes.find((r) => r.id === roomId);
    if (!room) {
      // Distinguish room not existing vs belonging to another property
      const belongsElsewhere = properties.some((p) => p.id !== property.id && p.roomTypes.some((r) => r.id === roomId));
      reasons.push({ code: belongsElsewhere ? 'room_mismatch' : 'room_not_found', roomId });
      continue;
    }

    const policy = room.occupancyPolicy;
    totalAdultsCap += (policy?.maxAdults ?? room.maxGuests) * qty;
    totalChildrenCap += (policy?.maxChildren ?? room.maxGuests) * qty;
    totalGuestsCap += (policy?.maxTotalGuests ?? room.maxGuests) * qty;

    const inv = inventoryMap[makeInventoryKey(property.id, room.id)];
    for (const dateObj of nightsList) {
      const iso = formatIsoDate(dateObj);
      const dayInv = computeDateAvailability(inv, room, iso, holds, bookings, request.excludeHoldId, nowMs);
      bottleneck = Math.min(bottleneck, dayInv.availableCount);
      nightlyBreakdown.push({
        date: iso,
        roomId: room.id,
        availableCount: dayInv.availableCount,
        requestedCount: qty,
        closed: dayInv.closed,
      });

      if (dayInv.closed) {
        reasons.push({ code: 'closed_date', date: iso, roomId });
      } else if (dayInv.availableCount === 0) {
        reasons.push({ code: 'sold_out_date', date: iso, roomId });
      } else if (dayInv.availableCount < qty) {
        reasons.push({
          code: 'insufficient_inventory',
          date: iso,
          roomId,
          detail: dayInv.availableCount,
        });
      }

      if (nights < dayInv.minStayNights) {
        if (!reasons.some((r) => r.code === 'min_stay_not_met' && r.roomId === roomId)) {
          reasons.push({ code: 'min_stay_not_met', date: iso, roomId, detail: dayInv.minStayNights });
        }
      }
      if (nights > dayInv.maxStayNights) {
        if (!reasons.some((r) => r.code === 'max_stay_exceeded' && r.roomId === roomId)) {
          reasons.push({ code: 'max_stay_exceeded', date: iso, roomId, detail: dayInv.maxStayNights });
        }
      }
    }
  }

  const totalRequestedGuests = request.adults + request.children;
  if (request.adults < 1) {
    reasons.push({ code: 'adults_exceeded', detail: request.adults });
  } else if (merged.size > 0 && request.adults > totalAdultsCap) {
    reasons.push({ code: 'adults_exceeded', detail: totalAdultsCap });
  }
  if (merged.size > 0 && request.children > totalChildrenCap) {
    reasons.push({ code: 'children_exceeded', detail: totalChildrenCap });
  }
  if (merged.size > 0 && totalRequestedGuests > totalGuestsCap) {
    reasons.push({ code: 'occupancy_exceeded', detail: totalGuestsCap });
  }

  const available = reasons.length === 0;
  const result: AvailabilityResult = {
    available,
    nights,
    reasons,
    nightlyBreakdown,
    remainingAtBottleneck: bottleneck === Number.POSITIVE_INFINITY ? 0 : bottleneck,
  };

  if (!available && !skipSuggestions) {
    result.suggestedAlternativeDates = findAlternativeAvailableDates(
      request,
      properties,
      inventoryMap,
      holds,
      bookings,
      nowMs
    );
  }

  return result;
}

export function findAlternativeAvailableDates(
  request: AvailabilityRequest,
  properties: Property[],
  inventoryMap: Record<string, RoomInventory>,
  holds: InventoryHold[],
  bookings: DemoBooking[],
  nowMs: number = Date.now()
): Array<{ checkIn: string; checkOut: string }> {
  const start = parseISO(request.checkIn);
  const end = parseISO(request.checkOut);
  if (!isValid(start) || !isValid(end)) return [];
  const duration = Math.max(1, differenceInCalendarDays(end, start));
  const offsets = [1, -1, 2, -2, 3, 7];
  const suggestions: Array<{ checkIn: string; checkOut: string }> = [];
  const todayStr = formatIsoDate(new Date(nowMs));

  for (const offset of offsets) {
    const candStart = addDays(start, offset);
    const candCheckIn = formatIsoDate(candStart);
    if (candCheckIn < todayStr) continue;
    const candCheckOut = formatIsoDate(addDays(candStart, duration));

    const probe = checkAvailability(
      { ...request, checkIn: candCheckIn, checkOut: candCheckOut },
      properties,
      inventoryMap,
      holds,
      bookings,
      nowMs,
      true
    );
    if (probe.available) {
      suggestions.push({ checkIn: candCheckIn, checkOut: candCheckOut });
      if (suggestions.length >= 3) break;
    }
  }
  return suggestions;
}

export function createInventoryHoldRecord(
  request: {
    propertyId: string;
    checkIn: string;
    checkOut: string;
    adults: number;
    children: number;
    childAges: number[];
    allocations: RoomAllocation[];
    idempotencyKey?: string;
    checkoutIdentity?: string;
  },
  durationMs: number = DEFAULT_HOLD_DURATION_MS,
  nowMs: number = Date.now()
): InventoryHold {
  const idempotencyKey =
    request.idempotencyKey || `idem-${request.propertyId}-${request.checkIn}-${request.checkOut}-${nowMs}`;
  return {
    id: `hold-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    idempotencyKey,
    checkoutIdentity: request.checkoutIdentity,
    propertyId: request.propertyId,
    checkIn: request.checkIn,
    checkOut: request.checkOut,
    adults: request.adults,
    children: request.children,
    childAges: [...request.childAges],
    allocations: request.allocations.map((a) => ({ ...a })),
    createdAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + durationMs).toISOString(),
    status: 'ACTIVE',
  };
}

export function pruneExpiredHolds(holds: InventoryHold[], nowMs: number = Date.now()): InventoryHold[] {
  return holds.map((h) =>
    h.status === 'ACTIVE' && new Date(h.expiresAt).getTime() <= nowMs
      ? { ...h, status: 'EXPIRED' }
      : h
  );
}

export function isHoldValid(hold: InventoryHold | undefined, nowMs: number = Date.now()): boolean {
  if (!hold) return false;
  return hold.status === 'ACTIVE' && new Date(hold.expiresAt).getTime() > nowMs;
}

export function getCalendarDaySummaries(
  property: Property,
  monthStartDate: Date,
  daysInMonth: number,
  inventoryMap: Record<string, RoomInventory>,
  holds: InventoryHold[],
  bookings: DemoBooking[],
  nowMs: number = Date.now()
): Array<{
  date: string;
  minNightlyVnd: number;
  available: boolean;
  closed: boolean;
  minStayNights: number;
  weekend: boolean;
  hasPromo: boolean;
}> {
  const out = [];
  for (let i = 0; i < daysInMonth; i++) {
    const d = addDays(monthStartDate, i);
    const iso = formatIsoDate(d);
    const weekend = isWeekendNight(d);
    let minPrice = Number.POSITIVE_INFINITY;
    let anyAvailable = false;
    let allClosed = true;
    let minStay = property.minStayNights;

    for (const room of property.roomTypes) {
      const dayInv = computeDateAvailability(
        inventoryMap[makeInventoryKey(property.id, room.id)],
        room,
        iso,
        holds,
        bookings,
        undefined,
        nowMs
      );
      if (!dayInv.closed) allClosed = false;
      if (dayInv.availableCount > 0 && !dayInv.closed) {
        anyAvailable = true;
        const raw = dayInv.rateOverrideVnd ?? (weekend ? room.weekendPriceVnd : room.basePriceVnd);
        const eff = getDiscountedNightlyPrice(
          Math.round(raw * (dayInv.seasonalMultiplier ?? property.seasonalMultiplier)),
          dayInv.promoPercent ?? property.discountPercent
        );
        minPrice = Math.min(minPrice, eff);
        minStay = Math.min(minStay, dayInv.minStayNights);
      }
    }

    out.push({
      date: iso,
      minNightlyVnd: minPrice === Number.POSITIVE_INFINITY ? property.basePriceVnd : minPrice,
      available: anyAvailable,
      closed: allClosed,
      minStayNights: minStay,
      weekend,
      hasPromo: property.discountPercent > 0,
    });
  }
  return out;
}

export function buildCancellationPreview(
  booking: DemoBooking,
  now: Date = new Date()
): CancellationPreview {
  const originalPaidVnd =
    booking.paymentStatus === 'PAID'
      ? booking.priceSnapshot.totalPayableVnd
      : booking.paymentStatus === 'DEPOSIT_PAID'
        ? booking.priceSnapshot.depositAmountVnd
        : 0;

  const deadline = parseISO(booking.cancellationDeadlineIso);
  const withinFreeWindow = isValid(deadline) && now.getTime() <= deadline.getTime();

  let feePercent = 0;
  if (!withinFreeWindow) {
    feePercent =
      booking.cancellationPolicy === 'flexible'
        ? 25
        : booking.cancellationPolicy === 'moderate'
          ? 50
          : 100;
  }

  const cancellationFeeVnd = Math.round((originalPaidVnd * feePercent) / 100);
  const estimatedRefundVnd = Math.max(0, originalPaidVnd - cancellationFeeVnd);

  return {
    originalPaidVnd,
    cancellationFeeVnd,
    estimatedRefundVnd,
    policyLabel: booking.cancellationPolicy,
    withinFreeWindow,
    refundMethodLabel: 'Demo local refund simulation (VND)',
  };
}

export function getAllocationsForRoom(roomId: string, quantity = 1): RoomAllocation[] {
  return [{ roomId, quantity }];
}
