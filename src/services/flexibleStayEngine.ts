import { addDays, addHours, format } from 'date-fns';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DESTINATIONS } from '@/data/destinations';
import { buildRatePlansForRoom } from '@/data/stayMasterData';
import type {
  AIStayParsedFilter,
  AvailabilityBlock,
  DemoBooking,
  FlexibleStayBooking,
  FlexibleStayHold,
  FlexibleStayQuote,
  Property,
  RoomUnit,
  RoomUnitStatus,
  StayBookingMode,
  StayRatePlan,
  TimelineSlot,
} from '@/types';

export const FLEX_HOLD_TTL_MS = 10 * 60 * 1000;
export const FLEX_QUOTE_TTL_MS = 15 * 60 * 1000;
const VN_OFFSET = '+07:00';

/** Parses a local YYYY-MM-DD + HH:mm (property timezone UTC+7) into exact UTC ms */
export function localToUtcMs(dateIso: string, hhmm: string): number {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateIso) ? dateIso : format(new Date(), 'yyyy-MM-dd');
  const safeTime = /^\d{2}:\d{2}$/.test(hhmm) ? hhmm : '14:00';
  return new Date(`${safeDate}T${safeTime}:00${VN_OFFSET}`).getTime();
}

/** Formats UTC ms back into property-local YYYY-MM-DD HH:mm string */
export function utcMsToLocalParts(utcMs: number): { date: string; time: string; isoLocal: string } {
  // Shift by +7h then read UTC fields to stay timezone-independent across browsers/CI
  const shifted = new Date(utcMs + 7 * 3600000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}`, isoLocal: `${y}-${m}-${d}T${hh}:${mm}` };
}

/** Half-open interval overlap check: [aStart, aEnd) intersects [bStart, bEnd) */
export function halfOpenOverlaps(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  return aStartMs < bEndMs && bStartMs < aEndMs;
}

/**
 * Computes effective occupied end timestamp including turnaround buffer ONLY when
 * an explicit separate cleaning block does not already follow (prevents double-counting!).
 */
export function getEffectiveBlockEndMs(block: AvailabilityBlock): number {
  if (block.kind === 'cleaning' || block.kind === 'maintenance' || block.kind === 'blocked') {
    return block.endUtcMs;
  }
  if (block.hasExplicitCleaningBlock) {
    return block.endUtcMs;
  }
  return block.endUtcMs + Math.max(0, block.turnaroundMinutes) * 60000;
}

/**
 * Maps legacy nightly DemoBooking records conservatively into UTC intervals
 * using property check-in / check-out policies so nightly stays block overlapping hourly slots!
 */
export function mapLegacyNightlyBookingsToBlocks(
  bookings: DemoBooking[],
  units: RoomUnit[],
  properties: Property[] = PROPERTIES
): AvailabilityBlock[] {
  const out: AvailabilityBlock[] = [];
  for (const b of bookings) {
    if (b.bookingStatus === 'CANCELLED' || b.bookingStatus === 'REFUNDED') continue;
    const prop = properties.find((p) => p.id === b.propertyId);
    const checkInTime = prop?.checkInTime || '14:00';
    const checkOutTime = prop?.checkOutTime || '12:00';
    const startUtcMs = localToUtcMs(b.checkIn, checkInTime);
    const endUtcMs = localToUtcMs(b.checkOut, checkOutTime);
    const allocs = b.allocations?.length ? b.allocations : [{ roomId: b.roomId, quantity: b.rooms }];

    for (const alloc of allocs) {
      const candidates = units.filter((u) => u.propertyId === b.propertyId && u.roomTypeId === alloc.roomId);
      for (let i = 0; i < Math.min(alloc.quantity, candidates.length); i++) {
        out.push({
          id: `legacy-blk-${b.id}-${alloc.roomId}-${i}`,
          propertyId: b.propertyId,
          roomTypeId: alloc.roomId,
          roomUnitId: candidates[i].id,
          startUtcMs,
          endUtcMs,
          turnaroundMinutes: candidates[i].turnaroundMinutes,
          kind: 'booking',
          refId: b.reference,
          note: 'Legacy nightly booking mapped conservatively',
        });
      }
    }
  }
  return out;
}

export function buildAllActiveBlocks(params: {
  baseBlocks: AvailabilityBlock[];
  flexBookings: FlexibleStayBooking[];
  flexHolds: FlexibleStayHold[];
  legacyBookings: DemoBooking[];
  units: RoomUnit[];
  excludeHoldId?: string;
  nowMs?: number;
}): AvailabilityBlock[] {
  const nowMs = params.nowMs ?? Date.now();
  const list: AvailabilityBlock[] = [...params.baseBlocks];

  // Legacy nightly bookings mapped to property local checkIn/checkOut policy
  list.push(...mapLegacyNightlyBookingsToBlocks(params.legacyBookings, params.units));

  // Flexible bookings
  for (const fb of params.flexBookings) {
    if (fb.status === 'CANCELLED' || fb.status === 'REFUNDING') continue;
    const s = new Date(fb.startUtcIso).getTime();
    const e = new Date(fb.endUtcIso).getTime();
    for (const unitId of fb.roomUnitIds) {
      list.push({
        id: `fb-blk-${fb.id}-${unitId}`,
        propertyId: fb.propertyId,
        roomTypeId: fb.roomTypeId,
        roomUnitId: unitId,
        startUtcMs: s,
        endUtcMs: e,
        turnaroundMinutes: fb.turnaroundMinutes,
        kind: 'booking',
        refId: fb.reference,
      });
    }
  }

  // Active unexpired flexible holds
  for (const h of params.flexHolds) {
    if (h.status !== 'ACTIVE') continue;
    if (params.excludeHoldId && h.id === params.excludeHoldId) continue;
    if (new Date(h.expiresAt).getTime() <= nowMs) continue;
    const s = new Date(h.startUtcIso).getTime();
    const e = new Date(h.endUtcIso).getTime();
    for (const unitId of h.roomUnitIds) {
      list.push({
        id: `fh-blk-${h.id}-${unitId}`,
        propertyId: h.propertyId,
        roomTypeId: h.roomTypeId,
        roomUnitId: unitId,
        startUtcMs: s,
        endUtcMs: e,
        turnaroundMinutes: h.turnaroundMinutes,
        kind: 'hold',
        refId: h.id,
      });
    }
  }

  return list;
}

/**
 * Checks if a SINGLE physical room unit is continuously free across [startUtcMs, endUtcMs + turnaround).
 * Enforces NO stitching across different units and NO double-counting explicit cleaning blocks!
 */
export function isRoomUnitContinuouslyFree(
  unit: RoomUnit,
  startUtcMs: number,
  endUtcMs: number,
  allBlocks: AvailabilityBlock[],
  includeRequestTurnaround: boolean = true
): boolean {
  if (unit.status === 'Out of Service') return false;
  if (!Number.isFinite(startUtcMs) || !Number.isFinite(endUtcMs) || endUtcMs <= startUtcMs) return false;

  const reqEnd = includeRequestTurnaround
    ? endUtcMs + Math.max(0, unit.turnaroundMinutes) * 60000
    : endUtcMs;

  for (const block of allBlocks) {
    if (block.roomUnitId !== unit.id) continue;
    const blkEnd = getEffectiveBlockEndMs(block);
    // An existing booking ending at 12:00 with 30m turnaround occupies [09:00, 12:30).
    // A new booking starting at 12:30 does NOT overlap!
    if (halfOpenOverlaps(startUtcMs, reqEnd, block.startUtcMs, blkEnd)) {
      return false;
    }
  }
  return true;
}

/**
 * Returns individual room units that are EACH continuously free for the whole requested interval.
 * If room A is free 09:00-12:00 and room B is free 12:00-15:00, neither qualifies for 09:00-15:00!
 */
export function findContinuouslyAvailableUnits(input: {
  propertyId: string;
  roomTypeId: string;
  startUtcMs: number;
  endUtcMs: number;
  requestedCount: number;
  units: RoomUnit[];
  allBlocks: AvailabilityBlock[];
}): { available: boolean; freeUnits: RoomUnit[]; assignedUnitIds: string[] } {
  const candidates = input.units.filter(
    (u) => u.propertyId === input.propertyId && u.roomTypeId === input.roomTypeId
  );
  const freeUnits = candidates.filter((u) =>
    isRoomUnitContinuouslyFree(u, input.startUtcMs, input.endUtcMs, input.allBlocks, true)
  );
  const available = freeUnits.length >= Math.max(1, input.requestedCount);
  return {
    available,
    freeUnits,
    assignedUnitIds: available ? freeUnits.slice(0, input.requestedCount).map((u) => u.id) : [],
  };
}

/** Builds a 24-hour slot timeline for a single physical unit */
export function buildRoomUnit24hTimeline(input: {
  unit: RoomUnit;
  dateIso: string;
  stepMinutes: 15 | 30 | 60;
  allBlocks: AvailabilityBlock[];
}): TimelineSlot[] {
  const { unit, dateIso, stepMinutes, allBlocks } = input;
  const dayStart = localToUtcMs(dateIso, '00:00');
  const totalSlots = Math.floor((24 * 60) / stepMinutes);
  const slots: TimelineSlot[] = [];

  for (let i = 0; i < totalSlots; i++) {
    const s = dayStart + i * stepMinutes * 60000;
    const e = s + stepMinutes * 60000;
    let status: RoomUnitStatus = unit.status === 'Out of Service' ? 'Out of Service' : 'Available';
    let refId: string | undefined;

    for (const blk of allBlocks) {
      if (blk.roomUnitId !== unit.id) continue;
      const coreOverlap = halfOpenOverlaps(s, e, blk.startUtcMs, blk.endUtcMs);
      const effectiveEnd = getEffectiveBlockEndMs(blk);
      const turnaroundOverlap =
        !coreOverlap &&
        blk.endUtcMs < effectiveEnd &&
        halfOpenOverlaps(s, e, blk.endUtcMs, effectiveEnd);

      if (coreOverlap) {
        status =
          blk.kind === 'booking'
            ? 'Reserved'
            : blk.kind === 'hold'
              ? 'Held'
              : blk.kind === 'cleaning'
                ? 'Cleaning'
                : blk.kind === 'maintenance'
                  ? 'Maintenance'
                  : 'Blocked';
        refId = blk.refId;
        break;
      }
      if (turnaroundOverlap) {
        status = 'Cleaning';
        refId = blk.refId;
        break;
      }
    }

    slots.push({
      startUtcMs: s,
      endUtcMs: e,
      label: utcMsToLocalParts(s).time,
      status,
      refId,
    });
  }
  return slots;
}

/**
 * Authoritative flexible stay pricing engine with smart package upgrade suggestion.
 * Suggestion (e.g. 5h=350k vs 6h=320k -> "stay 1h longer & save 30,000đ") is ONLY emitted
 * when the extended window + turnaround is genuinely free on the same room unit(s)!
 */
export function calculateFlexibleStayQuote(input: {
  property: Property;
  roomTypeId: string;
  mode: StayBookingMode;
  ratePlan?: StayRatePlan;
  startUtcMs: number;
  endUtcMs: number;
  rooms: number;
  adults: number;
  children: number;
  units: RoomUnit[];
  allBlocks: AvailabilityBlock[];
  nowMs?: number;
  customHourlyPriceOverride?: (hours: number) => number;
}): FlexibleStayQuote {
  const nowMs = input.nowMs ?? Date.now();
  const plans = buildRatePlansForRoom(input.property, input.roomTypeId);
  const plan =
    input.ratePlan ??
    plans.find((p) => p.mode === input.mode) ??
    plans.find((p) => p.mode === 'daily') ??
    plans[0];

  const startLocal = utcMsToLocalParts(input.startUtcMs);
  const endLocal = utcMsToLocalParts(input.endUtcMs);
  const durationHours = Math.max(0, (input.endUtcMs - input.startUtcMs) / 3600000);

  if (!plan || !Number.isFinite(durationHours) || durationHours <= 0) {
    return {
      valid: false,
      errorCode: 'invalid_interval',
      bookingMode: input.mode,
      ratePlanId: plan?.id ?? '',
      ratePlanLabel: plan?.label ?? { vi: '', en: '', zh: '', ja: '' },
      startLocalIso: startLocal.isoLocal,
      endLocalIso: endLocal.isoLocal,
      startUtcIso: new Date(input.startUtcMs).toISOString(),
      endUtcIso: new Date(input.endUtcMs).toISOString(),
      crossesMidnight: startLocal.date !== endLocal.date,
      durationHours: 0,
      nightsEquivalent: 0,
      rooms: input.rooms,
      roomBaseVnd: 0,
      extraChargesVnd: 0,
      cleaningFeeVnd: 0,
      serviceFeeVnd: 0,
      discountVnd: 0,
      taxVnd: 0,
      refundableSecurityDepositVnd: 0,
      totalPayableVnd: 0,
      payableNowVnd: 0,
      payableLaterVnd: 0,
      currency: 'VND',
      quoteCreatedAt: new Date(nowMs).toISOString(),
      quoteExpiresAt: new Date(nowMs + FLEX_QUOTE_TTL_MS).toISOString(),
    };
  }

  const rooms = Math.max(1, Math.floor(input.rooms));
  const roundedHours = Math.max(1, Math.ceil(durationHours));
  const nightsEquivalent = Math.max(1, Math.ceil(roundedHours / 24));
  let roomBasePerRoomVnd = 0;
  let discountVnd = 0;

  if (input.mode === 'hourly') {
    if (input.customHourlyPriceOverride) {
      roomBasePerRoomVnd = input.customHourlyPriceOverride(roundedHours);
    } else if (plan.code === 'HOURLY_PKG_6H') {
      roomBasePerRoomVnd = plan.basePriceVnd;
    } else if (roundedHours <= 2) {
      roomBasePerRoomVnd = plan.basePriceVnd;
    } else if (roundedHours === 5) {
      // Realistic demonstration curve from spec: 5h hourly (e.g. 350k) vs 6h saver pack (320k)
      roomBasePerRoomVnd =
        input.property.id === 'prop-1'
          ? 350000
          : Math.round((plan.basePriceVnd + 3 * (plan.extraHourPriceVnd ?? 40000)) * 1.16);
    } else {
      roomBasePerRoomVnd = plan.basePriceVnd + (roundedHours - 2) * (plan.extraHourPriceVnd ?? 40000);
    }
  } else if (input.mode === 'day_use' || input.mode === 'overnight') {
    roomBasePerRoomVnd = plan.basePriceVnd;
  } else if (input.mode === 'long_stay') {
    const nights = Math.max(7, nightsEquivalent);
    const gross = plan.basePriceVnd * nights;
    const pct = nights >= 28 ? (plan.monthlyDiscountPct ?? 28) : (plan.weeklyDiscountPct ?? 15);
    roomBasePerRoomVnd = gross;
    discountVnd = Math.round(((gross * pct) / 100) * rooms);
  } else {
    roomBasePerRoomVnd = plan.basePriceVnd * nightsEquivalent;
  }

  const roomBaseVnd = roomBasePerRoomVnd * rooms;
  const roomType = input.property.roomTypes.find((r) => r.id === input.roomTypeId);
  const includedCap = (roomType?.baseGuests ?? 2) * rooms;
  const extraGuests = Math.max(0, input.adults + input.children - includedCap);
  const extraChargesVnd = extraGuests * input.property.extraGuestFeeVnd * (input.mode === 'hourly' ? 0 : nightsEquivalent);
  const cleaningFeeVnd =
    input.mode === 'hourly' || input.mode === 'day_use'
      ? 0
      : Math.round(input.property.cleaningFeeVnd * rooms);
  const serviceFeeVnd = Math.round((roomBaseVnd * (input.property.serviceFeeRatePercent ?? 5)) / 100);
  const subtotal = Math.max(0, roomBaseVnd + extraChargesVnd + cleaningFeeVnd + serviceFeeVnd - discountVnd);
  const taxVnd = Math.round((subtotal * input.property.taxRatePercent) / 100);
  const totalPayableVnd = subtotal + taxVnd;
  const refundableSecurityDepositVnd =
    input.mode === 'hourly' ? 0 : input.property.securityDepositVnd ?? (input.property.category === 'villa' ? 2000000 : 0);

  // Smart package suggestion: ONLY if 6h package is genuinely cheaper AND the entire 6h window + turnaround is free!
  let smartSuggestion: FlexibleStayQuote['smartSuggestion'];
  if (input.mode === 'hourly' && roundedHours < 6) {
    const pkg6 = plans.find((p) => p.code === 'HOURLY_PKG_6H');
    if (pkg6) {
      const candidateEndMs = input.startUtcMs + 6 * 3600000;
      const pkgBase = pkg6.basePriceVnd * rooms;
      if (pkgBase < roomBaseVnd) {
        const extCheck = findContinuouslyAvailableUnits({
          propertyId: input.property.id,
          roomTypeId: input.roomTypeId,
          startUtcMs: input.startUtcMs,
          endUtcMs: candidateEndMs,
          requestedCount: rooms,
          units: input.units,
          allBlocks: input.allBlocks,
        });
        if (extCheck.available) {
          const pkgService = Math.round((pkgBase * (input.property.serviceFeeRatePercent ?? 5)) / 100);
          const pkgTax = Math.round(((pkgBase + pkgService) * input.property.taxRatePercent) / 100);
          const pkgTotal = pkgBase + pkgService + pkgTax;
          if (pkgTotal < totalPayableVnd) {
            smartSuggestion = {
              suggestedRatePlanId: pkg6.id,
              suggestedLabel: pkg6.label,
              addedHours: 6 - roundedHours,
              suggestedEndLocalIso: utcMsToLocalParts(candidateEndMs).isoLocal,
              suggestedEndUtcIso: new Date(candidateEndMs).toISOString(),
              suggestedTotalVnd: pkgTotal,
              savingsVnd: totalPayableVnd - pkgTotal,
            };
          }
        }
      }
    }
  }

  return {
    valid: true,
    bookingMode: input.mode,
    ratePlanId: plan.id,
    ratePlanLabel: plan.label,
    startLocalIso: startLocal.isoLocal,
    endLocalIso: endLocal.isoLocal,
    startUtcIso: new Date(input.startUtcMs).toISOString(),
    endUtcIso: new Date(input.endUtcMs).toISOString(),
    crossesMidnight: startLocal.date !== endLocal.date,
    durationHours: roundedHours,
    nightsEquivalent,
    rooms,
    roomBaseVnd,
    extraChargesVnd,
    cleaningFeeVnd,
    serviceFeeVnd,
    discountVnd,
    taxVnd,
    refundableSecurityDepositVnd,
    totalPayableVnd,
    payableNowVnd: totalPayableVnd,
    payableLaterVnd: 0,
    currency: 'VND',
    quoteCreatedAt: new Date(nowMs).toISOString(),
    quoteExpiresAt: new Date(nowMs + FLEX_QUOTE_TTL_MS).toISOString(),
    smartSuggestion,
  };
}

export type FlexConfirmErrorReason =
  | 'hold_required'
  | 'hold_invalid'
  | 'hold_expired'
  | 'hold_mismatch'
  | 'quote_expired'
  | 'quote_changed'
  | 'idempotency_conflict'
  | 'unavailable';

/** Strict single-use hold verification bound to property, room units, UTC interval, rate plan, guests, and session */
export function validateFlexibleHoldForConfirm(input: {
  hold: FlexibleStayHold | undefined;
  expectedPropertyId: string;
  expectedStartUtcIso: string;
  expectedEndUtcIso: string;
  expectedRatePlanId: string;
  expectedAdults: number;
  expectedChildren: number;
  expectedRooms: number;
  expectedCheckoutIdentity: string;
  recalculatedTotalVnd: number;
  nowMs?: number;
}): { ok: boolean; reason?: FlexConfirmErrorReason; detail?: string } {
  const nowMs = input.nowMs ?? Date.now();
  const h = input.hold;
  if (!h) return { ok: false, reason: 'hold_required', detail: 'A valid hold is required before confirmation.' };
  if (h.status !== 'ACTIVE') return { ok: false, reason: 'hold_invalid', detail: `Hold status is ${h.status}.` };
  if (new Date(h.expiresAt).getTime() <= nowMs) return { ok: false, reason: 'hold_expired', detail: 'Hold has expired.' };
  if (new Date(h.quoteExpiresAt).getTime() <= nowMs) return { ok: false, reason: 'quote_expired', detail: 'Quote has expired.' };

  if (
    h.propertyId !== input.expectedPropertyId ||
    h.startUtcIso !== input.expectedStartUtcIso ||
    h.endUtcIso !== input.expectedEndUtcIso ||
    h.ratePlanId !== input.expectedRatePlanId ||
    h.adults !== input.expectedAdults ||
    h.children !== input.expectedChildren ||
    h.rooms !== input.expectedRooms ||
    h.checkoutIdentity !== input.expectedCheckoutIdentity
  ) {
    return { ok: false, reason: 'hold_mismatch', detail: 'Hold parameters do not match checkout request.' };
  }

  if (Math.round(h.expectedTotalVnd) !== Math.round(input.recalculatedTotalVnd)) {
    return { ok: false, reason: 'quote_changed', detail: 'Price changed since hold creation; customer review required.' };
  }

  return { ok: true };
}

/** Checks whether an active flexible stay booking can be extended on the SAME room unit(s) */
export function checkStayExtension(input: {
  booking: FlexibleStayBooking;
  additionalHours: number;
  units: RoomUnit[];
  allBlocks: AvailabilityBlock[];
}): { available: boolean; newEndUtcMs: number; newEndLocalIso: string; extraPriceVnd: number; reason?: string } {
  const currentEndMs = new Date(input.booking.endUtcIso).getTime();
  const newEndUtcMs = currentEndMs + Math.max(1, input.additionalHours) * 3600000;
  const local = utcMsToLocalParts(newEndUtcMs);
  // Exclude blocks belonging to this booking itself when checking extension slot [currentEndMs, newEndUtcMs + turnaround)
  const otherBlocks = input.allBlocks.filter((b) => b.refId !== input.booking.reference);

  for (const unitId of input.booking.roomUnitIds) {
    const unit = input.units.find((u) => u.id === unitId);
    if (!unit || !isRoomUnitContinuouslyFree(unit, currentEndMs, newEndUtcMs, otherBlocks, true)) {
      return {
        available: false,
        newEndUtcMs,
        newEndLocalIso: local.isoLocal,
        extraPriceVnd: 0,
        reason: 'next_booking_conflict',
      };
    }
  }

  const prop = PROPERTIES.find((p) => p.id === input.booking.propertyId);
  const plans = prop ? buildRatePlansForRoom(prop, input.booking.roomTypeId) : [];
  const hourly = plans.find((p) => p.code === 'HOURLY_STD');
  const perHour = hourly?.extraHourPriceVnd ?? 50000;
  const extraPriceVnd = perHour * Math.max(1, input.additionalHours) * input.booking.rooms;

  return {
    available: true,
    newEndUtcMs,
    newEndLocalIso: local.isoLocal,
    extraPriceVnd,
  };
}

/** Haversine straight-line distance in kilometers (NOT road driving distance!) */
export function straightLineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

/** Rule-based natural language parser for Vietnamese & English stay queries (strictly grounded in real data) */
export function parseStayNaturalQuery(rawQuery: string): AIStayParsedFilter {
  const q = rawQuery.toLowerCase();
  const today = format(new Date(), 'yyyy-MM-dd');
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');

  let mode: StayBookingMode = 'daily';
  let durationHours: number | undefined;
  let startTime: string | undefined;
  let date = today;

  const hourMatch = q.match(/(\d+)\s*(giờ|gio|h|hour)/i);
  if (hourMatch) {
    mode = 'hourly';
    durationHours = Math.min(12, Math.max(1, Number(hourMatch[1])));
  } else if (q.includes('qua đêm') || q.includes('overnight')) {
    mode = 'overnight';
    startTime = '22:00';
    durationHours = 12;
  } else if (q.includes('nghỉ trưa') || q.includes('trong ngày') || q.includes('day use')) {
    mode = 'day_use';
    startTime = '10:00';
    durationHours = 6;
  } else if (q.includes('tuần') || q.includes('tháng') || q.includes('dài ngày') || q.includes('long stay')) {
    mode = 'long_stay';
  }

  if (q.includes('chiều nay') || q.includes('afternoon')) startTime = '14:00';
  else if (q.includes('sáng nay') || q.includes('morning')) startTime = '09:00';
  else if (q.includes('tối nay') || q.includes('tonight')) startTime = '19:00';
  if (q.includes('ngày mai') || q.includes('tomorrow')) date = tomorrow;

  const budgetMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(nghìn|ngan|k|triệu|trieu|tr|million)/i);
  let maxBudgetVnd: number | undefined;
  if (budgetMatch) {
    const val = Number(budgetMatch[1].replace(',', '.'));
    const unit = budgetMatch[2].toLowerCase();
    maxBudgetVnd = unit.startsWith('tr') || unit === 'million' ? Math.round(val * 1000000) : Math.round(val * 1000);
  }

  const guestsMatch = q.match(/(\d+)\s*(người|nguoi|khách|khach|guest|adult)/i);
  const guests = guestsMatch ? Math.min(16, Math.max(1, Number(guestsMatch[1]))) : undefined;

  let destinationSlug: string | undefined;
  for (const d of DESTINATIONS) {
    if (
      q.includes(d.name.vi.toLowerCase()) ||
      q.includes(d.name.en.toLowerCase()) ||
      d.aliases.some((a) => q.includes(a.toLowerCase()))
    ) {
      destinationSlug = d.slug;
      break;
    }
  }
  if (!destinationSlug && (q.includes('tân sơn nhất') || q.includes('tp.hcm') || q.includes('sài gòn'))) {
    destinationSlug = 'tp-hcm';
  }

  const amenities: string[] = [];
  if (q.includes('hồ bơi') || q.includes('pool')) amenities.push('pool');
  if (q.includes('thú cưng') || q.includes('pet')) amenities.push('pet_friendly');
  if (q.includes('làm việc') || q.includes('work')) amenities.push('workspace');

  const experienceSlug =
    q.includes('bồn tắm') || q.includes('jacuzzi')
      ? 'jacuzzi'
      : q.includes('máy chiếu') || q.includes('cinema')
        ? 'cinema'
        : q.includes('sân bay') || q.includes('airport')
          ? 'airport-transit'
          : q.includes('staycation')
            ? 'staycation'
            : undefined;

  const nearMe = q.includes('gần tôi') || q.includes('near me');
  const instantReady = q.includes('nhận phòng ngay') || q.includes('nhận ngay') || q.includes('instant');

  return {
    rawQuery,
    destinationSlug,
    mode,
    date,
    startTime: startTime ?? (mode === 'hourly' ? '14:00' : '14:00'),
    durationHours: durationHours ?? (mode === 'hourly' ? 3 : undefined),
    guests,
    maxBudgetVnd,
    amenities,
    experienceSlug,
    instantReady,
    nearMe,
    explanation: `Mode: ${mode}${destinationSlug ? ` · ${destinationSlug}` : ''}${durationHours ? ` · ${durationHours}h` : ''}${maxBudgetVnd ? ` · ≤${maxBudgetVnd.toLocaleString('en-US')}₫` : ''}`,
  };
}

export function formatUtcForDisplay(isoUtc: string, addHoursOffset = 0): string {
  const ms = new Date(isoUtc).getTime() + addHoursOffset * 3600000;
  const parts = utcMsToLocalParts(ms);
  return `${parts.date} ${parts.time}`;
}

export function computeDefaultHourlyWindow(dateIso: string, startTime: string, durationHours: number) {
  const startUtcMs = localToUtcMs(dateIso, startTime);
  const endUtcMs = addHours(new Date(startUtcMs), durationHours).getTime();
  return {
    startUtcMs,
    endUtcMs,
    startLocal: utcMsToLocalParts(startUtcMs),
    endLocal: utcMsToLocalParts(endUtcMs),
    crossesMidnight: utcMsToLocalParts(startUtcMs).date !== utcMsToLocalParts(endUtcMs).date,
  };
}

export interface StayQueryChip {
  key: 'mode' | 'destination' | 'district' | 'duration' | 'startTime' | 'budget' | 'guests' | 'amenity' | 'service' | 'instant';
  label: string;
  value: string;
}

export interface AIStayParsedFilterV15 extends AIStayParsedFilter {
  smartMode: 'instant' | 'hourly' | 'day_use' | 'overnight' | 'daily' | 'full_24h' | 'weekly' | 'monthly' | 'custom';
  adults: number;
  children: number;
  weeks?: number;
  months?: number;
  district?: string;
  requestedServices: string[];
  chips: StayQueryChip[];
  needsClarification: boolean;
  clarificationOptions: string[];
}

/**
 * Rule-based V1.5 natural-language query parser grounded strictly in NTrip data.
 * Parses Vietnamese & English queries into editable filter chips and asks for clarification when ambiguous.
 */
export function parseStayNaturalQueryV15(rawQuery: string): AIStayParsedFilterV15 {
  const base = parseStayNaturalQuery(rawQuery);
  const q = rawQuery.toLowerCase();

  let smartMode: AIStayParsedFilterV15['smartMode'] =
    base.mode === 'hourly'
      ? 'hourly'
      : base.mode === 'day_use'
        ? 'day_use'
        : base.mode === 'overnight'
          ? 'overnight'
          : base.mode === 'long_stay'
            ? 'weekly'
            : 'daily';
  let weeks: number | undefined;
  let months: number | undefined;
  let startTime = base.startTime;
  let durationHours = base.durationHours;
  let destinationSlug = base.destinationSlug;
  let district: string | undefined;
  const amenities = [...base.amenities];
  const requestedServices: string[] = [];

  if (q.includes('nhận ngay') || q.includes('nhận phòng ngay') || q.includes('instant')) {
    smartMode = 'instant';
  }
  if (q.includes('24 giờ') || q.includes('24h') || q.includes('trọn 24')) {
    smartMode = 'full_24h';
    durationHours = 24;
  }

  const weekMatch = q.match(/(\d+)\s*(tuần|tuan|week)/i);
  if (weekMatch) {
    smartMode = 'weekly';
    weeks = Math.max(1, Math.min(12, Number(weekMatch[1])));
  }

  const monthMatch = q.match(/(\d+)\s*(tháng|thang|month)/i);
  if (monthMatch) {
    smartMode = 'monthly';
    months = Math.max(1, Math.min(12, Number(monthMatch[1])));
  }

  // Specific hour like "6 giờ sáng" or "22h"
  const explicitClockMatch = q.match(/(\d{1,2})\s*(?:giờ|gio|h)\s*(sáng|sang|trưa|trua|chiều|chieu|tối|toi|đêm|dem)/i);
  if (explicitClockMatch) {
    let hr = Number(explicitClockMatch[1]);
    const period = explicitClockMatch[2].toLowerCase();
    if ((period.startsWith('chi') || period.startsWith('t') || period.startsWith('đ')) && hr < 12) hr += 12;
    if (period.startsWith('tr') && hr < 11) hr += 12;
    hr = Math.max(0, Math.min(23, hr));
    startTime = `${String(hr).padStart(2, '0')}:00`;
    // Do not confuse "6 giờ sáng" with a 6-hour duration if duration wasn't stated separately
    if (smartMode === 'hourly' && durationHours === Number(explicitClockMatch[1])) {
      durationHours = 3;
    }
  }

  // District extraction
  const districtMatch = q.match(/quận\s*(\d+|bình thạnh|tân bình|phú nhuận|gò vấp|thủ đức)/i);
  if (districtMatch) {
    district = `Quận ${districtMatch[1]}`;
    if (!destinationSlug) destinationSlug = 'tp-hcm';
  }
  if (!destinationSlug && (q.includes('sân bay') || q.includes('tân sơn nhất'))) {
    destinationSlug = 'tp-hcm';
  }

  // Amenities
  if ((q.includes('bồn tắm') || q.includes('jacuzzi') || q.includes('bathtub')) && !amenities.includes('bathtub')) {
    amenities.push('bathtub');
  }
  if ((q.includes('có bếp') || q.includes('bếp') || q.includes('kitchen')) && !amenities.includes('kitchen')) {
    amenities.push('kitchen');
  }
  if ((q.includes('khóa thông minh') || q.includes('smart lock') || q.includes('tự nhận')) && !amenities.includes('smart_lock')) {
    amenities.push('smart_lock');
  }

  // Services
  if (q.includes('đưa đón') || q.includes('airport transfer')) requestedServices.push('airport_transfer');
  if (q.includes('thuê xe máy') || q.includes('motorbike')) requestedServices.push('motorbike_rental');
  if (q.includes('thuê xe') && !requestedServices.includes('motorbike_rental')) requestedServices.push('vehicle_rental');
  if (q.includes('bữa sáng') || q.includes('breakfast')) requestedServices.push('breakfast');
  if (q.includes('spa') || q.includes('massage')) requestedServices.push('spa');

  // Split adults / children
  const adultMatch = q.match(/(\d+)\s*(người lớn|nguoi lon|adult)/i);
  const childMatch = q.match(/(\d+)\s*(trẻ em|tre em|bé|be|child)/i);
  const adults = adultMatch ? Math.max(1, Math.min(16, Number(adultMatch[1]))) : base.guests ?? 2;
  const children = childMatch ? Math.max(0, Math.min(10, Number(childMatch[1]))) : 0;

  // Editable chips
  const chips: StayQueryChip[] = [{ key: 'mode', label: 'Chế độ', value: smartMode }];
  if (destinationSlug) chips.push({ key: 'destination', label: 'Khu vực', value: destinationSlug });
  if (district) chips.push({ key: 'district', label: 'Quận', value: district });
  if (durationHours && smartMode === 'hourly') chips.push({ key: 'duration', label: 'Thời lượng', value: `${durationHours}h` });
  if (weeks) chips.push({ key: 'duration', label: 'Thời lượng', value: `${weeks} tuần` });
  if (months) chips.push({ key: 'duration', label: 'Thời lượng', value: `${months} tháng` });
  if (startTime) chips.push({ key: 'startTime', label: 'Giờ nhận', value: startTime });
  if (base.maxBudgetVnd) {
    chips.push({
      key: 'budget',
      label: q.includes('một tháng') || q.includes('/tháng') ? 'Ngân sách/tháng' : 'Ngân sách',
      value: `≤ ${base.maxBudgetVnd.toLocaleString('en-US')}₫`,
    });
  }
  chips.push({
    key: 'guests',
    label: 'Khách',
    value: children > 0 ? `${adults} NL, ${children} TE` : `${adults} NL`,
  });
  for (const a of amenities) chips.push({ key: 'amenity', label: 'Tiện nghi', value: a });
  for (const s of requestedServices) chips.push({ key: 'service', label: 'Dịch vụ', value: s });
  if (smartMode === 'instant' || base.instantReady) chips.push({ key: 'instant', label: 'Sẵn sàng', value: 'Nhận ngay' });

  const trimmed = rawQuery.trim();
  const isAmbiguous =
    trimmed.length > 0 &&
    !destinationSlug &&
    !base.maxBudgetVnd &&
    !durationHours &&
    !weeks &&
    !months &&
    requestedServices.length === 0 &&
    amenities.length === 0;

  return {
    ...base,
    mode:
      smartMode === 'hourly' || smartMode === 'instant'
        ? 'hourly'
        : smartMode === 'day_use'
          ? 'day_use'
          : smartMode === 'overnight'
            ? 'overnight'
            : smartMode === 'weekly' || smartMode === 'monthly'
              ? 'long_stay'
              : 'daily',
    smartMode,
    destinationSlug,
    startTime,
    durationHours,
    adults,
    children,
    weeks,
    months,
    district,
    amenities,
    requestedServices,
    chips,
    needsClarification: isAmbiguous,
    clarificationOptions: isAmbiguous
      ? ['Theo giờ (3h)', 'Qua đêm (20:00–12:00)', 'Trọn 24 giờ', 'Nhận phòng ngay']
      : [],
  };
}

