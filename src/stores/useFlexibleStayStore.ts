import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/safeStorage';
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
import {
  appendLedgerEntry,
  buildInitialLedgerForBooking,
  computeBookingFinancialSummary,
  derivePaymentStatus,
  evaluateCancellationRefund,
  settleRefundInLedger,
  toIntVnd,
} from '@/services/bookingFinancialEngine';
import {
  canCancelBooking,
  canExtendBooking,
  canSubmitVerifiedReview,
  canTransitionBooking,
  canTransitionRefund,
  makeAuditEvent,
  mapLegacyStatusToLifecycle,
} from '@/services/bookingLifecycleService';
import { calculateEarlyLateFee, resolveStayPolicy } from '@/services/stayPolicyService';
import type {
  AvailabilityBlock,
  BookingLifecycleStatus,
  CancellationQuote,
  DemoBooking,
  FinancialSummary,
  FlexibleStayBooking,
  FlexibleStayHold,
  PriceAlertRecord,
  RefundRecord,
  RefundStatus,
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
  extendFlexibleBookingV15: (
    bookingId: string,
    additionalMinutes: number,
    idempotencyKey?: string,
    legacyBookings?: DemoBooking[]
  ) => {
    ok: boolean;
    extraPriceVnd?: number;
    newEndLocalIso?: string;
    reason?: string;
    alternativeRoomTypeIds?: string[];
  };
  recordBalancePayment: (
    bookingId: string,
    amountVnd: number,
    method: FlexibleStayBooking['paymentMethod'],
    idempotencyKey: string
  ) => { ok: boolean; reason?: string; summary?: FinancialSummary };
  applyEarlyCheckInOrLateCheckout: (
    bookingId: string,
    kind: 'early_checkin' | 'late_checkout',
    hours: number,
    idempotencyKey: string,
    legacyBookings?: DemoBooking[]
  ) => { ok: boolean; feeVnd?: number; reason?: string };
  previewCancellationQuote: (bookingId: string, nowMs?: number) => CancellationQuote | null;
  requestBookingCancellation: (
    bookingId: string,
    idempotencyKey?: string,
    nowMs?: number
  ) => { ok: boolean; reason?: string; quote?: CancellationQuote; refundRecord?: RefundRecord };
  advanceRefundStatus: (
    refundId: string,
    nextStatus: RefundStatus
  ) => { ok: boolean; reason?: string };
  transitionLifecycleStatus: (
    bookingId: string,
    nextStatus: BookingLifecycleStatus,
    actor: string,
    note: string
  ) => { ok: boolean; reason?: string };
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

        const policySnapshot = resolveStayPolicy(prop, roomType.id, plan);
        const nowIso = new Date(nowMs).toISOString();
        const bookingId = `fbook-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
        const bookingRef = makeRef('NTS');

        const baseBooking: FlexibleStayBooking = {
          id: bookingId,
          reference: bookingRef,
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
          status: 'CONFIRMED',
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

        const ledger = buildInitialLedgerForBooking(baseBooking);
        const fin = computeBookingFinancialSummary(ledger);
        const booking: FlexibleStayBooking = {
          ...baseBooking,
          ledger,
          lifecycleStatus: 'CONFIRMED',
          paymentLifecycleStatus: derivePaymentStatus(fin),
          refunds: [],
          auditHistory: [
            makeAuditEvent({
              bookingId,
              category: 'booking',
              fromStatus: 'HELD',
              toStatus: 'CONFIRMED',
              actor: 'customer',
              note: `Confirmed via ${input.paymentMethod} (Demo)`,
              timestamp: nowIso,
            }),
          ],
          stayPolicySnapshot: policySnapshot,
          monthlyPolicy: policySnapshot.monthlyPolicy,
          remainingDueVnd: fin.outstandingBalanceVnd,
          paidAmountVnd: fin.netPaidVnd,
        };

        // Atomically convert hold so it can NEVER be reused!
        set((s) => ({
          flexHolds: s.flexHolds.map((h) => (h.id === hold.id ? { ...h, status: 'CONVERTED' } : h)),
          flexBookings: [booking, ...s.flexBookings],
        }));

        return { ok: true, booking };
      },

      extendFlexibleBooking: (bookingId, additionalHours, legacyBookings = []) => {
        const res = get().extendFlexibleBookingV15(
          bookingId,
          Math.max(30, Math.round(additionalHours * 60)),
          undefined,
          legacyBookings
        );
        return { ok: res.ok, extraPriceVnd: res.extraPriceVnd, newEndLocalIso: res.newEndLocalIso, reason: res.reason };
      },

      extendFlexibleBookingV15: (bookingId, additionalMinutes, idempotencyKey, legacyBookings = []) => {
        const state = get();
        const booking = state.flexBookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, reason: 'booking_not_found' };
        const life = booking.lifecycleStatus ?? mapLegacyStatusToLifecycle(booking.status);
        if (!canExtendBooking(life)) {
          return { ok: false, reason: 'booking_not_active' };
        }
        const safeMins = Math.max(30, Math.round(additionalMinutes));
        const additionalHours = safeMins / 60;
        const allBlocks = buildAllActiveBlocks({
          baseBlocks: state.baseBlocks,
          flexBookings: state.flexBookings,
          flexHolds: state.flexHolds,
          legacyBookings,
          units: state.roomUnits,
        });
        const check = checkStayExtension({ booking, additionalHours, units: state.roomUnits, allBlocks });
        if (!check.available) {
          // Suggest alternative room types in the same property without auto-transferring
          const prop = PROPERTIES.find((p) => p.id === booking.propertyId);
          const currentEndMs = new Date(booking.endUtcIso).getTime();
          const targetEndMs = currentEndMs + safeMins * 60000;
          const altIds = (prop?.roomTypes ?? [])
            .filter((r) => r.id !== booking.roomTypeId)
            .filter((r) =>
              findContinuouslyAvailableUnits({
                propertyId: booking.propertyId,
                roomTypeId: r.id,
                startUtcMs: currentEndMs,
                endUtcMs: targetEndMs,
                requestedCount: booking.rooms,
                units: state.roomUnits,
                allBlocks,
              }).available
            )
            .map((r) => r.id);
          return { ok: false, reason: check.reason, alternativeRoomTypeIds: altIds };
        }

        const nowIso = new Date().toISOString();
        const extKey = idempotencyKey || `ext-${booking.id}-${check.newEndUtcMs}`;
        set((s) => ({
          flexBookings: s.flexBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const currentLedger = b.ledger ?? buildInitialLedgerForBooking(b);
            const app = appendLedgerEntry(currentLedger, {
              bookingId: b.id,
              entryType: 'EXTENSION_CHARGE',
              amountVnd: toIntVnd(check.extraPriceVnd),
              source: 'extension',
              referenceId: extKey,
              idempotencyKey: extKey,
              description: `Stay extension (+${safeMins}m until ${check.newEndLocalIso})`,
              createdAt: nowIso,
            });
            const fin = computeBookingFinancialSummary(app.ledger);
            return {
              ...b,
              endUtcIso: new Date(check.newEndUtcMs).toISOString(),
              endLocalIso: check.newEndLocalIso,
              ledger: app.ledger,
              remainingDueVnd: fin.outstandingBalanceVnd,
              paidAmountVnd: fin.netPaidVnd,
              paymentLifecycleStatus: derivePaymentStatus(fin, b.paymentLifecycleStatus),
              auditHistory: [
                makeAuditEvent({
                  bookingId: b.id,
                  category: 'modification',
                  fromStatus: b.endLocalIso,
                  toStatus: check.newEndLocalIso,
                  actor: 'customer',
                  note: `Extended stay by ${safeMins} minutes (+${toIntVnd(check.extraPriceVnd).toLocaleString('en-US')}₫)`,
                  timestamp: nowIso,
                }),
                ...(b.auditHistory ?? []),
              ],
              updatedAt: nowIso,
            };
          }),
        }));
        return { ok: true, extraPriceVnd: toIntVnd(check.extraPriceVnd), newEndLocalIso: check.newEndLocalIso };
      },

      recordBalancePayment: (bookingId, amountVnd, method, idempotencyKey) => {
        const booking = get().flexBookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, reason: 'booking_not_found' };
        const amt = toIntVnd(amountVnd);
        if (amt <= 0) return { ok: false, reason: 'invalid_amount' };

        const currentLedger = booking.ledger ?? buildInitialLedgerForBooking(booking);
        if (currentLedger.some((e) => e.idempotencyKey === idempotencyKey)) {
          return { ok: false, reason: 'duplicate_payment', summary: computeBookingFinancialSummary(currentLedger) };
        }

        const nowIso = new Date().toISOString();
        const app = appendLedgerEntry(currentLedger, {
          bookingId,
          entryType: 'PAYMENT',
          amountVnd: amt,
          source: 'payment',
          referenceId: method,
          idempotencyKey,
          description: `Demo balance payment (${method})`,
          createdAt: nowIso,
        });
        const fin = computeBookingFinancialSummary(app.ledger);
        const payLife = derivePaymentStatus(fin);

        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  ledger: app.ledger,
                  paidAmountVnd: fin.netPaidVnd,
                  remainingDueVnd: fin.outstandingBalanceVnd,
                  paymentLifecycleStatus: payLife,
                  paymentStatus: fin.outstandingBalanceVnd === 0 ? 'PAID' : 'DEPOSIT_PAID',
                  auditHistory: [
                    makeAuditEvent({
                      bookingId,
                      category: 'payment',
                      fromStatus: b.paymentLifecycleStatus,
                      toStatus: payLife,
                      actor: 'customer',
                      note: `Recorded demo payment of ${amt.toLocaleString('en-US')}₫ (${method})`,
                      timestamp: nowIso,
                    }),
                    ...(b.auditHistory ?? []),
                  ],
                  updatedAt: nowIso,
                }
              : b
          ),
        }));
        return { ok: true, summary: fin };
      },

      applyEarlyCheckInOrLateCheckout: (bookingId, kind, hours, idempotencyKey, legacyBookings = []) => {
        const state = get();
        const booking = state.flexBookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, reason: 'booking_not_found' };
        const life = booking.lifecycleStatus ?? mapLegacyStatusToLifecycle(booking.status);
        if (!canExtendBooking(life)) return { ok: false, reason: 'booking_not_active' };

        const prop = PROPERTIES.find((p) => p.id === booking.propertyId);
        if (!prop) return { ok: false, reason: 'property_not_found' };
        const policy = booking.stayPolicySnapshot ?? resolveStayPolicy(prop, booking.roomTypeId);
        const rule = kind === 'early_checkin' ? policy.earlyCheckInPolicy : policy.lateCheckoutPolicy;
        const room = prop.roomTypes.find((r) => r.id === booking.roomTypeId) ?? prop.roomTypes[0];
        const feeVnd = calculateEarlyLateFee(rule, hours, room?.basePriceVnd ?? prop.basePriceVnd);

        const allBlocks = buildAllActiveBlocks({
          baseBlocks: state.baseBlocks,
          flexBookings: state.flexBookings,
          flexHolds: state.flexHolds,
          legacyBookings,
          units: state.roomUnits,
        }).filter((blk) => blk.refId !== booking.reference);

        const currentStart = new Date(booking.startUtcIso).getTime();
        const currentEnd = new Date(booking.endUtcIso).getTime();
        const candidateStart = kind === 'early_checkin' ? currentStart - hours * 3600000 : currentEnd;
        const candidateEnd = kind === 'early_checkin' ? currentStart : currentEnd + hours * 3600000;

        for (const unitId of booking.roomUnitIds) {
          const unit = state.roomUnits.find((u) => u.id === unitId);
          if (!unit) return { ok: false, reason: 'unit_not_found' };
          const avail = findContinuouslyAvailableUnits({
            propertyId: booking.propertyId,
            roomTypeId: booking.roomTypeId,
            startUtcMs: candidateStart,
            endUtcMs: candidateEnd,
            requestedCount: 1,
            units: [unit],
            allBlocks,
          });
          if (!avail.available) return { ok: false, reason: 'slot_unavailable' };
        }

        const nowIso = new Date().toISOString();
        set((s) => ({
          flexBookings: s.flexBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const currentLedger = b.ledger ?? buildInitialLedgerForBooking(b);
            const app = appendLedgerEntry(currentLedger, {
              bookingId,
              entryType: kind === 'early_checkin' ? 'EARLY_CHECKIN' : 'LATE_CHECKOUT',
              amountVnd: feeVnd,
              source: 'early_late',
              referenceId: idempotencyKey,
              idempotencyKey,
              description:
                kind === 'early_checkin'
                  ? `Early check-in (+${hours}h)`
                  : `Late checkout (+${hours}h)`,
              createdAt: nowIso,
            });
            const fin = computeBookingFinancialSummary(app.ledger);
            return {
              ...b,
              startUtcIso: kind === 'early_checkin' ? new Date(candidateStart).toISOString() : b.startUtcIso,
              startLocalIso: kind === 'early_checkin' ? utcMsToLocalParts(candidateStart).isoLocal : b.startLocalIso,
              endUtcIso: kind === 'late_checkout' ? new Date(candidateEnd).toISOString() : b.endUtcIso,
              endLocalIso: kind === 'late_checkout' ? utcMsToLocalParts(candidateEnd).isoLocal : b.endLocalIso,
              earlyCheckInHours: kind === 'early_checkin' ? (b.earlyCheckInHours ?? 0) + hours : b.earlyCheckInHours,
              lateCheckoutHours: kind === 'late_checkout' ? (b.lateCheckoutHours ?? 0) + hours : b.lateCheckoutHours,
              ledger: app.ledger,
              paidAmountVnd: fin.netPaidVnd,
              remainingDueVnd: fin.outstandingBalanceVnd,
              paymentLifecycleStatus: derivePaymentStatus(fin, b.paymentLifecycleStatus),
              auditHistory: [
                makeAuditEvent({
                  bookingId,
                  category: 'modification',
                  actor: 'customer',
                  note: `${kind === 'early_checkin' ? 'Early check-in' : 'Late checkout'} +${hours}h (${feeVnd.toLocaleString('en-US')}₫)`,
                  timestamp: nowIso,
                }),
                ...(b.auditHistory ?? []),
              ],
              updatedAt: nowIso,
            };
          }),
        }));
        return { ok: true, feeVnd };
      },

      previewCancellationQuote: (bookingId, nowMs = Date.now()) => {
        const booking = get().flexBookings.find((b) => b.id === bookingId);
        if (!booking) return null;
        const ledger = booking.ledger ?? buildInitialLedgerForBooking(booking);
        const fin = computeBookingFinancialSummary(ledger);
        const hoursUntilStart = (new Date(booking.startUtcIso).getTime() - nowMs) / 3600000;
        return evaluateCancellationRefund({
          policy: booking.cancellationPolicy,
          chargeAmountVnd: fin.bookingTotalVnd,
          collectedAmountVnd: fin.netPaidVnd,
          hoursUntilStart,
          refundMethod: `${booking.paymentMethod} (Demo)`,
        });
      },

      requestBookingCancellation: (bookingId, idempotencyKey, nowMs = Date.now()) => {
        const booking = get().flexBookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, reason: 'booking_not_found' };
        const life = booking.lifecycleStatus ?? mapLegacyStatusToLifecycle(booking.status);
        if (!canCancelBooking(life)) return { ok: false, reason: 'invalid_transition' };

        const nowIso = new Date(nowMs).toISOString();
        const currentLedger = booking.ledger ?? buildInitialLedgerForBooking(booking);
        const finBefore = computeBookingFinancialSummary(currentLedger);
        const hoursUntilStart = (new Date(booking.startUtcIso).getTime() - nowMs) / 3600000;
        const quote = evaluateCancellationRefund({
          policy: booking.cancellationPolicy,
          chargeAmountVnd: finBefore.bookingTotalVnd,
          collectedAmountVnd: finBefore.netPaidVnd,
          hoursUntilStart,
          refundMethod: `${booking.paymentMethod} (Demo)`,
        });

        let nextLedger = currentLedger;
        // Reverse remaining refundable booking charges and apply cancellation fee (if any)
        if (finBefore.bookingTotalVnd > 0) {
          nextLedger = appendLedgerEntry(nextLedger, {
            bookingId,
            entryType: 'REVERSED_CHARGE',
            amountVnd: finBefore.bookingTotalVnd,
            source: 'cancellation',
            referenceId: booking.reference,
            idempotencyKey: `${idempotencyKey || `cancel-${bookingId}`}-rev`,
            description: 'Cancelled booking charge reversal',
            createdAt: nowIso,
          }).ledger;
        }
        if (quote.cancellationFeeVnd > 0) {
          nextLedger = appendLedgerEntry(nextLedger, {
            bookingId,
            entryType: 'CANCELLATION_FEE',
            amountVnd: quote.cancellationFeeVnd,
            source: 'cancellation',
            referenceId: booking.reference,
            idempotencyKey: `${idempotencyKey || `cancel-${bookingId}`}-fee`,
            description: 'Cancellation policy fee',
            createdAt: nowIso,
          }).ledger;
        }

        let refundRecord: RefundRecord | undefined;
        if (quote.estimatedRefundVnd > 0) {
          const refId = `ref-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
          refundRecord = {
            id: refId,
            bookingId,
            idempotencyKey: `${idempotencyKey || `cancel-${bookingId}`}-ref`,
            sourceType: 'booking',
            sourceRefId: booking.id,
            requestedAmountVnd: quote.estimatedRefundVnd,
            approvedAmountVnd: quote.estimatedRefundVnd,
            cancellationFeeVnd: quote.cancellationFeeVnd,
            status: 'REQUESTED',
            method: quote.refundMethod,
            estimatedProcessingDays: '3–5 business days (Demo)',
            reason: 'Customer requested booking cancellation',
            createdAt: nowIso,
            updatedAt: nowIso,
            isDemoSimulation: true,
          };
          nextLedger = appendLedgerEntry(nextLedger, {
            bookingId,
            entryType: 'REFUND_REQUEST',
            amountVnd: quote.estimatedRefundVnd,
            source: 'refund',
            referenceId: refId,
            idempotencyKey: refundRecord.idempotencyKey,
            description: 'Pending booking cancellation refund (Demo)',
            status: 'PENDING',
            createdAt: nowIso,
          }).ledger;
        }

        const finAfter = computeBookingFinancialSummary(nextLedger);
        const payLife = derivePaymentStatus(finAfter);

        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: refundRecord ? 'REFUNDING' : 'CANCELLED',
                  lifecycleStatus: 'CANCELLED',
                  paymentLifecycleStatus: payLife,
                  paymentStatus: refundRecord ? 'DEPOSIT_PAID' : b.paymentStatus,
                  ledger: nextLedger,
                  refunds: refundRecord ? [refundRecord, ...(b.refunds ?? [])] : (b.refunds ?? []),
                  paidAmountVnd: finAfter.netPaidVnd,
                  remainingDueVnd: finAfter.outstandingBalanceVnd,
                  auditHistory: [
                    makeAuditEvent({
                      bookingId,
                      category: 'booking',
                      fromStatus: life,
                      toStatus: 'CANCELLED',
                      actor: 'customer',
                      note: refundRecord
                        ? `Booking cancelled; demo refund ${refundRecord.requestedAmountVnd.toLocaleString('en-US')}₫ REQUESTED (not yet completed).`
                        : 'Booking cancelled; no refundable balance.',
                      timestamp: nowIso,
                    }),
                    ...(b.auditHistory ?? []),
                  ],
                  updatedAt: nowIso,
                }
              : b
          ),
        }));

        return { ok: true, quote, refundRecord };
      },

      advanceRefundStatus: (refundId, nextStatus) => {
        const booking = get().flexBookings.find((b) => (b.refunds ?? []).some((r) => r.id === refundId));
        if (!booking) return { ok: false, reason: 'refund_not_found' };
        const refund = (booking.refunds ?? []).find((r) => r.id === refundId)!;
        if (!canTransitionRefund(refund.status, nextStatus)) {
          return { ok: false, reason: 'invalid_refund_transition' };
        }

        const nowIso = new Date().toISOString();
        let nextLedger = booking.ledger ?? buildInitialLedgerForBooking(booking);
        if (nextStatus === 'COMPLETED') {
          const settled = settleRefundInLedger(nextLedger, refund, nowIso);
          if (!settled.ok) return { ok: false, reason: settled.reason };
          nextLedger = settled.ledger;
        }
        const fin = computeBookingFinancialSummary(nextLedger);
        const payLife = derivePaymentStatus(fin);

        set((s) => ({
          flexBookings: s.flexBookings.map((b) => {
            if (b.id !== booking.id) return b;
            const nextRefunds = (b.refunds ?? []).map((r) =>
              r.id === refundId
                ? {
                    ...r,
                    status: nextStatus,
                    updatedAt: nowIso,
                    completedAt: nextStatus === 'COMPLETED' ? nowIso : r.completedAt,
                  }
                : r
            );
            const nextAddOns =
              nextStatus === 'COMPLETED' && refund.sourceType === 'addon'
                ? b.addOns.map((a) => (a.id === refund.sourceRefId ? { ...a, bookingStatus: 'REFUNDED' as const } : a))
                : b.addOns;
            return {
              ...b,
              ledger: nextLedger,
              refunds: nextRefunds,
              addOns: nextAddOns,
              paidAmountVnd: fin.netPaidVnd,
              remainingDueVnd: fin.outstandingBalanceVnd,
              paymentLifecycleStatus: payLife,
              paymentStatus: payLife === 'REFUNDED' ? 'REFUNDED' : b.paymentStatus,
              status: b.lifecycleStatus === 'CANCELLED' && payLife !== 'REFUND_PENDING' ? 'CANCELLED' : b.status,
              auditHistory: [
                makeAuditEvent({
                  bookingId: b.id,
                  category: 'refund',
                  fromStatus: refund.status,
                  toStatus: nextStatus,
                  actor: 'demo-processor',
                  note: `Demo refund ${refundId}: ${refund.status} → ${nextStatus}`,
                  timestamp: nowIso,
                }),
                ...(b.auditHistory ?? []),
              ],
              updatedAt: nowIso,
            };
          }),
        }));
        return { ok: true };
      },

      transitionLifecycleStatus: (bookingId, nextStatus, actor, note) => {
        const booking = get().flexBookings.find((b) => b.id === bookingId);
        if (!booking) return { ok: false, reason: 'booking_not_found' };
        const current = booking.lifecycleStatus ?? mapLegacyStatusToLifecycle(booking.status);
        if (!canTransitionBooking(current, nextStatus)) {
          return { ok: false, reason: 'invalid_transition' };
        }
        const nowIso = new Date().toISOString();
        set((s) => ({
          flexBookings: s.flexBookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  lifecycleStatus: nextStatus,
                  status:
                    nextStatus === 'CHECKED_IN' || nextStatus === 'IN_HOUSE'
                      ? 'CHECKED_IN'
                      : nextStatus === 'COMPLETED' || nextStatus === 'CHECKED_OUT'
                        ? 'COMPLETED'
                        : nextStatus === 'CANCELLED' || nextStatus === 'EXPIRED' || nextStatus === 'NO_SHOW'
                          ? 'CANCELLED'
                          : b.status,
                  auditHistory: [
                    makeAuditEvent({
                      bookingId,
                      category: 'booking',
                      fromStatus: current,
                      toStatus: nextStatus,
                      actor,
                      note,
                      timestamp: nowIso,
                    }),
                    ...(b.auditHistory ?? []),
                  ],
                  updatedAt: nowIso,
                }
              : b
          ),
        }));
        return { ok: true };
      },

      cancelFlexibleBooking: (bookingId) => {
        return get().requestBookingCancellation(bookingId).ok;
      },

      cancelSingleAddOn: (bookingId, addOnLineId) => {
        const target = get().flexBookings.find((b) => b.id === bookingId);
        if (!target) return false;
        const line = target.addOns.find((l) => l.id === addOnLineId);
        if (!line || line.bookingStatus === 'CANCELLED' || line.bookingStatus === 'REFUNDED') return false;

        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const currentLedger = target.ledger ?? buildInitialLedgerForBooking(target);
        const finBefore = computeBookingFinancialSummary(currentLedger);
        const isRefundablePolicy = line.cancellationPolicy !== 'non_refundable';

        // Reverse the add-on charge in ledger so bookingTotal drops cleanly
        let nextLedger = currentLedger;
        if (isRefundablePolicy) {
          nextLedger = appendLedgerEntry(nextLedger, {
            bookingId,
            entryType: 'REVERSED_CHARGE',
            amountVnd: toIntVnd(line.totalVnd),
            source: 'cancellation',
            referenceId: line.id,
            idempotencyKey: `addon-rev-${line.id}`,
            description: `Reversed cancelled add-on: ${line.title.en || line.title.vi}`,
            createdAt: nowIso,
          }).ledger;
        }

        const finMid = computeBookingFinancialSummary(nextLedger);
        // Refund ONLY if the customer actually overpaid relative to the new booking total!
        // Example A: unpaid add-on (paid 500k, new total 600k) -> customerCredit = 0 -> refund = 0!
        // Example B: paid add-on (paid 600k, new total 500k) -> customerCredit = 100k -> pending refund = 100k!
        const refundableNow = isRefundablePolicy ? Math.min(toIntVnd(line.totalVnd), finMid.customerCreditVnd) : 0;

        let refundRecord: RefundRecord | undefined;
        if (refundableNow > 0) {
          const refId = `ref-addon-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
          refundRecord = {
            id: refId,
            bookingId,
            idempotencyKey: `addon-ref-${line.id}`,
            sourceType: 'addon',
            sourceRefId: line.id,
            requestedAmountVnd: refundableNow,
            approvedAmountVnd: refundableNow,
            cancellationFeeVnd: Math.max(0, toIntVnd(line.totalVnd) - refundableNow),
            status: 'REQUESTED',
            method: `${target.paymentMethod} (Demo)`,
            estimatedProcessingDays: '1–3 business days (Demo)',
            reason: `Cancelled add-on: ${line.title.en || line.title.vi}`,
            createdAt: nowIso,
            updatedAt: nowIso,
            isDemoSimulation: true,
          };
          nextLedger = appendLedgerEntry(nextLedger, {
            bookingId,
            entryType: 'REFUND_REQUEST',
            amountVnd: refundableNow,
            source: 'refund',
            referenceId: refId,
            idempotencyKey: refundRecord.idempotencyKey,
            description: `Pending add-on refund: ${line.title.en || line.title.vi} (Demo)`,
            status: 'PENDING',
            createdAt: nowIso,
          }).ledger;
        }

        const finAfter = computeBookingFinancialSummary(nextLedger);
        const payLife = derivePaymentStatus(finAfter, target.paymentLifecycleStatus);

        set((s) => ({
          flexBookings: s.flexBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const nextAddOns = b.addOns.map((l) =>
              l.id === addOnLineId
                ? {
                    ...l,
                    bookingStatus: 'CANCELLED' as const,
                    refundableAmountVnd: refundableNow,
                  }
                : l
            );
            const activeExtras = nextAddOns
              .filter((x) => x.bookingStatus !== 'CANCELLED' && x.bookingStatus !== 'REFUNDED')
              .reduce((sum, x) => sum + x.totalVnd, 0);
            return {
              ...b,
              addOns: nextAddOns,
              estimatedExtrasVnd: activeExtras,
              ledger: nextLedger,
              refunds: refundRecord ? [refundRecord, ...(b.refunds ?? [])] : (b.refunds ?? []),
              paidAmountVnd: finAfter.netPaidVnd,
              remainingDueVnd: finAfter.outstandingBalanceVnd,
              paymentLifecycleStatus: payLife,
              auditHistory: [
                makeAuditEvent({
                  bookingId,
                  category: 'addon',
                  fromStatus: line.bookingStatus,
                  toStatus: 'CANCELLED',
                  actor: 'customer',
                  note:
                    refundableNow > 0
                      ? `Cancelled add-on (paid ${finBefore.netPaidVnd.toLocaleString('en-US')}₫); pending refund ${refundableNow.toLocaleString('en-US')}₫ REQUESTED.`
                      : 'Cancelled add-on; reduced outstanding balance (no refund required).',
                  timestamp: nowIso,
                }),
                ...(b.auditHistory ?? []),
              ],
              updatedAt: nowIso,
            };
          }),
        }));
        return true;
      },

      addAddOnToExistingBooking: (bookingId, item, quantity = 1) => {
        const target = get().flexBookings.find((b) => b.id === bookingId);
        if (!target || target.status === 'CANCELLED') return false;
        const nowIso = new Date().toISOString();
        const line: StayBookingAddOnLine = {
          id: `aoline-post-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          addOnId: item.id,
          supplierId: item.supplierId,
          supplierName: item.supplierName,
          title: item.title,
          serviceTime: item.serviceTime || '14:00',
          unitLabel: item.unitLabel,
          quantity: Math.max(1, quantity),
          unitPriceVnd: toIntVnd(item.priceVnd),
          totalVnd: toIntVnd(item.priceVnd) * Math.max(1, quantity),
          confirmationMode: item.confirmationMode,
          bookingStatus: item.confirmationMode === 'SUPPLIER_CONFIRMATION' ? 'PENDING_CONFIRMATION' : 'CONFIRMED',
          cancellationPolicy: item.cancellationPolicy,
          refundableAmountVnd: 0,
        };
        set((s) => ({
          flexBookings: s.flexBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const currentLedger = b.ledger ?? buildInitialLedgerForBooking(b);
            const app = appendLedgerEntry(currentLedger, {
              bookingId,
              entryType: 'ADD_ON',
              amountVnd: line.totalVnd,
              source: 'addon',
              referenceId: line.id,
              idempotencyKey: `post-addon-${line.id}`,
              description: `Added service: ${line.title.en || line.title.vi} x${line.quantity}`,
              createdAt: nowIso,
            });
            const fin = computeBookingFinancialSummary(app.ledger);
            return {
              ...b,
              addOns: [...b.addOns, line],
              ledger: app.ledger,
              paidAmountVnd: fin.netPaidVnd,
              remainingDueVnd: fin.outstandingBalanceVnd,
              paymentLifecycleStatus: derivePaymentStatus(fin, b.paymentLifecycleStatus),
              estimatedExtrasVnd: b.estimatedExtrasVnd + line.totalVnd,
              auditHistory: [
                makeAuditEvent({
                  bookingId,
                  category: 'addon',
                  toStatus: line.bookingStatus,
                  actor: 'customer',
                  note: `Added service ${line.title.en || line.title.vi} (+${line.totalVnd.toLocaleString('en-US')}₫)`,
                  timestamp: nowIso,
                }),
                ...(b.auditHistory ?? []),
              ],
              updatedAt: nowIso,
            };
          }),
        }));
        return true;
      },

      markBookingCheckedIn: (bookingId) =>
        set((s) => ({
          flexBookings: s.flexBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const nowIso = new Date().toISOString();
            return {
              ...b,
              status: 'CHECKED_IN',
              lifecycleStatus: 'CHECKED_IN',
              digitalCheckIn: { ...b.digitalCheckIn, checkedInOnline: true, checkedInAt: nowIso },
              auditHistory: [
                makeAuditEvent({
                  bookingId,
                  category: 'booking',
                  fromStatus: b.lifecycleStatus ?? b.status,
                  toStatus: 'CHECKED_IN',
                  actor: 'customer',
                  note: 'Online check-in completed (Demo)',
                  timestamp: nowIso,
                }),
                ...(b.auditHistory ?? []),
              ],
              updatedAt: nowIso,
            };
          }),
        })),

      markBookingCompleted: (bookingId) =>
        set((s) => ({
          flexBookings: s.flexBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const nowIso = new Date().toISOString();
            return {
              ...b,
              status: 'COMPLETED',
              lifecycleStatus: 'COMPLETED',
              digitalCheckIn: { ...b.digitalCheckIn, checkedOutOnline: true, checkedOutAt: nowIso },
              auditHistory: [
                makeAuditEvent({
                  bookingId,
                  category: 'booking',
                  fromStatus: b.lifecycleStatus ?? b.status,
                  toStatus: 'COMPLETED',
                  actor: 'customer',
                  note: 'Stay completed; eligible for Verified Stay review.',
                  timestamp: nowIso,
                }),
                ...(b.auditHistory ?? []),
              ],
              updatedAt: nowIso,
            };
          }),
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
        const life = booking ? (booking.lifecycleStatus ?? mapLegacyStatusToLifecycle(booking.status)) : null;
        if (!booking || !life || !canSubmitVerifiedReview(life)) {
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
      version: 2,
      storage: createJSONStorage(() => safeStorage),
      migrate: (persistedState: unknown, fromVersion: number) => {
        const raw = (persistedState as Partial<FlexibleStayStoreState>) ?? {};
        if (fromVersion < 2 && Array.isArray(raw.flexBookings)) {
          const migratedBookings = raw.flexBookings.map((b) => {
            if (b.ledger && b.lifecycleStatus && b.paymentLifecycleStatus) return b;
            const ledger = b.ledger ?? buildInitialLedgerForBooking(b);
            const fin = computeBookingFinancialSummary(ledger);
            return {
              ...b,
              ledger,
              lifecycleStatus: b.lifecycleStatus ?? mapLegacyStatusToLifecycle(b.status),
              paymentLifecycleStatus: b.paymentLifecycleStatus ?? derivePaymentStatus(fin),
              refunds: b.refunds ?? [],
              auditHistory: b.auditHistory ?? [
                makeAuditEvent({
                  bookingId: b.id,
                  category: 'policy',
                  toStatus: b.status,
                  actor: 'migration-v2',
                  note: 'Migrated legacy booking to V1.5 financial ledger without re-charging.',
                }),
              ],
              monthlyPolicy: b.monthlyPolicy ?? 'calendar_month',
            };
          });
          return { ...raw, flexBookings: migratedBookings };
        }
        return raw;
      },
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

/** Single-source-of-truth financial summary selector for any booking */
export function getBookingFinancials(booking: FlexibleStayBooking): FinancialSummary {
  const ledger = booking.ledger ?? buildInitialLedgerForBooking(booking);
  return computeBookingFinancialSummary(ledger);
}

/** Browser-only cross-tab synchronization (same-device tabs only; NOT cross-device locking) */
if (typeof window !== 'undefined') {
  try {
    let isApplyingRemote = false;
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ntrip-flex-sync-v15') : null;
    const applyRemote = () => {
      if (isApplyingRemote) return;
      isApplyingRemote = true;
      try {
        useFlexibleStayStore.persist.rehydrate();
      } finally {
        setTimeout(() => {
          isApplyingRemote = false;
        }, 0);
      }
    };
    channel?.addEventListener('message', (ev) => {
      if (ev.data?.type === 'REHYDRATE') applyRemote();
    });
    window.addEventListener('storage', (ev) => {
      if (ev.key === 'ntrip-flexible-stay-v1') applyRemote();
    });
    useFlexibleStayStore.subscribe(() => {
      if (!isApplyingRemote) {
        channel?.postMessage({ type: 'REHYDRATE', ts: Date.now() });
      }
    });
  } catch {
    // Gracefully skip if BroadcastChannel is blocked by privacy settings
  }
}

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
