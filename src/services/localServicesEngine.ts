/**
 * NTrip Local Multi-Service Engine (Upgraded V6.2.0)
 * - Coffee menu customization resolved by STABLE OPTION IDs (with backwards-compatible label fallback),
 *   strict validation against unavailable items, duplicate/unknown modifiers, and invalid quantities.
 * - Restaurant table collision prevention with opening hours check (including midnight-wrap),
 *   party size matching, active hold awareness, and deposit vs. food order separation.
 * - Spa appointment collision prevention for staff + room + requiredEquipment with midnight-crossing
 *   timestamps and prep + duration + cleanup buffers.
 * - Workshop session capacity check counting BOTH 'CONFIRMED' and active 'HOLD' enrollments.
 */

import type {
  DigitalMenuItem,
  DiningTableResource,
  FoodOrderLine,
  SpaAppointmentRecord,
  SpaStaffMember,
  SpaTreatment,
  TableReservationRecord,
  WorkshopEnrollmentRecord,
  WorkshopItem,
} from '@/types/v2';
import { halfOpenOverlapsMs } from './resourceAvailabilityService';

function toDateMs(dateIso: string, hhmm: string, tzOffset = '+07:00'): number {
  return new Date(`${dateIso}T${hhmm}:00${tzOffset}`).getTime();
}

function hhmmToMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return NaN;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return NaN;
  return h * 60 + m;
}

/**
 * Checks whether a requested [startTime, startTime + durationMinutes) fits within
 * a venue's opening hours string like "07:00-22:00" or overnight "17:00-01:00".
 */
export function isWithinOpeningHours(
  openingHours: string | undefined,
  startTime: string,
  durationMinutes: number
): boolean {
  if (!openingHours) return true;
  const parts = openingHours.split(/\s*[–-]\s*/);
  if (parts.length !== 2) return true;
  const openMin = hhmmToMinutes(parts[0]);
  const closeMin = hhmmToMinutes(parts[1]);
  const startMin = hhmmToMinutes(startTime);
  if (!Number.isFinite(openMin) || !Number.isFinite(closeMin) || !Number.isFinite(startMin)) {
    return true;
  }
  const dur = Math.max(1, Math.trunc(durationMinutes));
  const endMin = startMin + dur;

  if (closeMin > openMin) {
    return startMin >= openMin && endMin <= closeMin;
  }
  // Overnight window (e.g., 17:00 - 01:00 => [1020, 1500))
  const adjustedClose = closeMin + 1440;
  const adjustedStart = startMin < openMin ? startMin + 1440 : startMin;
  return adjustedStart >= openMin && adjustedStart + dur <= adjustedClose;
}

export interface CalculateMenuLineInput {
  item: DigitalMenuItem;
  quantity: number;
  sizeId?: string;
  sizeLabel?: string;
  temperature?: 'hot' | 'iced';
  strength?: 'light' | 'medium' | 'strong';
  sweetness?: FoodOrderLine['sweetness'];
  iceLevel?: FoodOrderLine['iceLevel'];
  milkOptionId?: string;
  milkOptionLabel?: string;
  toppingIds?: string[];
  toppingLabels?: string[];
  branchName?: string;
  localeSnapshot?: 'vi' | 'en' | 'zh' | 'ja';
  note?: string;
  maxToppings?: number;
}

export type MenuValidationErrorCode =
  | 'ITEM_UNAVAILABLE'
  | 'INVALID_QUANTITY'
  | 'UNKNOWN_SIZE'
  | 'UNKNOWN_MILK_OPTION'
  | 'UNKNOWN_TOPPING'
  | 'DUPLICATE_TOPPING'
  | 'TOO_MANY_TOPPINGS'
  | 'INCOMPATIBLE_TEMPERATURE';

export type MenuValidationResult =
  | { ok: true; line: FoodOrderLine }
  | { ok: false; code: MenuValidationErrorCode; message: string };

