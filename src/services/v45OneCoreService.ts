/**
 * NTrip V4.5.0 — One NTrip Core Services
 * Authoritative Quote & Hold lifecycle, dynamic Stay/Mobility intervals,
 * exact-sum discount allocation, maintenance blocking, legacy migration,
 * cross-tab sync, and financial reconciliation checker.
 */

import { halfOpenOverlapsMs } from './resourceAvailabilityService';
import { validateMultiResourceBooking } from './unifiedBookingEngine';
import type { CurrencyCode } from '@/types';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type { ResourceRequirement } from '@/types/v3';
import type { FinancialLedgerEntry, StructuredMasterOrder } from '@/types/v35';
import type { CommissionAllocationRecord, UnifiedCatalogService } from '@/types/v40';
import type {
  AuthoritativeHoldRecordV45,
  AuthoritativeQuoteRecordV45,
  DiscountAllocationLineV45,
  DiscountFundingSourceV45,
  MaintenanceBlockV45,
  MobilityOccupancyModeV45,
  QuoteItemSnapshotV45,
  ReconciliationReportV45,
  StayOccupancyModeV45,
} from '@/types/v45';

export const DEFAULT_QUOTE_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const DEFAULT_HOLD_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const V45_SCHEMA_VERSION = 2;

export function createTestClock(fixedMs: number): () => number {
  return () => fixedMs;
}

/**
 * Dynamic calendar-aware accommodation occupancy calculator (07E).
 * Replaces fixed 1320m assumption with real check-in/check-out intervals.
 */
export function calculateStayOccupancyInterval(input: {
  mode: StayOccupancyModeV45;
  checkInUtcMs: number;
  nights?: number;
  hours?: number;
  checkInHourLocal?: number;
  checkOutHourLocal?: number;
  earlyCheckInHours?: number;
  lateCheckOutHours?: number;
  extensionMinutes?: number;
  prepMinutes?: number;
  cleanupMinutes?: number;
}): {
  prepStartMs: number;
  startMs: number;
  endMs: number;
  cleanupEndMs: number;
  occupancyMinutes: number;
  blocksGuest: boolean;
} {
  const earlyMs = Math.max(0, Math.round((input.earlyCheckInHours ?? 0) * 60)) * 60000;
  const lateMs = Math.max(0, Math.round((input.lateCheckOutHours ?? 0) * 60)) * 60000;
  const extMs = Math.max(0, Math.round(input.extensionMinutes ?? 0)) * 60000;
  const prepMs = Math.max(0, Math.round(input.prepMinutes ?? 15)) * 60000;
  const cleanMs = Math.max(0, Math.round(input.cleanupMinutes ?? 30)) * 60000;

  const startMs = input.checkInUtcMs - earlyMs;
  let endMs: number;
  let blocksGuest = false;

  switch (input.mode) {
    case 'hourly': {
      const hrs = Math.max(1, Math.round(input.hours ?? 3));
      endMs = input.checkInUtcMs + hrs * 3600000 + lateMs + extMs;
      blocksGuest = true;
      break;
    }
    case 'day_use': {
      endMs = input.checkInUtcMs + 6 * 3600000 + lateMs + extMs;
      blocksGuest = true;
      break;
    }
    case 'overnight': {
      const ci = input.checkInHourLocal ?? 14;
      const co = input.checkOutHourLocal ?? 12;
      const spanHours = co <= ci ? 24 - ci + co : co - ci;
      endMs = input.checkInUtcMs + spanHours * 3600000 + lateMs + extMs;
      break;
    }
    case 'daily': {
      endMs = input.checkInUtcMs + 24 * 3600000 + lateMs + extMs;
      break;
    }
    case 'multi_night': {
      const nights = Math.max(1, Math.round(input.nights ?? 2));
      const ci = input.checkInHourLocal ?? 14;
      const co = input.checkOutHourLocal ?? 12;
      const totalHours = nights * 24 - (ci - co);
      endMs = input.checkInUtcMs + totalHours * 3600000 + lateMs + extMs;
      break;
    }
    case 'weekly': {
      const ci = input.checkInHourLocal ?? 14;
      const co = input.checkOutHourLocal ?? 12;
      const totalHours = 7 * 24 - (ci - co);
      endMs = input.checkInUtcMs + totalHours * 3600000 + lateMs + extMs;
      break;
    }
    case 'monthly': {
      // Calendar-aware +1 month preserving day-of-month clamping
      const d = new Date(input.checkInUtcMs);
      const origDay = d.getUTCDate();
      d.setUTCMonth(d.getUTCMonth() + 1, 1);
      const maxDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      d.setUTCDate(Math.min(origDay, maxDay));
      endMs = d.getTime() + lateMs + extMs;
      break;
    }
  }

  const occupancyMinutes = Math.max(1, Math.round((endMs - startMs) / 60000));
  return {
    prepStartMs: startMs - prepMs,
    startMs,
    endMs,
    cleanupEndMs: endMs + cleanMs,
    occupancyMinutes,
    blocksGuest,
  };
}

