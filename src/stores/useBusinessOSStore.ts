/**
 * NTRIP V8.0 UNIFIED — Business Local OS Interactive Store (Consolidated from NTrip Pro)
 * Includes REAL transactional guards:
 * - Room Folio posting with idempotency key (prevents duplicate charges)
 * - Exact integer Split Bill calculator (no floating-point drift)
 * - Spa appointment conflict detection using checkHalfOpenAvailability()
 * - Workshop QR check-in capped strictly at booked seat count
 * - Append-only integer VND finance ledger (strictly tagged SYNTHETIC_EXPERIENCE)
 */

import { create } from 'zustand';
import { checkHalfOpenAvailability } from '@/core/v8/bookingStateMachineV8';

export type RoomStatus = 'CLEAN' | 'DIRTY' | 'OCCUPIED' | 'MAINTENANCE';
export type KitchenStatus = 'NEW' | 'PREPARING' | 'READY' | 'SERVED';
export type FleetStatus = 'AVAILABLE' | 'RENTED' | 'MAINTENANCE';

export type KitchenChannel = 'DINE_IN' | 'QR_ORDER' | 'TAKEAWAY';

export interface BusinessRoomRow {
  id: string;
  code: string;
  type: string;
  status: RoomStatus;
  rateVnd: number;
  folioVnd: number;
  guest?: string;
}

export interface KitchenTicketRow {
  id: string;
  table: string;
  items: string;
  status: KitchenStatus;
  totalVnd: number;
  channel?: KitchenChannel;
}

export interface SpaAppointmentRow {
  id: string;
  client: string;
  service: string;
  therapist: string;
  room: string;
  startIso: string;
  endIso: string;
  time: string;
  checkedIn: boolean;
}

export interface FleetUnitRow {
  id: string;
  plate: string;
  model: string;
  status: FleetStatus;
  dailyRateVnd: number;
  depositVnd: number;
  renter?: string;
}

export interface WorkshopSessionRow {
  id: string;
  title: string;
  instructor: string;
  capacity: number;
  booked: number;
  checkedIn: number;
}

export interface BusinessLedgerEntry {
  id: string;
  idempotencyKey: string;
  source: 'PMS_FOLIO' | 'POS_ORDER' | 'FLEET_RENTAL';
  description: string;
  amountVnd: number;
  provenance: 'SYNTHETIC_EXPERIENCE';
  createdAt: string;
}

export function splitBillExactVnd(totalVnd: number, guests: number): number[] {
  const safeTotal = Math.max(0, Math.round(totalVnd));
  const safeGuests = Math.max(1, Math.floor(guests));
  const base = Math.floor(safeTotal / safeGuests);
  const remainder = safeTotal - base * safeGuests;
  return Array.from({ length: safeGuests }, (_, idx) => (idx < remainder ? base + 1 : base));
}

export type BusinessScale = 'starter' | 'growth';

interface BusinessOSState {
  selectedBranch: string;
  selectedIndustryCode: string;
  businessScale: BusinessScale;
  rooms: BusinessRoomRow[];
  kitchenTickets: KitchenTicketRow[];
  spaAppointments: SpaAppointmentRow[];
  fleet: FleetUnitRow[];
  workshops: WorkshopSessionRow[];
  ledger: BusinessLedgerEntry[];
  setBranch: (branch: string) => void;
  setIndustryProfile: (industryCode: string, scale?: BusinessScale) => void;
  addRoom: (input: { code: string; type: string; rateVnd: number }) => boolean;
  cycleRoomStatus: (id: string) => void;
  checkInRoomGuest: (roomId: string, guestName: string) => boolean;
  checkOutRoom: (roomId: string) => { ok: boolean; settledVnd: number };
  postRoomFolioCharge: (roomId: string, amountVnd: number, description: string, idempotencyKey: string) => boolean;
  createKitchenOrder: (table: string, items: string, totalVnd: number, channel?: KitchenChannel) => void;
  advanceKitchenTicket: (id: string) => void;
  voidKitchenTicket: (id: string) => void;
  bookSpaAppointment: (input: {
    client: string;
    service: string;
    therapist: string;
    room: string;
    startIso: string;
    endIso: string;
    time: string;
  }) => { ok: boolean; reason?: string };
  toggleSpaCheckIn: (id: string) => void;
  cancelSpaAppointment: (id: string) => void;
  addFleetUnit: (input: { plate: string; model: string; dailyRateVnd: number; depositVnd: number }) => boolean;
  cycleFleetStatus: (id: string) => void;
  rentFleetUnit: (id: string, renterName: string, days: number) => boolean;
  returnFleetUnit: (id: string, inspectionPassed: boolean) => void;
  addWorkshopSession: (input: { title: string; instructor: string; capacity: number }) => boolean;
  bookWorkshopSeat: (id: string) => boolean;
  checkInWorkshopSeat: (id: string) => boolean;
  resetSyntheticOps: () => void;
}

