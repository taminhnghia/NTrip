import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AvailabilityResult,
  CheckoutDraft,
  CurrencyCode,
  DemoBooking,
  DemoUserProfile,
  InventoryAdjustment,
  InventoryHold,
  Locale,
  NaviMessage,
  NotificationItem,
  PartnerApplication,
  RoomInventory,
  SearchState,
  TripItinerary,
  UserRole,
} from '@/types';
import { getDefaultStayDates } from '@/utils/date';
import { PROPERTIES } from '@/data/propertiesSeed';
import {
  buildInitialInventoryMap,
  checkAvailability,
  createInventoryHoldRecord,
  DEFAULT_HOLD_DURATION_MS,
  isHoldValid,
  pruneExpiredHolds,
} from '@/services/availabilityService';

export type { CheckoutDraft } from '@/types';

const DEFAULT_DATES = getDefaultStayDates();

export const DEFAULT_SEARCH: SearchState = {
  destination: '',
  checkIn: DEFAULT_DATES.checkIn,
  checkOut: DEFAULT_DATES.checkOut,
  adults: 2,
  children: 0,
  childAges: [],
  rooms: 1,
  categories: [],
  amenities: [],
  travelStyles: [],
  minPriceVnd: 0,
  maxPriceVnd: 0,
  budgetMode: 'PER_NIGHT',
  minRating: 0,
  minBedrooms: 0,
  minBathrooms: 0,
  maxDistanceKm: 0,
  hasVideoOnly: false,
  freeCancellationOnly: false,
  instantBookingOnly: false,
  includeUnavailable: false,
  flexDays: 0,
  sortBy: 'recommended',
  viewMode: 'grid',
  page: 1,
};

const INITIAL_USER: DemoUserProfile = {
  id: 'demo-user-1',
  name: 'Minh Anh (Demo)',
  email: 'minhanh.demo@ntrip.example',
  role: 'traveller',
  travelInterests: ['nature', 'beach', 'healing'],
  rewardsPoints: 1250,
  joinedYear: 2026,
  isSignedIn: true,
};

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: {
      vi: 'Chào mừng đến NTrip Demo v1.1.0',
      en: 'Welcome to NTrip Demo v1.1.0',
      zh: '欢迎体验 NTrip 演示版 v1.1.0',
      ja: 'NTrip デモ版 v1.1.0 へようこそ',
    },
    body: {
      vi: 'Thử mã NTRIP10 hoặc HELLO200 khi đặt phòng mô phỏng. Tồn kho giữ chỗ 10 phút được đồng bộ trong trình duyệt.',
      en: 'Try NTRIP10 or HELLO200 during demo checkout. 10-minute room holds sync locally across tabs.',
      zh: '模拟结算可试用 NTRIP10 或 HELLO200。10 分钟房量锁定将在浏览器内本地同步。',
      ja: 'デモ予約で NTRIP10 / HELLO200 が使えます。10分間の在庫仮押さえはタブ間で同期されます。',
    },
    createdAt: new Date().toISOString(),
    read: false,
    link: '/deals',
  },
];

const INITIAL_ITINERARY: TripItinerary = {
  id: 'trip-default-dalat',
  title: 'Đà Lạt 3 ngày 2 đêm (Mẫu Demo)',
  destinationSlug: 'da-lat',
  startDate: DEFAULT_DATES.checkIn,
  endDate: DEFAULT_DATES.checkOut,
  travellers: 2,
  budgetVnd: 6000000,
  days: [
    {
      dayNumber: 1,
      date: DEFAULT_DATES.checkIn,
      activities: [
        {
          id: 'act-1',
          time: '09:30',
          slot: 'morning',
          type: 'coffee',
          title: 'Cà phê đồi thông buổi sáng',
          note: 'Thưởng thức Arabica giữa sương sớm',
          estimatedCostVnd: 160000,
        },
        {
          id: 'act-2',
          time: '14:00',
          slot: 'afternoon',
          type: 'stay',
          title: PROPERTIES[3]?.name.vi || 'Nhận phòng Homestay',
          note: 'Check-in nghỉ ngơi',
          estimatedCostVnd: 1850000,
          propertySlug: PROPERTIES[3]?.slug,
        },
        {
          id: 'act-3',
          time: '18:30',
          slot: 'evening',
          type: 'food',
          title: 'Lẩu rau & nướng tối khu trung tâm',
          note: 'Đặt bàn trước cuối tuần',
          estimatedCostVnd: 520000,
        },
      ],
    },
    {
      dayNumber: 2,
      date: DEFAULT_DATES.checkOut,
      activities: [
        {
          id: 'act-4',
          time: '06:30',
          slot: 'morning',
          type: 'attraction',
          title: 'Đón bình minh & săn mây thung lũng',
          note: 'Mang áo khoác mỏng',
          estimatedCostVnd: 100000,
        },
        {
          id: 'act-5',
          time: '12:00',
          slot: 'afternoon',
          type: 'transport',
          title: 'Trả phòng & ra bến / sân bay',
          note: 'Dự phòng thời gian di chuyển',
          estimatedCostVnd: 250000,
        },
      ],
    },
  ],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  isSharedDemo: false,
};

