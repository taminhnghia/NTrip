import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addDays, format } from 'date-fns';
import { PROPERTIES } from '@/data/propertiesSeed';
import {
  buildInitialAvailabilityBlocks,
  buildRatePlansForRoom,
  buildStayFlashDeals,
  generateRoomUnits,
} from '@/data/stayMasterData';
import {
  buildAllActiveBlocks,
  calculateFlexibleStayQuote,
  checkStayExtension,
  findContinuouslyAvailableUnits,
  FLEX_HOLD_TTL_MS,
  localToUtcMs,
  utcMsToLocalParts,
  validateFlexibleHoldForConfirm,
  type FlexConfirmErrorReason,
} from '@/services/flexibleStayEngine';
import type {
  AvailabilityBlock,
  DemoBooking,
  FlexibleStayBooking,
  FlexibleStayHold,
  PriceAlertRecord,
  RoomUnit,
  SmartLockAdapter,
  StayAddOnItem,
  StayBookingAddOnLine,
  StayBookingMode,
  StayFlashDeal,
  StaySearchState,
  VerifiedStayReview,
} from '@/types';

const TODAY = format(new Date(), 'yyyy-MM-dd');
const TOMORROW = format(addDays(new Date(), 1), 'yyyy-MM-dd');

export const DEFAULT_STAY_SEARCH: StaySearchState = {
  mode: 'daily',
  destination: '',
  date: TODAY,
  startTime: '14:00',
  durationHours: 3,
  endDate: TOMORROW,
  endTime: '12:00',
  longStayUnit: 'weekly',
  adults: 2,
  children: 0,
  rooms: 1,
  instantReadyOnly: false,
  nearMeRadiusKm: 5,
  amenities: [],
  staycationOnly: false,
  maxPriceVnd: 0,
};

/** Demo Smart Lock provider adapter — NEVER stores or returns real door access codes */
export const demoSmartLockAdapter: SmartLockAdapter = {
  providerName: 'NTrip SmartLock Adapter (Demo)',
  isConnected: false,
  requestTemporaryAccess: async (_bookingId, windowStartIso, windowEndIso) => ({
    ok: true,
    maskedLabel: `DEMO-ACCESS-WINDOW (${utcMsToLocalParts(new Date(windowStartIso).getTime()).time}–${utcMsToLocalParts(new Date(windowEndIso).getTime()).time}) · Not a real door code`,
    isDemoSimulation: true,
  }),
};

export interface FlexibleStayStoreState {
  staySearch: StaySearchState;
  roomUnits: RoomUnit[];
  baseBlocks: AvailabilityBlock[];
  flashDeals: StayFlashDeal[];
  flexHolds: FlexibleStayHold[];
  flexBookings: FlexibleStayBooking[];
  roomCompareIds: string[]; // format: `${propertyId}::${roomId}`
  priceAlerts: PriceAlertRecord[];
  verifiedReviews: VerifiedStayReview[];
  userCoords: { lat: number; lng: number } | null;

