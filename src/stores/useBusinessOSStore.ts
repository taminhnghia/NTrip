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

interface BusinessOSState {
  selectedBranch: string;
  rooms: BusinessRoomRow[];
  kitchenTickets: KitchenTicketRow[];
  spaAppointments: SpaAppointmentRow[];
  fleet: FleetUnitRow[];
  workshops: WorkshopSessionRow[];
  ledger: BusinessLedgerEntry[];
  setBranch: (branch: string) => void;
  cycleRoomStatus: (id: string) => void;
  postRoomFolioCharge: (roomId: string, amountVnd: number, description: string, idempotencyKey: string) => boolean;
  createKitchenOrder: (table: string, items: string, totalVnd: number) => void;
  advanceKitchenTicket: (id: string) => void;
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
  cycleFleetStatus: (id: string) => void;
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
  { id: 'kt-01', table: 'T04', items: '2x Pour-over Arabica, 1x Croissant', status: 'NEW', totalVnd: 195_000 },
  { id: 'kt-02', table: 'T07', items: '1x Nasi Lemak, 2x Teh Tarik', status: 'PREPARING', totalVnd: 265_000 },
  { id: 'kt-03', table: 'QR-12', items: '1x Sourdough Gift Box', status: 'READY', totalVnd: 320_000 },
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
  { id: 'fl-02', plate: '49B-000.02', model: 'Scooter 125cc', status: 'RENTED', dailyRateVnd: 180_000, depositVnd: 500_000 },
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
  cycleRoomStatus: (id) =>
    set((s) => ({
      rooms: s.rooms.map((r) => {
        if (r.id !== id) return r;
        const next = ROOM_ORDER[(ROOM_ORDER.indexOf(r.status) + 1) % ROOM_ORDER.length];
        return { ...r, status: next };
      }),
    })),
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
  createKitchenOrder: (table, items, totalVnd) => {
    const safeVnd = Math.max(0, Math.round(totalVnd));
    const ticketId = `kt-${Date.now().toString(36)}`;
    set((s) => ({
      kitchenTickets: [{ id: ticketId, table, items, status: 'NEW', totalVnd: safeVnd }, ...s.kitchenTickets],
      ledger: [
        {
          id: `ld-${ticketId}`,
          idempotencyKey: `pos-${ticketId}`,
          source: 'POS_ORDER',
          description: `${table}: ${items}`,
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
  cycleFleetStatus: (id) =>
    set((s) => ({
      fleet: s.fleet.map((v) => {
        if (v.id !== id) return v;
        const next = FLEET_ORDER[(FLEET_ORDER.indexOf(v.status) + 1) % FLEET_ORDER.length];
        return { ...v, status: next };
      }),
    })),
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
