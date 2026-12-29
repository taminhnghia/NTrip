import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { APP_CONFIG } from '@/config/appConfig';

export type SupportTicketCategory =
  | 'booking'
  | 'payment_dispute'
  | 'refund_inquiry'
  | 'provider_complaint'
  | 'account'
  | 'general';

export type SupportTicketPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type SupportTicketStatus = 'OPEN' | 'IN_REVIEW' | 'WAITING_CUSTOMER' | 'RESOLVED' | 'CLOSED';

export interface SupportTicketRecord {
  id: string;
  ticketNumber: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  bookingRef?: string;
  subject: string;
  description: string;
  resolutionNote?: string;
  createdAtIso: string;
  updatedAtIso: string;
  messages: Array<{ id: string; sender: 'customer' | 'staff'; body: string; createdAtIso: string }>;
}

export interface SatisfactionSurveyRecord {
  id: string;
  csatScore: 1 | 2 | 3 | 4 | 5;
  feedback: string;
  ticketNumber?: string;
  createdAtIso: string;
}

export interface TravelCompanionRecord {
  id: string;
  fullName: string;
  relationship: 'family' | 'spouse' | 'friend' | 'colleague' | 'child' | 'other';
  nationality: string;
  dietaryNotes: string;
}

export interface AffiliateSettlementRequest {
  id: string;
  amountVnd: number;
  status: 'REQUESTED' | 'UNDER_REVIEW' | 'APPROVED_MANUAL_PAYOUT' | 'REJECTED';
  requestedAtIso: string;
  note: string;
}

export interface GiftCardRecord {
  code: string;
  title: string;
  initialValueVnd: number;
  remainingValueVnd: number;
  expiresAtIso: string;
  status: 'ACTIVE' | 'DEPLETED' | 'EXPIRED';
}

export interface MarketingPreferencesState {
  emailBooking: boolean;
  emailPayment: boolean;
  emailReminders: boolean;
  emailPromotions: boolean;
  emailLoyalty: boolean;
  unsubscribedAll: boolean;
}

export interface PersonalTravelPreferences {
  pace: 'relaxed' | 'balanced' | 'packed';
  budgetBand: 'budget' | 'mid' | 'luxury';
  preferredStyle: 'beach' | 'mountain' | 'city' | 'culture' | 'food';
  familyFriendly: boolean;
}

interface NTripV6State {
  isDemo: boolean;
  tickets: SupportTicketRecord[];
  surveys: SatisfactionSurveyRecord[];
  companions: TravelCompanionRecord[];
  savedDestinations: string[];
  favoriteServices: string[];
  giftCards: GiftCardRecord[];
  settlementRequests: AffiliateSettlementRequest[];
  marketingPrefs: MarketingPreferencesState;
  travelPrefs: PersonalTravelPreferences;
  deletionRequestedAtIso: string | null;

  createTicket: (input: {
    category: SupportTicketCategory;
    priority: SupportTicketPriority;
    bookingRef?: string;
    subject: string;
    description: string;
  }) => SupportTicketRecord;
  addTicketMessage: (ticketId: string, sender: 'customer' | 'staff', body: string) => void;
  resolveTicket: (ticketId: string, resolutionNote: string, nextStatus: SupportTicketStatus) => void;
  submitSurvey: (input: { csatScore: 1 | 2 | 3 | 4 | 5; feedback: string; ticketNumber?: string }) => void;

  addCompanion: (input: Omit<TravelCompanionRecord, 'id'>) => void;
  removeCompanion: (id: string) => void;
  toggleSavedDestination: (slug: string) => void;
  toggleFavoriteService: (serviceId: string) => void;
  updateMarketingPrefs: (patch: Partial<MarketingPreferencesState>) => void;
  updateTravelPrefs: (patch: Partial<PersonalTravelPreferences>) => void;
  requestSettlement: (amountVnd: number, note: string) => AffiliateSettlementRequest;
  reviewSettlement: (id: string, status: AffiliateSettlementRequest['status']) => void;
  recordDeletionRequest: () => void;
  clearDeletionRequest: () => void;
  resetV6: () => void;
}

const DEFAULT_GIFT_CARDS: GiftCardRecord[] = [
  {
    code: 'NTRIP-GIFT-500K',
    title: 'NTrip Travel Gift Card (Demo)',
    initialValueVnd: 500_000,
    remainingValueVnd: 500_000,
    expiresAtIso: '2027-12-31',
    status: 'ACTIVE',
  },
  {
    code: 'NTRIP-GIFT-1M',
    title: 'NTrip Weekend Escape Card (Demo)',
    initialValueVnd: 1_000_000,
    remainingValueVnd: 650_000,
    expiresAtIso: '2027-06-30',
    status: 'ACTIVE',
  },
];