/**
 * Dynamic mobility occupancy calculator separating pickup/return operating hours
 * from continuous vehicle occupancy (07E).
 */
export function calculateMobilityOccupancyInterval(input: {
  mode: MobilityOccupancyModeV45;
  pickupUtcMs: number;
  days?: number;
  hours?: number;
  pickupOpeningHour?: number; // 0..24
  pickupClosingHour?: number; // 0..24
  prepMinutes?: number;
  inspectionMinutes?: number;
}): {
  validPickupHours: boolean;
  reason?: 'PICKUP_OUTSIDE_OPERATING_HOURS';
  prepStartMs: number;
  startMs: number;
  endMs: number;
  cleanupEndMs: number;
  occupancyMinutes: number;
  blocksGuest: boolean;
} {
  const openH = input.pickupOpeningHour ?? 6;
  const closeH = input.pickupClosingHour ?? 22;
  // Convert UTC pickup timestamp to Asia/Ho_Chi_Minh local hour (UTC+7)
  const localDate = new Date(input.pickupUtcMs + 7 * 3600000);
  const localHour = localDate.getUTCHours() + localDate.getUTCMinutes() / 60;
  const validPickupHours = localHour >= openH && localHour < closeH;

  let durationMin: number;
  let blocksGuest = false;
  switch (input.mode) {
    case 'hourly':
      durationMin = Math.max(1, Math.round(input.hours ?? 2)) * 60;
      break;
    case 'half_day':
      durationMin = 12 * 60;
      break;
    case 'daily':
      durationMin = 24 * 60;
      break;
    case 'multi_day':
      durationMin = Math.max(1, Math.round(input.days ?? 2)) * 24 * 60;
      break;
    case 'weekly':
      durationMin = 7 * 24 * 60;
      break;
    case 'monthly':
      durationMin = 30 * 24 * 60;
      break;
    case 'one_way_transfer':
    case 'airport_transfer':
      durationMin = 45;
      blocksGuest = true;
      break;
    case 'round_trip_transfer':
      durationMin = 120;
      blocksGuest = true;
      break;
    case 'with_driver':
      durationMin = Math.max(1, Math.round(input.hours ?? 4)) * 60;
      blocksGuest = true;
      break;
  }

  const prepMs = Math.max(0, Math.round(input.prepMinutes ?? 15)) * 60000;
  const inspMs = Math.max(0, Math.round(input.inspectionMinutes ?? 30)) * 60000;
  const startMs = input.pickupUtcMs;
  const endMs = startMs + durationMin * 60000;

  return {
    validPickupHours,
    reason: validPickupHours ? undefined : 'PICKUP_OUTSIDE_OPERATING_HOURS',
    prepStartMs: startMs - prepMs,
    startMs,
    endMs,
    cleanupEndMs: endMs + inspMs,
    occupancyMinutes: durationMin,
    blocksGuest,
  };
}

/**
 * Exact-sum proportional discount allocator with deterministic remainder distribution (07F).
 */