function allocationsSignature(allocs: Array<{ roomId: string; quantity: number }>): string {
  return [...allocs]
    .sort((a, b) => a.roomId.localeCompare(b.roomId))
    .map((a) => `${a.roomId}:${a.quantity}`)
    .join('|');
}

const INITIAL_INVENTORY_MAP: Record<string, RoomInventory> = buildInitialInventoryMap(PROPERTIES);

interface CreateHoldResult {
  ok: boolean;
  hold?: InventoryHold;
  availability?: AvailabilityResult;
}

interface ConfirmBookingResult {
  ok: boolean;
  reason?: 'hold_invalid' | 'hold_expired' | 'unavailable';
  booking?: DemoBooking;
  availability?: AvailabilityResult;
}

interface CancelBookingResult {
  ok: boolean;
  alreadyCancelled?: boolean;
}

interface NTripStoreState {
  locale: Locale;
  currency: CurrencyCode;
  search: SearchState;
  inventoryMap: Record<string, RoomInventory>;
  holds: InventoryHold[];
  inventoryAdjustments: InventoryAdjustment[];
  wishlistIds: string[];
  compareIds: string[];
  recentlyViewedIds: string[];
  bookings: DemoBooking[];
  itineraries: TripItinerary[];
  naviMessages: NaviMessage[];
  likedReelIds: string[];
  savedReelIds: string[];
  followedCreatorIds: string[];
  reelComments: Record<string, Array<{ id: string; author: string; text: string; createdAt: string }>>;
  notifications: NotificationItem[];
  partnerApplications: PartnerApplication[];
  user: DemoUserProfile;
  checkoutDraft: CheckoutDraft | null;
  toastMessage: string | null;

  setLocale: (locale: Locale) => void;
  setCurrency: (currency: CurrencyCode) => void;
  updateSearch: (patch: Partial<SearchState>) => void;
  resetSearchFilters: () => void;
  ensureInventory: () => void;
  pruneHolds: (nowMs?: number) => void;
  createHold: (
    draft: Omit<CheckoutDraft, 'holdId' | 'idempotencyKey'> & { idempotencyKey?: string },
    durationMs?: number,
    nowMs?: number
  ) => CreateHoldResult;
  releaseHold: (holdId: string) => void;
  toggleWishlist: (propertyId: string) => void;
  toggleCompare: (propertyId: string) => void;
  clearCompare: () => void;
  markViewed: (propertyId: string) => void;
  setCheckoutDraft: (draft: CheckoutDraft | null) => void;
  confirmBookingFromHold: (booking: DemoBooking, nowMs?: number) => ConfirmBookingResult;
  addBooking: (booking: DemoBooking) => void;
  cancelBooking: (bookingId: string) => CancelBookingResult;
  upsertItinerary: (trip: TripItinerary) => void;
  deleteItinerary: (tripId: string) => void;
  addNaviMessage: (msg: NaviMessage) => void;
  clearNaviMessages: () => void;
  toggleLikeReel: (reelId: string) => void;
  toggleSaveReel: (reelId: string) => void;
  toggleFollowCreator: (creatorId: string) => void;
  addReelComment: (reelId: string, author: string, text: string) => void;
  markAllNotificationsRead: () => void;
  addPartnerApplication: (app: PartnerApplication) => void;
  switchDemoRole: (role: UserRole) => void;
  toggleSignIn: (signedIn: boolean) => void;
  showToast: (message: string | null) => void;
  resetAllDemoData: () => void;
}

