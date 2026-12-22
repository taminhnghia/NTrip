/**
 * NTrip V3.5.0 Persisted Transactional Store
 * Extends existing V1/V2 stores cleanly with:
 * - Shared resource inventory & persisted reservation blocks (released on cancel/expiry)
 * - Structured Master Orders & Sub-Orders preserving full bundle components
 * - Authoritative append-only integer-VND Financial Ledger with idempotency
 * - Independent Partner Self-Service registry (no NTrip Pro dependency)
 * - Creator/Venue QR Attribution & proportional commission reversals
 * - Local-only Group Trip & exact integer Split Bill
 * - Hotel Partner Local Concierge curated recommendations
 */

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/safeStorage';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { PROPERTIES } from '@/data/propertiesSeed';
import {
  appendLedgerEntry,
  resolveAuthoritativeStatus,
  summarizeLedger,
  validateBookingTransition,
} from '@/services/unifiedBookingEngine';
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

  // Mobility & transfer demo fleet pools
  resources.push(
    { id: 'res-veh-dalat-vision', kind: 'vehicle', supplierId: 'sup-dalat-mobility', branchId: 'da-lat', capacity: 4, active: true },
    { id: 'res-veh-dalat-transfer', kind: 'vehicle', supplierId: 'sup-dalat-mobility', branchId: 'da-lat', capacity: 2, active: true }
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
  items: StructuredBundleItem[];
}

export interface NTripV35StoreState {
  resourceInventory: SharedResource[];
  resourceBlocks: ResourceBlock[];
  structuredOrders: StructuredMasterOrder[];
  ledgerEntries: FinancialLedgerEntry[];
  processedIdempotencyKeys: string[];
  demoPartners: DemoPartnerRecord[];
  creatorAttributions: CreatorAttributionRecord[];
  groupTrips: GroupTripV35[];
  conciergeCuratedVenueIds: Record<string, string[]>;