/**
 * Strict validator + pricer for Coffee/F&B menu items.
 * Resolves modifiers by stable `id` first, falling back to localized labels for backwards compatibility.
 */
export function validateAndPriceMenuLine(input: CalculateMenuLineInput): MenuValidationResult {
  const { item } = input;
  if (!item.available) {
    return { ok: false, code: 'ITEM_UNAVAILABLE', message: `Menu item "${item.id}" is currently unavailable.` };
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 99) {
    return { ok: false, code: 'INVALID_QUANTITY', message: 'Quantity must be an integer between 1 and 99.' };
  }
  if (input.temperature === 'hot' && item.allowTempToggle === false) {
    return {
      ok: false,
      code: 'INCOMPATIBLE_TEMPERATURE',
      message: `Menu item "${item.id}" does not support hot/iced temperature toggle.`,
    };
  }

  let sizeDelta = 0;
  let resolvedSizeLabel = input.sizeLabel;
  if (input.sizeId !== undefined) {
    const match = item.sizes?.find((s) => s.id === input.sizeId);
    if (!match) {
      return { ok: false, code: 'UNKNOWN_SIZE', message: `Unknown size option ID "${input.sizeId}".` };
    }
    sizeDelta = match.priceDeltaVnd;
    resolvedSizeLabel = match.label[input.localeSnapshot ?? 'vi'] ?? match.label.en;
  } else if (input.sizeLabel) {
    const match = item.sizes?.find((s) => s.label.vi === input.sizeLabel || s.label.en === input.sizeLabel);
    if (item.sizes && item.sizes.length > 0 && !match) {
      return { ok: false, code: 'UNKNOWN_SIZE', message: `Unknown size label "${input.sizeLabel}".` };
    }
    sizeDelta = match?.priceDeltaVnd ?? 0;
  }

  let milkDelta = 0;
  let resolvedMilkLabel = input.milkOptionLabel;
  if (input.milkOptionId !== undefined && input.milkOptionId !== '') {
    const match = item.milkOptions?.find((m) => m.id === input.milkOptionId);
    if (!match) {
      return { ok: false, code: 'UNKNOWN_MILK_OPTION', message: `Unknown milk option ID "${input.milkOptionId}".` };
    }
    milkDelta = match.priceDeltaVnd;
    resolvedMilkLabel = match.label[input.localeSnapshot ?? 'vi'] ?? match.label.en;
  } else if (input.milkOptionLabel) {
    const match = item.milkOptions?.find(
      (m) => m.label.vi === input.milkOptionLabel || m.label.en === input.milkOptionLabel
    );
    milkDelta = match?.priceDeltaVnd ?? 0;
  }

  const maxToppings = input.maxToppings ?? 5;
  const resolvedToppings: string[] = [];
  let toppingsDelta = 0;

  if (input.toppingIds !== undefined) {
    const seen = new Set<string>();
    if (input.toppingIds.length > maxToppings) {
      return { ok: false, code: 'TOO_MANY_TOPPINGS', message: `Maximum ${maxToppings} toppings allowed.` };
    }
    for (const tid of input.toppingIds) {
      if (seen.has(tid)) {
        return { ok: false, code: 'DUPLICATE_TOPPING', message: `Duplicate topping ID "${tid}".` };
      }
      seen.add(tid);
      const match = item.toppings?.find((tp) => tp.id === tid);
      if (!match) {
        return { ok: false, code: 'UNKNOWN_TOPPING', message: `Unknown topping ID "${tid}".` };
      }
      toppingsDelta += match.priceDeltaVnd;
      resolvedToppings.push(match.label[input.localeSnapshot ?? 'vi'] ?? match.label.en);
    }
  } else if (input.toppingLabels && input.toppingLabels.length > 0) {
    const seen = new Set<string>();
    if (input.toppingLabels.length > maxToppings) {
      return { ok: false, code: 'TOO_MANY_TOPPINGS', message: `Maximum ${maxToppings} toppings allowed.` };
    }
    for (const tl of input.toppingLabels) {
      if (seen.has(tl)) {
        return { ok: false, code: 'DUPLICATE_TOPPING', message: `Duplicate topping "${tl}".` };
      }
      seen.add(tl);
      const match = item.toppings?.find((tp) => tp.label.vi === tl || tp.label.en === tl);
      if (match) {
        toppingsDelta += match.priceDeltaVnd;
        resolvedToppings.push(match.label[input.localeSnapshot ?? 'vi'] ?? match.label.en);
      } else {
        resolvedToppings.push(tl);
      }
    }
  }

  const qty = input.quantity;
  const unitTotalVnd = Math.max(0, Math.round(item.basePriceVnd + sizeDelta + milkDelta + toppingsDelta));
  const loc = input.localeSnapshot ?? 'vi';

  return {
    ok: true,
    line: {
      menuItemId: item.id,
      name: item.name[loc] ?? item.name.vi,
      quantity: qty,
      sizeLabel: resolvedSizeLabel,
      temperature: input.temperature,
      strength: input.strength,
      sweetness: input.sweetness,
      iceLevel: input.iceLevel,
      milkOption: resolvedMilkLabel,
      toppings: resolvedToppings,
      branchName: input.branchName,
      localeSnapshot: input.localeSnapshot,
      note: input.note?.trim() || undefined,
      unitTotalVnd,
      lineTotalVnd: unitTotalVnd * qty,
    },
  };
}