export function allocateDiscountProportionally(input: {
  items: Array<{ targetId: string; grossVnd: number; eligible?: boolean }>;
  totalDiscountVnd: number;
  fundingSource: DiscountFundingSourceV45;
  promoCode?: string;
}): DiscountAllocationLineV45[] {
  const safeGrossList = input.items.map((it) => ({
    ...it,
    gross: Number.isFinite(it.grossVnd) ? Math.max(0, Math.round(it.grossVnd)) : 0,
    eligible: it.eligible !== false,
  }));
  const eligibleGross = safeGrossList.filter((i) => i.eligible).reduce((s, i) => s + i.gross, 0);
  const targetDiscount = Number.isFinite(input.totalDiscountVnd)
    ? Math.min(eligibleGross, Math.max(0, Math.round(input.totalDiscountVnd)))
    : 0;

  if (targetDiscount === 0 || eligibleGross === 0) {
    return safeGrossList.map((i) => ({
      targetId: i.targetId,
      grossVnd: i.gross,
      discountVnd: 0,
      netVnd: i.gross,
      fundingSource: input.fundingSource,
      promoCode: input.promoCode,
    }));
  }

  const raw = safeGrossList.map((it, idx) => {
    if (!it.eligible || it.gross === 0) {
      return { idx, floorVal: 0, frac: 0, cap: 0 };
    }
    const exact = (targetDiscount * it.gross) / eligibleGross;
    const floorVal = Math.floor(exact);
    return { idx, floorVal, frac: exact - floorVal, cap: it.gross };
  });

  let allocated = raw.reduce((s, r) => s + r.floorVal, 0);
  const discounts = raw.map((r) => r.floorVal);
  const ordered = [...raw].sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : a.idx - b.idx));
  for (const r of ordered) {
    if (allocated >= targetDiscount) break;
    if (discounts[r.idx] < r.cap) {
      discounts[r.idx] += 1;
      allocated += 1;
    }
  }

  return safeGrossList.map((i, idx) => ({
    targetId: i.targetId,
    grossVnd: i.gross,
    discountVnd: discounts[idx],
    netVnd: Math.max(0, i.gross - discounts[idx]),
    fundingSource: input.fundingSource,
    promoCode: input.promoCode,
  }));
}

export function checkMaintenanceConflict(input: {
  resourceId: string;
  startMs: number;
  endMs: number;
  maintenanceBlocks: MaintenanceBlockV45[];
}): MaintenanceBlockV45 | undefined {
  return input.maintenanceBlocks.find(
    (m) => m.resourceId === input.resourceId && halfOpenOverlapsMs(input.startMs, input.endMs, m.startMs, m.endMs)
  );
}