  submitStructuredOrder: (input: SubmitStructuredOrderInput) => {
    ok: boolean;
    duplicate?: boolean;
    reason?: string;
    order?: StructuredMasterOrder;
  };
  cancelSubOrder: (masterOrderId: string, subOrderId: string) => { ok: boolean; reason?: string };
  providerRejectSubOrder: (masterOrderId: string, subOrderId: string) => { ok: boolean; reason?: string };
  providerAcceptSubOrder: (masterOrderId: string, subOrderId: string) => { ok: boolean; reason?: string };
  completeSubOrder: (masterOrderId: string, subOrderId: string) => { ok: boolean; reason?: string };
  appendOrderFinancialEvent: (input: {
    idempotencyKey: string;
    masterOrderId: string;
    subOrderId?: string;
    type: FinancialLedgerEntry['type'];
    amountVnd: number;
    description: string;
  }) => { ok: boolean; reason?: string };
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

export const useNTripV35Store = create<NTripV35StoreState>()(
  persist(
    (set, get) => ({
      resourceInventory: buildInitialResources(),
      resourceBlocks: [],
      structuredOrders: [],
      ledgerEntries: [],
      processedIdempotencyKeys: [],
      demoPartners: [],
      creatorAttributions: [],
      groupTrips: [],
      conciergeCuratedVenueIds: {},

      submitStructuredOrder: (input) => {
        const state = get();
        const key = input.idempotencyKey.trim();
        if (!key) return { ok: false, reason: 'MISSING_IDEMPOTENCY_KEY' };

        const existing = state.structuredOrders.find((o) => o.idempotencyKey === key);
        if (existing) {
          return { ok: true, duplicate: true, order: existing };
        }
        if (input.items.length === 0) {
          return { ok: false, reason: 'EMPTY_BUNDLE' };
        }
        for (const item of input.items) {
          if (item.confirmationMode === 'WALK_IN_ONLY') {
            return { ok: false, reason: 'WALK_IN_ONLY_NO_ADVANCE_BOOKING' };
          }
        }

        const nowIso = new Date().toISOString();
        const masterOrderId = `MO-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

        // Group items into independent sub-orders per provider/venue
        const groups = new Map<string, StructuredBundleItem[]>();
        for (const item of input.items) {
          const gk = `${item.providerId}::${item.venueId}`;
          groups.set(gk, [...(groups.get(gk) ?? []), item]);
        }

        const newBlocks: ResourceBlock[] = [];
        const subOrders: StructuredSubOrder[] = [];
        let nextLedger = [...state.ledgerEntries];

        const totalChargeVnd = input.items.reduce((s, it) => s + Math.max(0, Math.round(it.priceSnapshotVnd)), 0);
        const totalCollectedTarget =
          input.paymentMode === 'PAY_AT_VENUE'
            ? 0
            : input.paymentMode === 'DEPOSIT'
              ? Math.min(totalChargeVnd, Math.max(0, Math.round(input.depositCollectedVnd ?? Math.round(totalChargeVnd * 0.2))))
              : totalChargeVnd;

        let remainingToAllocateCash = totalCollectedTarget;
        let idx = 0;

        for (const [, groupItems] of groups.entries()) {
          idx += 1;
          const first = groupItems[0];
          const subOrderId = `${masterOrderId}-SO${idx}`;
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

          const subCharge = groupItems.reduce((s, it) => s + Math.max(0, Math.round(it.priceSnapshotVnd)), 0);
          const subCollected = Math.min(subCharge, remainingToAllocateCash);
          remainingToAllocateCash = Math.max(0, remainingToAllocateCash - subCollected);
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
            securityDepositVnd: idx === 1 ? Math.max(0, Math.round(input.securityDepositVnd ?? 0)) : 0,
          });

          nextLedger = appendLedgerEntry(nextLedger, {
            idempotencyKey: `${key}:chg:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'SERVICE_CHARGE',
            amountVnd: subCharge,
            direction: 'DEBIT',
            description: `Demo service charge (${groupItems.length} item(s))`,
            nowIso,
          }).entries;

          if (subCollected > 0) {
            nextLedger = appendLedgerEntry(nextLedger, {
              idempotencyKey: `${key}:pay:${subOrderId}`,
              masterOrderId,
              subOrderId,
              type: input.paymentMode === 'DEPOSIT' ? 'DEPOSIT' : 'PAYMENT_COLLECTION',
              amountVnd: subCollected,
              direction: 'CREDIT',
              description: input.paymentMode === 'DEPOSIT' ? 'Demo deposit collected' : 'Demo payment collected',
              nowIso,
            }).entries;
          }
        }

        if ((input.securityDepositVnd ?? 0) > 0) {
          nextLedger = appendLedgerEntry(nextLedger, {
            idempotencyKey: `${key}:sec`,
            masterOrderId,
            type: 'SECURITY_DEPOSIT',
            amountVnd: Math.round(input.securityDepositVnd!),
            direction: 'MEMO',
            description: 'Refundable security deposit held (separate from revenue)',
            nowIso,
          }).entries;
        }

        // Optional creator/affiliate attribution & simulated commission
        const newAttributions = [...state.creatorAttributions];
        let attributionId: string | undefined;
        if (input.creatorId && totalChargeVnd > 0) {
          const rate = Math.max(0, Math.min(30, input.commissionRatePercent ?? 8));
          const commVnd = Math.round((totalChargeVnd * rate) / 100);
          attributionId = `attr-${masterOrderId}`;
          newAttributions.unshift({
            attributionId,
            creatorId: input.creatorId,
            referralCode: input.referralCode || `REF-${input.creatorId.toUpperCase()}`,
            campaignId: 'demo-v35',
            sourceChannel: input.sourceChannel ?? 'creator_referral',
            masterOrderId,
            commissionRatePercent: rate,
            grossEligibleVnd: totalChargeVnd,
            commissionAmountVnd: commVnd,
            status: 'ESTIMATED',
            createdAtIso: nowIso,
            isDemo: true,
          });
          nextLedger = appendLedgerEntry(nextLedger, {
            idempotencyKey: `${key}:comm`,
            masterOrderId,
            type: 'COMMISSION',
            amountVnd: commVnd,
            direction: 'MEMO',
            description: `Simulated affiliate commission (${rate}%)`,
            nowIso,
          }).entries;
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

        set({
          resourceBlocks: [...newBlocks, ...state.resourceBlocks],
          structuredOrders: [finalOrder, ...state.structuredOrders],
          ledgerEntries: nextLedger,
          processedIdempotencyKeys: [...state.processedIdempotencyKeys, key],
          creatorAttributions: newAttributions,
        });

        return { ok: true, order: finalOrder };
      },

      cancelSubOrder: (masterOrderId, subOrderId) => {
        const state = get();
        const order = state.structuredOrders.find((o) => o.masterOrderId === masterOrderId);
        const sub = order?.subOrders.find((s) => s.subOrderId === subOrderId);
        if (!order || !sub) return { ok: false, reason: 'NOT_FOUND' };
        if (!validateBookingTransition(sub.confirmationStatus, 'CANCELLED')) {
          return { ok: false, reason: 'INVALID_TRANSITION' };
        }

        const nowIso = new Date().toISOString();
        const eligibleRefund = Math.min(sub.allocatedCollectedVnd, Math.max(0, sub.allocatedCollectedVnd - sub.allocatedRefundedVnd));
        let nextLedger = [...state.ledgerEntries];

        if (eligibleRefund > 0) {
          nextLedger = appendLedgerEntry(nextLedger, {
            idempotencyKey: `cancel-ref:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'REFUND_COMPLETED',
            amountVnd: eligibleRefund,
            direction: 'DEBIT',
            description: `Simulated refund capped at collected amount (${subOrderId})`,
            nowIso,
          }).entries;
        }

        // Release resource blocks belonging to this sub-order only
        const nextBlocks = state.resourceBlocks.map((b) =>
          sub.resourceBlockIds.includes(b.id) ? { ...b, status: 'CANCELLED' as const } : b
        );

        // Reverse proportional commission if attributed
        const nextAttributions = state.creatorAttributions.map((attr) => {
          if (attr.masterOrderId !== masterOrderId || attr.status === 'REVERSED') return attr;
          const revAmt = Math.round((sub.allocatedChargeVnd * attr.commissionRatePercent) / 100);
          if (revAmt > 0) {
            nextLedger = appendLedgerEntry(nextLedger, {
              idempotencyKey: `comm-rev:${subOrderId}`,
              masterOrderId,
              subOrderId,
              type: 'COMMISSION_REVERSAL',
              amountVnd: Math.min(attr.commissionAmountVnd, revAmt),
              direction: 'CREDIT',
              description: `Commission reversal on cancelled sub-order ${subOrderId}`,
              nowIso,
            }).entries;
          }
          return { ...attr, status: 'REVERSED' as const };
        });

        const nextSubs = order.subOrders.map((s) =>
          s.subOrderId === subOrderId
            ? {
                ...s,
                confirmationStatus: 'CANCELLED' as const,
                fulfillmentStatus: 'CANCELLED' as const,
                refundStatus: eligibleRefund > 0 ? ('COMPLETED' as const) : ('NONE' as const),
                allocatedRefundedVnd: s.allocatedRefundedVnd + eligibleRefund,
                allocatedOutstandingVnd: 0,
                items: s.items.map((it) => ({ ...it, status: 'CANCELLED' as const })),
              }
            : s
        );

        const nextOrder = recalcMasterFromLedger({ ...order, subOrders: nextSubs }, nextLedger);
        set({
          resourceBlocks: nextBlocks,
          ledgerEntries: nextLedger,
          creatorAttributions: nextAttributions,
          structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === masterOrderId ? nextOrder : o)),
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
        // STRICT V3.5 RULE: refund NEVER exceeds eligible collected funds!
        const maxRefund = Math.min(sub.allocatedCollectedVnd, Math.max(0, sub.allocatedCollectedVnd - sub.allocatedRefundedVnd));
        let nextLedger = [...state.ledgerEntries];

        if (maxRefund > 0) {
          nextLedger = appendLedgerEntry(nextLedger, {
            idempotencyKey: `rej-ref:${subOrderId}`,
            masterOrderId,
            subOrderId,
            type: 'REFUND_COMPLETED',
            amountVnd: maxRefund,
            direction: 'DEBIT',
            description: `Provider rejection refund (capped at collected ${maxRefund} VND)`,
            nowIso,
          }).entries;
        }

        const nextBlocks = state.resourceBlocks.map((b) =>
          sub.resourceBlockIds.includes(b.id) ? { ...b, status: 'CANCELLED' as const } : b
        );

        const nextSubs = order.subOrders.map((s) =>
          s.subOrderId === subOrderId
            ? {
                ...s,
                confirmationStatus: 'REJECTED' as const,
                fulfillmentStatus: 'CANCELLED' as const,
                refundStatus: maxRefund > 0 ? ('COMPLETED' as const) : ('NONE' as const),
                allocatedRefundedVnd: s.allocatedRefundedVnd + maxRefund,
                allocatedOutstandingVnd: 0, // Cancel uncollected receivable
                items: s.items.map((it) => ({ ...it, status: 'REJECTED' as const })),
              }
            : s
        );

        const nextOrder = recalcMasterFromLedger({ ...order, subOrders: nextSubs }, nextLedger);
        set({
          resourceBlocks: nextBlocks,
          ledgerEntries: nextLedger,
          structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === masterOrderId ? nextOrder : o)),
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
        const nextSubs = order.subOrders.map((s) =>
          s.subOrderId === subOrderId
            ? {
                ...s,
                confirmationStatus: 'CONFIRMED' as const,
                items: s.items.map((it) => ({ ...it, status: 'CONFIRMED' as const })),
              }
            : s
        );
        const nextOrder = recalcMasterFromLedger({ ...order, subOrders: nextSubs }, state.ledgerEntries);
        set({ structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === masterOrderId ? nextOrder : o)) });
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
        set({ structuredOrders: state.structuredOrders.map((o) => (o.masterOrderId === masterOrderId ? nextOrder : o)) });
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

      registerDemoPartner: (input) => {
        const partnerId = `ptr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const partner: DemoPartnerRecord = {
          partnerId,
          businessName: input.businessName.trim(),
          category: input.category,
          destinationSlug: input.destinationSlug,
          branchName: input.branchName.trim() || 'Chi nhánh chính',
          contactEmail: input.contactEmail.trim(),
          openingHours: input.openingHours.trim() || '08:00–22:00',
          verificationStatus: 'DEMO_VERIFIED',
          commissionRatePercent: 10,
          services: [
            {
              serviceId: `svc-${partnerId}-1`,
              title: input.serviceTitle.trim(),
              durationMinutes: Math.max(15, Math.round(input.serviceDurationMinutes)),
              priceVnd: Math.max(0, Math.round(input.servicePriceVnd)),
              confirmationMode: 'PROVIDER_APPROVAL',
              active: true,
            },
          ],
          createdAtIso: new Date().toISOString(),
          isDemo: true,
        };
        set((s) => ({ demoPartners: [partner, ...s.demoPartners] }));
        return partner;
      },

      toggleConciergeVenue: (propertyId, venueId) =>
        set((s) => {
          const current = s.conciergeCuratedVenueIds[propertyId] ?? [];
          const next = current.includes(venueId)
            ? current.filter((id) => id !== venueId)
            : [...current, venueId];
          return { conciergeCuratedVenueIds: { ...s.conciergeCuratedVenueIds, [propertyId]: next } };
        }),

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
          structuredOrders: [],
          ledgerEntries: [],
          processedIdempotencyKeys: [],
          demoPartners: [],
          creatorAttributions: [],
          groupTrips: [],
          conciergeCuratedVenueIds: {},
        }),
    }),
    {
      name: V35_PERSIST_KEY,
      storage: createJSONStorage(() => safeStorage),
    }
  )
);