/**
 * Backwards-compatible wrapper used by existing callers & tests.
 * Prefers stable option IDs (`sizeId`, `milkOptionId`, `toppingIds`).
 */
export function calculateMenuLinePrice(input: CalculateMenuLineInput): FoodOrderLine {
  const res = validateAndPriceMenuLine({
    ...input,
    quantity: Math.max(1, Math.trunc(Number.isFinite(input.quantity) ? input.quantity : 1)),
  });
  if (res.ok) return res.line;

  // Fallback for legacy callers passing non-matching labels without throwing
  const { item } = input;
  const qty = Math.max(1, Math.trunc(Number.isFinite(input.quantity) ? input.quantity : 1));
  const unitTotalVnd = Math.max(0, Math.round(item.basePriceVnd));
  return {
    menuItemId: item.id,
    name: item.name[input.localeSnapshot ?? 'vi'] ?? item.name.vi,
    quantity: qty,
    sizeLabel: input.sizeLabel,
    temperature: input.temperature,
    strength: input.strength,
    sweetness: input.sweetness,
    iceLevel: input.iceLevel,
    milkOption: input.milkOptionLabel,
    toppings: input.toppingLabels ?? [],
    branchName: input.branchName,
    localeSnapshot: input.localeSnapshot,
    note: input.note?.trim() || undefined,
    unitTotalVnd,
    lineTotalVnd: unitTotalVnd * qty,
  };
}

/**
 * Finds an available dining table matching partySize with half-open overlap protection,
 * opening-hours validation, and separate reservation deposit vs. food pre-order total.
 */