  updateStaySearch: (patch: Partial<StaySearchState>) => void;
  setUserCoords: (coords: { lat: number; lng: number } | null) => void;
  createFlexibleHold: (input: {
    propertyId: string;
    roomTypeId: string;
    mode: StayBookingMode;
    ratePlanId?: string;
    startUtcMs: number;
    endUtcMs: number;
    adults: number;
    children: number;
    childAges?: number[];
    rooms: number;
    checkoutIdentity: string;
    idempotencyKey?: string;
    legacyBookings?: DemoBooking[];
    sourceReelId?: string;
    sourceReelSlug?: string;
    sourceCreatorId?: string;
    nowMs?: number;
    holdDurationMs?: number;
  }) => { ok: boolean; hold?: FlexibleStayHold; error?: string };
  releaseFlexibleHold: (holdId: string) => void;
  confirmFlexibleBooking: (input: {
    holdId: string;
    idempotencyKey: string;
    checkoutIdentity: string;
    travellerName: string;
    travellerEmail: string;
    travellerPhone: string;
    specialRequests?: string;
    bookingForOther?: boolean;
    paymentMethod: FlexibleStayBooking['paymentMethod'];
    simulatePaymentFailure?: boolean;
    addOns?: Array<{ item: StayAddOnItem; quantity: number; serviceTime?: string }>;
    legacyBookings?: DemoBooking[];
    nowMs?: number;
  }) => {
    ok: boolean;
    idempotentReplay?: boolean;
    reason?: FlexConfirmErrorReason | 'payment_failed';
    detail?: string;
    booking?: FlexibleStayBooking;
  };
  extendFlexibleBooking: (
    bookingId: string,
    additionalHours: number,
    legacyBookings?: DemoBooking[]
  ) => { ok: boolean; extraPriceVnd?: number; newEndLocalIso?: string; reason?: string };
  cancelFlexibleBooking: (bookingId: string) => boolean;
  cancelSingleAddOn: (bookingId: string, addOnLineId: string) => boolean;
  addAddOnToExistingBooking: (bookingId: string, item: StayAddOnItem, quantity?: number) => boolean;
  markBookingCheckedIn: (bookingId: string) => void;
  markBookingCompleted: (bookingId: string) => void;
  addSupportRequest: (bookingId: string, kind: 'housekeeping' | 'issue' | 'support', note: string) => void;
  toggleRoomCompare: (propertyId: string, roomId: string) => void;
  clearRoomCompare: () => void;
  addPriceAlert: (input: Omit<PriceAlertRecord, 'id' | 'createdAt' | 'active'>) => void;
  removePriceAlert: (id: string) => void;
  submitVerifiedReview: (input: Omit<VerifiedStayReview, 'id' | 'verifiedStay' | 'createdAt' | 'overall'>) => { ok: boolean; reason?: string };
  resetFlexibleStay: () => void;
}

const INITIAL_UNITS = generateRoomUnits(PROPERTIES);
const INITIAL_BLOCKS = buildInitialAvailabilityBlocks(PROPERTIES, INITIAL_UNITS);
const INITIAL_DEALS = buildStayFlashDeals();

