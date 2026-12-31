import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/safeStorage';
import { APP_CONFIG } from '@/config/appConfig';
import type {
  AttributionRecord,
  AvailabilityResult,
  CheckoutDraft,
  CurrencyCode,
  DemoBooking,
  DemoUserProfile,
  InventoryAdjustment,
  InventoryHold,
  Locale,
  ModerationEvent,
  ModerationStatus,
  NaviMessage,
  NotificationItem,
  PartnerApplication,
  ReelAnalyticsEvent,
  ReelAnalyticsEventType,
  ReelCategory,
  ReelCommentItem,
  ReelItem,
  ReelReport,
  ReportReason,
  RoomInventory,
  SearchState,
  TravelDNA,
  TripItinerary,
  UserRole,
  WishlistCollection,
} from '@/types';
import { getDefaultStayDates } from '@/utils/date';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DEMO_DEALS, DEMO_REELS } from '@/data/contentData';
import {
  buildInitialInventoryMap,
  checkAvailability,
  createInventoryHoldRecord,
  DEFAULT_HOLD_DURATION_MS,
  isHoldValid,
  pruneExpiredHolds,
} from '@/services/availabilityService';
import { calculatePriceQuote, isPriceQuoteExpired } from '@/services/pricingService';
import {
  createAttributionRecord,
  reverseAttributionForBooking,
  transitionAttributionStatus,
} from '@/services/attributionService';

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

const GUEST_USER: DemoUserProfile = {
  id: '',
  name: '',
  email: '',
  role: 'guest',
  travelInterests: [],
  rewardsPoints: 0,
  joinedYear: new Date().getFullYear(),
  isSignedIn: false,
};

const INITIAL_USER: DemoUserProfile = APP_CONFIG.allowDemoData
  ? {
      id: 'demo-user-1',
      name: 'Minh Anh (Demo)',
      email: 'minhanh.demo@ntrip.example',
      role: 'traveller',
      travelInterests: ['nature', 'beach', 'healing'],
      rewardsPoints: 1250,
      joinedYear: 2026,
      isSignedIn: true,
    }
  : GUEST_USER;

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: {
      vi: 'Chào mừng đến với NTrip (Phiên bản trải nghiệm)',
      en: 'Welcome to NTrip (Demo Experience)',
      zh: '欢迎体验 NTrip（演示版）',
      ja: 'NTrip（体験デモ版）へようこそ',
    },
    body: {
      vi: 'Khám phá Video Reels gắn chỗ nghỉ, Creator Studio Lite và quy trình đặt phòng giữ chỗ 10 phút được đồng bộ cục bộ.',
      en: 'Explore property-linked Reels, Creator Studio Lite, and 10-minute room holds synced locally in your browser.',
      zh: '探索绑定房源的 Reels、创作者中心精简版与本地同步的 10 分钟房量锁定。',
      ja: '宿泊先連動リール、クリエイタースタジオLite、10分間仮押さえを体験できます。',
    },
    createdAt: new Date().toISOString(),
    read: false,
    link: '/reels',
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

function normalizeAllocations(allocs: Array<{ roomId: string; quantity: number }>): Array<{ roomId: string; quantity: number }> {
  const merged = new Map<string, number>();
  for (const a of allocs) {
    if (!a.roomId) continue;
    merged.set(a.roomId, (merged.get(a.roomId) ?? 0) + a.quantity);
  }
  return [...merged.entries()]
    .map(([roomId, quantity]) => ({ roomId, quantity }))
    .sort((a, b) => a.roomId.localeCompare(b.roomId));
}

function allocationsSignature(allocs: Array<{ roomId: string; quantity: number }>): string {
  return normalizeAllocations(allocs)
    .map((a) => `${a.roomId}:${a.quantity}`)
    .join('|');
}

function childAgesSignature(ages: number[] | undefined): string {
  return [...(ages ?? [])].sort((a, b) => a - b).join(',');
}