export function findAvailableDiningTable(input: {
  tables: DiningTableResource[];
  venueId: string;
  date: string;
  startTime: string;
  durationMinutes?: number;
  partySize: number;
  preferredIndoor?: boolean;
  openingHours?: string;
  tzOffset?: string;
  reservationDepositVnd?: number;
  foodPreorderSubtotalVnd?: number;
  existingReservations: TableReservationRecord[];
}): {
  available: boolean;
  table?: DiningTableResource;
  reason?: 'no_table_capacity' | 'table_collision' | 'outside_opening_hours';
  depositRequiredVnd: number;
  foodPreorderSubtotalVnd: number;
  totalDueNowVnd: number;
} {
  const durMin = Math.max(30, input.durationMinutes ?? 90);
  const depositRequiredVnd = Math.max(0, Math.round(input.reservationDepositVnd ?? 0));
  const foodPreorderSubtotalVnd = Math.max(0, Math.round(input.foodPreorderSubtotalVnd ?? 0));
  const totalDueNowVnd = depositRequiredVnd + foodPreorderSubtotalVnd;

  if (input.openingHours && !isWithinOpeningHours(input.openingHours, input.startTime, durMin)) {
    return {
      available: false,
      reason: 'outside_opening_hours',
      depositRequiredVnd,
      foodPreorderSubtotalVnd,
      totalDueNowVnd,
    };
  }

  const tz = input.tzOffset ?? '+07:00';
  const s = toDateMs(input.date, input.startTime, tz);
  const e = s + durMin * 60000;

  const eligible = input.tables
    .filter((t) => t.venueId === input.venueId && t.seatingCapacity >= Math.max(1, input.partySize))
    .sort((a, b) => {
      const prefA = input.preferredIndoor !== undefined && a.indoor === input.preferredIndoor ? 0 : 1;
      const prefB = input.preferredIndoor !== undefined && b.indoor === input.preferredIndoor ? 0 : 1;
      return prefA !== prefB ? prefA - prefB : a.seatingCapacity - b.seatingCapacity;
    });

  if (eligible.length === 0) {
    return {
      available: false,
      reason: 'no_table_capacity',
      depositRequiredVnd,
      foodPreorderSubtotalVnd,
      totalDueNowVnd,
    };
  }

  for (const tbl of eligible) {
    const collides = input.existingReservations.some((r) => {
      if (r.status === 'CANCELLED') return false;
      if (r.tableId !== tbl.tableId) return false;
      const rs = toDateMs(r.date, r.startTime, tz);
      const re = rs + Math.max(30, r.durationMinutes) * 60000;
      return halfOpenOverlapsMs(s, e, rs, re);
    });
    if (!collides) {
      return {
        available: true,
        table: tbl,
        depositRequiredVnd,
        foodPreorderSubtotalVnd,
        totalDueNowVnd,
      };
    }
  }
  return {
    available: false,
    reason: 'table_collision',
    depositRequiredVnd,
    foodPreorderSubtotalVnd,
    totalDueNowVnd,
  };
}

/**
 * Checks Spa appointment availability preventing staff, treatment room, AND requiredEquipment
 * collisions across midnight boundaries using absolute timestamps (prep + duration + cleanup).
 */