const INITIAL_ROOMS: BusinessRoomRow[] = [
  { id: 'rm-101', code: '101', type: 'Deluxe Pine', status: 'OCCUPIED', rateVnd: 1_250_000, folioVnd: 1_250_000, guest: 'Guest A (Synthetic)' },
  { id: 'rm-102', code: '102', type: 'Deluxe Pine', status: 'DIRTY', rateVnd: 1_250_000, folioVnd: 0 },
  { id: 'rm-103', code: '103', type: 'Garden Suite', status: 'CLEAN', rateVnd: 1_890_000, folioVnd: 0 },
  { id: 'rm-201', code: '201', type: 'Family Villa', status: 'MAINTENANCE', rateVnd: 3_400_000, folioVnd: 0 },
];

const INITIAL_TICKETS: KitchenTicketRow[] = [
  { id: 'kt-01', table: 'T04', items: '2x Pour-over Arabica, 1x Croissant', status: 'NEW', totalVnd: 195_000, channel: 'DINE_IN' },
  { id: 'kt-02', table: 'T07', items: '1x Nasi Lemak, 2x Teh Tarik', status: 'PREPARING', totalVnd: 265_000, channel: 'DINE_IN' },
  { id: 'kt-03', table: 'QR-12', items: '1x Sourdough Gift Box', status: 'READY', totalVnd: 320_000, channel: 'QR_ORDER' },
];

const INITIAL_SPA: SpaAppointmentRow[] = [
  {
    id: 'sp-01',
    client: 'Guest B (Synthetic)',
    service: 'Herbal Therapy 90m',
    therapist: 'Staff-01',
    room: 'R-A',
    startIso: '2026-12-30T14:00:00Z',
    endIso: '2026-12-30T15:30:00Z',
    time: '14:00',
    checkedIn: false,
  },
  {
    id: 'sp-02',
    client: 'Guest C (Synthetic)',
    service: 'Aroma Recovery 60m',
    therapist: 'Staff-02',
    room: 'R-B',
    startIso: '2026-12-30T15:30:00Z',
    endIso: '2026-12-30T16:30:00Z',
    time: '15:30',
    checkedIn: true,
  },
];

const INITIAL_FLEET: FleetUnitRow[] = [
  { id: 'fl-01', plate: '49A-000.01', model: 'Hybrid SUV 5-Seat', status: 'AVAILABLE', dailyRateVnd: 1_150_000, depositVnd: 2_000_000 },
  { id: 'fl-02', plate: '49B-000.02', model: 'Scooter 125cc', status: 'RENTED', dailyRateVnd: 180_000, depositVnd: 500_000, renter: 'Guest R (Synthetic)' },
  { id: 'fl-03', plate: '49A-000.03', model: 'MPV Airport Van', status: 'MAINTENANCE', dailyRateVnd: 1_650_000, depositVnd: 3_000_000 },
];

const INITIAL_WORKSHOPS: WorkshopSessionRow[] = [
  { id: 'ws-01', title: 'Specialty Roasting Lab', instructor: 'Mentor-01', capacity: 12, booked: 9, checkedIn: 6 },
  { id: 'ws-02', title: 'Ceramic Glazing Studio', instructor: 'Mentor-02', capacity: 10, booked: 10, checkedIn: 4 },
];