const INITIAL_DATA = {
  isDemo: APP_CONFIG.allowDemoData,
  tickets: [] as SupportTicketRecord[],
  surveys: [] as SatisfactionSurveyRecord[],
  companions: [] as TravelCompanionRecord[],
  savedDestinations: APP_CONFIG.allowDemoData ? (['da-lat', 'da-nang'] as string[]) : ([] as string[]),
  favoriteServices: [] as string[],
  giftCards: APP_CONFIG.allowDemoData ? DEFAULT_GIFT_CARDS : ([] as GiftCardRecord[]),
  settlementRequests: [] as AffiliateSettlementRequest[],
  marketingPrefs: {
    emailBooking: true,
    emailPayment: true,
    emailReminders: true,
    emailPromotions: false,
    emailLoyalty: true,
    unsubscribedAll: false,
  },
  travelPrefs: {
    pace: 'balanced' as const,
    budgetBand: 'mid' as const,
    preferredStyle: 'mountain' as const,
    familyFriendly: false,
  },
  deletionRequestedAtIso: null as string | null,
};

export const useNTripV6Store = create<NTripV6State>()(
  persist(
    (set) => ({
      ...INITIAL_DATA,

      createTicket: (input) => {
        const now = new Date().toISOString();
        const ticket: SupportTicketRecord = {
          id: `tkt-${Date.now()}`,
          ticketNumber: `NTR-SUP-${String(Date.now()).slice(-6)}`,
          category: input.category,
          priority: input.priority,
          status: 'OPEN',
          bookingRef: input.bookingRef?.trim() || undefined,
          subject: input.subject.trim(),
          description: input.description.trim(),
          createdAtIso: now,
          updatedAtIso: now,
          messages: [{ id: `msg-${Date.now()}`, sender: 'customer', body: input.description.trim(), createdAtIso: now }],
        };
        set((s) => ({ tickets: [ticket, ...s.tickets] }));
        return ticket;
      },

      addTicketMessage: (ticketId, sender, body) =>
        set((s) => ({
          tickets: s.tickets.map((t) =>
            t.id !== ticketId
              ? t
              : {
                  ...t,
                  updatedAtIso: new Date().toISOString(),
                  messages: [
                    ...t.messages,
                    { id: `msg-${Date.now()}`, sender, body: body.trim(), createdAtIso: new Date().toISOString() },
                  ],
                }
          ),
        })),

      resolveTicket: (ticketId, resolutionNote, nextStatus) =>
        set((s) => ({
          tickets: s.tickets.map((t) =>
            t.id !== ticketId
              ? t
              : {
                  ...t,
                  status: nextStatus,
                  resolutionNote: resolutionNote.trim(),
                  updatedAtIso: new Date().toISOString(),
                }
          ),
        })),

      submitSurvey: (input) =>
        set((s) => ({
          surveys: [
            {
              id: `srv-${Date.now()}`,
              csatScore: input.csatScore,
              feedback: input.feedback.trim(),
              ticketNumber: input.ticketNumber,
              createdAtIso: new Date().toISOString(),
            },
            ...s.surveys,
          ],
        })),

      addCompanion: (input) =>
        set((s) => ({
          companions: [{ id: `cmp-${Date.now()}`, ...input }, ...s.companions],
        })),

      removeCompanion: (id) =>
        set((s) => ({ companions: s.companions.filter((c) => c.id !== id) })),

      toggleSavedDestination: (slug) =>
        set((s) => ({
          savedDestinations: s.savedDestinations.includes(slug)
            ? s.savedDestinations.filter((d) => d !== slug)
            : [...s.savedDestinations, slug],
        })),

      toggleFavoriteService: (serviceId) =>
        set((s) => ({
          favoriteServices: s.favoriteServices.includes(serviceId)
            ? s.favoriteServices.filter((d) => d !== serviceId)
            : [...s.favoriteServices, serviceId],
        })),

      updateMarketingPrefs: (patch) =>
        set((s) => ({ marketingPrefs: { ...s.marketingPrefs, ...patch } })),

      updateTravelPrefs: (patch) =>
        set((s) => ({ travelPrefs: { ...s.travelPrefs, ...patch } })),

      requestSettlement: (amountVnd, note) => {
        const req: AffiliateSettlementRequest = {
          id: `stl-${Date.now()}`,
          amountVnd: Math.max(0, Math.round(amountVnd)),
          status: 'REQUESTED',
          requestedAtIso: new Date().toISOString(),
          note: note.trim(),
        };
        set((s) => ({ settlementRequests: [req, ...s.settlementRequests] }));
        return req;
      },

      reviewSettlement: (id, status) =>
        set((s) => ({
          settlementRequests: s.settlementRequests.map((r) => (r.id === id ? { ...r, status } : r)),
        })),

      recordDeletionRequest: () => set({ deletionRequestedAtIso: new Date().toISOString() }),
      clearDeletionRequest: () => set({ deletionRequestedAtIso: null }),

      resetV6: () => {
        if (!APP_CONFIG.allowDemoData) return;
        set(INITIAL_DATA);
      },
    }),
    {
      name: 'ntrip-v6-commercial-demo',
    }
  )
);
