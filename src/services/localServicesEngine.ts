/**
 * NTrip Local Multi-Service Engine (Phase 04E — V2.0)
 * Handles digital menu customization, restaurant table collision prevention,
 * spa room + staff collision prevention, and workshop session capacity/waitlist.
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

function toDateMs(dateIso: string, hhmm: string): number {
  return new Date(`${dateIso}T${hhmm}:00+07:00`).getTime();
}

export function calculateMenuLinePrice(input: {
  item: DigitalMenuItem;
  quantity: number;
  sizeLabel?: string;
  temperature?: 'hot' | 'iced';
  strength?: 'light' | 'medium' | 'strong';
  sweetness?: FoodOrderLine['sweetness'];
  iceLevel?: FoodOrderLine['iceLevel'];
  milkOptionLabel?: string;
  toppingLabels?: string[];
  branchName?: string;
  localeSnapshot?: 'vi' | 'en' | 'zh' | 'ja';
  note?: string;
}): FoodOrderLine {
  const { item } = input;
  const qty = Math.max(1, Math.trunc(input.quantity));
  const sizeDelta = item.sizes?.find((s) => s.label.vi === input.sizeLabel || s.label.en === input.sizeLabel)?.priceDeltaVnd ?? 0;
  const milkDelta = item.milkOptions?.find((m) => m.label.vi === input.milkOptionLabel || m.label.en === input.milkOptionLabel)?.priceDeltaVnd ?? 0;
  const toppingsDelta = (input.toppingLabels ?? []).reduce((sum, tl) => {
    const match = item.toppings?.find((tp) => tp.label.vi === tl || tp.label.en === tl);
    return sum + (match?.priceDeltaVnd ?? 0);
  }, 0);
  const unitTotalVnd = Math.max(0, Math.round(item.basePriceVnd + sizeDelta + milkDelta + toppingsDelta));
  return {
    menuItemId: item.id,
    name: item.name.vi,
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

/** Finds an available dining table matching partySize with half-open overlap protection */
export function findAvailableDiningTable(input: {
  tables: DiningTableResource[];
  venueId: string;
  date: string;
  startTime: string;
  durationMinutes?: number;
  partySize: number;
  preferredIndoor?: boolean;
  existingReservations: TableReservationRecord[];
}): { available: boolean; table?: DiningTableResource; reason?: 'no_table_capacity' | 'table_collision' } {
  const durMin = Math.max(30, input.durationMinutes ?? 90);
  const s = toDateMs(input.date, input.startTime);
  const e = s + durMin * 60000;

  const eligible = input.tables
    .filter((t) => t.venueId === input.venueId && t.seatingCapacity >= Math.max(1, input.partySize))
    .sort((a, b) => {
      const prefA = input.preferredIndoor !== undefined && a.indoor === input.preferredIndoor ? 0 : 1;
      const prefB = input.preferredIndoor !== undefined && b.indoor === input.preferredIndoor ? 0 : 1;
      return prefA !== prefB ? prefA - prefB : a.seatingCapacity - b.seatingCapacity;
    });

  if (eligible.length === 0) return { available: false, reason: 'no_table_capacity' };

  for (const tbl of eligible) {
    const collides = input.existingReservations.some((r) => {
      if (r.status === 'CANCELLED') return false;
      if (r.tableId !== tbl.tableId || r.date !== input.date) return false;
      const rs = toDateMs(r.date, r.startTime);
      const re = rs + Math.max(30, r.durationMinutes) * 60000;
      return halfOpenOverlapsMs(s, e, rs, re);
    });
    if (!collides) return { available: true, table: tbl };
  }
  return { available: false, reason: 'table_collision' };
}

/**
 * Checks Spa appointment availability preventing BOTH staff collisions AND treatment room collisions
 * (including prep + duration + cleanup minutes).
 */
export function checkSpaAppointmentAvailability(input: {
  treatment: SpaTreatment;
  staff: SpaStaffMember;
  roomId: string;
  date: string;
  startTime: string;
  existingAppointments: SpaAppointmentRecord[];
}): { available: boolean; reason?: 'staff_collision' | 'room_collision'; endTime: string; totalBlockMinutes: number } {
  const totalBlockMinutes =
    input.treatment.prepMinutes + input.treatment.durationMinutes + input.treatment.cleanupMinutes;
  const s = toDateMs(input.date, input.startTime);
  const e = s + totalBlockMinutes * 60000;
  const endDate = new Date(s + input.treatment.durationMinutes * 60000 + 7 * 3600000);
  const endTime = `${String(endDate.getUTCHours()).padStart(2, '0')}:${String(endDate.getUTCMinutes()).padStart(2, '0')}`;

  for (const appt of input.existingAppointments) {
    if (appt.status === 'CANCELLED' || appt.date !== input.date) continue;
    const as = toDateMs(appt.date, appt.startTime);
    const ae = as + Math.max(30, appt.totalBlockMinutes) * 60000;
    if (!halfOpenOverlapsMs(s, e, as, ae)) continue;
    if (appt.staffId === input.staff.staffId) {
      return { available: false, reason: 'staff_collision', endTime, totalBlockMinutes };
    }
    if (appt.roomId === input.roomId) {
      return { available: false, reason: 'room_collision', endTime, totalBlockMinutes };
    }
  }
  return { available: true, endTime, totalBlockMinutes };
}

export function checkWorkshopSession(input: {
  workshop: WorkshopItem;
  date: string;
  startTime: string;
  participants: number;
  enrollments: WorkshopEnrollmentRecord[];
}): { available: boolean; canWaitlist: boolean; remainingSeats: number; reason?: 'sold_out' | 'insufficient_seats' } {
  const req = Math.max(1, Math.trunc(input.participants));
  const used = input.enrollments
    .filter(
      (e) =>
        e.workshopId === input.workshop.id &&
        e.date === input.date &&
        e.startTime === input.startTime &&
        e.status === 'CONFIRMED'
    )
    .reduce((sum, e) => sum + e.participants, 0);
  const remainingSeats = Math.max(0, input.workshop.maxParticipants - used);
  if (remainingSeats === 0) {
    return { available: false, canWaitlist: input.workshop.waitlistEnabled, remainingSeats: 0, reason: 'sold_out' };
  }
  if (remainingSeats < req) {
    return { available: false, canWaitlist: input.workshop.waitlistEnabled, remainingSeats, reason: 'insufficient_seats' };
  }
  return { available: true, canWaitlist: false, remainingSeats };
}