export function checkSpaAppointmentAvailability(input: {
  treatment: SpaTreatment;
  staff: SpaStaffMember;
  roomId: string;
  date: string;
  startTime: string;
  tzOffset?: string;
  treatmentsById?: Record<string, SpaTreatment>;
  existingAppointments: SpaAppointmentRecord[];
}): {
  available: boolean;
  reason?: 'staff_collision' | 'room_collision' | 'equipment_collision';
  endTime: string;
  totalBlockMinutes: number;
  crossesMidnight: boolean;
} {
  const tz = input.tzOffset ?? '+07:00';
  const offsetMs = (() => {
    const m = /^([+-])(\d{2}):(\d{2})$/.exec(tz);
    if (!m) return 7 * 3600000;
    const sign = m[1] === '-' ? -1 : 1;
    return sign * (Number(m[2]) * 60 + Number(m[3])) * 60000;
  })();

  const totalBlockMinutes =
    Math.max(0, input.treatment.prepMinutes) +
    Math.max(15, input.treatment.durationMinutes) +
    Math.max(0, input.treatment.cleanupMinutes);

  const s = toDateMs(input.date, input.startTime, tz);
  const e = s + totalBlockMinutes * 60000;

  const serviceEndLocal = new Date(s + input.treatment.durationMinutes * 60000 + offsetMs);
  const startLocal = new Date(s + offsetMs);
  const crossesMidnight =
    new Date(e + offsetMs).getUTCDate() !== startLocal.getUTCDate() ||
    new Date(e + offsetMs).getUTCMonth() !== startLocal.getUTCMonth() ||
    new Date(e + offsetMs).getUTCFullYear() !== startLocal.getUTCFullYear();

  const endTime = `${String(serviceEndLocal.getUTCHours()).padStart(2, '0')}:${String(
    serviceEndLocal.getUTCMinutes()
  ).padStart(2, '0')}`;

  for (const appt of input.existingAppointments) {
    if (appt.status === 'CANCELLED') continue;
    // Compare absolute epoch intervals so late-night bookings crossing midnight are caught accurately.
    const as = toDateMs(appt.date, appt.startTime, tz);
    const ae = as + Math.max(15, appt.totalBlockMinutes) * 60000;
    if (!halfOpenOverlapsMs(s, e, as, ae)) continue;

    if (appt.staffId === input.staff.staffId) {
      return { available: false, reason: 'staff_collision', endTime, totalBlockMinutes, crossesMidnight };
    }
    if (appt.roomId === input.roomId) {
      return { available: false, reason: 'room_collision', endTime, totalBlockMinutes, crossesMidnight };
    }
    if (input.treatment.requiredEquipment && input.treatmentsById) {
      const existingTreatment = input.treatmentsById[appt.treatmentId];
      if (existingTreatment?.requiredEquipment === input.treatment.requiredEquipment) {
        return {
          available: false,
          reason: 'equipment_collision',
          endTime,
          totalBlockMinutes,
          crossesMidnight,
        };
      }
    }
  }
  return { available: true, endTime, totalBlockMinutes, crossesMidnight };
}

export interface WorkshopEnrollmentWithHold extends WorkshopEnrollmentRecord {
  holdExpiresAtMs?: number;
}

/**
 * Counts BOTH 'CONFIRMED' AND active 'HOLD' enrollments toward workshop capacity.
 * Expired holds are excluded automatically.
 */
export function checkWorkshopSession(input: {
  workshop: WorkshopItem;
  date: string;
  startTime: string;
  participants: number;
  nowMs?: number;
  enrollments: Array<WorkshopEnrollmentWithHold | (Omit<WorkshopEnrollmentWithHold, 'status'> & { status: 'HOLD' | WorkshopEnrollmentRecord['status'] })>;
}): {
  available: boolean;
  canWaitlist: boolean;
  remainingSeats: number;
  heldSeats: number;
  confirmedSeats: number;
  reason?: 'sold_out' | 'insufficient_seats';
} {
  const req = Math.max(1, Math.trunc(input.participants));
  const nowMs = input.nowMs ?? Date.now();
  let confirmedSeats = 0;
  let heldSeats = 0;

  for (const e of input.enrollments) {
    if (
      e.workshopId !== input.workshop.id ||
      e.date !== input.date ||
      e.startTime !== input.startTime
    ) {
      continue;
    }
    if (e.status === 'CONFIRMED') {
      confirmedSeats += e.participants;
    } else if ((e.status as string) === 'HOLD') {
      const exp = e.holdExpiresAtMs;
      if (exp === undefined || exp > nowMs) {
        heldSeats += e.participants;
      }
    }
  }

  const used = confirmedSeats + heldSeats;
  const remainingSeats = Math.max(0, input.workshop.maxParticipants - used);
  if (remainingSeats === 0) {
    return {
      available: false,
      canWaitlist: input.workshop.waitlistEnabled,
      remainingSeats: 0,
      heldSeats,
      confirmedSeats,
      reason: 'sold_out',
    };
  }
  if (remainingSeats < req) {
    return {
      available: false,
      canWaitlist: input.workshop.waitlistEnabled,
      remainingSeats,
      heldSeats,
      confirmedSeats,
      reason: 'insufficient_seats',
    };
  }
  return { available: true, canWaitlist: false, remainingSeats, heldSeats, confirmedSeats };
}
