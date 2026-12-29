/**
 * NTrip V4.0.0 Authoritative Transactional Store (extends V3.5 store key cleanly)
 * Repairs ALL P0 V3.5 defects:
 * - Authoritative checkout validation against LIVE resource inventory, ownership, kind, capacity,
 *   quote expiration, hold expiration, offline state, finite amounts, and intra-bundle guest overlap
 * - Aborts cleanly with zero state mutation if ANY validation or ledger write fails
 * - Deterministic proportional integer-VND deposit allocation across sub-orders
 * - Explicit RECEIVABLE_CANCELLED ledger adjustments & RefundRecord lifecycle
 * - Per-sub-order CommissionAllocationRecord with multi-step partial reversals (customer cancel + provider reject)
 * - Single UnifiedCatalogService source of truth shared by Partner Portal, Discovery, Booking Studio, Smart Combo & Navi 4.0
 * - Analytics funnel events, audit logs, simulated rewards (zero real liability), customer saves/follows/support
 */

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/safeStorage';
import { APP_CONFIG } from '@/config/appConfig';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { PROPERTIES } from '@/data/propertiesSeed';
import {
  allocateDepositProportionally,
  appendLedgerEntry,
  applyCancellationPolicyRefund,
  resolveAuthoritativeStatus,
  reverseCommissionAllocation,
  summarizeLedger,
  validateBookingTransition,
  validateMultiResourceBooking,
} from '@/services/unifiedBookingEngine';
import { halfOpenOverlapsMs } from '@/services/resourceAvailabilityService';
import { buildInitialUnifiedCatalog } from '@/services/v40CatalogService';
import { evaluatePromotion } from '@/services/v40PromotionsService';
import {
  DEFAULT_HOLD_TTL_MS,
  DEFAULT_QUOTE_TTL_MS,
  allocateDiscountProportionally,
  broadcastInventoryChange,
  checkMaintenanceConflict,
  createAuthoritativeHold,
  createAuthoritativeQuote,
  migratePersistedV35ToV45,
  validateAuthoritativeQuote,
} from '@/services/v45OneCoreService';
import {
  V50_SCHEMA_VERSION,
  allocateTogetherExpenseV50,
  deriveCheckoutPolicyV50,
  expireStaleHoldsV50,
  issueGiftPassV50,
  redeemGiftPassV50,
  validateQuoteHoldBindingV50,
} from '@/services/v50SuperCoreService';
import type {
  AuthoritativeSubmitInputV50,
  DemoCustomerProfileV50,
  GiftPassKindV50,
  GiftPassRecordV50,
  TogetherSplitModeV50,
} from '@/types/v50';
import type { CurrencyCode, Locale } from '@/types';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type {
  AuthoritativeBookingStatus,
  CreatorAttributionRecord,
  DemoPartnerRecord,
  FinancialLedgerEntry,
  GroupExpenseV35,
  GroupTripV35,
  PartnerCategoryV35,
  StructuredBundleItem,
  StructuredMasterOrder,
  StructuredSubOrder,
} from '@/types/v35';
import type {
  AnalyticsEventTypeV40,
  AnalyticsEventV40,
  AuditLogEntryV40,
  CatalogServiceCategoryV40,
  CheckoutValidationContextV40,
  CommissionAllocationRecord,
  CustomerSupportRequestV40,
  RefundLifecycleStatusV40,
  RefundRecordV40,
  RewardsLedgerEntryV40,
  UnifiedCatalogService,
} from '@/types/v40';
import type {
  AuthoritativeHoldRecordV45,
  AuthoritativeQuoteRecordV45,
  DiscountFundingSourceV45,
  LocalReferralAttributionV45,
  LocalReferralLinkV45,
  MaintenanceBlockV45,
  PersonalDayItemV45,
  TravelPreferencesV45,
} from '@/types/v45';

function buildInitialResources(): SharedResource[] {
  const resources: SharedResource[] = [];

  for (const prop of PROPERTIES.slice(0, 6)) {
    resources.push({
      id: `res-room-${prop.id}`,
      kind: 'room',
      supplierId: prop.id,
      branchId: prop.destinationSlug,
      capacity: Math.max(2, prop.roomTypes[0]?.inventoryCount ?? 2),
      active: true,
    });
  }

  for (const venue of DEMO_VENUES) {
    if (venue.kind === 'coffee') {
      resources.push({
        id: `res-table-${venue.id}`,
        kind: 'table',
        supplierId: venue.supplierId,
        branchId: venue.destinationSlug,
        capacity: 12,
        active: true,
      });
    } else if (venue.kind === 'restaurant') {
      resources.push({
        id: `res-table-${venue.id}`,
        kind: 'table',
        supplierId: venue.supplierId,
        branchId: venue.destinationSlug,
        capacity: 16,
        active: true,
      });
      resources.push({
        id: `res-private-${venue.id}`,
        kind: 'table',
        supplierId: venue.supplierId,
        branchId: venue.destinationSlug,
        capacity: 1,
        active: true,
      });
    } else if (venue.kind === 'wellness') {
      resources.push({
        id: `res-spabed-${venue.id}`,
        kind: 'spa_bed',
        supplierId: venue.supplierId,
        branchId: venue.destinationSlug,
        capacity: 2,
        active: true,
      });
      resources.push({
        id: `res-staff-${venue.id}-linh`,
        kind: 'staff',
        supplierId: venue.supplierId,
        branchId: venue.destinationSlug,
        capacity: 1,
        active: true,
      });
      resources.push({
        id: `res-staff-${venue.id}-minh`,
        kind: 'staff',
        supplierId: venue.supplierId,
        branchId: venue.destinationSlug,
        capacity: 1,
        active: true,
      });
    }
  }

  // Mobility, transfer & workshop demo pools
  resources.push(
    { id: 'res-veh-dalat-vision', kind: 'vehicle', supplierId: 'sup-dalat-mobility', branchId: 'da-lat', capacity: 4, active: true },
    { id: 'res-veh-dalat-transfer', kind: 'vehicle', supplierId: 'sup-dalat-mobility', branchId: 'da-lat', capacity: 2, active: true },
    { id: 'res-wk-dalat-pottery', kind: 'workshop_seat', supplierId: 'sup-dalat-trails', branchId: 'da-lat', capacity: 8, active: true }
  );

  return resources;
}

export interface SubmitStructuredOrderInput {
  idempotencyKey: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  displayCurrency: CurrencyCode;
  destinationSlug: string;
  bookingDateIso: string;
  timezone?: string;
  paymentMode: 'FULL' | 'DEPOSIT' | 'PAY_AT_VENUE';
  depositCollectedVnd?: number;
  securityDepositVnd?: number;
  commissionRatePercent?: number;
  creatorId?: string;
  referralCode?: string;
  sourceChannel?: CreatorAttributionRecord['sourceChannel'];
  promoCode?: string;
  discountFundingSource?: DiscountFundingSourceV45;
  guestCount?: number;
  validationContext?: CheckoutValidationContextV40;
  items: StructuredBundleItem[];
}

export interface NTripV35StoreState {
  schemaVersion: number;
  resourceInventory: SharedResource[];
  resourceBlocks: ResourceBlock[];
  maintenanceBlocks: MaintenanceBlockV45[];
  quotes: AuthoritativeQuoteRecordV45[];
  holds: AuthoritativeHoldRecordV45[];
  unifiedCatalog: UnifiedCatalogService[];
  structuredOrders: StructuredMasterOrder[];
  ledgerEntries: FinancialLedgerEntry[];
  commissionLedger: CommissionAllocationRecord[];
  refundRecords: RefundRecordV40[];
  processedIdempotencyKeys: string[];
  redeemedPromoCodes: string[];
  rewardsPointsDemo: number;
  rewardsLedgerDemo: RewardsLedgerEntryV40[];
  demoPartners: DemoPartnerRecord[];
  creatorAttributions: CreatorAttributionRecord[];
  referralLinks: LocalReferralLinkV45[];
  referralAttributions: LocalReferralAttributionV45[];
  groupTrips: GroupTripV35[];
  personalDayItems: PersonalDayItemV45[];
  travelPreferences: TravelPreferencesV45;
  conciergeCuratedVenueIds: Record<string, string[]>;
  analyticsEvents: AnalyticsEventV40[];
  auditLogs: AuditLogEntryV40[];
  savedCatalogIds: string[];
  followedCreatorIds: string[];
  supportRequests: CustomerSupportRequestV40[];
  giftPasses: GiftPassRecordV50[];
  demoCustomer: DemoCustomerProfileV50 | null;
  quoteIntentMap: Record<string, string>;

