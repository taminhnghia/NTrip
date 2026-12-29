/**
 * NTrip V2 Unified Domain Store (Phase 04D, 04E, 04F, 05, 06)
 * Keeps existing stores (useNTripStore, useFlexibleStayStore, useMarketplaceStore) intact.
 * Persists cleanly in localStorage with schema versioning and zero auto-reset.
 */

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/safeStorage';
import { APP_CONFIG } from '@/config/appConfig';
import { canTransitionHandover } from '@/services/mobilityEngine';
import {
  buildReferralUrl,
  calculateChildCommission,
  computeRewardSummary,
  DEMO_ATTRIBUTION_WINDOW_DAYS,
  reverseCommissionProportional,
} from '@/services/affiliateRewardsEngine';
import { makeV2Event, type NTripV2EventEnvelope, type NTripV2EventType } from '@/services/ntripProEventBus';
import type {
  AffiliateParticipantType,
  AffiliateProfile,
  AttributionClickRecord,
  CommissionRecord,
  FoodOrderRecord,
  GroupTripExpense,
  GroupTripRecord,
  GroupTripVoteItem,
  NotificationCategory,
  NotificationPreferences,
  PointsLedgerEntry,
  ReferralLinkRecord,
  SpaAppointmentRecord,
  TableReservationRecord,
  TransferReservationRecord,
  V2NotificationItem,
  VehicleHandoverRecord,
  VehicleHandoverStatus,
  VehicleInspectionRecord,
  WorkshopEnrollmentRecord,
} from '@/types/v2';

const DEFAULT_NOTIF_PREFS: NotificationPreferences = {
  booking: true,
  payment: true,
  refund: true,
  reminder: true,
  promo: true,
  loyalty: true,
  affiliate: true,
  emailAdapterEnabled: false,
  pushAdapterEnabled: false,
  smsAdapterEnabled: false,
  zaloAdapterEnabled: false,
};

const SEED_NOTIFICATIONS: V2NotificationItem[] = [
  {
    id: 'v2n-welcome',
    category: 'promo',
    title: 'Chào mừng đến với NTrip (Phiên bản trải nghiệm)',
    body: 'Khám phá lưu trú linh hoạt, thuê xe, cà phê đặc sản, spa, workshop và ví điểm thưởng — hoàn toàn trên dữ liệu mô phỏng.',
    deepLink: '/local',
    read: false,
    createdAt: new Date().toISOString(),
    isDemo: true,
  },
];

export interface NTripV2StoreState {
  // 04D Mobility
  vehicleHandovers: VehicleHandoverRecord[];
  transferReservations: TransferReservationRecord[];
  // 04E Local Services
  foodOrders: FoodOrderRecord[];
  tableReservations: TableReservationRecord[];
  spaAppointments: SpaAppointmentRecord[];
  workshopEnrollments: WorkshopEnrollmentRecord[];
  // 04F Group Travel
  groupTrips: GroupTripRecord[];
  // 05 Events & Notifications
  eventLog: NTripV2EventEnvelope[];
  v2Notifications: V2NotificationItem[];
  notificationPrefs: NotificationPreferences;
  // 06 Affiliate, Rewards & Vouchers
  affiliateProfile: AffiliateProfile | null;
  referralLinks: ReferralLinkRecord[];
  attributionClicks: AttributionClickRecord[];
  commissions: CommissionRecord[];
  pointsLedger: PointsLedgerEntry[];
  redeemedVoucherCodes: string[];
  // Global Search
  searchHistory: string[];

  // Actions — 04D
  createVehicleHandover: (rec: Omit<VehicleHandoverRecord, 'id' | 'updatedAt' | 'isDemoRecord'>) => VehicleHandoverRecord;
  advanceHandoverStatus: (handoverId: string, nextStatus: VehicleHandoverStatus) => boolean;
  addVehicleInspection: (handoverId: string, insp: Omit<VehicleInspectionRecord, 'id' | 'isDemoSynthetic'>) => boolean;
  createTransferReservation: (rec: Omit<TransferReservationRecord, 'id' | 'reference' | 'createdAt' | 'isDemoEstimate'>) => TransferReservationRecord;
  cancelTransferReservation: (id: string) => boolean;