const PERSIST_KEY = 'ntrip-demo-store-v2';

export const useNTripStore = create<NTripStoreState>()(
  persist(
    (set, get) => ({
      locale: 'vi',
      currency: 'VND',
      search: DEFAULT_SEARCH,
      inventoryMap: INITIAL_INVENTORY_MAP,
      holds: [],
      inventoryAdjustments: [],
      wishlistIds: [PROPERTIES[0]?.id, PROPERTIES[3]?.id].filter(Boolean) as string[],
      compareIds: [],
      recentlyViewedIds: [],
      bookings: [],
      itineraries: [INITIAL_ITINERARY],
      naviMessages: [],
      likedReelIds: [],
      savedReelIds: [],
      followedCreatorIds: [],
      reelComments: {},
      notifications: INITIAL_NOTIFICATIONS,
      partnerApplications: [],
      user: INITIAL_USER,
      checkoutDraft: null,
      toastMessage: null,

      setLocale: (locale) => set({ locale }),
      setCurrency: (currency) => set({ currency }),
      updateSearch: (patch) =>
        set((s) => ({
          search: {
            ...s.search,
            ...patch,
            page: patch.page !== undefined ? patch.page : 1,
          },
        })),
      resetSearchFilters: () =>
        set((s) => ({
          search: {
            ...DEFAULT_SEARCH,
            destination: s.search.destination,
            checkIn: s.search.checkIn,
            checkOut: s.search.checkOut,
            adults: s.search.adults,
            children: s.search.children,
            childAges: s.search.childAges,
            rooms: s.search.rooms,
            viewMode: s.search.viewMode,
          },
        })),
      ensureInventory: () => {
        const current = get().inventoryMap;
        if (!current || Object.keys(current).length === 0) {
          set({ inventoryMap: buildInitialInventoryMap(PROPERTIES) });
        }
      },
      pruneHolds: (nowMs = Date.now()) => {
        set((s) => {
          const next = pruneExpiredHolds(s.holds, nowMs);
          const changed = next.some((h, idx) => h.status !== s.holds[idx]?.status);
          return changed ? { holds: next } : {};
        });
      },
      createHold: (draft, durationMs = DEFAULT_HOLD_DURATION_MS, nowMs = Date.now()) => {
        const state = get();
        const invMap = Object.keys(state.inventoryMap).length > 0
          ? state.inventoryMap
          : buildInitialInventoryMap(PROPERTIES);
        const pruned = pruneExpiredHolds(state.holds, nowMs);
        const draftSig = allocationsSignature(draft.allocations);

        // Reuse matching active hold to avoid accidental duplicate holds
        const existing = pruned.find(
          (h) =>
            isHoldValid(h, nowMs) &&
            ((draft.idempotencyKey && h.idempotencyKey === draft.idempotencyKey) ||
              (h.propertyId === draft.propertyId &&
                h.checkIn === draft.checkIn &&
                h.checkOut === draft.checkOut &&
                allocationsSignature(h.allocations) === draftSig))
        );
        if (existing) {
          set({
            holds: pruned,
            inventoryMap: invMap,
            checkoutDraft: {
              ...draft,
              holdId: existing.id,
              idempotencyKey: existing.idempotencyKey,
            },
          });
          return { ok: true, hold: existing };
        }

        const avail = checkAvailability(
          {
            propertyId: draft.propertyId,
            checkIn: draft.checkIn,
            checkOut: draft.checkOut,
            adults: draft.adults,
            children: draft.children,
            childAges: draft.childAges,
            allocations: draft.allocations,
          },
          PROPERTIES,
          invMap,
          pruned,
          state.bookings,
          nowMs
        );

        if (!avail.available) {
          set({ holds: pruned, inventoryMap: invMap });
          return { ok: false, availability: avail };
        }

        const newHold = createInventoryHoldRecord(
          {
            propertyId: draft.propertyId,
            checkIn: draft.checkIn,
            checkOut: draft.checkOut,
            adults: draft.adults,
            children: draft.children,
            childAges: draft.childAges,
            allocations: draft.allocations,
            idempotencyKey: draft.idempotencyKey,
          },
          durationMs,
          nowMs
        );

        set({
          inventoryMap: invMap,
          holds: [newHold, ...pruned],
          checkoutDraft: {
            ...draft,
            holdId: newHold.id,
            idempotencyKey: newHold.idempotencyKey,
          },
        });
        return { ok: true, hold: newHold, availability: avail };
      },
      releaseHold: (holdId) =>
        set((s) => ({
          holds: s.holds.map((h) =>
            h.id === holdId && h.status === 'ACTIVE' ? { ...h, status: 'RELEASED' } : h
          ),
        })),
      toggleWishlist: (propertyId) =>
        set((s) => ({
          wishlistIds: s.wishlistIds.includes(propertyId)
            ? s.wishlistIds.filter((id) => id !== propertyId)
            : [propertyId, ...s.wishlistIds],
        })),
      toggleCompare: (propertyId) =>
        set((s) => {
          if (s.compareIds.includes(propertyId)) {
            return { compareIds: s.compareIds.filter((id) => id !== propertyId) };
          }
          if (s.compareIds.length >= 4) {
            return { compareIds: [...s.compareIds.slice(1), propertyId] };
          }
          return { compareIds: [...s.compareIds, propertyId] };
        }),
      clearCompare: () => set({ compareIds: [] }),
      markViewed: (propertyId) =>
        set((s) => ({
          recentlyViewedIds: [propertyId, ...s.recentlyViewedIds.filter((id) => id !== propertyId)].slice(0, 12),
        })),
      setCheckoutDraft: (checkoutDraft) => set({ checkoutDraft }),
      confirmBookingFromHold: (booking, nowMs = Date.now()) => {
        const state = get();
        // Strictly idempotent by idempotencyKey
        const duplicate = state.bookings.find((b) => b.idempotencyKey === booking.idempotencyKey);
        if (duplicate) {
          return { ok: true, booking: duplicate };
        }

        const prunedHolds = pruneExpiredHolds(state.holds, nowMs);
        if (booking.holdId) {
          const hold = prunedHolds.find((h) => h.id === booking.holdId);
          if (!hold) {
            set({ holds: prunedHolds });
            return { ok: false, reason: 'hold_invalid' };
          }
          if (hold.status === 'EXPIRED' || new Date(hold.expiresAt).getTime() <= nowMs) {
            set({ holds: prunedHolds });
            return { ok: false, reason: 'hold_expired' };
          }
          if (hold.status !== 'ACTIVE') {
            set({ holds: prunedHolds });
            return { ok: false, reason: 'hold_invalid' };
          }
        }

        const invMap = Object.keys(state.inventoryMap).length > 0
          ? state.inventoryMap
          : buildInitialInventoryMap(PROPERTIES);

        const avail = checkAvailability(
          {
            propertyId: booking.propertyId,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            adults: booking.adults,
            children: booking.children,
            childAges: booking.childAges,
            allocations: booking.allocations.map((a) => ({ roomId: a.roomId, quantity: a.quantity })),
            excludeHoldId: booking.holdId,
          },
          PROPERTIES,
          invMap,
          prunedHolds,
          state.bookings,
          nowMs
        );

        if (!avail.available) {
          set({ holds: prunedHolds });
          return { ok: false, reason: 'unavailable', availability: avail };
        }

        const nowIso = new Date(nowMs).toISOString();
        const adjustments: InventoryAdjustment[] = booking.allocations.map((a, idx) => ({
          id: `adj-res-${booking.id}-${idx}`,
          bookingId: booking.id,
          propertyId: booking.propertyId,
          roomId: a.roomId,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          quantity: a.quantity,
          kind: 'RESERVE',
          appliedAt: nowIso,
        }));

        // Atomically transition hold -> CONVERTED and insert booking to prevent double counting
        set((s) => ({
          inventoryMap: invMap,
          holds: prunedHolds.map((h) =>
            booking.holdId && h.id === booking.holdId ? { ...h, status: 'CONVERTED' } : h
          ),
          bookings: [booking, ...s.bookings],
          inventoryAdjustments: [...adjustments, ...s.inventoryAdjustments],
          checkoutDraft: null,
          user: { ...s.user, rewardsPoints: s.user.rewardsPoints + 150 },
          notifications: [
            {
              id: `notif-${nowMs}`,
              title: {
                vi: `Đã xác nhận đặt phòng Demo #${booking.reference}`,
                en: `Demo booking confirmed #${booking.reference}`,
                zh: `演示预订已确认 #${booking.reference}`,
                ja: `デモ予約確定 #${booking.reference}`,
              },
              body: booking.propertyName,
              createdAt: nowIso,
              read: false,
              link: `/bookings/${booking.id}`,
            },
            ...s.notifications,
          ],
        }));

        return { ok: true, booking, availability: avail };
      },
      addBooking: (booking) => {
        get().confirmBookingFromHold(booking);
      },
      cancelBooking: (bookingId) => {
        const state = get();
        const target = state.bookings.find((b) => b.id === bookingId);
        if (!target) return { ok: false };
        if (target.bookingStatus === 'CANCELLED' || target.inventoryReleased) {
          return { ok: false, alreadyCancelled: true };
        }

        const nowIso = new Date().toISOString();
        const releaseAdjustments: InventoryAdjustment[] = target.allocations.map((a, idx) => ({
          id: `adj-rel-${target.id}-${idx}`,
          bookingId: target.id,
          propertyId: target.propertyId,
          roomId: a.roomId,
          checkIn: target.checkIn,
          checkOut: target.checkOut,
          quantity: a.quantity,
          kind: 'RELEASE',
          appliedAt: nowIso,
        }));

        set((s) => ({
          bookings: s.bookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  bookingStatus: 'CANCELLED',
                  paymentStatus:
                    b.paymentStatus === 'PAID' || b.paymentStatus === 'DEPOSIT_PAID' ? 'REFUNDED' : 'UNPAID',
                  cancelledAt: nowIso,
                  inventoryReleased: true,
                  // priceSnapshot and breakdown remain strictly immutable
                  timeline: [
                    ...(b.timeline ?? []),
                    { timestamp: nowIso, label: 'cancelled_inventory_released', status: 'CANCELLED' },
                  ],
                }
              : b
          ),
          inventoryAdjustments: [...releaseAdjustments, ...s.inventoryAdjustments],
        }));
        return { ok: true };
      },
      upsertItinerary: (trip) =>
        set((s) => {
          const exists = s.itineraries.some((i) => i.id === trip.id);
          return {
            itineraries: exists
              ? s.itineraries.map((i) => (i.id === trip.id ? { ...trip, updatedAt: new Date().toISOString() } : i))
              : [{ ...trip, updatedAt: new Date().toISOString() }, ...s.itineraries],
          };
        }),
      deleteItinerary: (tripId) =>
        set((s) => ({ itineraries: s.itineraries.filter((i) => i.id !== tripId) })),
      addNaviMessage: (msg) => set((s) => ({ naviMessages: [...s.naviMessages, msg] })),
      clearNaviMessages: () => set({ naviMessages: [] }),
      toggleLikeReel: (reelId) =>
        set((s) => ({
          likedReelIds: s.likedReelIds.includes(reelId)
            ? s.likedReelIds.filter((id) => id !== reelId)
            : [...s.likedReelIds, reelId],
        })),
      toggleSaveReel: (reelId) =>
        set((s) => ({
          savedReelIds: s.savedReelIds.includes(reelId)
            ? s.savedReelIds.filter((id) => id !== reelId)
            : [...s.savedReelIds, reelId],
        })),
      toggleFollowCreator: (creatorId) =>
        set((s) => ({
          followedCreatorIds: s.followedCreatorIds.includes(creatorId)
            ? s.followedCreatorIds.filter((id) => id !== creatorId)
            : [...s.followedCreatorIds, creatorId],
        })),
      addReelComment: (reelId, author, text) =>
        set((s) => ({
          reelComments: {
            ...s.reelComments,
            [reelId]: [
              ...(s.reelComments[reelId] ?? []),
              { id: `rc-${Date.now()}`, author, text, createdAt: 'now' },
            ],
          },
        })),
      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),
      addPartnerApplication: (app) =>
        set((s) => ({
          partnerApplications: [app, ...s.partnerApplications],
        })),
      switchDemoRole: (role) => set((s) => ({ user: { ...s.user, role, isSignedIn: role !== 'guest' } })),
      toggleSignIn: (isSignedIn) =>
        set((s) => ({
          user: { ...s.user, isSignedIn, role: isSignedIn ? (s.user.role === 'guest' ? 'traveller' : s.user.role) : 'guest' },
        })),
      showToast: (toastMessage) => {
        set({ toastMessage });
        if (toastMessage) {
          setTimeout(() => {
            if (get().toastMessage === toastMessage) set({ toastMessage: null });
          }, 2800);
        }
      },
      resetAllDemoData: () => {
        const freshDates = getDefaultStayDates();
        set({
          search: { ...DEFAULT_SEARCH, checkIn: freshDates.checkIn, checkOut: freshDates.checkOut },
          inventoryMap: buildInitialInventoryMap(PROPERTIES),
          holds: [],
          inventoryAdjustments: [],
          wishlistIds: [PROPERTIES[0]?.id, PROPERTIES[3]?.id].filter(Boolean) as string[],
          compareIds: [],
          recentlyViewedIds: [],
          bookings: [],
          itineraries: [INITIAL_ITINERARY],
          naviMessages: [],
          likedReelIds: [],
          savedReelIds: [],
          followedCreatorIds: [],
          reelComments: {},
          notifications: INITIAL_NOTIFICATIONS,
          partnerApplications: [],
          user: INITIAL_USER,
          checkoutDraft: null,
        });
      },
    }),
    {
      name: PERSIST_KEY,
      version: 2,
      migrate: (persistedState: unknown) => {
        const ps = (persistedState ?? {}) as Partial<NTripStoreState>;
        return {
          ...ps,
          search: { ...DEFAULT_SEARCH, ...(ps.search ?? {}) },
          holds: Array.isArray(ps.holds) ? pruneExpiredHolds(ps.holds) : [],
          inventoryAdjustments: Array.isArray(ps.inventoryAdjustments) ? ps.inventoryAdjustments : [],
          bookings: Array.isArray(ps.bookings)
            ? ps.bookings.map((b) => ({
                ...b,
                idempotencyKey: b.idempotencyKey || `legacy-${b.id}`,
                allocations: b.allocations?.length
                  ? b.allocations
                  : [{ roomId: b.roomId, roomName: b.roomName, quantity: b.rooms, nightlyBaseAverageVnd: 0 }],
                childAges: b.childAges ?? [],
                cancellationPolicy: b.cancellationPolicy ?? 'flexible',
                cancellationDeadlineIso: b.cancellationDeadlineIso ?? b.checkIn,
                timeline: b.timeline ?? [{ timestamp: b.createdAt, label: 'booking_confirmed', status: b.bookingStatus }],
                priceSnapshot: b.priceSnapshot ?? b.breakdown,
              }))
            : [],
        };
      },
      partialize: (state) => ({
        locale: state.locale,
        currency: state.currency,
        search: state.search,
        holds: state.holds,
        inventoryAdjustments: state.inventoryAdjustments,
        wishlistIds: state.wishlistIds,
        compareIds: state.compareIds,
        recentlyViewedIds: state.recentlyViewedIds,
        bookings: state.bookings,
        itineraries: state.itineraries,
        naviMessages: state.naviMessages,
        likedReelIds: state.likedReelIds,
        savedReelIds: state.savedReelIds,
        followedCreatorIds: state.followedCreatorIds,
        reelComments: state.reelComments,
        notifications: state.notifications,
        partnerApplications: state.partnerApplications,
        user: state.user,
        checkoutDraft: state.checkoutDraft,
      }),
    }
  )
);

// Best-effort cross-tab synchronization inside the same browser (Demo mode only)
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === PERSIST_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue) as { state?: Partial<NTripStoreState> };
        const incoming = parsed?.state;
        if (!incoming) return;
        useNTripStore.setState({
          holds: Array.isArray(incoming.holds) ? pruneExpiredHolds(incoming.holds) : [],
          bookings: Array.isArray(incoming.bookings) ? incoming.bookings : [],
          inventoryAdjustments: Array.isArray(incoming.inventoryAdjustments) ? incoming.inventoryAdjustments : [],
          wishlistIds: Array.isArray(incoming.wishlistIds) ? incoming.wishlistIds : useNTripStore.getState().wishlistIds,
        });
      } catch {
        // Ignore malformed cross-tab payloads safely
      }
    }
  });
}