  submitAuthoritativeOrderV50: (input: AuthoritativeSubmitInputV50) => {
    ok: boolean;
    duplicate?: boolean;
    reason?: string;
    order?: StructuredMasterOrder;
  };
  submitStructuredOrder: (input: SubmitStructuredOrderInput) => {
    ok: boolean;
    duplicate?: boolean;
    reason?: string;
    order?: StructuredMasterOrder;
  };
  cancelSubOrder: (
    masterOrderId: string,
    subOrderId: string,
    options?: { hoursBeforeStart?: number }
  ) => { ok: boolean; reason?: string };
  providerRejectSubOrder: (masterOrderId: string, subOrderId: string) => { ok: boolean; reason?: string };
  providerAcceptSubOrder: (masterOrderId: string, subOrderId: string) => { ok: boolean; reason?: string };
  completeSubOrder: (masterOrderId: string, subOrderId: string) => { ok: boolean; reason?: string };
  transitionRefundRecord: (refundId: string, nextStatus: RefundLifecycleStatusV40) => { ok: boolean; reason?: string };
  appendOrderFinancialEvent: (input: {
    idempotencyKey: string;
    masterOrderId: string;
    subOrderId?: string;
    type: FinancialLedgerEntry['type'];
    amountVnd: number;
    description: string;
  }) => { ok: boolean; reason?: string };
  upsertCatalogService: (service: UnifiedCatalogService) => void;
  updateResourceCapacity: (resourceId: string, capacity: number, active?: boolean) => boolean;
  archiveResource: (resourceId: string) => { ok: boolean; reason?: string };
  addMaintenanceBlock: (input: Omit<MaintenanceBlockV45, 'blockId' | 'createdAtIso'>) => MaintenanceBlockV45;
  removeMaintenanceBlock: (blockId: string) => void;
  issueQuote: (input: {
    sessionId: string;
    items: Array<{
      itemKey: string;
      serviceId: string;
      quantity: number;
      guestIndex: number;
      startMs: number;
      endMs?: number;
      selectedResources?: StructuredBundleItem['selectedResources'];
      modifiersTotalVnd?: number;
      feesVnd?: number;
      taxVnd?: number;
    }>;
    guestCount: number;
    currency: CurrencyCode;
    discountTotalVnd?: number;
    discountFundingSource?: DiscountFundingSourceV45;
    promoCode?: string;
    creatorId?: string;
    referralCode?: string;
    checkoutIntentId?: string;
    ttlMs?: number;
    nowMs?: number;
  }) => { ok: boolean; reason?: string; quote?: AuthoritativeQuoteRecordV45 };
  createHoldForQuote: (input: {
    quoteId: string;
    ttlMs?: number;
    nowMs?: number;
  }) => { ok: boolean; reason?: string; hold?: AuthoritativeHoldRecordV45 };
  releaseHoldById: (holdId: string, options?: { sessionId?: string }) => boolean;
  expireStaleHolds: (nowMs?: number) => string[];
  replaceHoldForQuote: (input: {
    oldHoldId: string;
    newQuoteId: string;
    ttlMs?: number;
    nowMs?: number;
  }) => { ok: boolean; reason?: string; hold?: AuthoritativeHoldRecordV45 };
  issueGiftPass: (input: {
    kind: GiftPassKindV50;
    title: Record<Locale, string>;
    recipientName: string;
    senderName: string;
    message: string;
    scheduledDateIso: string;
    validUntilIso: string;
    eligibleCategories: CatalogServiceCategoryV40[];
    totalEntitlement: number;
    faceValueVnd: number;
    nowMs?: number;
  }) => GiftPassRecordV50;
  redeemGiftPass: (input: {
    giftPassId: string;
    idempotencyKey: string;
    category?: CatalogServiceCategoryV40;
    serviceId?: string;
    nowMs?: number;
  }) => { ok: boolean; reason?: string; pass?: GiftPassRecordV50 };
  addGroupExpenseSplitV50: (input: {
    groupId: string;
    title: string;
    paidByParticipantId: string;
    totalAmountVnd: number;
    mode: TogetherSplitModeV50;
    percentagesBps?: Record<string, number>;
    customAmountsVnd?: Record<string, number>;
  }) => { ok: boolean; reason?: string };
  signInDemoCustomer: (name?: string, email?: string) => DemoCustomerProfileV50;
  signOutDemoCustomer: () => void;
  createReferralLink: (input: {
    sourcePartnerId: string;
    sourcePartnerName: string;
    targetServiceId: string;
    targetProviderId: string;
    commissionRatePercent?: number;
  }) => LocalReferralLinkV45;
  recordReferralClick: (code: string) => boolean;
  addPersonalDayItem: (item: Omit<PersonalDayItemV45, 'id' | 'orderIndex'>) => PersonalDayItemV45;
  reorderPersonalDayItem: (fromIdx: number, toIdx: number) => void;
  removePersonalDayItem: (id: string) => void;
  updatePreferences: (patch: Partial<TravelPreferencesV45>) => void;
  resetPersonalization: () => void;
  registerDemoPartner: (input: {
    businessName: string;
    category: PartnerCategoryV35;
    destinationSlug: string;
    branchName: string;
    contactEmail: string;
    openingHours: string;
    serviceTitle: string;
    servicePriceVnd: number;
    serviceDurationMinutes: number;
  }) => DemoPartnerRecord;
  toggleConciergeVenue: (propertyId: string, venueId: string) => void;
  toggleSaveCatalog: (serviceId: string) => void;
  toggleFollowCreator: (creatorId: string) => void;
  createSupportRequest: (subject: string, message: string, masterOrderId?: string) => CustomerSupportRequestV40;
  trackAnalyticsEvent: (event: Omit<AnalyticsEventV40, 'eventId' | 'createdAtIso'>) => void;
  createGroupTrip: (input: {
    title: string;
    destinationSlug: string;
    startDateIso: string;
    participantNames: string[];
    sharedBudgetVnd: number;
  }) => GroupTripV35;
  addGroupExpenseEqualSplit: (groupId: string, title: string, paidByParticipantId: string, totalAmountVnd: number) => boolean;
  toggleGroupActivityVote: (groupId: string, activityLabel: string, participantId: string) => void;
  resetV35: () => void;
}

const V35_PERSIST_KEY = 'ntrip-v35-store-v1';

function makeAudit(actor: string, action: string, targetId: string, detail: string): AuditLogEntryV40 {
  return {
    logId: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor,
    action,
    targetId,
    detail,
    createdAtIso: new Date().toISOString(),
  };
}

function makeAnalytics(type: AnalyticsEventTypeV40, extra?: Partial<Omit<AnalyticsEventV40, 'eventId' | 'type' | 'createdAtIso'>>): AnalyticsEventV40 {
  return {
    eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    ...extra,
    createdAtIso: new Date().toISOString(),
  };
}

function recalcMasterFromLedger(
  order: StructuredMasterOrder,
  allEntries: FinancialLedgerEntry[]
): StructuredMasterOrder {
  const orderEntries = allEntries.filter((e) => e.masterOrderId === order.masterOrderId);
  const sum = summarizeLedger(orderEntries);
  const activeCount = order.subOrders.filter((s) => s.confirmationStatus !== 'CANCELLED' && s.confirmationStatus !== 'REJECTED').length;
  const completedCount = order.subOrders.filter((s) => s.confirmationStatus === 'COMPLETED').length;

  let orderStatus: AuthoritativeBookingStatus = order.orderStatus;
  if (activeCount === 0) {
    orderStatus = order.subOrders.some((s) => s.confirmationStatus === 'REJECTED') ? 'REJECTED' : 'CANCELLED';
  } else if (completedCount === order.subOrders.length) {
    orderStatus = 'COMPLETED';
  } else if (order.subOrders.some((s) => s.confirmationStatus === 'PENDING_APPROVAL')) {
    orderStatus = 'PENDING_APPROVAL';
  } else if (order.subOrders.some((s) => s.confirmationStatus === 'REQUESTED')) {
    orderStatus = 'REQUESTED';
  } else {
    orderStatus = 'CONFIRMED';
  }

  return {
    ...order,
    totalChargesVnd: sum.totalChargesVnd,
    totalCollectedVnd: sum.totalCollectedVnd,
    outstandingBalanceVnd: sum.outstandingBalanceVnd,
    totalRefundedVnd: sum.totalRefundedVnd,
    refundPendingVnd: sum.refundPendingVnd,
    securityDepositHeldVnd: sum.securityDepositHeldVnd,
    orderStatus,
    paymentStatus:
      sum.totalCollectedVnd === 0
        ? order.paymentStatus === 'PAY_AT_VENUE'
          ? 'PAY_AT_VENUE'
          : 'UNPAID'
        : sum.totalCollectedVnd >= sum.totalChargesVnd
          ? 'PAID'
          : 'PARTIALLY_PAID',
    refundStatus:
      sum.totalRefundedVnd === 0
        ? sum.refundPendingVnd > 0
          ? 'PENDING'
          : 'NONE'
        : sum.totalRefundedVnd >= sum.totalCollectedVnd
          ? 'COMPLETED'
          : 'PARTIALLY_REFUNDED',
  };
}

function mapPartnerCategoryToCatalog(cat: PartnerCategoryV35): CatalogServiceCategoryV40 {
  return cat;
}