const ROOM_ORDER: readonly RoomStatus[] = ['CLEAN', 'OCCUPIED', 'DIRTY', 'MAINTENANCE'];
const KITCHEN_ORDER: readonly KitchenStatus[] = ['NEW', 'PREPARING', 'READY', 'SERVED'];
const FLEET_ORDER: readonly FleetStatus[] = ['AVAILABLE', 'RENTED', 'MAINTENANCE'];

export const useBusinessOSStore = create<BusinessOSState>((set, get) => ({
  selectedBranch: 'branch-dalat-main',
  selectedIndustryCode: 'IND-12',
  businessScale: 'growth',
  rooms: INITIAL_ROOMS,
  kitchenTickets: INITIAL_TICKETS,
  spaAppointments: INITIAL_SPA,
  fleet: INITIAL_FLEET,
  workshops: INITIAL_WORKSHOPS,
  ledger: [
    {
      id: 'ld-init-1',
      idempotencyKey: 'init-rm-101',
      source: 'PMS_FOLIO',
      description: 'Room #101 initial night charge',
      amountVnd: 1_250_000,
      provenance: 'SYNTHETIC_EXPERIENCE',
      createdAt: '2026-12-29T08:00:00Z',
    },
  ],
  setBranch: (branch) => set({ selectedBranch: branch }),
  setIndustryProfile: (industryCode, scale) =>
    set((s) => ({
      selectedIndustryCode: industryCode,
      businessScale: scale ?? s.businessScale,
    })),
  addRoom: ({ code, type, rateVnd }) => {
    const cleanCode = code.trim();
    const cleanType = type.trim();
    const safeRate = Math.round(rateVnd);
    if (!cleanCode || !cleanType || !Number.isInteger(safeRate) || safeRate <= 0) return false;
    if (get().rooms.some((r) => r.code.toLowerCase() === cleanCode.toLowerCase())) return false;
    set((s) => ({
      rooms: [
        ...s.rooms,
        {
          id: `rm-${Date.now().toString(36)}`,
          code: cleanCode,
          type: cleanType,
          status: 'CLEAN',
          rateVnd: safeRate,
          folioVnd: 0,
        },
      ],
    }));
    return true;
  },
  cycleRoomStatus: (id) =>
    set((s) => ({
      rooms: s.rooms.map((r) => {
        if (r.id !== id) return r;
        const next = ROOM_ORDER[(ROOM_ORDER.indexOf(r.status) + 1) % ROOM_ORDER.length];
        return { ...r, status: next };
      }),
    })),
  checkInRoomGuest: (roomId, guestName) => {
    const cleanName = guestName.trim();
    const room = get().rooms.find((r) => r.id === roomId);
    if (!room || !cleanName || room.status !== 'CLEAN') return false;
    const idem = `checkin-${roomId}-${Date.now().toString(36)}`;
    set((s) => ({
      rooms: s.rooms.map((r) =>
        r.id === roomId ? { ...r, status: 'OCCUPIED', guest: cleanName, folioVnd: r.folioVnd + r.rateVnd } : r
      ),
      ledger: [
        {
          id: `ld-${idem}`,
          idempotencyKey: idem,
          source: 'PMS_FOLIO',
          description: `Room #${room.code}: Check-in (${cleanName})`,
          amountVnd: room.rateVnd,
          provenance: 'SYNTHETIC_EXPERIENCE',
          createdAt: new Date().toISOString(),
        },
        ...s.ledger,
      ],
    }));
    return true;
  },
  checkOutRoom: (roomId) => {
    const room = get().rooms.find((r) => r.id === roomId);
    if (!room || room.status !== 'OCCUPIED') return { ok: false, settledVnd: 0 };
    const settledVnd = room.folioVnd;
    set((s) => ({
      rooms: s.rooms.map((r) =>
        r.id === roomId ? { ...r, status: 'DIRTY', guest: undefined, folioVnd: 0 } : r
      ),
    }));
    return { ok: true, settledVnd };
  },
  postRoomFolioCharge: (roomId, amountVnd, description, idempotencyKey) => {
    const state = get();
    if (!Number.isInteger(amountVnd) || amountVnd <= 0) return false;
    if (state.ledger.some((e) => e.idempotencyKey === idempotencyKey)) return false;
    const room = state.rooms.find((r) => r.id === roomId);
    if (!room) return false;
    set({
      rooms: state.rooms.map((r) => (r.id === roomId ? { ...r, folioVnd: r.folioVnd + amountVnd } : r)),
      ledger: [
        {
          id: `ld-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          idempotencyKey,
          source: 'PMS_FOLIO',
          description: `Room #${room.code}: ${description}`,
          amountVnd,
          provenance: 'SYNTHETIC_EXPERIENCE',
          createdAt: new Date().toISOString(),
        },
        ...state.ledger,
      ],
    });
    return true;
  },
  createKitchenOrder: (table, items, totalVnd, channel = 'DINE_IN') => {
    const safeVnd = Math.max(0, Math.round(totalVnd));
    const ticketId = `kt-${Date.now().toString(36)}-${Math.floor(Math.random() * 100)}`;
    set((s) => ({
      kitchenTickets: [{ id: ticketId, table, items, status: 'NEW', totalVnd: safeVnd, channel }, ...s.kitchenTickets],
      ledger: [
        {
          id: `ld-${ticketId}`,
          idempotencyKey: `pos-${ticketId}`,
          source: 'POS_ORDER',
          description: `${table} [${channel}]: ${items}`,
          amountVnd: safeVnd,
          provenance: 'SYNTHETIC_EXPERIENCE',
          createdAt: new Date().toISOString(),
        },
        ...s.ledger,
      ],
    }));
  },
  advanceKitchenTicket: (id) =>
    set((s) => ({
      kitchenTickets: s.kitchenTickets.map((t) => {
        if (t.id !== id) return t;
        const idx = KITCHEN_ORDER.indexOf(t.status);
        const next = KITCHEN_ORDER[Math.min(idx + 1, KITCHEN_ORDER.length - 1)];
        return { ...t, status: next };
      }),
    })),
  voidKitchenTicket: (id) =>
    set((s) => ({
      kitchenTickets: s.kitchenTickets.filter((t) => t.id !== id),
    })),
  bookSpaAppointment: (input) => {
    const state = get();
    const therapistSlices = state.spaAppointments
      .filter((a) => a.therapist === input.therapist)
      .map((a) => ({ id: a.id, startIso: a.startIso, endIso: a.endIso, quantity: 1 }));
    const roomSlices = state.spaAppointments
      .filter((a) => a.room === input.room)
      .map((a) => ({ id: a.id, startIso: a.startIso, endIso: a.endIso, quantity: 1 }));

    const tCheck = checkHalfOpenAvailability(1, therapistSlices, {
      id: 'cand-t',
      startIso: input.startIso,
      endIso: input.endIso,
      quantity: 1,
    });
    if (!tCheck.valid || tCheck.conflict) {
      return { ok: false, reason: 'THERAPIST_CONFLICT' };
    }
    const rCheck = checkHalfOpenAvailability(1, roomSlices, {
      id: 'cand-r',
      startIso: input.startIso,
      endIso: input.endIso,
      quantity: 1,
    });
    if (!rCheck.valid || rCheck.conflict) {
      return { ok: false, reason: 'ROOM_CONFLICT' };
    }

    set({
      spaAppointments: [
        ...state.spaAppointments,
        {
          id: `sp-${Date.now().toString(36)}`,
          client: input.client,
          service: input.service,
          therapist: input.therapist,
          room: input.room,
          startIso: input.startIso,
          endIso: input.endIso,
          time: input.time,
          checkedIn: false,
        },
      ],
    });
    return { ok: true };
  },
  toggleSpaCheckIn: (id) =>
    set((s) => ({
      spaAppointments: s.spaAppointments.map((a) => (a.id === id ? { ...a, checkedIn: !a.checkedIn } : a)),
    })),
  cancelSpaAppointment: (id) =>
    set((s) => ({
      spaAppointments: s.spaAppointments.filter((a) => a.id !== id),
    })),
  addFleetUnit: ({ plate, model, dailyRateVnd, depositVnd }) => {
    const cleanPlate = plate.trim().toUpperCase();
    const cleanModel = model.trim();
    const safeRate = Math.round(dailyRateVnd);
    const safeDeposit = Math.max(0, Math.round(depositVnd));
    if (!cleanPlate || !cleanModel || !Number.isInteger(safeRate) || safeRate <= 0) return false;
    if (get().fleet.some((v) => v.plate === cleanPlate)) return false;
    set((s) => ({
      fleet: [
        ...s.fleet,
        {
          id: `fl-${Date.now().toString(36)}`,
          plate: cleanPlate,
          model: cleanModel,
          status: 'AVAILABLE',
          dailyRateVnd: safeRate,
          depositVnd: safeDeposit,
        },
      ],
    }));
    return true;
  },
  cycleFleetStatus: (id) =>
    set((s) => ({
      fleet: s.fleet.map((v) => {
        if (v.id !== id) return v;
        const next = FLEET_ORDER[(FLEET_ORDER.indexOf(v.status) + 1) % FLEET_ORDER.length];
        return { ...v, status: next };
      }),
    })),
  rentFleetUnit: (id, renterName, days) => {
    const unit = get().fleet.find((v) => v.id === id);
    const cleanRenter = renterName.trim();
    const safeDays = Math.max(1, Math.min(30, Math.floor(days)));
    if (!unit || unit.status !== 'AVAILABLE' || !cleanRenter) return false;
    const totalVnd = unit.dailyRateVnd * safeDays;
    const idem = `fleet-${id}-${Date.now().toString(36)}`;
    set((s) => ({
      fleet: s.fleet.map((v) => (v.id === id ? { ...v, status: 'RENTED', renter: cleanRenter } : v)),
      ledger: [
        {
          id: `ld-${idem}`,
          idempotencyKey: idem,
          source: 'FLEET_RENTAL',
          description: `${unit.plate} (${safeDays}d) · ${cleanRenter}`,
          amountVnd: totalVnd,
          provenance: 'SYNTHETIC_EXPERIENCE',
          createdAt: new Date().toISOString(),
        },
        ...s.ledger,
      ],
    }));
    return true;
  },
  returnFleetUnit: (id, inspectionPassed) =>
    set((s) => ({
      fleet: s.fleet.map((v) =>
        v.id === id ? { ...v, status: inspectionPassed ? 'AVAILABLE' : 'MAINTENANCE', renter: undefined } : v
      ),
    })),
  addWorkshopSession: ({ title, instructor, capacity }) => {
    const cleanTitle = title.trim();
    const cleanInstructor = instructor.trim();
    const safeCap = Math.max(1, Math.min(200, Math.floor(capacity)));
    if (!cleanTitle || !cleanInstructor) return false;
    set((s) => ({
      workshops: [
        ...s.workshops,
        {
          id: `ws-${Date.now().toString(36)}`,
          title: cleanTitle,
          instructor: cleanInstructor,
          capacity: safeCap,
          booked: 0,
          checkedIn: 0,
        },
      ],
    }));
    return true;
  },
  bookWorkshopSeat: (id) => {
    const target = get().workshops.find((w) => w.id === id);
    if (!target || target.booked >= target.capacity) return false;
    set((s) => ({
      workshops: s.workshops.map((w) => (w.id === id ? { ...w, booked: w.booked + 1 } : w)),
    }));
    return true;
  },
  checkInWorkshopSeat: (id) => {
    const target = get().workshops.find((w) => w.id === id);
    if (!target || target.checkedIn >= target.booked) return false;
    set((s) => ({
      workshops: s.workshops.map((w) => (w.id === id ? { ...w, checkedIn: w.checkedIn + 1 } : w)),
    }));
    return true;
  },
  resetSyntheticOps: () =>
    set({
      rooms: INITIAL_ROOMS,
      kitchenTickets: INITIAL_TICKETS,
      spaAppointments: INITIAL_SPA,
      fleet: INITIAL_FLEET,
      workshops: INITIAL_WORKSHOPS,
      ledger: [
        {
          id: 'ld-init-1',
          idempotencyKey: 'init-rm-101',
          source: 'PMS_FOLIO',
          description: 'Room #101 initial night charge',
          amountVnd: 1_250_000,
          provenance: 'SYNTHETIC_EXPERIENCE',
          createdAt: '2026-12-29T08:00:00Z',
        },
      ],
    }),
}));
