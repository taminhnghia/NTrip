import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/safeStorage';
import { addDays, format } from 'date-fns';
import { DEMO_DEALS } from '@/data/contentData';
import {
  buildTravelOrder,
  cancelSingleChildReservation,
  completeChildRefund,
  recalculateParentOrderTotals,
  type CreateTravelOrderResult,
} from '@/services/travelOrderService';
import type {
  ChildReservation,
  ElectronicDemoVoucher,
  ServiceSearchState,
  SmartCartItem,
  TourReservationRecord,
  TravelOrder,
  VehicleReservationRecord,
} from '@/types';

const DEFAULT_DATE = format(addDays(new Date(), 3), 'yyyy-MM-dd');
const DEFAULT_END_DATE = format(addDays(new Date(), 5), 'yyyy-MM-dd');

export const DEFAULT_SERVICE_SEARCH: ServiceSearchState = {
  activeTab: 'accommodation',
  destination: '',
  date: DEFAULT_DATE,
  endDate: DEFAULT_END_DATE,
  startTime: '09:00',
  endTime: '18:00',
  adults: 2,
  children: 0,
  vehicleType: 'all',
  pickupLocation: '',
  dropoffLocation: '',
  flightNumber: '',
  luggageCount: 2,
  diningTime: '18:30',
};

export interface MarketplaceStoreState {
  serviceSearch: ServiceSearchState;
  smartCart: SmartCartItem[];
  savedForLaterCart: SmartCartItem[];
  savedServiceIds: string[];
  travelOrders: TravelOrder[];
  childReservations: ChildReservation[];
  tourReservations: TourReservationRecord[];
  vehicleReservations: VehicleReservationRecord[];
  attractionTickets: ElectronicDemoVoucher[];
  cartVoucherCode: string;

  updateServiceSearch: (patch: Partial<ServiceSearchState>) => void;
  addToCart: (item: Omit<SmartCartItem, 'id' | 'addedAt'>) => SmartCartItem;
  updateCartItem: (id: string, patch: Partial<SmartCartItem>) => void;
  removeFromCart: (id: string) => void;
  saveCartItemForLater: (id: string) => void;
  moveSavedToCart: (id: string) => void;
  removeSavedForLater: (id: string) => void;
  clearCart: () => void;
  setCartVoucherCode: (code: string) => void;
  toggleSaveService: (serviceKey: string) => void;
  submitTravelOrder: (input: {
    items?: SmartCartItem[];
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    specialRequests?: string;
    paymentMethod: 'DEMO_FULL' | 'DEMO_DEPOSIT' | 'DEMO_PAY_AT_VENUE';
    voucherCode?: string;
    removeSubmittedFromCart?: boolean;
  }) => CreateTravelOrderResult;
  cancelChildReservation: (childId: string) => ChildReservation | null;
  advanceChildRefundStatus: (childId: string, next: 'APPROVED' | 'PROCESSING' | 'COMPLETED') => ChildReservation | null;
  simulateSupplierConfirm: (childId: string) => void;
  markVoucherUsed: (voucherId: string) => void;
  resetMarketplace: () => void;
}

const MARKETPLACE_PERSIST_KEY = 'ntrip-marketplace-store-v1';