function makeDefaultWishlistCollections(initialIds: string[] = []): WishlistCollection[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'wl-dalat',
      name: 'Đà Lạt cuối tuần',
      isDefault: true,
      propertyIds: initialIds.filter((id) => PROPERTIES.find((p) => p.id === id)?.destinationSlug === 'da-lat'),
      notes: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'wl-beach',
      name: 'Biển mùa hè',
      isDefault: true,
      propertyIds: initialIds.filter((id) => {
        const p = PROPERTIES.find((x) => x.id === id);
        return p ? p.amenities.includes('beachfront') || p.travelStyles.includes('beach') : false;
      }),
      notes: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'wl-family',
      name: 'Gia đình',
      isDefault: true,
      propertyIds: [],
      notes: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'wl-dream',
      name: 'Chuyến đi mơ ước',
      isDefault: true,
      propertyIds: initialIds.filter((id) => !PROPERTIES.find((p) => p.id === id)?.amenities.includes('beachfront')),
      notes: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'wl-workation',
      name: 'Workation',
      isDefault: true,
      propertyIds: [],
      notes: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function bookingPayloadSignature(b: {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges?: number[];
  allocations: Array<{ roomId: string; quantity: number }>;
  holdId?: string;
  checkoutIdentity?: string;
}): string {
  return [
    b.propertyId,
    b.checkIn,
    b.checkOut,
    b.adults,
    b.children,
    childAgesSignature(b.childAges),
    allocationsSignature(b.allocations),
    b.holdId ?? '',
    b.checkoutIdentity ?? '',
  ].join('||');
}

const INITIAL_INVENTORY_MAP: Record<string, RoomInventory> = buildInitialInventoryMap(PROPERTIES);

export type ConfirmBookingErrorReason =
  | 'hold_required'
  | 'hold_invalid'
  | 'hold_expired'
  | 'hold_mismatch'
  | 'idempotency_conflict'
  | 'quote_expired'
  | 'quote_changed'
  | 'unavailable';

interface CreateHoldResult {
  ok: boolean;
  hold?: InventoryHold;
  availability?: AvailabilityResult;
}

interface ConfirmBookingResult {
  ok: boolean;
  idempotentReplay?: boolean;
  reason?: ConfirmBookingErrorReason;
  detail?: string;
  recalculatedQuoteTotalVnd?: number;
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
  wishlistCollections: WishlistCollection[];
  savedCollectionIds: string[];
  travelDNA: TravelDNA | null;
  compareIds: string[];
  recentlyViewedIds: string[];
  bookings: DemoBooking[];
  itineraries: TripItinerary[];
  naviMessages: NaviMessage[];
  likedReelIds: string[];
  savedReelIds: string[];
  followedCreatorIds: string[];
  reelComments: Record<string, ReelCommentItem[]>;
  hiddenReelIds: string[];
  notInterestedReelIds: string[];
  hiddenCreatorIds: string[];
  watchedReelHistory: Array<{ reelId: string; category: ReelCategory; completed: boolean; at: string }>;
  reelPersonalizationEnabled: boolean;
  reelReports: ReelReport[];
  customReels: ReelItem[];
  moderationOverrides: Record<string, ModerationStatus>;
  moderationEvents: ModerationEvent[];
  attributionRecords: AttributionRecord[];
  reelAnalyticsEvents: ReelAnalyticsEvent[];
  lastActiveReelSlug: string | null;
  analyticsSessionId: string;
  notifications: NotificationItem[];
  partnerApplications: PartnerApplication[];
  user: DemoUserProfile;
  authHydrated: boolean;
  checkoutDraft: CheckoutDraft | null;
  toastMessage: string | null;

  setLocale: (locale: Locale) => void;
  setCurrency: (currency: CurrencyCode) => void;
  updateSearch: (patch: Partial<SearchState>) => void;
  resetSearchFilters: () => void;
  ensureInventory: () => void;
  pruneHolds: (nowMs?: number) => void;
  createHold: (
    draft: Omit<CheckoutDraft, 'holdId' | 'idempotencyKey'> & { idempotencyKey?: string; checkoutIdentity?: string },
    durationMs?: number,
    nowMs?: number
  ) => CreateHoldResult;
  releaseHold: (holdId: string) => void;
  toggleWishlist: (propertyId: string) => void;
  createWishlistCollection: (name: string) => string;
  renameWishlistCollection: (collectionId: string, name: string) => void;
  deleteWishlistCollection: (collectionId: string) => void;
  togglePropertyInCollection: (collectionId: string, propertyId: string) => void;
  movePropertyBetweenCollections: (fromId: string, toId: string, propertyId: string) => void;
  setWishlistPropertyNote: (collectionId: string, propertyId: string, note: string) => void;
  toggleSaveCuratedCollection: (collectionId: string) => void;
  setTravelDNA: (dna: TravelDNA) => void;
  resetTravelDNA: () => void;
  toggleCompare: (propertyId: string) => void;
  clearCompare: () => void;
  markViewed: (propertyId: string) => void;
  setCheckoutDraft: (draft: CheckoutDraft | null) => void;
  confirmBookingFromHold: (
    booking: DemoBooking,
    options?: { nowMs?: number; applyLoyaltyDiscount?: boolean; checkoutIdentity?: string } | number
  ) => ConfirmBookingResult;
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
  addReelCommentReply: (reelId: string, commentId: string, author: string, text: string) => void;
  deleteOwnReelComment: (reelId: string, commentId: string) => void;
  deleteOwnReelReply: (reelId: string, commentId: string, replyId: string) => void;
  toggleHideReel: (reelId: string) => void;
  markReelNotInterested: (reelId: string) => void;
  toggleHideCreator: (creatorId: string) => void;
  recordReelWatch: (reelId: string, category: ReelCategory, completed?: boolean, watchDurationSec?: number) => void;
  setReelPersonalizationEnabled: (enabled: boolean) => void;
  resetRecommendationHistory: () => void;
  reportReel: (reelId: string, reason: ReportReason, note: string) => ReelReport;
  addCustomReel: (reel: ReelItem) => void;
  deleteCustomReel: (reelId: string) => void;
  transitionReelModeration: (reelId: string, toStatus: ModerationStatus, note: string) => boolean;
  trackReelAttributionClick: (input: { reelId: string; reelSlug: string; creatorId: string; propertyId: string }) => AttributionRecord;
  markBookingCompletedForAttribution: (bookingId: string) => void;
  recordReelAnalyticsEvent: (input: { reelId: string; creatorId: string; type: ReelAnalyticsEventType; watchDurationSec?: number; bookingValueVnd?: number }) => void;
  setLastActiveReelSlug: (slug: string | null) => void;
  markAllNotificationsRead: () => void;
  addPartnerApplication: (app: PartnerApplication) => void;
  switchDemoRole: (role: UserRole) => void;
  toggleSignIn: (signedIn: boolean) => void;
  setAuthenticatedUser: (profile: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    rewardsPoints?: number;
  }) => void;
  setAuthHydrated: (hydrated: boolean) => void;
  clearAuthenticatedUser: () => void;
  showToast: (message: string | null) => void;
  resetAllDemoData: () => void;
}

const PERSIST_KEY = 'ntrip-demo-store-v2';
const INITIAL_WISHLIST_IDS = [PROPERTIES[0]?.id, PROPERTIES[3]?.id].filter(Boolean) as string[];

