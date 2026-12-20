import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  CurrencyCode,
  DemoBooking,
  DemoUserProfile,
  Locale,
  NaviMessage,
  NotificationItem,
  PartnerApplication,
  SearchState,
  TripItinerary,
  UserRole,
} from '@/types';
import { getDefaultStayDates } from '@/utils/date';
import { PROPERTIES } from '@/data/propertiesSeed';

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
  minPriceVnd: 0,
  maxPriceVnd: 0,
  minRating: 0,
  minBedrooms: 0,
  maxDistanceKm: 0,
  hasVideoOnly: false,
  freeCancellationOnly: false,
  instantBookingOnly: false,
  sortBy: 'recommended',
  viewMode: 'grid',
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
      vi: 'Chào mừng đến NTrip Demo',
      en: 'Welcome to NTrip Demo',
      zh: '欢迎体验 NTrip 演示版',
      ja: 'NTrip デモ版へようこそ',
    },
    body: {
      vi: 'Thử mã NTRIP10 khi đặt phòng mô phỏng để giảm 10%.',
      en: 'Try code NTRIP10 during demo checkout for 10% off.',
      zh: '模拟结算时输入 NTRIP10 可享 9 折优惠。',
      ja: 'デモ予約時に NTRIP10 を入力すると10%割引になります。',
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

export interface CheckoutDraft {
  propertyId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
}

interface NTripStoreState {
  locale: Locale;
  currency: CurrencyCode;
  search: SearchState;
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
  toggleWishlist: (propertyId: string) => void;
  toggleCompare: (propertyId: string) => void;
  clearCompare: () => void;
  markViewed: (propertyId: string) => void;
  setCheckoutDraft: (draft: CheckoutDraft | null) => void;
  addBooking: (booking: DemoBooking) => void;
  cancelBooking: (bookingId: string) => void;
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

export const useNTripStore = create<NTripStoreState>()(
  persist(
    (set, get) => ({
      locale: 'vi',
      currency: 'VND',
      search: DEFAULT_SEARCH,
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
      updateSearch: (patch) => set((s) => ({ search: { ...s.search, ...patch } })),
      resetSearchFilters: () =>
        set((s) => ({
          search: {
            ...DEFAULT_SEARCH,
            destination: s.search.destination,
            checkIn: s.search.checkIn,
            checkOut: s.search.checkOut,
            adults: s.search.adults,
            children: s.search.children,
            rooms: s.search.rooms,
            viewMode: s.search.viewMode,
          },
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
      addBooking: (booking) =>
        set((s) => ({
          bookings: [booking, ...s.bookings],
          user: { ...s.user, rewardsPoints: s.user.rewardsPoints + 150 },
          notifications: [
            {
              id: `notif-${Date.now()}`,
              title: {
                vi: `Đã xác nhận đặt phòng Demo #${booking.reference}`,
                en: `Demo booking confirmed #${booking.reference}`,
                zh: `演示预订已确认 #${booking.reference}`,
                ja: `デモ予約確定 #${booking.reference}`,
              },
              body: booking.propertyName,
              createdAt: new Date().toISOString(),
              read: false,
              link: `/bookings/${booking.id}`,
            },
            ...s.notifications,
          ],
        })),
      cancelBooking: (bookingId) =>
        set((s) => ({
          bookings: s.bookings.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  bookingStatus: 'CANCELLED',
                  paymentStatus: b.paymentStatus === 'PAID' || b.paymentStatus === 'DEPOSIT_PAID' ? 'REFUNDED' : 'UNPAID',
                }
              : b
          ),
        })),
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
      name: 'ntrip-demo-store-v1',
      partialize: (state) => ({
        locale: state.locale,
        currency: state.currency,
        search: state.search,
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