export const useMarketplaceStore = create<MarketplaceStoreState>()(
  persist(
    (set, get) => ({
      serviceSearch: DEFAULT_SERVICE_SEARCH,
      smartCart: [],
      savedForLaterCart: [],
      savedServiceIds: [],
      travelOrders: [],
      childReservations: [],
      tourReservations: [],
      vehicleReservations: [],
      attractionTickets: [],
      cartVoucherCode: '',

      updateServiceSearch: (patch) =>
        set((s) => ({
          serviceSearch: { ...s.serviceSearch, ...patch },
        })),

      addToCart: (itemInput) => {
        const newItem: SmartCartItem = {
          ...itemInput,
          id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          addedAt: new Date().toISOString(),
        };
        set((s) => ({
          smartCart: [newItem, ...s.smartCart],
        }));
        return newItem;
      },

      updateCartItem: (id, patch) =>
        set((s) => ({
          smartCart: s.smartCart.map((i) => (i.id === id ? { ...i, ...patch } : i)),
        })),

      removeFromCart: (id) =>
        set((s) => ({
          smartCart: s.smartCart.filter((i) => i.id !== id),
        })),

      saveCartItemForLater: (id) =>
        set((s) => {
          const item = s.smartCart.find((i) => i.id === id);
          if (!item) return {};
          return {
            smartCart: s.smartCart.filter((i) => i.id !== id),
            savedForLaterCart: [item, ...s.savedForLaterCart.filter((x) => x.id !== id)],
          };
        }),

      moveSavedToCart: (id) =>
        set((s) => {
          const item = s.savedForLaterCart.find((i) => i.id === id);
          if (!item) return {};
          return {
            savedForLaterCart: s.savedForLaterCart.filter((i) => i.id !== id),
            smartCart: [item, ...s.smartCart],
          };
        }),

      removeSavedForLater: (id) =>
        set((s) => ({
          savedForLaterCart: s.savedForLaterCart.filter((i) => i.id !== id),
        })),

      clearCart: () => set({ smartCart: [], cartVoucherCode: '' }),

      setCartVoucherCode: (cartVoucherCode) => set({ cartVoucherCode }),

      toggleSaveService: (serviceKey) =>
        set((s) => {
          const exists = s.savedServiceIds.includes(serviceKey);
          return {
            savedServiceIds: exists
              ? s.savedServiceIds.filter((k) => k !== serviceKey)
              : [serviceKey, ...s.savedServiceIds],
          };
        }),

      submitTravelOrder: (input) => {
        const state = get();
        const itemsToSubmit = input.items ?? state.smartCart;
        const result = buildTravelOrder({
          items: itemsToSubmit,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          specialRequests: input.specialRequests,
          paymentMethod: input.paymentMethod,
          voucherCode: input.voucherCode ?? state.cartVoucherCode,
          deals: DEMO_DEALS,
          existingTourReservations: state.tourReservations,
          existingVehicleReservations: state.vehicleReservations,
        });

        if (!result.ok || !result.order) {
          return result;
        }

        const submittedIds = new Set(itemsToSubmit.map((i) => i.id));
        const shouldRemove = input.removeSubmittedFromCart !== false;

        set((s) => ({
          travelOrders: [result.order!, ...s.travelOrders],
          childReservations: [...(result.childReservations ?? []), ...s.childReservations],
          tourReservations: [...(result.tourReservations ?? []), ...s.tourReservations],
          vehicleReservations: [...(result.vehicleReservations ?? []), ...s.vehicleReservations],
          attractionTickets: [...(result.vouchers ?? []), ...s.attractionTickets],
          smartCart: shouldRemove ? s.smartCart.filter((i) => !submittedIds.has(i.id)) : s.smartCart,
          cartVoucherCode: shouldRemove && s.smartCart.every((i) => submittedIds.has(i.id)) ? '' : s.cartVoucherCode,
        }));

        return result;
      },

      cancelChildReservation: (childId) => {
        const state = get();
        const target = state.childReservations.find((r) => r.id === childId);
        if (!target) return null;
        const cancelled = cancelSingleChildReservation(target);

        set((s) => {
          const nextChildren = s.childReservations.map((r) => (r.id === childId ? cancelled : r));
          const nextTours = s.tourReservations.map((tr) =>
            tr.childReservationId === childId ? { ...tr, status: cancelled.bookingStatus } : tr
          );
          const nextVehicles = s.vehicleReservations.map((vr) =>
            vr.childReservationId === childId ? { ...vr, status: cancelled.bookingStatus } : vr
          );
          const nextTickets = s.attractionTickets.map((t) =>
            t.reservationId === childId ? { ...t, usageStatus: 'CANCELLED' as const } : t
          );
          const nextOrders = s.travelOrders.map((ord) =>
            ord.id === target.orderId ? recalculateParentOrderTotals(ord, nextChildren) : ord
          );

          return {
            childReservations: nextChildren,
            tourReservations: nextTours,
            vehicleReservations: nextVehicles,
            attractionTickets: nextTickets,
            travelOrders: nextOrders,
          };
        });

        return cancelled;
      },

      advanceChildRefundStatus: (childId, next) => {
        const state = get();
        const target = state.childReservations.find((r) => r.id === childId);
        if (!target || !target.refundStatus || target.refundStatus === 'NONE' || target.refundStatus === 'COMPLETED') {
          return null;
        }
        const allowed: Record<string, string[]> = {
          REQUESTED: ['APPROVED'],
          APPROVED: ['PROCESSING'],
          PROCESSING: ['COMPLETED'],
        };
        if (!allowed[target.refundStatus]?.includes(next)) return null;

        const updated =
          next === 'COMPLETED'
            ? completeChildRefund(target)
            : { ...target, refundStatus: next, updatedAt: new Date().toISOString() };

        set((s) => {
          const nextChildren = s.childReservations.map((r) => (r.id === childId ? updated : r));
          const nextOrders = s.travelOrders.map((ord) =>
            ord.id === target.orderId ? recalculateParentOrderTotals(ord, nextChildren) : ord
          );
          return { childReservations: nextChildren, travelOrders: nextOrders };
        });
        return updated;
      },

      simulateSupplierConfirm: (childId) => {
        set((s) => {
          const target = s.childReservations.find((r) => r.id === childId);
          if (!target || target.bookingStatus !== 'PENDING_CONFIRMATION') return {};

          const nextVoucher: ElectronicDemoVoucher | null =
            target.serviceType === 'TOUR' ||
            target.serviceType === 'LOCAL_EXPERIENCE' ||
            target.serviceType === 'WELLNESS' ||
            target.serviceType === 'RESTAURANT' ||
            target.serviceType === 'PACKAGE'
              ? {
                  id: `vch-sup-${Date.now()}`,
                  voucherCode: `DEMO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
                  orderId: target.orderId,
                  reservationId: target.id,
                  serviceType: target.serviceType,
                  title: target.title,
                  destinationSlug: target.destinationSlug,
                  supplierName: target.supplierName,
                  validityType: 'DATE_SPECIFIC',
                  validDate: target.date,
                  timeSlot: target.startTime,
                  validUntil: target.date,
                  quantitiesSummary: `${target.quantity}x (${target.travellers} guests)`,
                  entryInstructions: 'Demo voucher issued after simulated supplier approval — NOT valid for real entry.',
                  usageStatus: 'ACTIVE',
                  qrPayload: `NTRIP-DEMO|${target.reference}|${target.serviceId}|${target.date}|INVALID-REAL-ENTRY`,
                  issuedAt: new Date().toISOString(),
                  isDemoInvalidForRealEntry: true,
                }
              : null;

          const nextChildren = s.childReservations.map((r) =>
            r.id === childId
              ? {
                  ...r,
                  bookingStatus: 'CONFIRMED' as const,
                  fulfillmentStatus: nextVoucher ? ('VOUCHER_ISSUED' as const) : ('ACTIVE' as const),
                  voucherId: nextVoucher?.id ?? r.voucherId,
                  updatedAt: new Date().toISOString(),
                }
              : r
          );

          const nextTours = s.tourReservations.map((tr) =>
            tr.childReservationId === childId ? { ...tr, status: 'CONFIRMED' as const } : tr
          );
          const nextVehicles = s.vehicleReservations.map((vr) =>
            vr.childReservationId === childId ? { ...vr, status: 'CONFIRMED' as const } : vr
          );
          const nextOrders = s.travelOrders.map((ord) => {
            if (ord.id !== target.orderId) return ord;
            const siblings = nextChildren.filter((c) => c.orderId === ord.id);
            const anyPending = siblings.some((c) => c.bookingStatus === 'PENDING_CONFIRMATION');
            return {
              ...ord,
              overallStatus: anyPending ? ('PARTIALLY_PENDING' as const) : ('CONFIRMED' as const),
            };
          });

          return {
            childReservations: nextChildren,
            tourReservations: nextTours,
            vehicleReservations: nextVehicles,
            attractionTickets: nextVoucher ? [nextVoucher, ...s.attractionTickets] : s.attractionTickets,
            travelOrders: nextOrders,
          };
        });
      },

      markVoucherUsed: (voucherId) =>
        set((s) => ({
          attractionTickets: s.attractionTickets.map((t) =>
            t.id === voucherId && t.usageStatus === 'ACTIVE' ? { ...t, usageStatus: 'USED' as const } : t
          ),
        })),

      resetMarketplace: () =>
        set({
          serviceSearch: DEFAULT_SERVICE_SEARCH,
          smartCart: [],
          savedForLaterCart: [],
          savedServiceIds: [],
          travelOrders: [],
          childReservations: [],
          tourReservations: [],
          vehicleReservations: [],
          attractionTickets: [],
          cartVoucherCode: '',
        }),
    }),
    {
      name: MARKETPLACE_PERSIST_KEY,
      version: 2,
      storage: createJSONStorage(() => safeStorage),
      migrate: (persisted: unknown, fromVersion: number) => {
        const raw = (persisted as Partial<MarketplaceStoreState>) ?? {};
        if (fromVersion < 2 && Array.isArray(raw.childReservations)) {
          const nextChildren = raw.childReservations.map((c) => ({
            ...c,
            refundStatus: c.refundStatus ?? (c.bookingStatus === 'REFUNDED' ? 'COMPLETED' : 'NONE'),
            supplierConfirmationStatus:
              c.supplierConfirmationStatus ??
              (c.bookingStatus === 'PENDING_CONFIRMATION' ? 'PENDING' : 'NOT_REQUIRED'),
            netPaidVnd:
              c.netPaidVnd ??
              (c.paymentStatus === 'PAY_AT_VENUE' || c.paymentStatus === 'UNPAID' || c.paymentStatus === 'REFUNDED'
                ? 0
                : c.payableNowVnd),
          }));
          const nextOrders = Array.isArray(raw.travelOrders)
            ? raw.travelOrders.map((o) => recalculateParentOrderTotals(o, nextChildren))
            : [];
          return { ...raw, childReservations: nextChildren, travelOrders: nextOrders };
        }
        return raw;
      },
    }
  )
);
