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
import type { CurrencyCode } from '@/types';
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
  validationContext?: CheckoutValidationContextV40;
  items: StructuredBundleItem[];
}

export interface NTripV35StoreState {
  resourceInventory: SharedResource[];
  resourceBlocks: ResourceBlock[];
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
  groupTrips: GroupTripV35[];
  conciergeCuratedVenueIds: Record<string, string[]>;
  analyticsEvents: AnalyticsEventV40[];
  auditLogs: AuditLogEntryV40[];
  savedCatalogIds: string[];
  followedCreatorIds: string[];
  supportRequests: CustomerSupportRequestV40[];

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
      resourceInventory: buildInitialResources(),
      resourceBlocks: [],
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
      groupTrips: [],
      conciergeCuratedVenueIds: {},
      analyticsEvents: [],
      auditLogs: [],
      savedCatalogIds: [],
      followedCreatorIds: [],
      supportRequests: [],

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

        // 1. Validate EVERY item BEFORE creating any order, block, ledger entry, or commission
        const resourcesById: Record<string, SharedResource | undefined> = {};
        for (const r of state.resourceInventory) resourcesById[r.id] = r;
        const tempBlocks: ResourceBlock[] = [...state.resourceBlocks];
        const guestWindows = new Map<number, Array<{ startMs: number; endMs: number }>>();

        for (const item of input.items) {
          if (item.confirmationMode === 'WALK_IN_ONLY') {
            return { ok: false, reason: 'WALK_IN_ONLY_NO_ADVANCE_BOOKING' };
          }
          if (!Number.isFinite(item.priceSnapshotVnd) || item.priceSnapshotVnd < 0) {
            return { ok: false, reason: 'INVALID_PRICE' };
          }
          if (!Number.isFinite(item.quantity) || Math.trunc(item.quantity) <= 0) {
            return { ok: false, reason: 'INVALID_QUANTITY' };
          }
          if (!Number.isFinite(item.startMs) || !Number.isFinite(item.endMs) || item.endMs <= item.startMs) {
            return { ok: false, reason: 'INVALID_INTERVAL' };
          }
          if (ctx?.enforceFutureDate && item.startMs < nowMs) {
            return { ok: false, reason: 'PAST_DATE_REJECTED' };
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

          // Authoritative resource availability, ownership, kind & capacity check
          if (item.selectedResources.length > 0) {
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

        // 2. Optional promotion validation
        const rawTotalChargeVnd = input.items.reduce((s, it) => s + Math.max(0, Math.round(it.priceSnapshotVnd)), 0);
        let discountVnd = 0;
        let redeemedCode: string | undefined;
        if (input.promoCode && input.promoCode.trim()) {
          const promoRes = evaluatePromotion({
            code: input.promoCode,
            subtotalVnd: rawTotalChargeVnd,
            categories: input.items.map((it) => (it.category === 'stay' ? 'accommodation' : it.category === 'decoration' ? 'event' : it.category === 'laundry' || it.category === 'shopping' ? 'other' : it.category) as CatalogServiceCategoryV40),
            providerIds: input.items.map((it) => it.providerId),
            guestCount: Math.max(...input.items.map((it) => it.guestIndex)) + 1,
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

        // 3. Build sub-orders with deterministic PROPORTIONAL deposit allocation
        const nowIso = new Date(nowMs).toISOString();
        const masterOrderId = `MO-${nowMs}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

        const groups = new Map<string, StructuredBundleItem[]>();
        for (const item of input.items) {
          const gk = `${item.providerId}::${item.venueId}`;
          groups.set(gk, [...(groups.get(gk) ?? []), item]);
        }
        const groupEntries = Array.from(groups.entries());
        const groupCharges = groupEntries.map(([, gItems]) =>
          gItems.reduce((s, it) => s + Math.max(0, Math.round(it.priceSnapshotVnd)), 0)
        );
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
          const chgRes = appendLedgerEntry(nextLedger, {
            idempotencyKey: `${key}:chg:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'SERVICE_CHARGE',
            amountVnd: subCharge,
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

        set({
          resourceBlocks: [...newBlocks, ...state.resourceBlocks],
          structuredOrders: [finalOrder, ...state.structuredOrders],
          ledgerEntries: nextLedger,
          commissionLedger: [...newCommissions, ...state.commissionLedger],
          processedIdempotencyKeys: [...state.processedIdempotencyKeys, key],
          redeemedPromoCodes: redeemedCode ? [...state.redeemedPromoCodes, redeemedCode] : state.redeemedPromoCodes,
          rewardsPointsDemo: state.rewardsPointsDemo + earnedPoints,
          rewardsLedgerDemo: rewardEntry ? [rewardEntry, ...state.rewardsLedgerDemo] : state.rewardsLedgerDemo,
          creatorAttributions: newAttributions,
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
            makeAudit('customer', 'ORDER_SUBMITTED', masterOrderId, `${subOrders.length} sub-orders, charge=${totalChargeVnd}, collected=${totalCollectedTarget}`),
            ...state.auditLogs,
          ].slice(0, 300),
        });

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
          const exists = s.unifiedCatalog.some((c) => c.serviceId === service.serviceId);
          return {
            unifiedCatalog: exists
              ? s.unifiedCatalog.map((c) => (c.serviceId === service.serviceId ? service : c))
              : [service, ...s.unifiedCatalog],
            auditLogs: [
              makeAudit(service.providerId, exists ? 'CATALOG_UPDATED' : 'CATALOG_CREATED', service.serviceId, service.name.en),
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
        return true;
      },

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

      resetV35: () =>
        set({
          resourceInventory: buildInitialResources(),
          resourceBlocks: [],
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
          groupTrips: [],
          conciergeCuratedVenueIds: {},
          analyticsEvents: [],
          auditLogs: [],
          savedCatalogIds: [],
          followedCreatorIds: [],
          supportRequests: [],
        }),
    }),
    {
      name: V35_PERSIST_KEY,
      storage: createJSONStorage(() => safeStorage),
    }
  )
);