  // Actions — 04E
  createFoodOrder: (rec: Omit<FoodOrderRecord, 'id' | 'reference' | 'createdAt' | 'isDemo'>) => FoodOrderRecord;
  createTableReservation: (rec: Omit<TableReservationRecord, 'id' | 'reference' | 'createdAt' | 'isDemo'>) => TableReservationRecord;
  cancelTableReservation: (id: string) => void;
  createSpaAppointment: (rec: Omit<SpaAppointmentRecord, 'id' | 'reference' | 'createdAt' | 'isDemo'>) => SpaAppointmentRecord;
  cancelSpaAppointment: (id: string) => void;
  createWorkshopEnrollment: (rec: Omit<WorkshopEnrollmentRecord, 'id' | 'reference' | 'createdAt' | 'isDemo'>) => WorkshopEnrollmentRecord;

  // Actions — 04F
  createGroupTrip: (input: { title: string; destinationSlug: string; startDate: string; endDate: string; ownerName: string }) => GroupTripRecord;
  addGroupMember: (tripId: string, name: string, role: GroupTripRecord['members'][number]['role']) => void;
  addGroupVoteItem: (tripId: string, item: Omit<GroupTripVoteItem, 'id' | 'votes'>) => void;
  toggleGroupVote: (tripId: string, itemId: string, memberId: string) => void;
  addGroupExpense: (tripId: string, expense: Omit<GroupTripExpense, 'id' | 'createdAt'>) => void;