export const useNTripStore = create<NTripStoreState>()(
  persist(
    (set, get) => ({
      locale: 'vi',
      currency: 'VND',
      search: DEFAULT_SEARCH,
      inventoryMap: INITIAL_INVENTORY_MAP,
      holds: [],
      inventoryAdjustments: [],
      wishlistIds: APP_CONFIG.allowDemoData ? INITIAL_WISHLIST_IDS : [],
      wishlistCollections: APP_CONFIG.allowDemoData ? makeDefaultWishlistCollections(INITIAL_WISHLIST_IDS) : [],
      savedCollectionIds: [],
      travelDNA: null,
      compareIds: [],
      recentlyViewedIds: [],
      bookings: [],
      itineraries: APP_CONFIG.allowDemoData ? [INITIAL_ITINERARY] : [],
      naviMessages: [],
      likedReelIds: [],
      savedReelIds: [],
      followedCreatorIds: [],
      reelComments: {},
      hiddenReelIds: [],
      notInterestedReelIds: [],
      hiddenCreatorIds: [],
      watchedReelHistory: [],
      reelPersonalizationEnabled: true,
      reelReports: [],
      customReels: [],
      moderationOverrides: {},
      moderationEvents: [],
      attributionRecords: [],
      reelAnalyticsEvents: [],
      lastActiveReelSlug: null,
      analyticsSessionId: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      notifications: APP_CONFIG.allowDemoData ? INITIAL_NOTIFICATIONS : [],
      partnerApplications: [],
      user: INITIAL_USER,
      authHydrated: APP_CONFIG.isDemoLike,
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

        const checkoutIdentity = draft.checkoutIdentity || state.user.id || 'demo-session';

        // Reuse matching active hold ONLY if every critical reservation parameter matches
        const existing = pruned.find(
          (h) =>
            isHoldValid(h, nowMs) &&
            h.propertyId === draft.propertyId &&
            h.checkIn === draft.checkIn &&
            h.checkOut === draft.checkOut &&
            h.adults === draft.adults &&
            h.children === draft.children &&
            childAgesSignature(h.childAges) === childAgesSignature(draft.childAges) &&
            allocationsSignature(h.allocations) === draftSig &&
            (!h.checkoutIdentity || h.checkoutIdentity === checkoutIdentity) &&
            (!draft.idempotencyKey || h.idempotencyKey === draft.idempotencyKey)
        );
        if (existing) {
          set({
            holds: pruned,
            inventoryMap: invMap,
            checkoutDraft: {
              ...draft,
              holdId: existing.id,
              idempotencyKey: existing.idempotencyKey,
              checkoutIdentity: existing.checkoutIdentity ?? checkoutIdentity,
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
            allocations: normalizeAllocations(draft.allocations),
            idempotencyKey: draft.idempotencyKey,
            checkoutIdentity,
          },
          durationMs,
          nowMs
        );

        set({
          inventoryMap: invMap,
          holds: [newHold, ...pruned],
          checkoutDraft: {
            ...draft,
            allocations: newHold.allocations,
            holdId: newHold.id,
            idempotencyKey: newHold.idempotencyKey,
            checkoutIdentity,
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
        set((s) => {
          const exists = s.wishlistIds.includes(propertyId);
          const nextIds = exists
            ? s.wishlistIds.filter((id) => id !== propertyId)
            : [propertyId, ...s.wishlistIds];
          const nextCollections = s.wishlistCollections.map((col, idx) => {
            if (exists) {
              return col.propertyIds.includes(propertyId)
                ? { ...col, propertyIds: col.propertyIds.filter((id) => id !== propertyId), updatedAt: new Date().toISOString() }
                : col;
            }
            if (idx === 0 && !col.propertyIds.includes(propertyId)) {
              return { ...col, propertyIds: [propertyId, ...col.propertyIds], updatedAt: new Date().toISOString() };
            }
            return col;
          });
          return { wishlistIds: nextIds, wishlistCollections: nextCollections };
        }),
      createWishlistCollection: (name) => {
        const id = `wl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const nowIso = new Date().toISOString();
        set((s) => ({
          wishlistCollections: [
            ...s.wishlistCollections,
            { id, name: name.trim() || 'Bộ sưu tập mới', isDefault: false, propertyIds: [], notes: {}, createdAt: nowIso, updatedAt: nowIso },
          ],
        }));
        return id;
      },
      renameWishlistCollection: (collectionId, name) =>
        set((s) => ({
          wishlistCollections: s.wishlistCollections.map((c) =>
            c.id === collectionId ? { ...c, name: name.trim() || c.name, updatedAt: new Date().toISOString() } : c
          ),
        })),
      deleteWishlistCollection: (collectionId) =>
        set((s) => ({
          wishlistCollections: s.wishlistCollections.filter((c) => c.id !== collectionId || c.isDefault),
        })),
      togglePropertyInCollection: (collectionId, propertyId) =>
        set((s) => {
          const target = s.wishlistCollections.find((c) => c.id === collectionId);
          if (!target) return {};
          const exists = target.propertyIds.includes(propertyId);
          const nextCollections = s.wishlistCollections.map((c) =>
            c.id === collectionId
              ? {
                  ...c,
                  propertyIds: exists ? c.propertyIds.filter((id) => id !== propertyId) : [propertyId, ...c.propertyIds],
                  updatedAt: new Date().toISOString(),
                }
              : c
          );
          const nextWishlistIds = exists
            ? s.wishlistIds
            : s.wishlistIds.includes(propertyId) ? s.wishlistIds : [propertyId, ...s.wishlistIds];
          return { wishlistCollections: nextCollections, wishlistIds: nextWishlistIds };
        }),
      movePropertyBetweenCollections: (fromId, toId, propertyId) =>
        set((s) => {
          if (fromId === toId) return {};
          const nowIso = new Date().toISOString();
          return {
            wishlistCollections: s.wishlistCollections.map((c) => {
              if (c.id === fromId) {
                return { ...c, propertyIds: c.propertyIds.filter((id) => id !== propertyId), updatedAt: nowIso };
              }
              if (c.id === toId && !c.propertyIds.includes(propertyId)) {
                return { ...c, propertyIds: [propertyId, ...c.propertyIds], updatedAt: nowIso };
              }
              return c;
            }),
          };
        }),
      setWishlistPropertyNote: (collectionId, propertyId, note) =>
        set((s) => ({
          wishlistCollections: s.wishlistCollections.map((c) =>
            c.id === collectionId
              ? { ...c, notes: { ...c.notes, [propertyId]: note }, updatedAt: new Date().toISOString() }
              : c
          ),
        })),
      toggleSaveCuratedCollection: (collectionId) =>
        set((s) => ({
          savedCollectionIds: s.savedCollectionIds.includes(collectionId)
            ? s.savedCollectionIds.filter((id) => id !== collectionId)
            : [collectionId, ...s.savedCollectionIds],
        })),
      setTravelDNA: (travelDNA) => set({ travelDNA }),
      resetTravelDNA: () => set({ travelDNA: null }),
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
      confirmBookingFromHold: (booking, options) => {
        const nowMs = typeof options === 'number' ? options : (options?.nowMs ?? Date.now());
        const applyLoyaltyDiscount = typeof options === 'object' ? Boolean(options?.applyLoyaltyDiscount) : false;
        const expectedIdentity = typeof options === 'object' ? options?.checkoutIdentity : undefined;
        const state = get();

        // 1. Idempotency handling: exact retry succeeds idempotently; conflicting payload MUST be rejected
        const duplicate = state.bookings.find((b) => b.idempotencyKey === booking.idempotencyKey);
        if (duplicate) {
          if (bookingPayloadSignature(duplicate) === bookingPayloadSignature(booking)) {
            return { ok: true, idempotentReplay: true, booking: duplicate };
          }
          return {
            ok: false,
            reason: 'idempotency_conflict',
            detail: 'Idempotency key already used with different reservation details.',
          };
        }

        const prunedHolds = pruneExpiredHolds(state.holds, nowMs);

        // 2. Booking confirmation STRICTLY REQUIRES an existing hold ID
        if (!booking.holdId || !booking.holdId.trim()) {
          set({ holds: prunedHolds });
          return { ok: false, reason: 'hold_required', detail: 'Active inventory hold is required before confirming.' };
        }

        // 3. Hold must exist, be ACTIVE, and not be expired
        const hold = prunedHolds.find((h) => h.id === booking.holdId);
        if (!hold) {
          set({ holds: prunedHolds });
          return { ok: false, reason: 'hold_invalid', detail: 'Hold ID not found.' };
        }
        if (hold.status === 'EXPIRED' || new Date(hold.expiresAt).getTime() <= nowMs) {
          set({ holds: prunedHolds });
          return { ok: false, reason: 'hold_expired', detail: 'Hold has expired.' };
        }
        if (hold.status !== 'ACTIVE') {
          set({ holds: prunedHolds });
          return { ok: false, reason: 'hold_invalid', detail: `Hold status is ${hold.status}.` };
        }

        // 4. Every critical field must strictly match the hold record
        const bookingAllocsNorm = normalizeAllocations(booking.allocations);
        const holdAllocsNorm = normalizeAllocations(hold.allocations);
        const bookingTotalQty = bookingAllocsNorm.reduce((s, a) => s + a.quantity, 0);
        const holdTotalQty = holdAllocsNorm.reduce((s, a) => s + a.quantity, 0);

        if (hold.propertyId !== booking.propertyId) {
          return { ok: false, reason: 'hold_mismatch', detail: 'propertyId does not match hold.' };
        }
        if (hold.checkIn !== booking.checkIn || hold.checkOut !== booking.checkOut) {
          return { ok: false, reason: 'hold_mismatch', detail: 'Stay dates do not match hold.' };
        }
        if (allocationsSignature(holdAllocsNorm) !== allocationsSignature(bookingAllocsNorm) || holdTotalQty !== bookingTotalQty || booking.rooms !== bookingTotalQty) {
          return { ok: false, reason: 'hold_mismatch', detail: 'Room allocations or quantities do not match hold.' };
        }
        if (hold.adults !== booking.adults || hold.children !== booking.children) {
          return { ok: false, reason: 'hold_mismatch', detail: 'Guest counts do not match hold.' };
        }
        if (childAgesSignature(hold.childAges) !== childAgesSignature(booking.childAges)) {
          return { ok: false, reason: 'hold_mismatch', detail: 'Child ages do not match hold.' };
        }
        if (hold.idempotencyKey !== booking.idempotencyKey) {
          return { ok: false, reason: 'hold_mismatch', detail: 'Idempotency key does not match hold.' };
        }
        const effectiveBookingIdentity = booking.checkoutIdentity ?? expectedIdentity;
        if (hold.checkoutIdentity && effectiveBookingIdentity && hold.checkoutIdentity !== effectiveBookingIdentity) {
          return { ok: false, reason: 'hold_mismatch', detail: 'Checkout identity does not match hold.' };
        }
        if (hold.checkoutIdentity && !effectiveBookingIdentity) {
          return { ok: false, reason: 'hold_mismatch', detail: 'Checkout identity is required for this hold.' };
        }

        // 5. Quote expiry & authoritative price recalculation check
        if (isPriceQuoteExpired(booking.priceSnapshot, nowMs)) {
          return { ok: false, reason: 'quote_expired', detail: 'Price quote has expired and requires review.' };
        }

        const property = PROPERTIES.find((p) => p.id === booking.propertyId);
        const invMap = Object.keys(state.inventoryMap).length > 0
          ? state.inventoryMap
          : buildInitialInventoryMap(PROPERTIES);

        if (!property) {
          return { ok: false, reason: 'unavailable', detail: 'Property not found.' };
        }

        const voucherDeal = booking.voucherCode
          ? DEMO_DEALS.find((d) => d.code.toUpperCase() === booking.voucherCode!.trim().toUpperCase()) ?? null
          : null;

        const recalcQuote = calculatePriceQuote({
          property,
          allocations: bookingAllocsNorm,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          adults: booking.adults,
          children: booking.children,
          childAges: booking.childAges,
          voucher: voucherDeal,
          loyaltyPointsAvailable: state.user.rewardsPoints,
          applyLoyaltyDiscount: applyLoyaltyDiscount || booking.priceSnapshot.loyaltyDiscountVnd > 0,
          inventoryMap: invMap,
          nowMs,
        });

        if (!recalcQuote.valid) {
          return { ok: false, reason: 'unavailable', detail: recalcQuote.errorCode };
        }
        if (recalcQuote.totalPayableVnd !== booking.priceSnapshot.totalPayableVnd) {
          return {
            ok: false,
            reason: 'quote_changed',
            detail: `Quote total changed from ${booking.priceSnapshot.totalPayableVnd} to ${recalcQuote.totalPayableVnd}.`,
            recalculatedQuoteTotalVnd: recalcQuote.totalPayableVnd,
          };
        }

        // 6. Final inventory availability re-check (excluding the hold being converted)
        const avail = checkAvailability(
          {
            propertyId: booking.propertyId,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            adults: booking.adults,
            children: booking.children,
            childAges: booking.childAges,
            allocations: bookingAllocsNorm,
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
        const authoritativeBooking: DemoBooking = {
          ...booking,
          checkoutIdentity: effectiveBookingIdentity ?? hold.checkoutIdentity,
          priceSnapshot: recalcQuote,
          breakdown: recalcQuote,
        };

        const adjustments: InventoryAdjustment[] = authoritativeBooking.allocations.map((a, idx) => ({
          id: `adj-res-${authoritativeBooking.id}-${idx}`,
          bookingId: authoritativeBooking.id,
          propertyId: authoritativeBooking.propertyId,
          roomId: a.roomId,
          checkIn: authoritativeBooking.checkIn,
          checkOut: authoritativeBooking.checkOut,
          quantity: a.quantity,
          kind: 'RESERVE',
          appliedAt: nowIso,
        }));

        // Atomically transition hold -> CONVERTED, insert authoritative booking, and attribute if originated from a Reel
        set((s) => {
          let nextAttributions = s.attributionRecords;
          let nextAnalytics = s.reelAnalyticsEvents;
          if (authoritativeBooking.sourceReelId && authoritativeBooking.sourceCreatorId) {
            const { record, duplicate } = createAttributionRecord(nextAttributions, {
              reelId: authoritativeBooking.sourceReelId,
              reelSlug: authoritativeBooking.sourceReelSlug ?? authoritativeBooking.sourceReelId,
              creatorId: authoritativeBooking.sourceCreatorId,
              propertyId: authoritativeBooking.propertyId,
              bookingId: authoritativeBooking.id,
              bookingReference: authoritativeBooking.reference,
              bookingValueVnd: authoritativeBooking.priceSnapshot.totalPayableVnd,
              status: 'CONFIRMED',
              nowMs,
              note: 'booking_confirmed_from_reel',
            });
            if (!duplicate) {
              nextAttributions = [record, ...nextAttributions];
            }
            nextAnalytics = [
              {
                id: `ev-${nowMs}-bc`,
                reelId: authoritativeBooking.sourceReelId,
                creatorId: authoritativeBooking.sourceCreatorId,
                sessionId: s.analyticsSessionId,
                type: 'booking_confirmed' as const,
                bookingValueVnd: authoritativeBooking.priceSnapshot.totalPayableVnd,
                createdAt: nowIso,
                isLocalDemoEvent: true as const,
              },
              ...nextAnalytics,
            ].slice(0, 500);
          }

          return {
            inventoryMap: invMap,
            holds: prunedHolds.map((h) =>
              h.id === hold.id ? { ...h, status: 'CONVERTED' } : h
            ),
            bookings: [authoritativeBooking, ...s.bookings],
            inventoryAdjustments: [...adjustments, ...s.inventoryAdjustments],
            attributionRecords: nextAttributions,
            reelAnalyticsEvents: nextAnalytics,
            checkoutDraft: null,
            user: APP_CONFIG.allowDemoData
              ? { ...s.user, rewardsPoints: s.user.rewardsPoints + 150 }
              : s.user,
            notifications: APP_CONFIG.allowDemoData
              ? [
                  {
                    id: `notif-${nowMs}`,
                    title: {
                      vi: `Đã xác nhận đặt phòng Demo #${authoritativeBooking.reference}`,
                      en: `Demo booking confirmed #${authoritativeBooking.reference}`,
                      zh: `演示预订已确认 #${authoritativeBooking.reference}`,
                      ja: `デモ予約確定 #${authoritativeBooking.reference}`,
                    },
                    body: authoritativeBooking.propertyName,
                    createdAt: nowIso,
                    read: false,
                    link: `/bookings/${authoritativeBooking.id}`,
                  },
                  ...s.notifications,
                ]
              : s.notifications,
          };
        });

        return { ok: true, booking: authoritativeBooking, availability: avail };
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
          attributionRecords: reverseAttributionForBooking(
            s.attributionRecords,
            bookingId,
            target.paymentStatus === 'PAID' || target.paymentStatus === 'DEPOSIT_PAID' ? 'REFUNDED' : 'CANCELLED'
          ),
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
        set((s) => {
          const already = s.likedReelIds.includes(reelId);
          const nextIds = already ? s.likedReelIds.filter((id) => id !== reelId) : [...s.likedReelIds, reelId];
          const reel = [...s.customReels, ...DEMO_REELS].find((r) => r.id === reelId);
          const nextEvents = !already && reel
            ? [{ id: `ev-${Date.now()}-like`, reelId, creatorId: reel.creatorId, sessionId: s.analyticsSessionId, type: 'like' as const, createdAt: new Date().toISOString(), isLocalDemoEvent: true as const }, ...s.reelAnalyticsEvents].slice(0, 500)
            : s.reelAnalyticsEvents;
          return { likedReelIds: nextIds, reelAnalyticsEvents: nextEvents };
        }),
      toggleSaveReel: (reelId) =>
        set((s) => {
          const already = s.savedReelIds.includes(reelId);
          const nextIds = already ? s.savedReelIds.filter((id) => id !== reelId) : [...s.savedReelIds, reelId];
          const reel = [...s.customReels, ...DEMO_REELS].find((r) => r.id === reelId);
          const nextEvents = !already && reel
            ? [{ id: `ev-${Date.now()}-save`, reelId, creatorId: reel.creatorId, sessionId: s.analyticsSessionId, type: 'save' as const, createdAt: new Date().toISOString(), isLocalDemoEvent: true as const }, ...s.reelAnalyticsEvents].slice(0, 500)
            : s.reelAnalyticsEvents;
          return { savedReelIds: nextIds, reelAnalyticsEvents: nextEvents };
        }),
      toggleFollowCreator: (creatorId) =>
        set((s) => ({
          followedCreatorIds: s.followedCreatorIds.includes(creatorId)
            ? s.followedCreatorIds.filter((id) => id !== creatorId)
            : [...s.followedCreatorIds, creatorId],
        })),
      addReelComment: (reelId, author, text) =>
        set((s) => {
          const clean = text.trim();
          if (!clean) return {};
          const reel = [...s.customReels, ...DEMO_REELS].find((r) => r.id === reelId);
          return {
            reelComments: {
              ...s.reelComments,
              [reelId]: [
                ...(s.reelComments[reelId] ?? []),
                {
                  id: `rc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  author,
                  authorId: s.user.id,
                  text: clean,
                  createdAt: new Date().toISOString(),
                  isOwn: true,
                  replies: [],
                },
              ],
            },
            reelAnalyticsEvents: reel
              ? [{ id: `ev-${Date.now()}-cmt`, reelId, creatorId: reel.creatorId, sessionId: s.analyticsSessionId, type: 'comment' as const, createdAt: new Date().toISOString(), isLocalDemoEvent: true as const }, ...s.reelAnalyticsEvents].slice(0, 500)
              : s.reelAnalyticsEvents,
          };
        }),
      addReelCommentReply: (reelId, commentId, author, text) =>
        set((s) => {
          const clean = text.trim();
          if (!clean) return {};
          const current = s.reelComments[reelId] ?? [];
          const reply = {
            id: `rr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            author,
            authorId: s.user.id,
            text: clean,
            createdAt: new Date().toISOString(),
            isOwn: true,
          };
          const found = current.some((c) => c.id === commentId);
          const nextComments = found
            ? current.map((c) => (c.id === commentId ? { ...c, replies: [...(c.replies ?? []), reply] } : c))
            : [...current, { id: commentId, author: 'Seed', text: '', createdAt: '', isOwn: false, replies: [reply] }];
          return { reelComments: { ...s.reelComments, [reelId]: nextComments } };
        }),
      deleteOwnReelComment: (reelId, commentId) =>
        set((s) => ({
          reelComments: {
            ...s.reelComments,
            [reelId]: (s.reelComments[reelId] ?? []).filter((c) => !(c.id === commentId && c.isOwn)),
          },
        })),
      deleteOwnReelReply: (reelId, commentId, replyId) =>
        set((s) => ({
          reelComments: {
            ...s.reelComments,
            [reelId]: (s.reelComments[reelId] ?? []).map((c) =>
              c.id === commentId
                ? { ...c, replies: (c.replies ?? []).filter((r) => !(r.id === replyId && r.isOwn)) }
                : c
            ),
          },
        })),
      toggleHideReel: (reelId) =>
        set((s) => ({
          hiddenReelIds: s.hiddenReelIds.includes(reelId)
            ? s.hiddenReelIds.filter((id) => id !== reelId)
            : [...s.hiddenReelIds, reelId],
        })),
      markReelNotInterested: (reelId) =>
        set((s) => ({
          notInterestedReelIds: s.notInterestedReelIds.includes(reelId)
            ? s.notInterestedReelIds
            : [...s.notInterestedReelIds, reelId],
        })),
      toggleHideCreator: (creatorId) =>
        set((s) => ({
          hiddenCreatorIds: s.hiddenCreatorIds.includes(creatorId)
            ? s.hiddenCreatorIds.filter((id) => id !== creatorId)
            : [...s.hiddenCreatorIds, creatorId],
        })),
      recordReelWatch: (reelId, category, completed = false, watchDurationSec = 0) =>
        set((s) => {
          const reel = [...s.customReels, ...DEMO_REELS].find((r) => r.id === reelId);
          return {
            watchedReelHistory: [
              { reelId, category, completed, at: new Date().toISOString() },
              ...s.watchedReelHistory.filter((w) => !(w.reelId === reelId && !completed)),
            ].slice(0, 60),
            reelAnalyticsEvents: reel
              ? [
                  {
                    id: `ev-${Date.now()}-${completed ? 'cmp' : 'vw'}`,
                    reelId,
                    creatorId: reel.creatorId,
                    sessionId: s.analyticsSessionId,
                    type: (completed ? 'complete' : 'view') as ReelAnalyticsEventType,
                    watchDurationSec,
                    createdAt: new Date().toISOString(),
                    isLocalDemoEvent: true as const,
                  },
                  ...s.reelAnalyticsEvents,
                ].slice(0, 500)
              : s.reelAnalyticsEvents,
          };
        }),
      setReelPersonalizationEnabled: (enabled) => set({ reelPersonalizationEnabled: enabled }),
      resetRecommendationHistory: () =>
        set({
          watchedReelHistory: [],
          notInterestedReelIds: [],
          hiddenReelIds: [],
          hiddenCreatorIds: [],
          reelPersonalizationEnabled: true,
        }),
      reportReel: (reelId, reason, note) => {
        const report: ReelReport = {
          id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          reelId,
          reporterId: get().user.id,
          reason,
          note: note.trim(),
          createdAt: new Date().toISOString(),
          status: 'OPEN',
        };
        set((s) => ({ reelReports: [report, ...s.reelReports] }));
        return report;
      },
      addCustomReel: (reel) =>
        set((s) => ({
          customReels: [reel, ...s.customReels.filter((r) => r.id !== reel.id)],
          moderationEvents: [
            {
              id: `mod-${Date.now()}`,
              reelId: reel.id,
              fromStatus: 'DRAFT',
              toStatus: reel.moderationStatus,
              actorName: s.user.name,
              actorRole: s.user.role,
              note: 'creator_submitted_demo',
              createdAt: new Date().toISOString(),
            },
            ...s.moderationEvents,
          ],
        })),
      deleteCustomReel: (reelId) =>
        set((s) => ({
          customReels: s.customReels.filter((r) => r.id !== reelId),
        })),
      transitionReelModeration: (reelId, toStatus, note) => {
        const s = get();
        const role = s.user.role;
        const allowedRoles: UserRole[] = ['moderator', 'admin', 'super_admin'];
        if (!allowedRoles.includes(role) && toStatus !== 'PENDING_REVIEW' && toStatus !== 'DRAFT') {
          return false;
        }
        const custom = s.customReels.find((r) => r.id === reelId);
        const seed = DEMO_REELS.find((r) => r.id === reelId);
        const fromStatus: ModerationStatus = custom?.moderationStatus ?? s.moderationOverrides[reelId] ?? seed?.moderationStatus ?? 'DRAFT';
        const evt: ModerationEvent = {
          id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          reelId,
          fromStatus,
          toStatus,
          actorName: s.user.name,
          actorRole: role,
          note: note.trim() || `status_changed_to_${toStatus.toLowerCase()}`,
          createdAt: new Date().toISOString(),
        };
        set((prev) => ({
          customReels: prev.customReels.map((r) =>
            r.id === reelId ? { ...r, moderationStatus: toStatus, updatedAt: evt.createdAt } : r
          ),
          moderationOverrides: { ...prev.moderationOverrides, [reelId]: toStatus },
          moderationEvents: [evt, ...prev.moderationEvents],
          reelReports:
            toStatus === 'HIDDEN' || toStatus === 'REJECTED'
              ? prev.reelReports.map((rep) => (rep.reelId === reelId ? { ...rep, status: 'ACTIONED' } : rep))
              : prev.reelReports,
        }));
        return true;
      },
      trackReelAttributionClick: (input) => {
        const { record, duplicate } = createAttributionRecord(get().attributionRecords, {
          reelId: input.reelId,
          reelSlug: input.reelSlug,
          creatorId: input.creatorId,
          propertyId: input.propertyId,
          status: 'TRACKED',
        });
        if (!duplicate) {
          set((s) => ({ attributionRecords: [record, ...s.attributionRecords] }));
        }
        return record;
      },
      markBookingCompletedForAttribution: (bookingId) =>
        set((s) => ({
          bookings: s.bookings.map((b) =>
            b.id === bookingId && b.bookingStatus === 'CONFIRMED'
              ? { ...b, bookingStatus: 'COMPLETED' }
              : b
          ),
          attributionRecords: s.attributionRecords.map((r) =>
            r.bookingId === bookingId && r.status === 'CONFIRMED'
              ? transitionAttributionStatus(r, 'COMPLETED', 'demo_stay_completed')
              : r
          ),
        })),
      recordReelAnalyticsEvent: (input) =>
        set((s) => ({
          reelAnalyticsEvents: [
            {
              id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              reelId: input.reelId,
              creatorId: input.creatorId,
              sessionId: s.analyticsSessionId,
              type: input.type,
              watchDurationSec: input.watchDurationSec,
              bookingValueVnd: input.bookingValueVnd,
              createdAt: new Date().toISOString(),
              isLocalDemoEvent: true as const,
            },
            ...s.reelAnalyticsEvents,
          ].slice(0, 500),
        })),
      setLastActiveReelSlug: (lastActiveReelSlug) => set({ lastActiveReelSlug }),
      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),
      addPartnerApplication: (app) =>
        set((s) => ({
          partnerApplications: [app, ...s.partnerApplications],
        })),
      switchDemoRole: (role) => {
        if (!APP_CONFIG.allowDemoData) return;
        set((s) => ({ user: { ...s.user, role, isSignedIn: role !== 'guest' } }));
      },
      toggleSignIn: (isSignedIn) => {
        if (!APP_CONFIG.allowDemoData) return;
        set((s) => ({
          user: { ...s.user, isSignedIn, role: isSignedIn ? (s.user.role === 'guest' ? 'traveller' : s.user.role) : 'guest' },
        }));
      },
      setAuthenticatedUser: (profile) =>
        set({
          user: {
            id: profile.id,
            name: profile.name,
            email: profile.email,
            role: profile.role,
            travelInterests: [],
            rewardsPoints: typeof profile.rewardsPoints === 'number' ? profile.rewardsPoints : 0,
            joinedYear: new Date().getFullYear(),
            isSignedIn: true,
          },
          authHydrated: true,
        }),
      setAuthHydrated: (authHydrated) => set({ authHydrated }),
      clearAuthenticatedUser: () =>
        set({
          user: GUEST_USER,
          authHydrated: true,
          bookings: [],
          holds: [],
          checkoutDraft: null,
        }),
      showToast: (toastMessage) => {
        set({ toastMessage });
        if (toastMessage) {
          setTimeout(() => {
            if (get().toastMessage === toastMessage) set({ toastMessage: null });
          }, 2800);
        }
      },
      resetAllDemoData: () => {
        if (!APP_CONFIG.allowDemoData) return;
        const freshDates = getDefaultStayDates();
        set({
          search: { ...DEFAULT_SEARCH, checkIn: freshDates.checkIn, checkOut: freshDates.checkOut },
          inventoryMap: buildInitialInventoryMap(PROPERTIES),
          holds: [],
          inventoryAdjustments: [],
          wishlistIds: INITIAL_WISHLIST_IDS,
          wishlistCollections: makeDefaultWishlistCollections(INITIAL_WISHLIST_IDS),
          savedCollectionIds: [],
          travelDNA: null,
          compareIds: [],
          recentlyViewedIds: [],
          bookings: [],
          itineraries: [INITIAL_ITINERARY],
          naviMessages: [],
          likedReelIds: [],
          savedReelIds: [],
          followedCreatorIds: [],
          reelComments: {},
          hiddenReelIds: [],
          notInterestedReelIds: [],
          hiddenCreatorIds: [],
          watchedReelHistory: [],
          reelPersonalizationEnabled: true,
          reelReports: [],
          customReels: [],
          moderationOverrides: {},
          moderationEvents: [],
          attributionRecords: [],
          reelAnalyticsEvents: [],
          lastActiveReelSlug: null,
          notifications: INITIAL_NOTIFICATIONS,
          partnerApplications: [],
          user: INITIAL_USER,
          checkoutDraft: null,
        });
      },
    }),
    {
      name: PERSIST_KEY,
      version: 5,
      storage: createJSONStorage(() => safeStorage),
      migrate: (persistedState: unknown) => {
        const ps = (persistedState ?? {}) as Partial<NTripStoreState>;
        const existingWishlistIds = Array.isArray(ps.wishlistIds) ? ps.wishlistIds : INITIAL_WISHLIST_IDS;
        const existingCollections = Array.isArray(ps.wishlistCollections) && ps.wishlistCollections.length > 0
          ? ps.wishlistCollections
          : makeDefaultWishlistCollections(existingWishlistIds);
        return {
          ...ps,
          search: { ...DEFAULT_SEARCH, ...(ps.search ?? {}) },
          holds: Array.isArray(ps.holds) ? pruneExpiredHolds(ps.holds) : [],
          inventoryAdjustments: Array.isArray(ps.inventoryAdjustments) ? ps.inventoryAdjustments : [],
          wishlistIds: existingWishlistIds,
          wishlistCollections: existingCollections,
          savedCollectionIds: Array.isArray(ps.savedCollectionIds) ? ps.savedCollectionIds : [],
          travelDNA: ps.travelDNA ?? null,
          hiddenReelIds: Array.isArray(ps.hiddenReelIds) ? ps.hiddenReelIds : [],
          notInterestedReelIds: Array.isArray(ps.notInterestedReelIds) ? ps.notInterestedReelIds : [],
          hiddenCreatorIds: Array.isArray(ps.hiddenCreatorIds) ? ps.hiddenCreatorIds : [],
          watchedReelHistory: Array.isArray(ps.watchedReelHistory) ? ps.watchedReelHistory : [],
          reelPersonalizationEnabled: typeof ps.reelPersonalizationEnabled === 'boolean' ? ps.reelPersonalizationEnabled : true,
          reelReports: Array.isArray(ps.reelReports) ? ps.reelReports : [],
          customReels: Array.isArray(ps.customReels) ? ps.customReels : [],
          moderationOverrides: ps.moderationOverrides && typeof ps.moderationOverrides === 'object' ? ps.moderationOverrides : {},
          moderationEvents: Array.isArray(ps.moderationEvents) ? ps.moderationEvents : [],
          attributionRecords: Array.isArray(ps.attributionRecords) ? ps.attributionRecords : [],
          reelAnalyticsEvents: Array.isArray(ps.reelAnalyticsEvents) ? ps.reelAnalyticsEvents : [],
          lastActiveReelSlug: ps.lastActiveReelSlug ?? null,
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
      partialize: (state) =>
        APP_CONFIG.allowDemoData
          ? {
              locale: state.locale,
              currency: state.currency,
              search: state.search,
              holds: state.holds,
              inventoryAdjustments: state.inventoryAdjustments,
              wishlistIds: state.wishlistIds,
              wishlistCollections: state.wishlistCollections,
              savedCollectionIds: state.savedCollectionIds,
              travelDNA: state.travelDNA,
              compareIds: state.compareIds,
              recentlyViewedIds: state.recentlyViewedIds,
              bookings: state.bookings,
              itineraries: state.itineraries,
              naviMessages: state.naviMessages,
              likedReelIds: state.likedReelIds,
              savedReelIds: state.savedReelIds,
              followedCreatorIds: state.followedCreatorIds,
              reelComments: state.reelComments,
              hiddenReelIds: state.hiddenReelIds,
              notInterestedReelIds: state.notInterestedReelIds,
              hiddenCreatorIds: state.hiddenCreatorIds,
              watchedReelHistory: state.watchedReelHistory,
              reelPersonalizationEnabled: state.reelPersonalizationEnabled,
              reelReports: state.reelReports,
              customReels: state.customReels,
              moderationOverrides: state.moderationOverrides,
              moderationEvents: state.moderationEvents,
              attributionRecords: state.attributionRecords,
              reelAnalyticsEvents: state.reelAnalyticsEvents,
              lastActiveReelSlug: state.lastActiveReelSlug,
              notifications: state.notifications,
              partnerApplications: state.partnerApplications,
              user: state.user,
              checkoutDraft: state.checkoutDraft,
            }
          : {
              // Production/live mode: NEVER persist user role or synthetic demo state in localStorage
              locale: state.locale,
              currency: state.currency,
              search: state.search,
              compareIds: state.compareIds,
              recentlyViewedIds: state.recentlyViewedIds,
              reelPersonalizationEnabled: state.reelPersonalizationEnabled,
            },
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