export function createAuthoritativeQuote(input: {
  sessionId: string;
  catalog: UnifiedCatalogService[];
  items: Array<{
    itemKey: string;
    serviceId: string;
    quantity: number;
    guestIndex: number;
    startMs: number;
    endMs?: number;
    selectedResources?: ResourceRequirement[];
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
  ttlMs?: number;
  nowMs?: number;
}): { ok: boolean; reason?: string; quote?: AuthoritativeQuoteRecordV45 } {
  const nowMs = input.nowMs ?? Date.now();
  if (input.items.length === 0) return { ok: false, reason: 'EMPTY_QUOTE_ITEMS' };
  if (!Number.isInteger(input.guestCount) || input.guestCount <= 0) {
    return { ok: false, reason: 'INVALID_GUEST_COUNT' };
  }

  const byId = new Map(input.catalog.map((c) => [c.serviceId, c]));
  const snapshots: QuoteItemSnapshotV45[] = [];
  const revisions: Record<string, number> = {};

  for (const req of input.items) {
    if (!Number.isInteger(req.quantity) || req.quantity <= 0) {
      return { ok: false, reason: 'FRACTIONAL_OR_INVALID_QUANTITY' };
    }
    if (!Number.isInteger(req.guestIndex) || req.guestIndex < 0) {
      return { ok: false, reason: 'INVALID_GUEST_ASSIGNMENT' };
    }
    const svc = byId.get(req.serviceId);
    if (!svc) return { ok: false, reason: `SERVICE_NOT_FOUND:${req.serviceId}` };
    if (svc.isArchived || svc.publicationStatus !== 'PUBLISHED') {
      return { ok: false, reason: `SERVICE_UNPUBLISHED:${req.serviceId}` };
    }
    if (svc.confirmationMode === 'WALK_IN_ONLY') {
      return { ok: false, reason: 'WALK_IN_ONLY_NO_ADVANCE_BOOKING' };
    }
    const selected = req.selectedResources ?? svc.requiredResources;
    if (svc.requiredResources.length > 0 && selected.length === 0) {
      return { ok: false, reason: `MISSING_MANDATORY_RESOURCES:${req.serviceId}` };
    }

    const endMs = req.endMs && req.endMs > req.startMs ? req.endMs : req.startMs + svc.resourceOccupancyMinutes * 60000;
    const prepStartMs = req.startMs - svc.prepMinutes * 60000;
    const cleanupEndMs = endMs + svc.cleanupMinutes * 60000;

    const basePrice = Math.max(0, Math.round(svc.priceVnd)) * req.quantity;
    const modifiers = Number.isFinite(req.modifiersTotalVnd ?? 0) ? Math.max(0, Math.round(req.modifiersTotalVnd ?? 0)) : 0;
    const fees = Number.isFinite(req.feesVnd ?? 0) ? Math.max(0, Math.round(req.feesVnd ?? 0)) : 0;
    const tax = Number.isFinite(req.taxVnd ?? 0) ? Math.max(0, Math.round(req.taxVnd ?? 0)) : 0;
    const rev = svc.catalogRevision ?? 1;
    revisions[svc.serviceId] = rev;

    snapshots.push({
      itemKey: req.itemKey,
      serviceId: svc.serviceId,
      variantId: svc.variantId,
      providerId: svc.providerId,
      branchId: svc.branchId,
      venueId: svc.venueId,
      title: svc.name.en,
      category: svc.category,
      quantity: req.quantity,
      guestIndex: req.guestIndex,
      requiredResources: svc.requiredResources,
      selectedResources: selected,
      startMs: req.startMs,
      endMs,
      prepStartMs,
      cleanupEndMs,
      prepMinutes: svc.prepMinutes,
      cleanupMinutes: svc.cleanupMinutes,
      blocksGuest: svc.blocksGuest,
      basePriceVnd: basePrice,
      modifiersTotalVnd: modifiers,
      feesVnd: fees,
      taxVnd: tax,
      discountVnd: 0,
      finalPayableVnd: basePrice + modifiers + fees + tax,
      cancellationPolicy: svc.cancellationPolicy,
      confirmationMode: svc.confirmationMode,
      catalogRevision: rev,
    });
  }

  const grossSubtotalVnd = snapshots.reduce((s, it) => s + it.basePriceVnd, 0);
  const modifiersTotalVnd = snapshots.reduce((s, it) => s + it.modifiersTotalVnd, 0);
  const feesTotalVnd = snapshots.reduce((s, it) => s + it.feesVnd, 0);
  const taxTotalVnd = snapshots.reduce((s, it) => s + it.taxVnd, 0);

  const allocs = allocateDiscountProportionally({
    items: snapshots.map((s) => ({ targetId: s.itemKey, grossVnd: s.finalPayableVnd })),
    totalDiscountVnd: input.discountTotalVnd ?? 0,
    fundingSource: input.discountFundingSource ?? 'voucher',
    promoCode: input.promoCode,
  });

  const finalSnapshots = snapshots.map((s, idx) => ({
    ...s,
    discountVnd: allocs[idx].discountVnd,
    finalPayableVnd: allocs[idx].netVnd,
  }));

  const discountTotalVnd = allocs.reduce((s, a) => s + a.discountVnd, 0);
  const finalPayableVnd = allocs.reduce((s, a) => s + a.netVnd, 0);
  const ttlMs = input.ttlMs ?? DEFAULT_QUOTE_TTL_MS;

  const quote: AuthoritativeQuoteRecordV45 = {
    quoteId: `QT-${nowMs}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    sessionId: input.sessionId,
    items: finalSnapshots,
    grossSubtotalVnd,
    modifiersTotalVnd,
    feesTotalVnd,
    taxTotalVnd,
    discountTotalVnd,
    discountFundingSource: discountTotalVnd > 0 ? (input.discountFundingSource ?? 'voucher') : undefined,
    promoCode: discountTotalVnd > 0 ? input.promoCode : undefined,
    guestCount: input.guestCount,
    finalPayableVnd,
    currency: input.currency,
    policySnapshot: finalSnapshots.map((s) => `${s.serviceId}:${s.cancellationPolicy}`).join('|'),
    catalogRevisions: revisions,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + ttlMs,
    status: 'ACTIVE',
    creatorId: input.creatorId,
    referralCode: input.referralCode,
  };

  return { ok: true, quote };
}

export function validateAuthoritativeQuote(input: {
  quote: AuthoritativeQuoteRecordV45 | undefined;
  catalog: UnifiedCatalogService[];
  nowMs?: number;
  expectedFinalPayableVnd?: number;
}): { ok: boolean; reason?: string } {
  const { quote } = input;
  if (!quote) return { ok: false, reason: 'MISSING_QUOTE' };
  const nowMs = input.nowMs ?? Date.now();
  if (quote.status === 'EXPIRED' || quote.expiresAtMs <= nowMs) {
    return { ok: false, reason: 'QUOTE_EXPIRED' };
  }
  if (quote.status === 'CONVERTED') {
    return { ok: false, reason: 'QUOTE_ALREADY_CONVERTED' };
  }
  if (quote.status === 'SUPERSEDED') {
    return { ok: false, reason: 'QUOTE_SUPERSEDED' };
  }
  if (input.expectedFinalPayableVnd !== undefined && input.expectedFinalPayableVnd !== quote.finalPayableVnd) {
    return { ok: false, reason: 'ALTERED_QUOTE_PRICE' };
  }
  const byId = new Map(input.catalog.map((c) => [c.serviceId, c]));
  for (const item of quote.items) {
    const svc = byId.get(item.serviceId);
    if (!svc || svc.isArchived || svc.publicationStatus !== 'PUBLISHED') {
      return { ok: false, reason: `SERVICE_UNPUBLISHED:${item.serviceId}` };
    }
    const currentRev = svc.catalogRevision ?? 1;
    if (currentRev !== item.catalogRevision) {
      return { ok: false, reason: `STALE_CATALOG_REVISION:${item.serviceId}` };
    }
  }
  return { ok: true };
}

export function createAuthoritativeHold(input: {
  quote: AuthoritativeQuoteRecordV45;
  resourcesById: Record<string, SharedResource | undefined>;
  existingBlocks: ResourceBlock[];
  maintenanceBlocks: MaintenanceBlockV45[];
  ttlMs?: number;
  nowMs?: number;
}): { ok: boolean; reason?: string; hold?: AuthoritativeHoldRecordV45; newBlocks?: ResourceBlock[] } {
  const nowMs = input.nowMs ?? Date.now();
  if (input.quote.expiresAtMs <= nowMs || input.quote.status !== 'ACTIVE') {
    return { ok: false, reason: 'QUOTE_EXPIRED_OR_INACTIVE' };
  }
  const holdId = `HLD-${nowMs}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const expiresAtMs = nowMs + (input.ttlMs ?? DEFAULT_HOLD_TTL_MS);
  const activeBlocks = input.existingBlocks.filter((b) => {
    if (b.status === 'CANCELLED') return false;
    if (b.status === 'HOLD' && b.expiresAtMs !== undefined && b.expiresAtMs <= nowMs) return false;
    return true;
  });
  const tempBlocks = [...activeBlocks];
  const newBlocks: ResourceBlock[] = [];

  for (const item of input.quote.items) {
    if (item.requiredResources.length > 0 && item.selectedResources.length === 0) {
      return { ok: false, reason: `MISSING_MANDATORY_RESOURCES:${item.serviceId}` };
    }
    if (item.selectedResources.length > 0) {
      for (const req of item.selectedResources) {
        const maint = checkMaintenanceConflict({
          resourceId: req.resourceId,
          startMs: item.prepStartMs,
          endMs: item.cleanupEndMs,
          maintenanceBlocks: input.maintenanceBlocks,
        });
        if (maint) return { ok: false, reason: `MAINTENANCE_CONFLICT:${req.resourceId}` };
        const res = input.resourcesById[req.resourceId];
        if (res && res.branchId && item.branchId && res.branchId !== item.branchId) {
          return { ok: false, reason: `BRANCH_MISMATCH:${req.resourceId}` };
        }
      }
      const durMin = Math.max(1, Math.round((item.endMs - item.startMs) / 60000));
      const check = validateMultiResourceBooking({
        requirements: item.selectedResources,
        resourcesById: input.resourcesById,
        existingBlocks: tempBlocks,
        startMs: item.startMs,
        durationMinutes: durMin,
        prepMinutes: item.prepMinutes,
        cleanupMinutes: item.cleanupMinutes,
        expectedSupplierId: item.providerId,
        nowMs,
      });
      if (!check.available) {
        const fail = check.failedRequirements[0];
        return { ok: false, reason: `HOLD_RESOURCE_CONFLICT:${fail?.reason}:${fail?.requirement.resourceId}` };
      }
      for (const req of item.selectedResources) {
        const blk: ResourceBlock = {
          id: `hblk-${holdId}-${item.itemKey}-${req.resourceId}`,
          resourceId: req.resourceId,
          resourceKind: req.resourceKind,
          startMs: item.prepStartMs,
          endMs: item.endMs,
          bufferMinutes: item.cleanupMinutes,
          capacityUsed: req.quantity,
          refId: holdId,
          status: 'HOLD',
          expiresAtMs,
        };
        tempBlocks.push(blk);
        newBlocks.push(blk);
      }
    }
  }

  return {
    ok: true,
    hold: {
      holdId,
      quoteId: input.quote.quoteId,
      sessionId: input.quote.sessionId,
      resourceBlockIds: newBlocks.map((b) => b.id),
      createdAtMs: nowMs,
      expiresAtMs,
      status: 'ACTIVE',
    },
    newBlocks,
  };
}

/**
 * Authoritative financial reconciliation checker for Admin Control Tower (07Q).
 */
export function reconcilePlatformFinancials(input: {
  orders: StructuredMasterOrder[];
  ledgerEntries: FinancialLedgerEntry[];
  commissionLedger: CommissionAllocationRecord[];
}): ReconciliationReportV45 {
  const discrepancies: string[] = [];
  let grossChargesVnd = 0;
  let subOrderChargesSumVnd = 0;
  let allocatedCollectedSumVnd = 0;
  let allocatedRefundedSumVnd = 0;

  for (const o of input.orders) {
    const orderSubSum = o.subOrders.reduce((s, so) => s + so.allocatedChargeVnd, 0);
    const orderColSum = o.subOrders.reduce((s, so) => s + so.allocatedCollectedVnd, 0);
    const orderRefSum = o.subOrders.reduce((s, so) => s + so.allocatedRefundedVnd, 0);
    grossChargesVnd += o.totalChargesVnd;
    subOrderChargesSumVnd += orderSubSum;
    allocatedCollectedSumVnd += orderColSum;
    allocatedRefundedSumVnd += orderRefSum;
    if (orderSubSum !== o.totalChargesVnd) {
      discrepancies.push(`Order ${o.masterOrderId}: subOrder sum ${orderSubSum} != master total ${o.totalChargesVnd}`);
    }
  }

  const ledgerGrossChargesVnd = input.ledgerEntries
    .filter((e) => e.type === 'SERVICE_CHARGE' || e.type === 'ADDITIONAL_CHARGE' || e.type === 'TAX' || e.type === 'SERVICE_FEE')
    .reduce((s, e) => s + e.amountVnd, 0);
  const ledgerDiscountsVnd = input.ledgerEntries
    .filter((e) => e.type === 'DISCOUNT' || e.type === 'VOUCHER')
    .reduce((s, e) => s + e.amountVnd, 0);
  const ledgerChargesVnd = Math.max(0, ledgerGrossChargesVnd - ledgerDiscountsVnd);
  const ledgerCollectedVnd = input.ledgerEntries
    .filter((e) => e.type === 'PAYMENT_COLLECTION' || e.type === 'DEPOSIT')
    .reduce((s, e) => s + e.amountVnd, 0);
  const ledgerRefundedVnd = input.ledgerEntries
    .filter((e) => e.type === 'REFUND_COMPLETED')
    .reduce((s, e) => s + e.amountVnd, 0);
  const ledgerReceivableCancelledVnd = input.ledgerEntries
    .filter((e) => e.type === 'RECEIVABLE_CANCELLED')
    .reduce((s, e) => s + e.amountVnd, 0);
  const ledgerOutstandingVnd = Math.max(0, ledgerChargesVnd - ledgerCollectedVnd - ledgerReceivableCancelledVnd);

  if (ledgerChargesVnd !== subOrderChargesSumVnd) {
    discrepancies.push(`Ledger charges ${ledgerChargesVnd} != subOrder charges ${subOrderChargesSumVnd}`);
  }
  if (ledgerCollectedVnd !== allocatedCollectedSumVnd) {
    discrepancies.push(`Ledger collected ${ledgerCollectedVnd} != allocated collected ${allocatedCollectedSumVnd}`);
  }
  if (ledgerRefundedVnd !== allocatedRefundedSumVnd) {
    discrepancies.push(`Ledger refunded ${ledgerRefundedVnd} != allocated refunded ${allocatedRefundedSumVnd}`);
  }

  const commissionOriginalVnd = input.commissionLedger.reduce((s, c) => s + c.originalCommissionVnd, 0);
  const commissionReversedVnd = input.commissionLedger.reduce((s, c) => s + c.reversedCommissionVnd, 0);
  const commissionRemainingVnd = input.commissionLedger.reduce((s, c) => s + c.remainingCommissionVnd, 0);
  if (commissionOriginalVnd - commissionReversedVnd !== commissionRemainingVnd) {
    discrepancies.push(`Commission math mismatch: ${commissionOriginalVnd} - ${commissionReversedVnd} != ${commissionRemainingVnd}`);
  }

  return {
    balanced: discrepancies.length === 0,
    masterOrderCount: input.orders.length,
    grossChargesVnd,
    subOrderChargesSumVnd,
    ledgerChargesVnd,
    ledgerCollectedVnd,
    allocatedCollectedSumVnd,
    ledgerRefundedVnd,
    allocatedRefundedSumVnd,
    ledgerReceivableCancelledVnd,
    ledgerOutstandingVnd,
    commissionOriginalVnd,
    commissionReversedVnd,
    commissionRemainingVnd,
    discrepancies,
    checkedAtIso: new Date().toISOString(),
  };
}

/**
 * Safe migration helper upgrading legacy V3.5/V4.0 persisted snapshots to V4.5 schemaVersion 2 (07U).
 */
export function migratePersistedV35ToV45<T extends Record<string, unknown>>(persisted: T | null | undefined): T & {
  schemaVersion: number;
} {
  const base = (persisted && typeof persisted === 'object' ? { ...persisted } : {}) as Record<string, unknown>;
  const catalog = Array.isArray(base.unifiedCatalog)
    ? (base.unifiedCatalog as UnifiedCatalogService[]).map((c) => ({
        ...c,
        catalogRevision: typeof c.catalogRevision === 'number' ? c.catalogRevision : 1,
        isArchived: Boolean(c.isArchived),
      }))
    : undefined;

  return {
    ...(base as T),
    ...(catalog ? { unifiedCatalog: catalog } : {}),
    schemaVersion: V45_SCHEMA_VERSION,
    quotes: Array.isArray(base.quotes) ? base.quotes : [],
    holds: Array.isArray(base.holds) ? base.holds : [],
    maintenanceBlocks: Array.isArray(base.maintenanceBlocks) ? base.maintenanceBlocks : [],
    referralLinks: Array.isArray(base.referralLinks) ? base.referralLinks : [],
    referralAttributions: Array.isArray(base.referralAttributions) ? base.referralAttributions : [],
    personalDayItems: Array.isArray(base.personalDayItems) ? base.personalDayItems : [],
    travelPreferences:
      base.travelPreferences && typeof base.travelPreferences === 'object'
        ? base.travelPreferences
        : { favoriteCategories: [], favoriteDestinations: [], preferredTimeSlot: 'flexible' },
  };
}

export function broadcastInventoryChange(resourceId: string, action: string): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel('ntrip-inventory-sync-v45');
    ch.postMessage({ resourceId, action, at: Date.now() });
    ch.close();
  } catch {
    // Ignore in environments without BroadcastChannel support
  }
}

export const UNCONFIGURED_SERVER_ADAPTERS_V45 = {
  auth: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  database: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  inventoryLock: { status: 'LOCAL_BROWSER_ONLY_DEMO', realEnabled: false },
  bookingOrchestrator: { status: 'LOCAL_BROWSER_ONLY_DEMO', realEnabled: false },
  payments: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  refunds: { status: 'SIMULATED_DEMO_ONLY', realEnabled: false },
  notifications: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  objectStorage: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  analytics: { status: 'LOCAL_BROWSER_EVENTS_ONLY', realEnabled: false },
  monitoring: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
} as const;