  // Actions — 05
  emitEvent: (eventType: NTripV2EventType, aggregateId: string, idempotencyKey: string, payload?: Record<string, unknown>) => boolean;
  pushNotification: (category: NotificationCategory, title: string, body: string, deepLink?: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;

  // Actions — 06
  registerAffiliate: (input: { displayName: string; participantType: AffiliateParticipantType; channels: string[] }) => AffiliateProfile;
  approveAffiliateDemo: () => void;
  createReferralLink: (input: { destinationPath: string; campaignId: string; source: string; medium?: string }) => ReferralLinkRecord | null;
  recordAttributionClick: (input: { referralCode: string; destinationPath: string; campaignId?: string; source?: string }) => void;
  createCommissionForOrder: (input: {
    orderId: string;
    childReservationId: string;
    category: string;
    netEligibleBaseVnd: number;
    affiliateCode?: string;
    isCompleted?: boolean;
  }) => CommissionRecord | null;
  reverseCommissionForChild: (childReservationId: string, refundedBaseVnd: number) => void;
  earnPoints: (input: { idempotencyKey: string; points: number; description: string; referenceId?: string; kind?: PointsLedgerEntry['kind'] }) => boolean;
  redeemPoints: (points: number, description: string, idempotencyKey: string) => boolean;
  markVoucherRedeemed: (code: string) => void;

  // Actions — Search
  addSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;

  // Reset
  resetV2: () => void;
}

function makeRef(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${out}`;
}

export const useNTripV2Store = create<NTripV2StoreState>()(
  persist(
    (set, get) => ({
      vehicleHandovers: [],
      transferReservations: [],
      foodOrders: [],
      tableReservations: [],
      spaAppointments: [],
      workshopEnrollments: [],
      groupTrips: [],
      eventLog: [],
      v2Notifications: APP_CONFIG.allowDemoData ? SEED_NOTIFICATIONS : [],
      notificationPrefs: DEFAULT_NOTIF_PREFS,
      affiliateProfile: null,
      referralLinks: [],
      attributionClicks: [],
      commissions: [],
      pointsLedger: APP_CONFIG.allowDemoData
        ? [
            {
              id: 'pts-welcome',
              idempotencyKey: 'welcome-bonus-v2',
              kind: 'BONUS',
              points: 500,
              description: 'NTrip V2 Demo welcome bonus points',
              createdAt: new Date().toISOString(),
            },
          ]
        : [],
      redeemedVoucherCodes: [],
      searchHistory: [],

      createVehicleHandover: (rec) => {
        const created: VehicleHandoverRecord = {
          ...rec,
          id: `ho-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          updatedAt: new Date().toISOString(),
          isDemoRecord: true,
        };
        set((s) => ({ vehicleHandovers: [created, ...s.vehicleHandovers] }));
        get().emitEvent('BOOKING_CONFIRMED', created.id, `evt-ho-${created.id}`, { vehicleId: created.vehicleId });
        return created;
      },

      advanceHandoverStatus: (handoverId, nextStatus) => {
        const target = get().vehicleHandovers.find((h) => h.id === handoverId);
        if (!target || !canTransitionHandover(target.status, nextStatus)) return false;
        set((s) => ({
          vehicleHandovers: s.vehicleHandovers.map((h) =>
            h.id === handoverId ? { ...h, status: nextStatus, updatedAt: new Date().toISOString() } : h
          ),
        }));
        return true;
      },

      addVehicleInspection: (handoverId, insp) => {
        const target = get().vehicleHandovers.find((h) => h.id === handoverId);
        if (!target) return false;
        const record: VehicleInspectionRecord = {
          ...insp,
          id: `ins-${Date.now()}`,
          isDemoSynthetic: true,
        };
        set((s) => ({
          vehicleHandovers: s.vehicleHandovers.map((h) =>
            h.id === handoverId ? { ...h, inspections: [...h.inspections, record], updatedAt: new Date().toISOString() } : h
          ),
        }));
        return true;
      },

      createTransferReservation: (rec) => {
        const created: TransferReservationRecord = {
          ...rec,
          id: `trfres-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          reference: makeRef('NTF'),
          createdAt: new Date().toISOString(),
          isDemoEstimate: true,
        };
        set((s) => ({ transferReservations: [created, ...s.transferReservations] }));
        get().pushNotification('booking', `Đặt đưa đón ${created.reference}`, `${created.pickupLocation} → ${created.destination} (Demo)`, `/my-transfers/${created.id}`);
        return created;
      },

      cancelTransferReservation: (id) => {
        const target = get().transferReservations.find((t) => t.id === id);
        if (!target || target.status === 'CANCELLED') return false;
        set((s) => ({
          transferReservations: s.transferReservations.map((t) =>
            t.id === id ? { ...t, status: 'CANCELLED', refundStatus: t.totalPriceVnd > 0 ? 'REQUESTED' : undefined } : t
          ),
        }));
        get().pushNotification('refund', `Hủy chuyến ${target.reference}`, 'Hoàn tiền Demo đang ở trạng thái REQUESTED (chờ xử lý).', `/my-transfers/${id}`);
        return true;
      },

      createFoodOrder: (rec) => {
        const created: FoodOrderRecord = {
          ...rec,
          id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          reference: makeRef('NFD'),
          createdAt: new Date().toISOString(),
          isDemo: true,
        };
        set((s) => ({ foodOrders: [created, ...s.foodOrders] }));
        get().pushNotification('booking', `Đơn món ${created.reference}`, `${created.venueName} — ${created.lines.length} món (Demo)`, '/my-food-orders');
        return created;
      },

      createTableReservation: (rec) => {
        const created: TableReservationRecord = {
          ...rec,
          id: `tblres-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          reference: makeRef('NTB'),
          createdAt: new Date().toISOString(),
          isDemo: true,
        };
        set((s) => ({ tableReservations: [created, ...s.tableReservations] }));
        get().pushNotification('booking', `Đặt bàn ${created.reference}`, `${created.venueName} · ${created.date} ${created.startTime}`, '/my-reservations');
        return created;
      },

      cancelTableReservation: (id) =>
        set((s) => ({
          tableReservations: s.tableReservations.map((r) => (r.id === id ? { ...r, status: 'CANCELLED' } : r)),
        })),

      createSpaAppointment: (rec) => {
        const created: SpaAppointmentRecord = {
          ...rec,
          id: `spa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          reference: makeRef('NSP'),
          createdAt: new Date().toISOString(),
          isDemo: true,
        };
        set((s) => ({ spaAppointments: [created, ...s.spaAppointments] }));
        get().pushNotification('booking', `Lịch Spa ${created.reference}`, `${created.treatmentName} · ${created.date} ${created.startTime}`, '/my-appointments');
        return created;
      },

      cancelSpaAppointment: (id) =>
        set((s) => ({
          spaAppointments: s.spaAppointments.map((a) => (a.id === id ? { ...a, status: 'CANCELLED' } : a)),
        })),

      createWorkshopEnrollment: (rec) => {
        const created: WorkshopEnrollmentRecord = {
          ...rec,
          id: `wse-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          reference: makeRef('NWS'),
          createdAt: new Date().toISOString(),
          isDemo: true,
        };
        set((s) => ({ workshopEnrollments: [created, ...s.workshopEnrollments] }));
        get().pushNotification('booking', `Workshop ${created.reference}`, `${created.workshopTitle} (${created.status})`, '/my-activities');
        return created;
      },

      createGroupTrip: (input) => {
        const ownerId = `mem-owner-${Date.now()}`;
        const created: GroupTripRecord = {
          id: `grp-${Date.now()}`,
          title: input.title,
          destinationSlug: input.destinationSlug,
          startDate: input.startDate,
          endDate: input.endDate,
          demoInviteCode: makeRef('GRP'),
          members: [{ id: ownerId, name: input.ownerName || 'Bạn (Owner)', role: 'owner' }],
          voteItems: [],
          expenses: [],
          createdAt: new Date().toISOString(),
          isDemo: true,
        };
        set((s) => ({ groupTrips: [created, ...s.groupTrips] }));
        return created;
      },

      addGroupMember: (tripId, name, role) =>
        set((s) => ({
          groupTrips: s.groupTrips.map((g) =>
            g.id === tripId
              ? { ...g, members: [...g.members, { id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`, name, role }] }
              : g
          ),
        })),

      addGroupVoteItem: (tripId, item) =>
        set((s) => ({
          groupTrips: s.groupTrips.map((g) =>
            g.id === tripId
              ? { ...g, voteItems: [...g.voteItems, { ...item, id: `vi-${Date.now()}`, votes: [] }] }
              : g
          ),
        })),

      toggleGroupVote: (tripId, itemId, memberId) =>
        set((s) => ({
          groupTrips: s.groupTrips.map((g) =>
            g.id === tripId
              ? {
                  ...g,
                  voteItems: g.voteItems.map((v) =>
                    v.id === itemId
                      ? {
                          ...v,
                          votes: v.votes.includes(memberId)
                            ? v.votes.filter((m) => m !== memberId)
                            : [...v.votes, memberId],
                        }
                      : v
                  ),
                }
              : g
          ),
        })),

      addGroupExpense: (tripId, expense) =>
        set((s) => ({
          groupTrips: s.groupTrips.map((g) =>
            g.id === tripId
              ? { ...g, expenses: [{ ...expense, id: `exp-${Date.now()}`, createdAt: new Date().toISOString() }, ...g.expenses] }
              : g
          ),
        })),

      emitEvent: (eventType, aggregateId, idempotencyKey, payload = {}) => {
        if (get().eventLog.some((e) => e.idempotencyKey === idempotencyKey)) return false;
        const evt = makeV2Event({ eventType, aggregateId, idempotencyKey, payload });
        set((s) => ({ eventLog: [evt, ...s.eventLog].slice(0, 200) }));
        return true;
      },

      pushNotification: (category, title, body, deepLink) =>
        set((s) => ({
          v2Notifications: [
            {
              id: `v2n-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              category,
              title,
              body,
              deepLink,
              read: false,
              createdAt: new Date().toISOString(),
              isDemo: true as const,
            },
            ...s.v2Notifications,
          ].slice(0, 100),
        })),

      markNotificationRead: (id) =>
        set((s) => ({
          v2Notifications: s.v2Notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        set((s) => ({
          v2Notifications: s.v2Notifications.map((n) => ({ ...n, read: true })),
        })),

      updateNotificationPrefs: (patch) =>
        set((s) => ({ notificationPrefs: { ...s.notificationPrefs, ...patch } })),

      registerAffiliate: (input) => {
        const profile: AffiliateProfile = {
          affiliateId: `aff-${Date.now()}`,
          referralCode: makeRef('AFF'),
          displayName: input.displayName.trim(),
          participantType: input.participantType,
          status: 'SUBMITTED',
          channels: input.channels,
          appliedAt: new Date().toISOString(),
          isDemoProfile: true,
        };
        set({ affiliateProfile: profile });
        get().pushNotification('affiliate', 'Hồ sơ Affiliate đã gửi (Demo)', `Mã giới thiệu dự kiến: ${profile.referralCode}`, '/affiliate/dashboard');
        return profile;
      },

      approveAffiliateDemo: () =>
        set((s) =>
          s.affiliateProfile
            ? {
                affiliateProfile: {
                  ...s.affiliateProfile,
                  status: 'APPROVED',
                  approvedAt: new Date().toISOString(),
                },
              }
            : {}
        ),

      createReferralLink: (input) => {
        const prof = get().affiliateProfile;
        if (!prof) return null;
        const url = buildReferralUrl({
          destinationPath: input.destinationPath,
          referralCode: prof.referralCode,
          campaignId: input.campaignId,
          source: input.source,
          medium: input.medium ?? 'referral',
        });
        if (!url) return null;
        const link: ReferralLinkRecord = {
          id: `rlink-${Date.now()}`,
          referralCode: prof.referralCode,
          campaignId: input.campaignId || 'GENERAL',
          source: input.source || 'direct',
          medium: input.medium || 'referral',
          destinationPath: url,
          createdAt: new Date().toISOString(),
          clicks: 0,
        };
        set((s) => ({ referralLinks: [link, ...s.referralLinks] }));
        return link;
      },

      recordAttributionClick: (input) => {
        const now = Date.now();
        const click: AttributionClickRecord = {
          id: `aclk-${now}-${Math.random().toString(36).slice(2, 5)}`,
          referralCode: input.referralCode.toUpperCase(),
          campaignId: input.campaignId,
          source: input.source,
          visitorId: 'demo-visitor',
          destinationPath: input.destinationPath,
          clickedAtIso: new Date(now).toISOString(),
          expiresAtIso: new Date(now + DEMO_ATTRIBUTION_WINDOW_DAYS * 86400000).toISOString(),
        };
        set((s) => ({
          attributionClicks: [click, ...s.attributionClicks].slice(0, 100),
          referralLinks: s.referralLinks.map((l) =>
            l.referralCode === click.referralCode ? { ...l, clicks: l.clicks + 1 } : l
          ),
        }));
      },

      createCommissionForOrder: (input) => {
        const idemKey = `com-idem-${input.orderId}-${input.childReservationId}`;
        if (get().commissions.some((c) => c.idempotencyKey === idemKey)) return null;
        const selfCode = get().affiliateProfile?.referralCode;
        const code = (input.affiliateCode || get().attributionClicks[0]?.referralCode || '').toUpperCase();
        if (!code || (selfCode && code === selfCode.toUpperCase())) return null;

        const rec = calculateChildCommission({
          orderId: input.orderId,
          childReservationId: input.childReservationId,
          affiliateCode: code,
          category: input.category,
          netEligibleBaseVnd: input.netEligibleBaseVnd,
          attributionRule: 'last_click',
          isCompleted: Boolean(input.isCompleted),
        });
        set((s) => ({ commissions: [rec, ...s.commissions] }));
        get().emitEvent('COMMISSION_CREATED', rec.id, idemKey, { amountVnd: rec.commissionAmountVnd });
        return rec;
      },

      reverseCommissionForChild: (childReservationId, refundedBaseVnd) =>
        set((s) => ({
          commissions: s.commissions.map((c) =>
            c.childReservationId === childReservationId ? reverseCommissionProportional(c, refundedBaseVnd) : c
          ),
        })),

      earnPoints: (input) => {
        if (get().pointsLedger.some((p) => p.idempotencyKey === input.idempotencyKey)) return false;
        const entry: PointsLedgerEntry = {
          id: `pts-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          idempotencyKey: input.idempotencyKey,
          kind: input.kind ?? 'EARN',
          points: Math.max(0, Math.round(input.points)),
          description: input.description,
          referenceId: input.referenceId,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ pointsLedger: [entry, ...s.pointsLedger] }));
        return true;
      },

      redeemPoints: (points, description, idempotencyKey) => {
        const sum = computeRewardSummary(get().pointsLedger);
        if (points <= 0 || points > sum.availablePoints) return false;
        if (get().pointsLedger.some((p) => p.idempotencyKey === idempotencyKey)) return false;
        const entry: PointsLedgerEntry = {
          id: `pts-${Date.now()}`,
          idempotencyKey,
          kind: 'REDEEM',
          points: Math.round(points),
          description,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ pointsLedger: [entry, ...s.pointsLedger] }));
        return true;
      },

      markVoucherRedeemed: (code) =>
        set((s) => ({
          redeemedVoucherCodes: s.redeemedVoucherCodes.includes(code.toUpperCase())
            ? s.redeemedVoucherCodes
            : [...s.redeemedVoucherCodes, code.toUpperCase()],
        })),

      addSearchHistory: (query) => {
        const q = query.trim();
        if (!q) return;
        set((s) => ({
          searchHistory: [q, ...s.searchHistory.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 12),
        }));
      },

      clearSearchHistory: () => set({ searchHistory: [] }),

      resetV2: () => {
        if (!APP_CONFIG.allowDemoData) return;
        set({
          vehicleHandovers: [],
          transferReservations: [],
          foodOrders: [],
          tableReservations: [],
          spaAppointments: [],
          workshopEnrollments: [],
          groupTrips: [],
          eventLog: [],
          v2Notifications: SEED_NOTIFICATIONS,
          notificationPrefs: DEFAULT_NOTIF_PREFS,
          affiliateProfile: null,
          referralLinks: [],
          attributionClicks: [],
          commissions: [],
          pointsLedger: [
            {
              id: 'pts-welcome',
              idempotencyKey: 'welcome-bonus-v2',
              kind: 'BONUS',
              points: 500,
              description: 'NTrip V2 Demo welcome bonus points',
              createdAt: new Date().toISOString(),
            },
          ],
          redeemedVoucherCodes: [],
          searchHistory: [],
        });
      },
    }),
    {
      name: 'ntrip-v2-store-v1',
      version: 2,
      storage: createJSONStorage(() => safeStorage),
      migrate: (persistedState: unknown) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState as NTripV2StoreState;
        const prev = persistedState as Partial<NTripV2StoreState>;
        return {
          ...prev,
          notificationPrefs: {
            ...DEFAULT_NOTIF_PREFS,
            ...(prev.notificationPrefs ?? {}),
          },
          v2Notifications: Array.isArray(prev.v2Notifications)
            ? prev.v2Notifications
            : APP_CONFIG.allowDemoData
              ? SEED_NOTIFICATIONS
              : [],
          searchHistory: Array.isArray(prev.searchHistory) ? prev.searchHistory : [],
        } as NTripV2StoreState;
      },
    }
  )
);