function makeRef(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${out}`;
}

export const useFlexibleStayStore = create<FlexibleStayStoreState>()(
  persist(
    (set, get) => ({
      staySearch: DEFAULT_STAY_SEARCH,
      roomUnits: INITIAL_UNITS,
      baseBlocks: INITIAL_BLOCKS,
      flashDeals: INITIAL_DEALS,
      flexHolds: [],
      flexBookings: [],
      roomCompareIds: [],
      priceAlerts: [],
      verifiedReviews: [],
      userCoords: null,

      updateStaySearch: (patch) =>
        set((s) => ({ staySearch: { ...s.staySearch, ...patch } })),

      setUserCoords: (userCoords) => set({ userCoords }),

      createFlexibleHold: (input) => {
        const state = get();
        const nowMs = input.nowMs ?? Date.now();
        const prop = PROPERTIES.find((p) => p.id === input.propertyId);
        if (!prop) return { ok: false, error: 'property_not_found' };

        const plans = buildRatePlansForRoom(prop, input.roomTypeId);
        const plan =
          (input.ratePlanId ? plans.find((p) => p.id === input.ratePlanId) : undefined) ??
          plans.find((p) => p.mode === input.mode) ??
          plans.find((p) => p.mode === 'daily') ??
          plans[0];
        if (!plan) return { ok: false, error: 'rate_plan_not_found' };

        // Prune expired holds first
        const activeHolds = state.flexHolds.map((h) =>
          h.status === 'ACTIVE' && new Date(h.expiresAt).getTime() <= nowMs
            ? { ...h, status: 'EXPIRED' as const }
            : h
        );

        const allBlocks = buildAllActiveBlocks({
          baseBlocks: state.baseBlocks,
          flexBookings: state.flexBookings,
          flexHolds: activeHolds,
          legacyBookings: input.legacyBookings ?? [],
          units: state.roomUnits,
          nowMs,
        });

        const avail = findContinuouslyAvailableUnits({
          propertyId: input.propertyId,
          roomTypeId: input.roomTypeId,
          startUtcMs: input.startUtcMs,
          endUtcMs: input.endUtcMs,
          requestedCount: input.rooms,
          units: state.roomUnits,
          allBlocks,
        });

        if (!avail.available) {
          set({ flexHolds: activeHolds });
          return { ok: false, error: 'no_continuous_unit_available' };
        }

        const quote = calculateFlexibleStayQuote({
          property: prop,
          roomTypeId: input.roomTypeId,
          mode: input.mode,
          ratePlan: plan,
          startUtcMs: input.startUtcMs,
          endUtcMs: input.endUtcMs,
          rooms: input.rooms,
          adults: input.adults,
          children: input.children,
          units: state.roomUnits,
          allBlocks,
          nowMs,
        });

        if (!quote.valid) {
          return { ok: false, error: quote.errorCode || 'invalid_quote' };
        }

        const turnaround = state.roomUnits.find((u) => u.id === avail.assignedUnitIds[0])?.turnaroundMinutes ?? 30;
        const hold: FlexibleStayHold = {
          id: `fhold-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
          idempotencyKey: input.idempotencyKey || `fidem-${prop.id}-${input.startUtcMs}-${nowMs}`,
          checkoutIdentity: input.checkoutIdentity,
          propertyId: prop.id,
          roomTypeId: input.roomTypeId,
          roomUnitIds: avail.assignedUnitIds,
          ratePlanId: plan.id,
          bookingMode: input.mode,
          startUtcIso: new Date(input.startUtcMs).toISOString(),
          endUtcIso: new Date(input.endUtcMs).toISOString(),
          startLocalIso: utcMsToLocalParts(input.startUtcMs).isoLocal,
          endLocalIso: utcMsToLocalParts(input.endUtcMs).isoLocal,
          turnaroundMinutes: turnaround,
          adults: input.adults,
          children: input.children,
          childAges: input.childAges ?? [],
          rooms: input.rooms,
          expectedTotalVnd: quote.totalPayableVnd,
          quoteExpiresAt: quote.quoteExpiresAt,
          createdAt: new Date(nowMs).toISOString(),
          expiresAt: new Date(nowMs + (input.holdDurationMs ?? FLEX_HOLD_TTL_MS)).toISOString(),
          status: 'ACTIVE',
          sourceReelId: input.sourceReelId,
          sourceReelSlug: input.sourceReelSlug,
          sourceCreatorId: input.sourceCreatorId,
        };

        set({ flexHolds: [hold, ...activeHolds] });
        return { ok: true, hold };
      },

      releaseFlexibleHold: (holdId) =>
        set((s) => ({
          flexHolds: s.flexHolds.map((h) =>
            h.id === holdId && h.status === 'ACTIVE' ? { ...h, status: 'RELEASED' } : h
          ),
        })),

      confirmFlexibleBooking: (input) => {
        const state = get();
        const nowMs = input.nowMs ?? Date.now();

        // Idempotency replay vs conflict check (protects against double-click!)
        const replay = state.flexBookings.find((b) => b.idempotencyKey === input.idempotencyKey);
        if (replay) {
          if (replay.holdId === input.holdId && replay.checkoutIdentity === input.checkoutIdentity) {
            return { ok: true, idempotentReplay: true, booking: replay };
          }
          return { ok: false, reason: 'idempotency_conflict', detail: 'Idempotency key already used for a different request.' };
        }

        const hold = state.flexHolds.find((h) => h.id === input.holdId);
        const prop = hold ? PROPERTIES.find((p) => p.id === hold.propertyId) : undefined;
        if (!hold || !prop) {
          return { ok: false, reason: hold ? 'hold_invalid' : 'hold_required', detail: 'Valid active hold required.' };
        }

        const plans = buildRatePlansForRoom(prop, hold.roomTypeId);
        const plan = plans.find((p) => p.id === hold.ratePlanId);
        const allBlocks = buildAllActiveBlocks({
          baseBlocks: state.baseBlocks,
          flexBookings: state.flexBookings,
          flexHolds: state.flexHolds,
          legacyBookings: input.legacyBookings ?? [],
          units: state.roomUnits,
          excludeHoldId: hold.id,
          nowMs,
        });

        const quote = calculateFlexibleStayQuote({
          property: prop,
          roomTypeId: hold.roomTypeId,
          mode: hold.bookingMode,
          ratePlan: plan,
          startUtcMs: new Date(hold.startUtcIso).getTime(),
          endUtcMs: new Date(hold.endUtcIso).getTime(),
          rooms: hold.rooms,
          adults: hold.adults,
          children: hold.children,
          units: state.roomUnits,
          allBlocks,
          nowMs,
        });

        const guard = validateFlexibleHoldForConfirm({
          hold,
          expectedPropertyId: hold.propertyId,
          expectedStartUtcIso: hold.startUtcIso,
          expectedEndUtcIso: hold.endUtcIso,
          expectedRatePlanId: hold.ratePlanId,
          expectedAdults: hold.adults,
          expectedChildren: hold.children,
          expectedRooms: hold.rooms,
          expectedCheckoutIdentity: input.checkoutIdentity,
          recalculatedTotalVnd: quote.totalPayableVnd,
          nowMs,
        });

        if (!guard.ok) {
          return { ok: false, reason: guard.reason, detail: guard.detail };
        }

        // Re-verify unit continuity immediately before confirming
        const sMs = new Date(hold.startUtcIso).getTime();
        const eMs = new Date(hold.endUtcIso).getTime();
        const unitCheck = findContinuouslyAvailableUnits({
          propertyId: hold.propertyId,
          roomTypeId: hold.roomTypeId,
          startUtcMs: sMs,
          endUtcMs: eMs,
          requestedCount: hold.rooms,
          units: state.roomUnits,
          allBlocks,
        });
        if (!unitCheck.available) {
          return { ok: false, reason: 'unavailable', detail: 'Selected room unit is no longer continuously available.' };
        }

        // Simulated payment failure path (releases hold cleanly without creating confirmed booking)
        if (input.simulatePaymentFailure) {
          set((s) => ({
            flexHolds: s.flexHolds.map((h) => (h.id === hold.id ? { ...h, status: 'RELEASED' } : h)),
          }));
          return { ok: false, reason: 'payment_failed', detail: 'Simulated payment failure — hold released, no charge made.' };
        }

        const roomType = prop.roomTypes.find((r) => r.id === hold.roomTypeId) ?? prop.roomTypes[0];
        const addOnLines: StayBookingAddOnLine[] = (input.addOns ?? []).map(({ item, quantity, serviceTime }, idx) => ({
          id: `aoline-${nowMs}-${idx}`,
          addOnId: item.id,
          supplierId: item.supplierId,
          supplierName: item.supplierName,
          title: item.title,
          serviceTime: serviceTime || item.serviceTime || '14:00',
          unitLabel: item.unitLabel,
          quantity: Math.max(1, quantity),
          unitPriceVnd: item.priceVnd,
          totalVnd: item.priceVnd * Math.max(1, quantity),
          confirmationMode: item.confirmationMode,
          bookingStatus: item.confirmationMode === 'SUPPLIER_CONFIRMATION' ? 'PENDING_CONFIRMATION' : 'CONFIRMED',
          cancellationPolicy: item.cancellationPolicy,
          refundableAmountVnd: 0,
        }));

        const addOnTotal = addOnLines.reduce((sum, l) => sum + l.totalVnd, 0);
        const totalWithExtras = quote.totalPayableVnd + addOnTotal;
        const paidAmountVnd =
          input.paymentMethod === 'DEMO_PAY_AT_PROPERTY'
            ? 0
            : input.paymentMethod === 'DEMO_DEPOSIT'
              ? Math.round(totalWithExtras * 0.3)
              : totalWithExtras;
        const remainingDueVnd = Math.max(0, totalWithExtras - paidAmountVnd);
        const paymentStatus: FlexibleStayBooking['paymentStatus'] =
          input.paymentMethod === 'DEMO_PAY_AT_PROPERTY'
            ? 'PAY_AT_PROPERTY'
            : input.paymentMethod === 'DEMO_DEPOSIT'
              ? 'DEPOSIT_PAID'
              : 'PAID';

        const nowIso = new Date(nowMs).toISOString();
        const booking: FlexibleStayBooking = {
          id: `fbook-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
          reference: makeRef('NTS'),
          idempotencyKey: input.idempotencyKey,
          checkoutIdentity: input.checkoutIdentity,
          holdId: hold.id,
          propertyId: prop.id,
          propertySlug: prop.slug,
          propertyName: prop.name,
          propertyImage: prop.images[0],
          destinationSlug: prop.destinationSlug,
          roomTypeId: roomType.id,
          roomTypeName: roomType.name,
          roomUnitIds: hold.roomUnitIds,
          ratePlanId: hold.ratePlanId,
          bookingMode: hold.bookingMode,
          startUtcIso: hold.startUtcIso,
          endUtcIso: hold.endUtcIso,
          startLocalIso: hold.startLocalIso,
          endLocalIso: hold.endLocalIso,
          turnaroundMinutes: hold.turnaroundMinutes,
          adults: hold.adults,
          children: hold.children,
          childAges: hold.childAges,
          rooms: hold.rooms,
          travellerName: input.travellerName.trim(),
          travellerEmail: input.travellerEmail.trim(),
          travellerPhone: input.travellerPhone.trim(),
          specialRequests: (input.specialRequests ?? '').trim(),
          bookingForOther: input.bookingForOther,
          paymentMethod: input.paymentMethod,
          paymentStatus,
          status: input.paymentMethod === 'DEMO_PAY_AT_PROPERTY' ? 'CONFIRMED' : 'CONFIRMED',
          priceSnapshot: quote,
          addOns: addOnLines,
          paidAmountVnd,
          remainingDueVnd,
          refundableDepositVnd: quote.refundableSecurityDepositVnd,
          estimatedExtrasVnd: addOnTotal,
          sourceReelId: hold.sourceReelId,
          sourceReelSlug: hold.sourceReelSlug,
          sourceCreatorId: hold.sourceCreatorId,
          digitalCheckIn: {
            checkedInOnline: false,
            checkedOutOnline: false,
            supportRequests: [],
          },
          cancellationPolicy: plan?.cancellationPolicy ?? prop.cancellationPolicy,
          createdAt: nowIso,
          updatedAt: nowIso,
          isDemoTransaction: true,
        };

        // Atomically convert hold so it can NEVER be reused!
        set((s) => ({
          flexHolds: s.flexHolds.map((h) => (h.id === hold.id ? { ...h, status: 'CONVERTED' } : h)),
          flexBookings: [booking, ...s.flexBookings],
        }));

        return { ok: true, booking };
      },

      extendFlexibleBooking: (bookingId, additionalHours, legacyBookings = []) => {
        const state = get();
        const booking = state.flexBookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, reason: 'booking_not_found' };
        if (booking.status === 'CANCELLED' || booking.status === 'COMPLETED') {
          return { ok: false, reason: 'booking_not_active' };
        }
        const allBlocks = buildAllActiveBlocks({
          baseBlocks: state.baseBlocks,
          flexBookings: state.flexBookings,
          flexHolds: state.flexHolds,
          legacyBookings,
          units: state.roomUnits,
        });
        const check = checkStayExtension({ booking, additionalHours, units: state.roomUnits, allBlocks });
        if (!check.available) {
          return { ok: false, reason: check.reason };
        }
        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  endUtcIso: new Date(check.newEndUtcMs).toISOString(),
                  endLocalIso: check.newEndLocalIso,
                  remainingDueVnd: b.remainingDueVnd + check.extraPriceVnd,
                  updatedAt: new Date().toISOString(),
                }
              : b
          ),
        }));
        return { ok: true, extraPriceVnd: check.extraPriceVnd, newEndLocalIso: check.newEndLocalIso };
      },

      cancelFlexibleBooking: (bookingId) => {
        const exists = get().flexBookings.find((b) => b.id === bookingId);
        if (!exists || exists.status === 'CANCELLED') return false;
        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: 'CANCELLED',
                  paymentStatus: b.paidAmountVnd > 0 ? 'REFUNDED' : b.paymentStatus,
                  updatedAt: new Date().toISOString(),
                }
              : b
          ),
        }));
        return true;
      },

      cancelSingleAddOn: (bookingId, addOnLineId) => {
        const target = get().flexBookings.find((b) => b.id === bookingId);
        if (!target) return false;
        const line = target.addOns.find((l) => l.id === addOnLineId);
        if (!line || line.bookingStatus === 'CANCELLED' || line.bookingStatus === 'REFUNDED') return false;
        const refund = line.cancellationPolicy === 'non_refundable' ? 0 : line.totalVnd;
        set((s) => ({
          flexBookings: s.flexBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const nextAddOns = b.addOns.map((l) =>
              l.id === addOnLineId
                ? {
                    ...l,
                    bookingStatus: refund > 0 ? ('REFUNDED' as const) : ('CANCELLED' as const),
                    refundableAmountVnd: refund,
                  }
                : l
            );
            const activeExtras = nextAddOns
              .filter((x) => x.bookingStatus !== 'CANCELLED' && x.bookingStatus !== 'REFUNDED')
              .reduce((sum, x) => sum + x.totalVnd, 0);
            return { ...b, addOns: nextAddOns, estimatedExtrasVnd: activeExtras, updatedAt: new Date().toISOString() };
          }),
        }));
        return true;
      },

      addAddOnToExistingBooking: (bookingId, item, quantity = 1) => {
        const target = get().flexBookings.find((b) => b.id === bookingId);
        if (!target || target.status === 'CANCELLED') return false;
        const line: StayBookingAddOnLine = {
          id: `aoline-post-${Date.now()}`,
          addOnId: item.id,
          supplierId: item.supplierId,
          supplierName: item.supplierName,
          title: item.title,
          serviceTime: item.serviceTime || '14:00',
          unitLabel: item.unitLabel,
          quantity: Math.max(1, quantity),
          unitPriceVnd: item.priceVnd,
          totalVnd: item.priceVnd * Math.max(1, quantity),
          confirmationMode: item.confirmationMode,
          bookingStatus: item.confirmationMode === 'SUPPLIER_CONFIRMATION' ? 'PENDING_CONFIRMATION' : 'CONFIRMED',
          cancellationPolicy: item.cancellationPolicy,
          refundableAmountVnd: 0,
        };
        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  addOns: [...b.addOns, line],
                  remainingDueVnd: b.remainingDueVnd + line.totalVnd,
                  estimatedExtrasVnd: b.estimatedExtrasVnd + line.totalVnd,
                  updatedAt: new Date().toISOString(),
                }
              : b
          ),
        }));
        return true;
      },

      markBookingCheckedIn: (bookingId) =>
        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: 'CHECKED_IN',
                  digitalCheckIn: { ...b.digitalCheckIn, checkedInOnline: true, checkedInAt: new Date().toISOString() },
                  updatedAt: new Date().toISOString(),
                }
              : b
          ),
        })),

      markBookingCompleted: (bookingId) =>
        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: 'COMPLETED',
                  digitalCheckIn: { ...b.digitalCheckIn, checkedOutOnline: true, checkedOutAt: new Date().toISOString() },
                  updatedAt: new Date().toISOString(),
                }
              : b
          ),
        })),

      addSupportRequest: (bookingId, kind, note) =>
        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  digitalCheckIn: {
                    ...b.digitalCheckIn,
                    supportRequests: [
                      { id: `sr-${Date.now()}`, kind, note: note.trim(), createdAt: new Date().toISOString() },
                      ...b.digitalCheckIn.supportRequests,
                    ],
                  },
                }
              : b
          ),
        })),

      toggleRoomCompare: (propertyId, roomId) =>
        set((s) => {
          const key = `${propertyId}::${roomId}`;
          if (s.roomCompareIds.includes(key)) {
            return { roomCompareIds: s.roomCompareIds.filter((k) => k !== key) };
          }
          if (s.roomCompareIds.length >= 4) {
            return { roomCompareIds: [...s.roomCompareIds.slice(1), key] };
          }
          return { roomCompareIds: [...s.roomCompareIds, key] };
        }),

      clearRoomCompare: () => set({ roomCompareIds: [] }),

      addPriceAlert: (input) =>
        set((s) => ({
          priceAlerts: [
            { ...input, id: `pa-${Date.now()}`, createdAt: new Date().toISOString(), active: true },
            ...s.priceAlerts,
          ],
        })),

      removePriceAlert: (id) =>
        set((s) => ({ priceAlerts: s.priceAlerts.filter((a) => a.id !== id) })),

      submitVerifiedReview: (input) => {
        const booking = get().flexBookings.find((b) => b.id === input.bookingId);
        // Verified Stay badge ONLY granted for genuinely COMPLETED bookings!
        if (!booking || booking.status !== 'COMPLETED') {
          return { ok: false, reason: 'booking_not_completed' };
        }
        const scores = [
          input.cleanliness,
          input.location,
          input.amenities,
          input.service,
          input.accuracy,
          input.value,
          input.checkInExperience,
          input.privacy,
        ];
        const overall = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
        set((s) => ({
          verifiedReviews: [
            {
              ...input,
              id: `vrev-${Date.now()}`,
              overall,
              verifiedStay: true,
              createdAt: new Date().toISOString(),
            },
            ...s.verifiedReviews,
          ],
        }));
        return { ok: true };
      },

      resetFlexibleStay: () =>
        set({
          staySearch: DEFAULT_STAY_SEARCH,
          roomUnits: generateRoomUnits(PROPERTIES),
          baseBlocks: buildInitialAvailabilityBlocks(PROPERTIES, INITIAL_UNITS),
          flashDeals: buildStayFlashDeals(),
          flexHolds: [],
          flexBookings: [],
          roomCompareIds: [],
          priceAlerts: [],
          verifiedReviews: [],
          userCoords: null,
        }),
    }),
    {
      name: 'ntrip-flexible-stay-v1',
      version: 1,
      partialize: (s) => ({
        staySearch: s.staySearch,
        flexHolds: s.flexHolds,
        flexBookings: s.flexBookings,
        roomCompareIds: s.roomCompareIds,
        priceAlerts: s.priceAlerts,
        verifiedReviews: s.verifiedReviews,
        userCoords: s.userCoords,
      }),
    }
  )
);

/** Helper for building UTC interval from StaySearchState */
export function resolveStayWindowUtc(search: StaySearchState): { startUtcMs: number; endUtcMs: number } {
  if (search.mode === 'hourly') {
    const s = localToUtcMs(search.date, search.startTime);
    return { startUtcMs: s, endUtcMs: s + Math.max(1, search.durationHours) * 3600000 };
  }
  if (search.mode === 'day_use') {
    const s = localToUtcMs(search.date, '10:00');
    return { startUtcMs: s, endUtcMs: s + 6 * 3600000 };
  }
  if (search.mode === 'overnight') {
    const s = localToUtcMs(search.date, '22:00');
    return { startUtcMs: s, endUtcMs: s + 12 * 3600000 };
  }
  if (search.mode === 'long_stay') {
    const days = search.longStayUnit === 'monthly' ? 28 : 7;
    const s = localToUtcMs(search.date, '14:00');
    return { startUtcMs: s, endUtcMs: s + days * 24 * 3600000 - 2 * 3600000 };
  }
  const s = localToUtcMs(search.date, '14:00');
  const e = localToUtcMs(search.endDate, '12:00');
  return { startUtcMs: s, endUtcMs: e > s ? e : s + 22 * 3600000 };
}