export const useNTripV35Store = create<NTripV35StoreState>()(
  persist(
    (set, get) => ({
      schemaVersion: V50_SCHEMA_VERSION,
      resourceInventory: buildInitialResources(),
      resourceBlocks: [],
      maintenanceBlocks: [],
      quotes: [],
      holds: [],
      unifiedCatalog: buildInitialUnifiedCatalog(),
      structuredOrders: [],
      ledgerEntries: [],
      commissionLedger: [],
      refundRecords: [],
      processedIdempotencyKeys: [],
      redeemedPromoCodes: [],
      rewardsPointsDemo: 0,
      rewardsLedgerDemo: [],
      demoPartners: [],
      creatorAttributions: [],
      referralLinks: [],
      referralAttributions: [],
      groupTrips: [],
      personalDayItems: [],
      travelPreferences: {
        favoriteCategories: [],
        favoriteDestinations: [],
        preferredTimeSlot: 'flexible',
      },
      conciergeCuratedVenueIds: {},
      analyticsEvents: [],
      auditLogs: [],
      savedCatalogIds: [],
      followedCreatorIds: [],
      supportRequests: [],
      giftPasses: [],
      demoCustomer: null,
      quoteIntentMap: {},

      submitAuthoritativeOrderV50: (input) => {
        const state = get();
        const nowMs = input.nowMs ?? Date.now();
        if (input.isOffline) return { ok: false, reason: 'OFFLINE_CONFIRMATION_BLOCKED' };
        if (!input.idempotencyKey?.trim()) return { ok: false, reason: 'MISSING_IDEMPOTENCY_KEY' };
        if (!input.sessionId?.trim()) return { ok: false, reason: 'MISSING_SESSION_ID' };
        if (!input.checkoutIntentId?.trim()) return { ok: false, reason: 'INVALID_CHECKOUT_INTENT' };
        if (!Number.isInteger(input.guestCount) || input.guestCount < 1) {
          return { ok: false, reason: 'INVALID_GUEST_COUNT' };
        }
        const existing = state.structuredOrders.find((o) => o.idempotencyKey === input.idempotencyKey.trim());
        if (existing) return { ok: true, duplicate: true, order: existing };

        const quote = state.quotes.find((q) => q.quoteId === input.quoteId);
        const hold = input.holdId ? state.holds.find((h) => h.holdId === input.holdId) : undefined;
        const bindCheck = validateQuoteHoldBindingV50({
          sessionId: input.sessionId,
          checkoutIntentId: input.checkoutIntentId,
          quoteIntentId: state.quoteIntentMap[input.quoteId],
          guestCount: input.guestCount,
          items: input.items,
          promoCode: input.promoCode,
          quote,
          hold,
          catalog: state.unifiedCatalog,
          nowMs,
        });
        if (!bindCheck.ok) return { ok: false, reason: bindCheck.reason };

        return get().submitStructuredOrder({
          idempotencyKey: input.idempotencyKey,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          displayCurrency: input.displayCurrency,
          destinationSlug: input.destinationSlug,
          bookingDateIso: input.bookingDateIso,
          paymentMode: input.paymentMode,
          depositCollectedVnd: input.depositCollectedVnd,
          promoCode: input.promoCode,
          guestCount: input.guestCount,
          creatorId: input.creatorId,
          referralCode: input.referralCode,
          items: input.items,
          validationContext: {
            requireQuoteAndHold: true,
            quoteId: input.quoteId,
            holdId: input.holdId,
            enforceCatalogCheck: true,
            enforceGuestNonOverlap: true,
            expectedGuestCount: input.guestCount,
            expectedSubtotalVnd: quote?.finalPayableVnd,
            isOffline: input.isOffline,
            nowMs,
          },
        });
      },

      submitStructuredOrder: (input) => {
        const state = get();
        const key = input.idempotencyKey.trim();
        if (!key) return { ok: false, reason: 'MISSING_IDEMPOTENCY_KEY' };

        const ctx = input.validationContext;
        const nowMs = ctx?.nowMs ?? Date.now();
        if (ctx?.isOffline) return { ok: false, reason: 'OFFLINE_CONFIRMATION_BLOCKED' };

        const existing = state.structuredOrders.find((o) => o.idempotencyKey === key);
        if (existing) {
          return { ok: true, duplicate: true, order: existing };
        }
        if (input.items.length === 0) {
          return { ok: false, reason: 'EMPTY_BUNDLE' };
        }
        if (ctx?.quoteExpiresAtMs !== undefined && ctx.quoteExpiresAtMs <= nowMs) {
          return { ok: false, reason: 'QUOTE_EXPIRED' };
        }
        if (ctx?.holdExpiresAtMs !== undefined && ctx.holdExpiresAtMs <= nowMs) {
          return { ok: false, reason: 'HOLD_EXPIRED' };
        }

        // 0. Reject any explicit client-supplied integrity bypass flag
        if (ctx && ctx.requireQuoteAndHold === false) {
          return { ok: false, reason: 'CLIENT_BYPASS_FORBIDDEN' };
        }
        // Reject WALK_IN_ONLY and malformed numeric/interval inputs immediately before quote/hold lookup
        for (const item of input.items) {
          if (item.confirmationMode === 'WALK_IN_ONLY') {
            return { ok: false, reason: 'WALK_IN_ONLY_NO_ADVANCE_BOOKING' };
          }
          if (!Number.isFinite(item.priceSnapshotVnd) || item.priceSnapshotVnd < 0) {
            return { ok: false, reason: 'INVALID_PRICE' };
          }
          if (!Number.isFinite(item.quantity) || !Number.isInteger(item.quantity) || item.quantity <= 0) {
            return { ok: false, reason: 'INVALID_QUANTITY' };
          }
          if (!Number.isInteger(item.guestIndex) || item.guestIndex < 0) {
            return { ok: false, reason: 'INVALID_GUEST_ASSIGNMENT' };
          }
          if (!Number.isFinite(item.startMs) || !Number.isFinite(item.endMs) || item.endMs <= item.startMs) {
            return { ok: false, reason: 'INVALID_INTERVAL' };
          }
        }
        const catalogById = new Map(state.unifiedCatalog.map((c) => [c.serviceId, c]));
        // V5.3.0: UNCONDITIONALLY derive Quote & Hold requirements from authoritative catalog policy.
        // Missing validationContext or omitted requireQuoteAndHold can NEVER bypass validation.
        let policyRequiresQuote = Boolean(ctx?.requireQuoteAndHold);
        let policyRequiresHold = Boolean(ctx?.requireQuoteAndHold);
        for (const item of input.items) {
          const svc = catalogById.get(item.serviceId);
          if (svc) {
            const policy = deriveCheckoutPolicyV50(svc);
            if (policy.requiresQuote) policyRequiresQuote = true;
            if (policy.requiresHold) policyRequiresHold = true;
          } else {
            policyRequiresQuote = true;
            if (item.requiredResources.length > 0 || item.selectedResources.length > 0) {
              policyRequiresHold = true;
            }
          }
        }
        let matchedQuote: AuthoritativeQuoteRecordV45 | undefined;
        let matchedHold: AuthoritativeHoldRecordV45 | undefined;
        if (policyRequiresQuote && !ctx?.quoteId) return { ok: false, reason: 'MISSING_QUOTE' };
        if (policyRequiresHold && !ctx?.holdId) return { ok: false, reason: 'MISSING_HOLD' };
        if (ctx?.quoteId) {
          matchedQuote = state.quotes.find((q) => q.quoteId === ctx.quoteId);
          const qCheck = validateAuthoritativeQuote({
            quote: matchedQuote,
            catalog: state.unifiedCatalog,
            nowMs,
            expectedFinalPayableVnd: ctx.expectedSubtotalVnd,
          });
          if (!qCheck.ok) return { ok: false, reason: qCheck.reason };
          if (matchedQuote) {
            if (matchedQuote.items.length !== input.items.length) {
              return { ok: false, reason: 'QUOTE_ITEM_COUNT_MISMATCH' };
            }
            for (let i = 0; i < input.items.length; i += 1) {
              const item = input.items[i];
              const qi = matchedQuote.items[i];
              if (qi.serviceId !== item.serviceId) return { ok: false, reason: `QUOTE_ITEM_MISMATCH:${item.serviceId}` };
              if (qi.quantity !== item.quantity) return { ok: false, reason: `QUOTE_QUANTITY_MISMATCH:${item.serviceId}` };
              if (qi.guestIndex !== item.guestIndex) return { ok: false, reason: `QUOTE_GUEST_INDEX_MISMATCH:${item.serviceId}` };
              if (qi.startMs !== item.startMs || qi.endMs !== item.endMs) {
                return { ok: false, reason: `QUOTE_INTERVAL_MISMATCH:${item.serviceId}` };
              }
              if (qi.basePriceVnd * qi.quantity !== item.priceSnapshotVnd && qi.finalPayableVnd !== item.priceSnapshotVnd) {
                return { ok: false, reason: `QUOTE_PRICE_MISMATCH:${item.serviceId}` };
              }
            }
          }
        }
        if (ctx?.holdId) {
          matchedHold = state.holds.find((h) => h.holdId === ctx.holdId);
          if (!matchedHold) return { ok: false, reason: 'MISSING_HOLD' };
          if (matchedHold.status === 'EXPIRED' || matchedHold.expiresAtMs <= nowMs) {
            return { ok: false, reason: 'HOLD_EXPIRED' };
          }
          if (matchedHold.status !== 'ACTIVE') {
            return { ok: false, reason: 'HOLD_NOT_ACTIVE' };
          }
          if (matchedQuote && matchedHold.quoteId !== matchedQuote.quoteId) {
            return { ok: false, reason: 'HOLD_QUOTE_MISMATCH' };
          }
        }

        // 1. Validate EVERY item BEFORE creating any order, block, ledger entry, or commission
        const resourcesById: Record<string, SharedResource | undefined> = {};
        for (const r of state.resourceInventory) resourcesById[r.id] = r;
        // Exclude this checkout's own hold blocks & expired holds during final re-validation
        const tempBlocks: ResourceBlock[] = state.resourceBlocks.filter((b) => {
          if (b.status === 'CANCELLED') return false;
          if (matchedHold && b.refId === matchedHold.holdId) return false;
          if (b.status === 'HOLD' && b.expiresAtMs !== undefined && b.expiresAtMs <= nowMs) return false;
          return true;
        });
        const guestWindows = new Map<number, Array<{ startMs: number; endMs: number }>>();

        for (const item of input.items) {
          if (item.confirmationMode === 'WALK_IN_ONLY') {
            return { ok: false, reason: 'WALK_IN_ONLY_NO_ADVANCE_BOOKING' };
          }
          if (!Number.isFinite(item.priceSnapshotVnd) || item.priceSnapshotVnd < 0) {
            return { ok: false, reason: 'INVALID_PRICE' };
          }
          // Strict integer quantity (rejects fractional 1.5!)
          if (!Number.isFinite(item.quantity) || !Number.isInteger(item.quantity) || item.quantity <= 0) {
            return { ok: false, reason: 'INVALID_QUANTITY' };
          }
          // Strict guest index assignment
          if (!Number.isInteger(item.guestIndex) || item.guestIndex < 0) {
            return { ok: false, reason: 'INVALID_GUEST_ASSIGNMENT' };
          }
          if (!Number.isFinite(item.startMs) || !Number.isFinite(item.endMs) || item.endMs <= item.startMs) {
            return { ok: false, reason: 'INVALID_INTERVAL' };
          }
          if (ctx?.enforceFutureDate && item.startMs < nowMs) {
            return { ok: false, reason: 'PAST_DATE_REJECTED' };
          }

          // Catalog publication & mandatory resource verification (07A #3, #11, #12)
          const catalogSvc = catalogById.get(item.serviceId);
          if (catalogSvc) {
            if (ctx?.enforceCatalogCheck !== false && (catalogSvc.isArchived || catalogSvc.publicationStatus !== 'PUBLISHED')) {
              return { ok: false, reason: `SERVICE_UNPUBLISHED:${item.serviceId}` };
            }
            if (catalogSvc.requiredResources.length > 0 && item.selectedResources.length === 0) {
              return { ok: false, reason: `MISSING_MANDATORY_RESOURCES:${item.serviceId}` };
            }
            if (ctx?.enforceCatalogCheck && item.branchId && catalogSvc.branchId && item.branchId !== catalogSvc.branchId) {
              return { ok: false, reason: `BRANCH_MISMATCH:${item.serviceId}` };
            }
            if (ctx?.enforceCatalogCheck && item.providerId !== catalogSvc.providerId) {
              return { ok: false, reason: `PROVIDER_MISMATCH:${item.serviceId}` };
            }
          }

          // Intra-bundle incompatible guest-blocking check
          if (item.blocksGuest && ctx?.enforceGuestNonOverlap !== false) {
            const gWin = guestWindows.get(item.guestIndex) ?? [];
            if (gWin.some((w) => halfOpenOverlapsMs(item.startMs, item.endMs, w.startMs, w.endMs))) {
              return { ok: false, reason: `GUEST_OVERLAP:${item.title}` };
            }
            gWin.push({ startMs: item.startMs, endMs: item.endMs });
            guestWindows.set(item.guestIndex, gWin);
          }

          // Authoritative resource availability, ownership, branch, kind, maintenance & capacity check
          if (item.selectedResources.length > 0) {
            for (const req of item.selectedResources) {
              const maint = checkMaintenanceConflict({
                resourceId: req.resourceId,
                startMs: item.prepStartMs,
                endMs: item.cleanupEndMs,
                maintenanceBlocks: state.maintenanceBlocks,
              });
              if (maint) {
                return { ok: false, reason: `MAINTENANCE_CONFLICT:${req.resourceId}` };
              }
              const resObj = resourcesById[req.resourceId];
              if (ctx?.enforceCatalogCheck && resObj?.branchId && item.branchId && resObj.branchId !== item.branchId) {
                return { ok: false, reason: `BRANCH_MISMATCH:${req.resourceId}` };
              }
            }
            const durMin = Math.round((item.endMs - item.startMs) / 60000);
            const rc = validateMultiResourceBooking({
              requirements: item.selectedResources,
              resourcesById,
              existingBlocks: tempBlocks,
              startMs: item.startMs,
              durationMinutes: durMin,
              prepMinutes: item.prepMinutes,
              cleanupMinutes: item.cleanupMinutes,
              expectedSupplierId: item.providerId,
              nowMs,
              enforceFutureDate: ctx?.enforceFutureDate,
            });
            if (!rc.available) {
              const firstFail = rc.failedRequirements[0];
              return { ok: false, reason: `RESOURCE_CHECK_FAILED:${firstFail.reason}:${firstFail.requirement.resourceId}` };
            }
            for (const req of item.selectedResources) {
              tempBlocks.push({
                id: `tmp-${item.bookingItemId}-${req.resourceId}`,
                resourceId: req.resourceId,
                resourceKind: req.resourceKind,
                startMs: item.prepStartMs,
                endMs: item.endMs,
                bufferMinutes: item.cleanupMinutes,
                capacityUsed: req.quantity,
                refId: key,
                status: 'HOLD',
              });
            }
          }
        }

        // 2. Optional promotion validation (uses consistent guestCount!)
        const rawTotalChargeVnd = input.items.reduce((s, it) => s + Math.max(0, Math.round(it.priceSnapshotVnd)), 0);
        const authoritativeGuestCount =
          input.guestCount ?? ctx?.expectedGuestCount ?? Math.max(...input.items.map((it) => it.guestIndex)) + 1;
        let discountVnd = 0;
        let redeemedCode: string | undefined;
        if (input.promoCode && input.promoCode.trim()) {
          const promoRes = evaluatePromotion({
            code: input.promoCode,
            subtotalVnd: rawTotalChargeVnd,
            categories: input.items.map((it) => (it.category === 'stay' ? 'accommodation' : it.category === 'decoration' ? 'event' : it.category === 'laundry' || it.category === 'shopping' ? 'other' : it.category) as CatalogServiceCategoryV40),
            providerIds: input.items.map((it) => it.providerId),
            guestCount: authoritativeGuestCount,
            itemCount: input.items.length,
            isFirstBooking: state.structuredOrders.length === 0,
            alreadyRedeemedCodes: state.redeemedPromoCodes,
            nowMs,
          });
          if (!promoRes.eligible) {
            return { ok: false, reason: `PROMO_REJECTED:${promoRes.reason}` };
          }
          discountVnd = promoRes.discountVnd;
          redeemedCode = promoRes.code;
        }
        const totalChargeVnd = Math.max(0, rawTotalChargeVnd - discountVnd);

        // 3. Build sub-orders with EXACT-SUM discount allocation & PROPORTIONAL deposit allocation
        const nowIso = new Date(nowMs).toISOString();
        const masterOrderId = `MO-${nowMs}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

        const groups = new Map<string, StructuredBundleItem[]>();
        for (const item of input.items) {
          const gk = `${item.providerId}::${item.venueId}`;
          groups.set(gk, [...(groups.get(gk) ?? []), item]);
        }
        const groupEntries = Array.from(groups.entries());
        const groupGrossCharges = groupEntries.map(([, gItems]) =>
          gItems.reduce((s, it) => s + Math.max(0, Math.round(it.priceSnapshotVnd)), 0)
        );
        const discountAllocs = allocateDiscountProportionally({
          items: groupEntries.map(([gk], idx) => ({ targetId: gk, grossVnd: groupGrossCharges[idx] })),
          totalDiscountVnd: discountVnd,
          fundingSource: input.discountFundingSource ?? 'voucher',
          promoCode: redeemedCode,
        });
        // Net sub-order charges ALWAYS sum strictly to master totalChargeVnd!
        const groupCharges = discountAllocs.map((a) => a.netVnd);

        const totalCollectedTarget =
          input.paymentMode === 'PAY_AT_VENUE'
            ? 0
            : input.paymentMode === 'DEPOSIT'
              ? Math.min(totalChargeVnd, Math.max(0, Math.round(input.depositCollectedVnd ?? Math.round(totalChargeVnd * 0.2))))
              : totalChargeVnd;
        const allocatedDeposits = allocateDepositProportionally(groupCharges, totalCollectedTarget);

        const newBlocks: ResourceBlock[] = [];
        const subOrders: StructuredSubOrder[] = [];
        const newCommissions: CommissionAllocationRecord[] = [];
        let nextLedger = [...state.ledgerEntries];

        for (let idx = 0; idx < groupEntries.length; idx += 1) {
          const [, groupItems] = groupEntries[idx];
          const first = groupItems[0];
          const subOrderId = `${masterOrderId}-SO${idx + 1}`;
          const subBlockIds: string[] = [];

          for (const item of groupItems) {
            for (const req of item.selectedResources) {
              const blkId = `blk-${subOrderId}-${item.bookingItemId}-${req.resourceId}`;
              subBlockIds.push(blkId);
              newBlocks.push({
                id: blkId,
                resourceId: req.resourceId,
                resourceKind: req.resourceKind,
                startMs: item.prepStartMs,
                endMs: item.endMs,
                bufferMinutes: item.cleanupMinutes,
                capacityUsed: req.quantity,
                refId: subOrderId,
                status: 'CONFIRMED',
              });
            }
          }

          const subCharge = groupCharges[idx];
          const subCollected = allocatedDeposits[idx] ?? 0;
          const subStatus = groupItems.some((it) => it.confirmationMode === 'PROVIDER_APPROVAL')
            ? resolveAuthoritativeStatus('PROVIDER_APPROVAL')
            : groupItems.some((it) => it.confirmationMode === 'REQUEST_ONLY')
              ? resolveAuthoritativeStatus('REQUEST_ONLY')
              : resolveAuthoritativeStatus('INSTANT');

          subOrders.push({
            subOrderId,
            masterOrderId,
            providerId: first.providerId,
            providerName: first.providerId,
            venueId: first.venueId,
            items: groupItems.map((it) => ({ ...it, status: subStatus })),
            resourceBlockIds: subBlockIds,
            confirmationStatus: subStatus,
            paymentStatus:
              subCollected === 0
                ? input.paymentMode === 'PAY_AT_VENUE'
                  ? 'PAY_AT_VENUE'
                  : 'UNPAID'
                : subCollected >= subCharge
                  ? 'PAID'
                  : 'DEPOSIT_PAID',
            refundStatus: 'NONE',
            fulfillmentStatus: 'NOT_STARTED',
            cancellationPolicy: first.cancellationPolicy,
            allocatedChargeVnd: subCharge,
            allocatedCollectedVnd: subCollected,
            allocatedRefundedVnd: 0,
            allocatedOutstandingVnd: Math.max(0, subCharge - subCollected),
            securityDepositVnd: idx === 0 ? Math.max(0, Math.round(input.securityDepositVnd ?? 0)) : 0,
          });

          // Fail-closed ledger appends — abort ENTIRE transaction if ANY append fails!
          // Record gross charge here; order-level VOUCHER/DISCOUNT credit adjusts net totalChargesVnd once.
          const chgRes = appendLedgerEntry(nextLedger, {
            idempotencyKey: `${key}:chg:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'SERVICE_CHARGE',
            amountVnd: groupGrossCharges[idx],
            direction: 'DEBIT',
            description: `Demo service charge (${groupItems.length} item(s))`,
            nowIso,
          });
          if (!chgRes.ok) return { ok: false, reason: `LEDGER_FAILED:${chgRes.reason}` };
          nextLedger = chgRes.entries;

          if (subCollected > 0) {
            const payRes = appendLedgerEntry(nextLedger, {
              idempotencyKey: `${key}:pay:${subOrderId}`,
              masterOrderId,
              subOrderId,
              type: input.paymentMode === 'DEPOSIT' ? 'DEPOSIT' : 'PAYMENT_COLLECTION',
              amountVnd: subCollected,
              direction: 'CREDIT',
              description: input.paymentMode === 'DEPOSIT' ? 'Proportional demo deposit collected' : 'Demo payment collected',
              nowIso,
            });
            if (!payRes.ok) return { ok: false, reason: `LEDGER_FAILED:${payRes.reason}` };
            nextLedger = payRes.entries;
          }

          // Per-sub-order commission allocation if attributed
          if (input.creatorId && subCharge > 0) {
            const rate = Math.max(0, Math.min(30, input.commissionRatePercent ?? 8));
            const commVnd = Math.round((subCharge * rate) / 100);
            if (commVnd > 0) {
              const commLedgerRes = appendLedgerEntry(nextLedger, {
                idempotencyKey: `${key}:comm:${subOrderId}`,
                masterOrderId,
                subOrderId,
                type: 'COMMISSION',
                amountVnd: commVnd,
                direction: 'MEMO',
                description: `Simulated commission (${rate}%) for ${subOrderId}`,
                nowIso,
              });
              if (!commLedgerRes.ok) return { ok: false, reason: `LEDGER_FAILED:${commLedgerRes.reason}` };
              nextLedger = commLedgerRes.entries;

              newCommissions.push({
                allocationId: `com-${subOrderId}`,
                masterOrderId,
                subOrderId,
                creatorId: input.creatorId,
                referralCode: input.referralCode || `REF-${input.creatorId.toUpperCase()}`,
                sourceChannel: input.sourceChannel ?? 'creator_referral',
                commissionRatePercent: rate,
                grossEligibleVnd: subCharge,
                originalCommissionVnd: commVnd,
                reversedCommissionVnd: 0,
                remainingCommissionVnd: commVnd,
                eligibleCommissionVnd: subStatus === 'CONFIRMED' ? commVnd : 0,
                settledDemoVnd: 0,
                status: subStatus === 'CONFIRMED' ? 'ELIGIBLE' : 'ESTIMATED',
                reversedKeys: [],
                createdAtIso: nowIso,
                updatedAtIso: nowIso,
                isDemo: true,
              });
            }
          }
        }

        if (discountVnd > 0 && redeemedCode) {
          const discRes = appendLedgerEntry(nextLedger, {
            idempotencyKey: `${key}:promo:${redeemedCode}`,
            masterOrderId,
            type: 'VOUCHER',
            amountVnd: discountVnd,
            direction: 'CREDIT',
            description: `Promotion ${redeemedCode}`,
            nowIso,
          });
          if (!discRes.ok) return { ok: false, reason: `LEDGER_FAILED:${discRes.reason}` };
          nextLedger = discRes.entries;
        }

        if ((input.securityDepositVnd ?? 0) > 0) {
          const secRes = appendLedgerEntry(nextLedger, {
            idempotencyKey: `${key}:sec`,
            masterOrderId,
            type: 'SECURITY_DEPOSIT',
            amountVnd: Math.round(input.securityDepositVnd!),
            direction: 'MEMO',
            description: 'Refundable security deposit held (separate from revenue)',
            nowIso,
          });
          if (!secRes.ok) return { ok: false, reason: `LEDGER_FAILED:${secRes.reason}` };
          nextLedger = secRes.entries;
        }

        // Legacy creatorAttributions summary record kept compatible with V3.5 views
        const newAttributions = [...state.creatorAttributions];
        let attributionId: string | undefined;
        if (input.creatorId && totalChargeVnd > 0) {
          const rate = Math.max(0, Math.min(30, input.commissionRatePercent ?? 8));
          const totalComm = newCommissions.reduce((s, c) => s + c.originalCommissionVnd, 0);
          attributionId = `attr-${masterOrderId}`;
          newAttributions.unshift({
            attributionId,
            creatorId: input.creatorId,
            referralCode: input.referralCode || `REF-${input.creatorId.toUpperCase()}`,
            campaignId: 'demo-v40',
            sourceChannel: input.sourceChannel ?? 'creator_referral',
            masterOrderId,
            commissionRatePercent: rate,
            grossEligibleVnd: totalChargeVnd,
            commissionAmountVnd: totalComm,
            status: 'ESTIMATED',
            createdAtIso: nowIso,
            isDemo: true,
          });
        }

        const baseOrder: StructuredMasterOrder = {
          masterOrderId,
          idempotencyKey: key,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          displayCurrency: input.displayCurrency,
          accountingCurrency: 'VND',
          bookingGroup: input.bookingDateIso,
          destinationSlug: input.destinationSlug,
          bookingDateIso: input.bookingDateIso,
          timezone: input.timezone || 'Asia/Ho_Chi_Minh',
          subOrders,
          totalChargesVnd: totalChargeVnd,
          totalCollectedVnd: totalCollectedTarget,
          outstandingBalanceVnd: Math.max(0, totalChargeVnd - totalCollectedTarget),
          totalRefundedVnd: 0,
          refundPendingVnd: 0,
          securityDepositHeldVnd: Math.max(0, Math.round(input.securityDepositVnd ?? 0)),
          orderStatus: 'CONFIRMED',
          paymentStatus: input.paymentMode === 'PAY_AT_VENUE' ? 'PAY_AT_VENUE' : totalCollectedTarget >= totalChargeVnd ? 'PAID' : 'PARTIALLY_PAID',
          refundStatus: 'NONE',
          creatorAttributionId: attributionId,
          createdAtIso: nowIso,
          isDemoOrder: true,
        };

        const finalOrder = recalcMasterFromLedger(baseOrder, nextLedger);
        const earnedPoints = Math.floor(totalChargeVnd / 10_000);
        const rewardEntry: RewardsLedgerEntryV40 | null =
          earnedPoints > 0
            ? {
                entryId: `rew-${masterOrderId}`,
                deltaPoints: earnedPoints,
                reason: `Demo booking ${masterOrderId}`,
                masterOrderId,
                createdAtIso: nowIso,
                isDemoZeroLiability: true,
              }
            : null;

        // Record partner referral attribution without duplication if referralCode matches a Local Network link
        const nextReferralLinks = [...state.referralLinks];
        const nextReferralAttributions = [...state.referralAttributions];
        if (input.referralCode) {
          const rIdx = nextReferralLinks.findIndex((l) => l.code.toUpperCase() === input.referralCode!.toUpperCase());
          const attrKey = `${input.referralCode.toUpperCase()}::${masterOrderId}`;
          if (rIdx >= 0 && !nextReferralAttributions.some((a) => a.attributionKey === attrKey)) {
            const link = nextReferralLinks[rIdx];
            nextReferralLinks[rIdx] = { ...link, conversions: link.conversions + 1 };
            nextReferralAttributions.unshift({
              attributionKey: attrKey,
              referralCode: link.code,
              sourcePartnerId: link.sourcePartnerId,
              masterOrderId,
              grossEligibleVnd: totalChargeVnd,
              commissionVnd: Math.round((totalChargeVnd * link.commissionRatePercent) / 100),
              status: 'ESTIMATED',
              createdAtIso: nowIso,
              isDemo: true,
            });
          }
        }

        // Convert active hold/quote and remove temporary hold blocks atomically
        const remainingBlocks = matchedHold
          ? state.resourceBlocks.filter((b) => b.refId !== matchedHold!.holdId)
          : state.resourceBlocks;
        const nextQuotes = matchedQuote
          ? state.quotes.map((q) => (q.quoteId === matchedQuote!.quoteId ? { ...q, status: 'CONVERTED' as const } : q))
          : state.quotes;
        const nextHolds = matchedHold
          ? state.holds.map((h) => (h.holdId === matchedHold!.holdId ? { ...h, status: 'CONVERTED' as const } : h))
          : state.holds;

        set({
          resourceBlocks: [...newBlocks, ...remainingBlocks],
          quotes: nextQuotes,
          holds: nextHolds,
          structuredOrders: [finalOrder, ...state.structuredOrders],
          ledgerEntries: nextLedger,
          commissionLedger: [...newCommissions, ...state.commissionLedger],
          processedIdempotencyKeys: [...state.processedIdempotencyKeys, key],
          redeemedPromoCodes: redeemedCode ? [...state.redeemedPromoCodes, redeemedCode] : state.redeemedPromoCodes,
          rewardsPointsDemo: state.rewardsPointsDemo + earnedPoints,
          rewardsLedgerDemo: rewardEntry ? [rewardEntry, ...state.rewardsLedgerDemo] : state.rewardsLedgerDemo,
          creatorAttributions: newAttributions,
          referralLinks: nextReferralLinks,
          referralAttributions: nextReferralAttributions,
          analyticsEvents: [
            makeAnalytics('booking_completed', {
              destinationSlug: input.destinationSlug,
              creatorId: input.creatorId,
              valueVnd: totalChargeVnd,
            }),
            ...(input.creatorId
              ? [makeAnalytics('creator_conversion', { creatorId: input.creatorId, valueVnd: totalChargeVnd })]
              : []),
            ...state.analyticsEvents,
          ].slice(0, 500),
          auditLogs: [
            makeAudit('customer', 'ORDER_SUBMITTED', masterOrderId, `${subOrders.length} sub-orders, net=${totalChargeVnd}, collected=${totalCollectedTarget}`),
            ...state.auditLogs,
          ].slice(0, 300),
        });
        broadcastInventoryChange(masterOrderId, 'ORDER_SUBMITTED');

        return { ok: true, order: finalOrder };
      },

      cancelSubOrder: (masterOrderId, subOrderId, options) => {
        const state = get();
        const order = state.structuredOrders.find((o) => o.masterOrderId === masterOrderId);
        const sub = order?.subOrders.find((s) => s.subOrderId === subOrderId);
        if (!order || !sub) return { ok: false, reason: 'NOT_FOUND' };
        if (!validateBookingTransition(sub.confirmationStatus, 'CANCELLED')) {
          return { ok: false, reason: 'INVALID_TRANSITION' };
        }

        const nowIso = new Date().toISOString();
        const firstStart = sub.items[0]?.startMs ?? Date.now() + 72 * 3600000;
        const hoursBeforeStart = options?.hoursBeforeStart ?? Math.max(0, (firstStart - Date.now()) / 3600000);
        const policyMath = applyCancellationPolicyRefund({
          collectedVnd: Math.max(0, sub.allocatedCollectedVnd - sub.allocatedRefundedVnd),
          totalChargeVnd: sub.allocatedChargeVnd,
          policy: sub.cancellationPolicy,
          hoursBeforeStart,
          isProviderFault: false,
        });

        let nextLedger = [...state.ledgerEntries];
        const nextRefunds = [...state.refundRecords];

        if (policyMath.refundEligibleVnd > 0) {
          const refRes = appendLedgerEntry(nextLedger, {
            idempotencyKey: `cancel-ref:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'REFUND_COMPLETED',
            amountVnd: policyMath.refundEligibleVnd,
            direction: 'DEBIT',
            description: `Simulated refund (${sub.cancellationPolicy}, capped at collected)`,
            nowIso,
          });
          if (!refRes.ok) return { ok: false, reason: `LEDGER_FAILED:${refRes.reason}` };
          nextLedger = refRes.entries;

          nextRefunds.unshift({
            refundId: `RF-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
            idempotencyKey: `cancel-ref:${subOrderId}`,
            masterOrderId,
            subOrderId,
            requestedAmountVnd: policyMath.refundEligibleVnd,
            approvedAmountVnd: policyMath.refundEligibleVnd,
            completedAmountVnd: policyMath.refundEligibleVnd,
            status: 'COMPLETED',
            reason: `Customer cancellation (${sub.cancellationPolicy})`,
            simulatedLabel: 'SIMULATED_DEMO_REFUND',
            createdAtIso: nowIso,
            updatedAtIso: nowIso,
          });
        }

        if (policyMath.cancelledReceivableVnd > 0) {
          const adjRes = appendLedgerEntry(nextLedger, {
            idempotencyKey: `cancel-rcv:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'RECEIVABLE_CANCELLED',
            amountVnd: policyMath.cancelledReceivableVnd,
            direction: 'CREDIT',
            description: `Uncollected receivable cancelled on ${subOrderId}`,
            nowIso,
          });
          if (!adjRes.ok) return { ok: false, reason: `LEDGER_FAILED:${adjRes.reason}` };
          nextLedger = adjRes.entries;
        }

        // Release ONLY this sub-order's resource blocks
        const nextBlocks = state.resourceBlocks.map((b) =>
          sub.resourceBlockIds.includes(b.id) ? { ...b, status: 'CANCELLED' as const } : b
        );

        // Partial-reversal-safe per-sub-order commission reversal
        const nextCommissionLedger = state.commissionLedger.map((rec) => {
          if (rec.subOrderId !== subOrderId) return rec;
          const rev = reverseCommissionAllocation({
            record: rec,
            reversalAmountVnd: rec.remainingCommissionVnd,
            reversalKey: `comm-rev:cancel:${subOrderId}`,
            nowIso,
          });
          if (rev.ok && rev.actualReversedVnd > 0) {
            const cr = appendLedgerEntry(nextLedger, {
              idempotencyKey: `comm-rev:cancel:${subOrderId}`,
              masterOrderId,
              subOrderId,
              type: 'COMMISSION_REVERSAL',
              amountVnd: rev.actualReversedVnd,
              direction: 'CREDIT',
              description: `Commission reversed on cancelled sub-order ${subOrderId}`,
              nowIso,
            });
            if (cr.ok) nextLedger = cr.entries;
          }
          return rev.record;
        });

        const nextSubs = order.subOrders.map((s) =>
          s.subOrderId === subOrderId
            ? {
                ...s,
                confirmationStatus: 'CANCELLED' as const,
                fulfillmentStatus: 'CANCELLED' as const,
                refundStatus: policyMath.refundEligibleVnd > 0 ? ('COMPLETED' as const) : ('NONE' as const),
                allocatedRefundedVnd: s.allocatedRefundedVnd + policyMath.refundEligibleVnd,
                allocatedOutstandingVnd: 0,
                items: s.items.map((it) => ({ ...it, status: 'CANCELLED' as const })),
              }
            : s
        );

        const nextOrder = recalcMasterFromLedger({ ...order, subOrders: nextSubs }, nextLedger);
        set({
          resourceBlocks: nextBlocks,
          ledgerEntries: nextLedger,
          commissionLedger: nextCommissionLedger,
          refundRecords: nextRefunds,
          structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === masterOrderId ? nextOrder : o)),
          analyticsEvents: [makeAnalytics('booking_cancelled', { valueVnd: sub.allocatedChargeVnd }), ...state.analyticsEvents].slice(0, 500),
          auditLogs: [
            makeAudit('customer', 'SUBORDER_CANCELLED', subOrderId, `refund=${policyMath.refundEligibleVnd}, cancelledReceivable=${policyMath.cancelledReceivableVnd}`),
            ...state.auditLogs,
          ].slice(0, 300),
        });

        return { ok: true };
      },

      providerRejectSubOrder: (masterOrderId, subOrderId) => {
        const state = get();
        const order = state.structuredOrders.find((o) => o.masterOrderId === masterOrderId);
        const sub = order?.subOrders.find((s) => s.subOrderId === subOrderId);
        if (!order || !sub) return { ok: false, reason: 'NOT_FOUND' };
        if (!validateBookingTransition(sub.confirmationStatus, 'REJECTED')) {
          return { ok: false, reason: 'INVALID_TRANSITION' };
        }

        const nowIso = new Date().toISOString();
        // Provider fault: refund strictly capped at eligible collected cash!
        const policyMath = applyCancellationPolicyRefund({
          collectedVnd: Math.max(0, sub.allocatedCollectedVnd - sub.allocatedRefundedVnd),
          totalChargeVnd: sub.allocatedChargeVnd,
          policy: sub.cancellationPolicy,
          hoursBeforeStart: 100,
          isProviderFault: true,
        });

        let nextLedger = [...state.ledgerEntries];
        const nextRefunds = [...state.refundRecords];

        if (policyMath.refundEligibleVnd > 0) {
          const refRes = appendLedgerEntry(nextLedger, {
            idempotencyKey: `rej-ref:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'REFUND_COMPLETED',
            amountVnd: policyMath.refundEligibleVnd,
            direction: 'DEBIT',
            description: `Provider rejection refund (capped at collected ${policyMath.refundEligibleVnd} VND)`,
            nowIso,
          });
          if (!refRes.ok) return { ok: false, reason: `LEDGER_FAILED:${refRes.reason}` };
          nextLedger = refRes.entries;

          nextRefunds.unshift({
            refundId: `RF-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
            idempotencyKey: `rej-ref:${subOrderId}`,
            masterOrderId,
            subOrderId,
            requestedAmountVnd: policyMath.refundEligibleVnd,
            approvedAmountVnd: policyMath.refundEligibleVnd,
            completedAmountVnd: policyMath.refundEligibleVnd,
            status: 'COMPLETED',
            reason: 'Provider rejection (simulated refund)',
            simulatedLabel: 'SIMULATED_DEMO_REFUND',
            createdAtIso: nowIso,
            updatedAtIso: nowIso,
          });
        }

        if (policyMath.cancelledReceivableVnd > 0) {
          const adjRes = appendLedgerEntry(nextLedger, {
            idempotencyKey: `rej-rcv:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'RECEIVABLE_CANCELLED',
            amountVnd: policyMath.cancelledReceivableVnd,
            direction: 'CREDIT',
            description: `Uncollected receivable cancelled on provider rejection (${subOrderId})`,
            nowIso,
          });
          if (!adjRes.ok) return { ok: false, reason: `LEDGER_FAILED:${adjRes.reason}` };
          nextLedger = adjRes.entries;
        }

        // Reverse eligible commission on provider rejection!
        const nextCommissionLedger = state.commissionLedger.map((rec) => {
          if (rec.subOrderId !== subOrderId) return rec;
          const rev = reverseCommissionAllocation({
            record: rec,
            reversalAmountVnd: rec.remainingCommissionVnd,
            reversalKey: `comm-rev:reject:${subOrderId}`,
            nowIso,
          });
          if (rev.ok && rev.actualReversedVnd > 0) {
            const cr = appendLedgerEntry(nextLedger, {
              idempotencyKey: `comm-rev:reject:${subOrderId}`,
              masterOrderId,
              subOrderId,
              type: 'COMMISSION_REVERSAL',
              amountVnd: rev.actualReversedVnd,
              direction: 'CREDIT',
              description: `Commission reversed on provider rejection ${subOrderId}`,
              nowIso,
            });
            if (cr.ok) nextLedger = cr.entries;
          }
          return rev.record;
        });

        const nextBlocks = state.resourceBlocks.map((b) =>
          sub.resourceBlockIds.includes(b.id) ? { ...b, status: 'CANCELLED' as const } : b
        );

        const nextSubs = order.subOrders.map((s) =>
          s.subOrderId === subOrderId
            ? {
                ...s,
                confirmationStatus: 'REJECTED' as const,
                fulfillmentStatus: 'CANCELLED' as const,
                refundStatus: policyMath.refundEligibleVnd > 0 ? ('COMPLETED' as const) : ('NONE' as const),
                allocatedRefundedVnd: s.allocatedRefundedVnd + policyMath.refundEligibleVnd,
                allocatedOutstandingVnd: 0,
                items: s.items.map((it) => ({ ...it, status: 'REJECTED' as const })),
              }
            : s
        );

        const nextOrder = recalcMasterFromLedger({ ...order, subOrders: nextSubs }, nextLedger);
        set({
          resourceBlocks: nextBlocks,
          ledgerEntries: nextLedger,
          commissionLedger: nextCommissionLedger,
          refundRecords: nextRefunds,
          structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === masterOrderId ? nextOrder : o)),
          analyticsEvents: [makeAnalytics('provider_rejected', { valueVnd: sub.allocatedChargeVnd }), ...state.analyticsEvents].slice(0, 500),
          auditLogs: [
            makeAudit(sub.providerId, 'SUBORDER_REJECTED', subOrderId, `refund=${policyMath.refundEligibleVnd}, cancelledReceivable=${policyMath.cancelledReceivableVnd}`),
            ...state.auditLogs,
          ].slice(0, 300),
        });

        return { ok: true };
      },

      providerAcceptSubOrder: (masterOrderId, subOrderId) => {
        const state = get();
        const order = state.structuredOrders.find((o) => o.masterOrderId === masterOrderId);
        const sub = order?.subOrders.find((s) => s.subOrderId === subOrderId);
        if (!order || !sub) return { ok: false, reason: 'NOT_FOUND' };
        if (!validateBookingTransition(sub.confirmationStatus, 'CONFIRMED')) {
          return { ok: false, reason: 'INVALID_TRANSITION' };
        }
        const nowIso = new Date().toISOString();
        const nextSubs = order.subOrders.map((s) =>
          s.subOrderId === subOrderId
            ? {
                ...s,
                confirmationStatus: 'CONFIRMED' as const,
                items: s.items.map((it) => ({ ...it, status: 'CONFIRMED' as const })),
              }
            : s
        );
        const nextCommissionLedger = state.commissionLedger.map((c) =>
          c.subOrderId === subOrderId && c.status === 'ESTIMATED'
            ? { ...c, status: 'ELIGIBLE' as const, eligibleCommissionVnd: c.remainingCommissionVnd, updatedAtIso: nowIso }
            : c
        );
        const nextOrder = recalcMasterFromLedger({ ...order, subOrders: nextSubs }, state.ledgerEntries);
        set({
          structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === masterOrderId ? nextOrder : o)),
          commissionLedger: nextCommissionLedger,
          analyticsEvents: [makeAnalytics('provider_accepted', { valueVnd: sub.allocatedChargeVnd }), ...state.analyticsEvents].slice(0, 500),
          auditLogs: [makeAudit(sub.providerId, 'SUBORDER_ACCEPTED', subOrderId, 'Confirmed by partner'), ...state.auditLogs].slice(0, 300),
        });
        return { ok: true };
      },

      completeSubOrder: (masterOrderId, subOrderId) => {
        const state = get();
        const order = state.structuredOrders.find((o) => o.masterOrderId === masterOrderId);
        const sub = order?.subOrders.find((s) => s.subOrderId === subOrderId);
        if (!order || !sub) return { ok: false, reason: 'NOT_FOUND' };
        if (!validateBookingTransition(sub.confirmationStatus, 'COMPLETED')) {
          return { ok: false, reason: 'INVALID_TRANSITION' };
        }
        const nextSubs = order.subOrders.map((s) =>
          s.subOrderId === subOrderId
            ? {
                ...s,
                confirmationStatus: 'COMPLETED' as const,
                fulfillmentStatus: 'COMPLETED' as const,
                items: s.items.map((it) => ({ ...it, status: 'COMPLETED' as const })),
              }
            : s
        );
        const nextOrder = recalcMasterFromLedger({ ...order, subOrders: nextSubs }, state.ledgerEntries);
        set({
          structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === masterOrderId ? nextOrder : o)),
          auditLogs: [makeAudit(sub.providerId, 'SUBORDER_COMPLETED', subOrderId, 'Fulfillment completed'), ...state.auditLogs].slice(0, 300),
        });
        return { ok: true };
      },

      transitionRefundRecord: (refundId, nextStatus) => {
        const state = get();
        const rec = state.refundRecords.find((r) => r.refundId === refundId);
        if (!rec) return { ok: false, reason: 'NOT_FOUND' };
        const allowed: Record<RefundLifecycleStatusV40, RefundLifecycleStatusV40[]> = {
          REQUESTED: ['APPROVED', 'FAILED'],
          APPROVED: ['COMPLETED', 'FAILED'],
          COMPLETED: [],
          FAILED: [],
        };
        if (!allowed[rec.status].includes(nextStatus)) {
          return { ok: false, reason: 'INVALID_REFUND_TRANSITION' };
        }
        set({
          refundRecords: state.refundRecords.map((r) =>
            r.refundId === refundId
              ? {
                  ...r,
                  status: nextStatus,
                  approvedAmountVnd: nextStatus === 'APPROVED' || nextStatus === 'COMPLETED' ? r.requestedAmountVnd : r.approvedAmountVnd,
                  completedAmountVnd: nextStatus === 'COMPLETED' ? r.requestedAmountVnd : r.completedAmountVnd,
                  updatedAtIso: new Date().toISOString(),
                }
              : r
          ),
        });
        return { ok: true };
      },

      appendOrderFinancialEvent: (input) => {
        const state = get();
        const order = state.structuredOrders.find((o) => o.masterOrderId === input.masterOrderId);
        if (!order) return { ok: false, reason: 'NOT_FOUND' };

        const res = appendLedgerEntry(state.ledgerEntries, {
          ...input,
          direction: input.type === 'REFUND_COMPLETED' || input.type === 'SERVICE_CHARGE' ? 'DEBIT' : 'CREDIT',
        });
        if (!res.ok) return { ok: false, reason: res.reason };

        const nextOrder = recalcMasterFromLedger(order, res.entries);
        set({
          ledgerEntries: res.entries,
          structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === input.masterOrderId ? nextOrder : o)),
        });
        return { ok: true };
      },

      upsertCatalogService: (service) =>
        set((s) => {
          const existing = s.unifiedCatalog.find((c) => c.serviceId === service.serviceId);
          const nextRev = existing ? (existing.catalogRevision ?? 1) + 1 : (service.catalogRevision ?? 1);
          const nextSvc: UnifiedCatalogService = { ...service, catalogRevision: nextRev };
          return {
            unifiedCatalog: existing
              ? s.unifiedCatalog.map((c) => (c.serviceId === service.serviceId ? nextSvc : c))
              : [nextSvc, ...s.unifiedCatalog],
            auditLogs: [
              makeAudit(service.providerId, existing ? 'CATALOG_UPDATED' : 'CATALOG_CREATED', service.serviceId, `${service.name.en} rev=${nextRev}`),
              ...s.auditLogs,
            ].slice(0, 300),
          };
        }),

      updateResourceCapacity: (resourceId, capacity, active) => {
        if (!Number.isFinite(capacity) || Math.trunc(capacity) < 0) return false;
        const state = get();
        if (!state.resourceInventory.some((r) => r.id === resourceId)) return false;
        set({
          resourceInventory: state.resourceInventory.map((r) =>
            r.id === resourceId
              ? { ...r, capacity: Math.trunc(capacity), active: active !== undefined ? active : r.active }
              : r
          ),
          auditLogs: [
            makeAudit('partner', 'INVENTORY_UPDATED', resourceId, `capacity=${Math.trunc(capacity)}`),
            ...state.auditLogs,
          ].slice(0, 300),
        });
        broadcastInventoryChange(resourceId, 'CAPACITY_UPDATED');
        return true;
      },

      archiveResource: (resourceId) => {
        const state = get();
        const exists = state.resourceInventory.some((r) => r.id === resourceId);
        if (!exists) return { ok: false, reason: 'NOT_FOUND' };
        const hasActiveBlock = state.resourceBlocks.some(
          (b) => b.resourceId === resourceId && b.status === 'CONFIRMED' && b.endMs > Date.now()
        );
        if (hasActiveBlock) {
          return { ok: false, reason: 'ACTIVE_RESERVATIONS_EXIST' };
        }
        set({
          resourceInventory: state.resourceInventory.map((r) =>
            r.id === resourceId ? { ...r, active: false, capacity: 0 } : r
          ),
          auditLogs: [makeAudit('partner', 'RESOURCE_ARCHIVED', resourceId, 'Archived safely without deleting history'), ...state.auditLogs].slice(0, 300),
        });
        broadcastInventoryChange(resourceId, 'ARCHIVED');
        return { ok: true };
      },

      addMaintenanceBlock: (input) => {
        const res = get().resourceInventory.find((r) => r.id === input.resourceId);
        if (res && res.supplierId && input.providerId !== res.supplierId) {
          throw new Error(`CROSS_PROVIDER_MAINTENANCE_FORBIDDEN:${input.resourceId}`);
        }
        const block: MaintenanceBlockV45 = {
          ...input,
          blockId: `mnt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          createdAtIso: new Date().toISOString(),
        };
        set((s) => ({
          maintenanceBlocks: [block, ...s.maintenanceBlocks],
          auditLogs: [makeAudit(input.providerId, 'MAINTENANCE_BLOCK_ADDED', input.resourceId, input.reason), ...s.auditLogs].slice(0, 300),
        }));
        broadcastInventoryChange(input.resourceId, 'MAINTENANCE_ADDED');
        return block;
      },

      removeMaintenanceBlock: (blockId) =>
        set((s) => ({ maintenanceBlocks: s.maintenanceBlocks.filter((m) => m.blockId !== blockId) })),

      issueQuote: (input) => {
        const state = get();
        const res = createAuthoritativeQuote({
          ...input,
          catalog: state.unifiedCatalog,
          ttlMs: input.ttlMs ?? DEFAULT_QUOTE_TTL_MS,
        });
        if (!res.ok || !res.quote) return { ok: false, reason: res.reason };
        set({
          quotes: [res.quote, ...state.quotes].slice(0, 100),
          quoteIntentMap: input.checkoutIntentId
            ? { ...state.quoteIntentMap, [res.quote.quoteId]: input.checkoutIntentId }
            : state.quoteIntentMap,
        });
        return { ok: true, quote: res.quote };
      },

      createHoldForQuote: ({ quoteId, ttlMs, nowMs }) => {
        const state = get();
        const quote = state.quotes.find((q) => q.quoteId === quoteId);
        if (!quote) return { ok: false, reason: 'MISSING_QUOTE' };
        const resourcesById: Record<string, SharedResource> = {};
        for (const r of state.resourceInventory) resourcesById[r.id] = r;
        const holdRes = createAuthoritativeHold({
          quote,
          resourcesById,
          existingBlocks: state.resourceBlocks,
          maintenanceBlocks: state.maintenanceBlocks,
          ttlMs: ttlMs ?? DEFAULT_HOLD_TTL_MS,
          nowMs,
        });
        if (!holdRes.ok || !holdRes.hold) return { ok: false, reason: holdRes.reason };
        set({
          holds: [holdRes.hold, ...state.holds].slice(0, 100),
          resourceBlocks: [...(holdRes.newBlocks ?? []), ...state.resourceBlocks],
        });
        broadcastInventoryChange(quoteId, 'HOLD_CREATED');
        return { ok: true, hold: holdRes.hold };
      },

      releaseHoldById: (holdId, options) => {
        const state = get();
        const hold = state.holds.find((h) => h.holdId === holdId);
        // Idempotent & safe: never touch missing, already inactive, or CONVERTED (confirmed) holds
        if (!hold || hold.status !== 'ACTIVE') return false;
        if (options?.sessionId) {
          const quote = state.quotes.find((q) => q.quoteId === hold.quoteId);
          if (quote && quote.sessionId !== options.sessionId) return false;
        }
        set({
          holds: state.holds.map((h) => (h.holdId === holdId ? { ...h, status: 'RELEASED' as const } : h)),
          resourceBlocks: state.resourceBlocks.filter((b) => !(b.refId === holdId && b.status !== 'CONFIRMED')),
        });
        broadcastInventoryChange(holdId, 'HOLD_RELEASED');
        return true;
      },

      expireStaleHolds: (nowMs) => {
        const state = get();
        const res = expireStaleHoldsV50({
          holds: state.holds,
          blocks: state.resourceBlocks,
          nowMs,
        });
        if (res.expiredHoldIds.length > 0) {
          set({ holds: res.holds, resourceBlocks: res.blocks });
          broadcastInventoryChange('batch', 'HOLDS_EXPIRED');
        }
        return res.expiredHoldIds;
      },

      // Strictly atomic replacement: verify replacement hold succeeds BEFORE releasing old hold!
      replaceHoldForQuote: ({ oldHoldId, newQuoteId, ttlMs, nowMs }) => {
        const state = get();
        const newQuote = state.quotes.find((q) => q.quoteId === newQuoteId);
        if (!newQuote) return { ok: false, reason: 'MISSING_QUOTE' };
        const oldHold = state.holds.find((h) => h.holdId === oldHoldId);
        if (oldHold?.status === 'CONVERTED') {
          return { ok: false, reason: 'OLD_HOLD_ALREADY_CONVERTED' };
        }
        if (oldHold) {
          const oldQuote = state.quotes.find((q) => q.quoteId === oldHold.quoteId);
          if (oldQuote && oldQuote.sessionId !== newQuote.sessionId) {
            return { ok: false, reason: 'SESSION_MISMATCH' };
          }
        }
        const resourcesById: Record<string, SharedResource> = {};
        for (const r of state.resourceInventory) resourcesById[r.id] = r;
        const blocksWithoutOld = state.resourceBlocks.filter(
          (b) => !(b.refId === oldHoldId && b.status !== 'CONFIRMED')
        );
        const holdRes = createAuthoritativeHold({
          quote: newQuote,
          resourcesById,
          existingBlocks: blocksWithoutOld,
          maintenanceBlocks: state.maintenanceBlocks,
          ttlMs: ttlMs ?? DEFAULT_HOLD_TTL_MS,
          nowMs,
        });
        if (!holdRes.ok || !holdRes.hold) {
          // Old hold remains untouched!
          return { ok: false, reason: holdRes.reason };
        }
        set({
          holds: [
            holdRes.hold,
            ...state.holds.map((h) =>
              h.holdId === oldHoldId && h.status === 'ACTIVE' ? { ...h, status: 'REPLACED' as const } : h
            ),
          ].slice(0, 100),
          resourceBlocks: [...(holdRes.newBlocks ?? []), ...blocksWithoutOld],
        });
        broadcastInventoryChange(newQuoteId, 'HOLD_REPLACED');
        return { ok: true, hold: holdRes.hold };
      },

      issueGiftPass: (input) => {
        const pass = issueGiftPassV50(input);
        set((s) => ({ giftPasses: [pass, ...s.giftPasses].slice(0, 50) }));
        return pass;
      },

      redeemGiftPass: ({ giftPassId, idempotencyKey, category, serviceId, nowMs }) => {
        const state = get();
        const target = state.giftPasses.find((g) => g.giftPassId === giftPassId);
        if (!target) return { ok: false, reason: 'GIFT_PASS_NOT_FOUND' };
        const res = redeemGiftPassV50({ pass: target, idempotencyKey, category, serviceId, nowMs });
        if (!res.ok || !res.updated) return { ok: false, reason: res.reason };
        set({
          giftPasses: state.giftPasses.map((g) => (g.giftPassId === giftPassId ? res.updated! : g)),
        });
        return { ok: true, pass: res.updated };
      },

      addGroupExpenseSplitV50: ({ groupId, title, paidByParticipantId, totalAmountVnd, mode, percentagesBps, customAmountsVnd }) => {
        const state = get();
        const trip = state.groupTrips.find((g) => g.groupId === groupId);
        if (!trip) return { ok: false, reason: 'GROUP_NOT_FOUND' };
        const allocRes = allocateTogetherExpenseV50({
          participantIds: trip.participants.map((p) => p.participantId),
          totalAmountVnd,
          mode,
          percentagesBps,
          customAmountsVnd,
        });
        if (!allocRes.ok) return { ok: false, reason: allocRes.reason };
        const expense: GroupExpenseV35 = {
          expenseId: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          title: title.trim() || 'Shared expense',
          paidByParticipantId,
          totalAmountVnd: Math.round(totalAmountVnd),
          splitMode: mode === 'equal' ? 'equal' : 'custom',
          allocations: allocRes.allocations,
          createdAtIso: new Date().toISOString(),
        };
        set({
          groupTrips: state.groupTrips.map((g) =>
            g.groupId === groupId ? { ...g, expenses: [expense, ...g.expenses] } : g
          ),
        });
        return { ok: true };
      },

      signInDemoCustomer: (name = 'Minh Nguyen (Demo)', email = 'demo@ntrip.local') => {
        if (!APP_CONFIG.allowDemoData) {
          throw new Error('DEMO_AUTH_DISABLED_IN_PRODUCTION');
        }
        const profile: DemoCustomerProfileV50 = {
          customerId: 'cust-demo-v5',
          displayName: name,
          email,
          phone: '0900000001',
          signedInAtIso: new Date().toISOString(),
          isDemoSynthetic: true,
        };
        set({ demoCustomer: profile });
        return profile;
      },

      signOutDemoCustomer: () => set({ demoCustomer: null }),

      createReferralLink: (input) => {
        const code = `NT-${input.sourcePartnerId.slice(-4).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const link: LocalReferralLinkV45 = {
          referralId: `ref-${Date.now()}`,
          code,
          sourcePartnerId: input.sourcePartnerId,
          sourcePartnerName: input.sourcePartnerName,
          targetServiceId: input.targetServiceId,
          targetProviderId: input.targetProviderId,
          commissionRatePercent: Math.max(0, Math.min(25, input.commissionRatePercent ?? 5)),
          clicks: 0,
          conversions: 0,
          createdAtIso: new Date().toISOString(),
          isDemo: true,
        };
        set((s) => ({ referralLinks: [link, ...s.referralLinks] }));
        return link;
      },

      recordReferralClick: (code) => {
        const state = get();
        const target = state.referralLinks.find((l) => l.code.toUpperCase() === code.trim().toUpperCase());
        if (!target) return false;
        set({
          referralLinks: state.referralLinks.map((l) => (l.referralId === target.referralId ? { ...l, clicks: l.clicks + 1 } : l)),
          analyticsEvents: [makeAnalytics('referral_click', { serviceId: target.targetServiceId }), ...state.analyticsEvents].slice(0, 500),
        });
        return true;
      },

      addPersonalDayItem: (item) => {
        const rec: PersonalDayItemV45 = {
          ...item,
          id: `pd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          orderIndex: get().personalDayItems.length,
        };
        set((s) => ({ personalDayItems: [...s.personalDayItems, rec] }));
        return rec;
      },

      reorderPersonalDayItem: (fromIdx, toIdx) =>
        set((s) => {
          const list = [...s.personalDayItems];
          if (fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length) return s;
          const [moved] = list.splice(fromIdx, 1);
          list.splice(toIdx, 0, moved);
          return { personalDayItems: list.map((it, idx) => ({ ...it, orderIndex: idx })) };
        }),

      removePersonalDayItem: (id) =>
        set((s) => ({ personalDayItems: s.personalDayItems.filter((it) => it.id !== id) })),

      updatePreferences: (patch) =>
        set((s) => ({ travelPreferences: { ...s.travelPreferences, ...patch } })),

      resetPersonalization: () =>
        set({
          savedCatalogIds: [],
          followedCreatorIds: [],
          travelPreferences: { favoriteCategories: [], favoriteDestinations: [], preferredTimeSlot: 'flexible' },
        }),

      registerDemoPartner: (input) => {
        const partnerId = `ptr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const svcId = `svc-${partnerId}-1`;
        const resId = `res-${partnerId}-1`;
        const duration = Math.max(15, Math.round(input.serviceDurationMinutes));
        const price = Math.max(0, Math.round(input.servicePriceVnd));
        const cat = mapPartnerCategoryToCatalog(input.category);

        const partner: DemoPartnerRecord = {
          partnerId,
          businessName: input.businessName.trim(),
          category: input.category,
          destinationSlug: input.destinationSlug,
          branchName: input.branchName.trim() || 'Main Branch',
          contactEmail: input.contactEmail.trim(),
          openingHours: input.openingHours.trim() || '08:00–22:00',
          verificationStatus: 'DEMO_VERIFIED',
          commissionRatePercent: 10,
          services: [
            {
              serviceId: svcId,
              title: input.serviceTitle.trim(),
              durationMinutes: duration,
              priceVnd: price,
              confirmationMode: 'PROVIDER_APPROVAL',
              active: true,
            },
          ],
          createdAtIso: new Date().toISOString(),
          isDemo: true,
        };

        // Immediately publish partner resource + service into SINGLE unified catalog & inventory!
        const newResource: SharedResource = {
          id: resId,
          kind: cat === 'accommodation' ? 'room' : cat === 'mobility' ? 'vehicle' : cat === 'spa' ? 'spa_bed' : cat === 'workshop' ? 'workshop_seat' : 'table',
          supplierId: partnerId,
          branchId: input.destinationSlug,
          capacity: 2,
          active: true,
        };

        const newCatalogItem: UnifiedCatalogService = {
          serviceId: svcId,
          variantId: `${svcId}-v1`,
          providerId: partnerId,
          providerName: partner.businessName,
          branchId: input.destinationSlug,
          venueId: partnerId,
          destinationSlug: input.destinationSlug,
          category: cat,
          name: {
            vi: input.serviceTitle.trim(),
            en: input.serviceTitle.trim(),
            zh: input.serviceTitle.trim(),
            ja: input.serviceTitle.trim(),
          },
          description: {
            vi: `${partner.businessName} (${partner.branchName}) — Dịch vụ đối tác Demo.`,
            en: `${partner.businessName} (${partner.branchName}) — Demo partner service.`,
            zh: `${partner.businessName}（${partner.branchName}）— 演示伙伴服务。`,
            ja: `${partner.businessName}（${partner.branchName}）— デモパートナーサービス。`,
          },
          images: ['/images/dalat-mist.jpg'],
          priceVnd: price,
          priceUnit: cat === 'accommodation' ? 'per_night' : cat === 'mobility' ? 'per_24h' : 'per_session',
          activityDurationMinutes: duration,
          resourceOccupancyMinutes: cat === 'accommodation' ? 1320 : cat === 'mobility' ? 1440 : duration,
          blocksGuest: cat !== 'accommodation' && cat !== 'mobility',
          prepMinutes: 10,
          cleanupMinutes: 10,
          minQty: 1,
          maxQty: 4,
          maxGuests: 4,
          allowChildren: true,
          requiredResources: [{ resourceId: resId, resourceKind: newResource.kind, quantity: 1, label: partner.businessName }],
          optionalResources: [],
          openingHourStart: 8,
          openingHourEnd: 22,
          confirmationMode: 'PROVIDER_APPROVAL',
          cancellationPolicy: 'free_24h',
          modifiers: [],
          addOns: [],
          publicationStatus: 'PUBLISHED',
          tags: [cat, 'new_partner'],
          district: partner.branchName,
          distanceKmEstimate: 1.5,
          isDemo: true,
        };

        set((s) => ({
          demoPartners: [partner, ...s.demoPartners],
          resourceInventory: [newResource, ...s.resourceInventory],
          unifiedCatalog: [newCatalogItem, ...s.unifiedCatalog],
          auditLogs: [makeAudit(partnerId, 'PARTNER_REGISTERED', partnerId, partner.businessName), ...s.auditLogs].slice(0, 300),
        }));
        return partner;
      },

      toggleConciergeVenue: (propertyId, venueId) =>
        set((s) => {
          const current = s.conciergeCuratedVenueIds[propertyId] ?? [];
          const next = current.includes(venueId) ? current.filter((id) => id !== venueId) : [...current, venueId];
          return { conciergeCuratedVenueIds: { ...s.conciergeCuratedVenueIds, [propertyId]: next } };
        }),

      toggleSaveCatalog: (serviceId) =>
        set((s) => ({
          savedCatalogIds: s.savedCatalogIds.includes(serviceId)
            ? s.savedCatalogIds.filter((id) => id !== serviceId)
            : [...s.savedCatalogIds, serviceId],
        })),

      toggleFollowCreator: (creatorId) =>
        set((s) => ({
          followedCreatorIds: s.followedCreatorIds.includes(creatorId)
            ? s.followedCreatorIds.filter((id) => id !== creatorId)
            : [...s.followedCreatorIds, creatorId],
        })),

      createSupportRequest: (subject, message, masterOrderId) => {
        const req: CustomerSupportRequestV40 = {
          requestId: `SUP-${Date.now()}`,
          masterOrderId,
          subject: subject.trim(),
          message: message.trim(),
          status: 'OPEN_DEMO',
          createdAtIso: new Date().toISOString(),
        };
        set((s) => ({ supportRequests: [req, ...s.supportRequests] }));
        return req;
      },

      trackAnalyticsEvent: (event) =>
        set((s) => ({
          analyticsEvents: [
            {
              ...event,
              eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              createdAtIso: new Date().toISOString(),
            },
            ...s.analyticsEvents,
          ].slice(0, 500),
        })),

      createGroupTrip: (input) => {
        const names = input.participantNames.map((n) => n.trim()).filter(Boolean);
        const participants = (names.length > 0 ? names : ['Minh', 'Lan']).map((name, i) => ({
          participantId: `gp-${i + 1}-${Date.now()}`,
          name,
          isOrganizer: i === 0,
          budgetVnd: Math.round(input.sharedBudgetVnd / Math.max(1, names.length || 2)),
        }));
        const trip: GroupTripV35 = {
          groupId: `grp-${Date.now()}`,
          title: input.title.trim(),
          destinationSlug: input.destinationSlug,
          startDateIso: input.startDateIso,
          participants,
          sharedBudgetVnd: Math.max(0, Math.round(input.sharedBudgetVnd)),
          activityVotes: {},
          expenses: [],
          createdAtIso: new Date().toISOString(),
          isDemoLocalOnly: true,
        };
        set((s) => ({ groupTrips: [trip, ...s.groupTrips] }));
        return trip;
      },

      addGroupExpenseEqualSplit: (groupId, title, paidByParticipantId, totalAmountVnd) => {
        const state = get();
        const group = state.groupTrips.find((g) => g.groupId === groupId);
        if (!group || group.participants.length === 0 || !Number.isFinite(totalAmountVnd) || totalAmountVnd <= 0) {
          return false;
        }
        const total = Math.round(totalAmountVnd);
        const n = group.participants.length;
        const baseShare = Math.floor(total / n);
        let remainder = total - baseShare * n;
        const allocations: Record<string, number> = {};
        for (const p of group.participants) {
          const extra = remainder > 0 ? 1 : 0;
          if (remainder > 0) remainder -= 1;
          allocations[p.participantId] = baseShare + extra;
        }
        const expense: GroupExpenseV35 = {
          expenseId: `exp-${Date.now()}`,
          title: title.trim(),
          paidByParticipantId,
          totalAmountVnd: total,
          splitMode: 'equal',
          allocations,
          createdAtIso: new Date().toISOString(),
        };
        set({
          groupTrips: state.groupTrips.map((g) =>
            g.groupId === groupId ? { ...g, expenses: [expense, ...g.expenses] } : g
          ),
        });
        return true;
      },

      toggleGroupActivityVote: (groupId, activityLabel, participantId) =>
        set((s) => ({
          groupTrips: s.groupTrips.map((g) => {
            if (g.groupId !== groupId) return g;
            const votes = g.activityVotes[activityLabel] ?? [];
            const nextVotes = votes.includes(participantId)
              ? votes.filter((v) => v !== participantId)
              : [...votes, participantId];
            return { ...g, activityVotes: { ...g.activityVotes, [activityLabel]: nextVotes } };
          }),
        })),

      resetV35: () => {
        if (!APP_CONFIG.allowDemoData) return;
        set({
          schemaVersion: V50_SCHEMA_VERSION,
          resourceInventory: buildInitialResources(),
          resourceBlocks: [],
          maintenanceBlocks: [],
          quotes: [],
          holds: [],
          unifiedCatalog: buildInitialUnifiedCatalog(),
          structuredOrders: [],
          ledgerEntries: [],
          commissionLedger: [],
          refundRecords: [],
          processedIdempotencyKeys: [],
          redeemedPromoCodes: [],
          rewardsPointsDemo: 0,
          rewardsLedgerDemo: [],
          demoPartners: [],
          creatorAttributions: [],
          referralLinks: [],
          referralAttributions: [],
          groupTrips: [],
          personalDayItems: [],
          travelPreferences: {
            favoriteCategories: [],
            favoriteDestinations: [],
            preferredTimeSlot: 'flexible',
          },
          conciergeCuratedVenueIds: {},
          analyticsEvents: [],
          auditLogs: [],
          savedCatalogIds: [],
          followedCreatorIds: [],
          supportRequests: [],
          giftPasses: [],
          demoCustomer: null,
          quoteIntentMap: {},
        });
      },
    }),
    {
      name: V35_PERSIST_KEY,
      version: V50_SCHEMA_VERSION,
      migrate: (persisted) => {
        const upgraded = migratePersistedV35ToV45(persisted as Record<string, unknown>);
        return {
          ...upgraded,
          schemaVersion: V50_SCHEMA_VERSION,
          giftPasses: Array.isArray((upgraded as Record<string, unknown>).giftPasses)
            ? (upgraded as Record<string, unknown>).giftPasses
            : [],
          demoCustomer: (upgraded as Record<string, unknown>).demoCustomer ?? null,
          quoteIntentMap:
            (upgraded as Record<string, unknown>).quoteIntentMap &&
            typeof (upgraded as Record<string, unknown>).quoteIntentMap === 'object'
              ? (upgraded as Record<string, unknown>).quoteIntentMap
              : {},
        };
      },
      storage: createJSONStorage(() => safeStorage),
    }
  )
);
