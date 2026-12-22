/**
 * NTrip V3.5.0 Unified Booking Lifecycle, Resource Validation & Financial Ledger Engine
 * Reuses checkSharedResourceAvailability without duplicating availability logic.
 * Repairs ALL V3.0 defects:
 * - Aggregates duplicate resource requirements before capacity check
 * - Separates pre-service preparation interval from post-service cleanup interval
 * - Blocks WALK_IN_ONLY services from advance booking
 * - Enforces authoritative 12-state booking lifecycle transitions
 * - Rejects past dates, invalid durations, and non-finite inputs strictly
 * - Adds fixed quote expiration & authoritative append-only integer-VND financial ledger
 * - Caps provider-rejection refunds strictly at eligible collected funds (never uncollected balance)
 */

import { aggregateResourceRequirements, checkSharedResourceAvailability } from './resourceAvailabilityService';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type {
  ResourceRequirement,
  UnifiedBookableService,
  UnifiedConfirmationMode,
  UnifiedPricingRules,
  UnifiedReservationStatus,
} from '@/types/v3';
import type {
  AuthoritativeBookingStatus,
  FinancialLedgerEntry,
  LedgerEntryType,
  LedgerSummary,
  QuoteSnapshot,
} from '@/types/v35';
import type { CommissionAllocationRecord } from '@/types/v40';

const ALLOWED_LIFECYCLE_TRANSITIONS: Record<AuthoritativeBookingStatus, AuthoritativeBookingStatus[]> = {
  DRAFT: ['QUOTED', 'HOLD', 'CANCELLED'],
  QUOTED: ['HOLD', 'PENDING_APPROVAL', 'REQUESTED', 'CONFIRMED', 'EXPIRED', 'CANCELLED'],
  HOLD: ['PENDING_APPROVAL', 'REQUESTED', 'CONFIRMED', 'EXPIRED', 'CANCELLED'],
  PENDING_APPROVAL: ['CONFIRMED', 'REJECTED', 'EXPIRED', 'CANCELLED'],
  REQUESTED: ['PENDING_APPROVAL', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'CANCELLED'],
  CONFIRMED: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'REJECTED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
  EXPIRED: [],
  NO_SHOW: [],
};

export function validateBookingTransition(
  from: AuthoritativeBookingStatus,
  to: AuthoritativeBookingStatus
): boolean {
  if (from === to) return false;
  return ALLOWED_LIFECYCLE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isAdvanceBookable(mode: UnifiedConfirmationMode): {
  allowed: boolean;
  reason?: 'WALK_IN_ONLY_NO_ADVANCE_BOOKING';
} {
  if (mode === 'WALK_IN_ONLY') {
    return { allowed: false, reason: 'WALK_IN_ONLY_NO_ADVANCE_BOOKING' };
  }
  return { allowed: true };
}

export function resolveConfirmationStatus(mode: UnifiedConfirmationMode): UnifiedReservationStatus {
  switch (mode) {
    case 'INSTANT':
      return 'CONFIRMED';
    case 'PROVIDER_APPROVAL':
      return 'PENDING_APPROVAL';
    case 'REQUEST_ONLY':
      return 'REQUESTED';
    case 'WALK_IN_ONLY':
      throw new Error('WALK_IN_ONLY_NO_ADVANCE_BOOKING');
  }
}

export function resolveAuthoritativeStatus(mode: UnifiedConfirmationMode): AuthoritativeBookingStatus {
  if (mode === 'WALK_IN_ONLY') {
    throw new Error('WALK_IN_ONLY_NO_ADVANCE_BOOKING');
  }
  return resolveConfirmationStatus(mode);
}

export interface MultiResourceCheckResult {
  available: boolean;
  failedRequirements: Array<{
    requirement: ResourceRequirement;
    reason: string;
    remainingCapacity: number;
  }>;
  prepStartUtcIso: string;
  startUtcIso: string;
  endUtcIso: string;
  blockEndUtcIso: string;
  clientSideDemoCaveat: string;
}

/**
 * Atomically validates ALL required resources (aggregating duplicate resourceIds first!)
 * over true half-open interval [startMs - prepMinutes, endMs + cleanupMinutes).
 */
export function validateMultiResourceBooking(input: {
  requirements: ResourceRequirement[];
  resourcesById: Record<string, SharedResource | undefined>;
  existingBlocks: ResourceBlock[];
  startMs: number;
  durationMinutes: number;
  prepMinutes?: number;
  cleanupMinutes?: number;
  expectedSupplierId?: string;
  excludeRefId?: string;
  nowMs?: number;
  enforceFutureDate?: boolean;
}): MultiResourceCheckResult {
  const prepMinutes = Number.isFinite(input.prepMinutes ?? 0) ? Math.max(0, Math.round(input.prepMinutes ?? 0)) : 0;
  const cleanupMinutes = Number.isFinite(input.cleanupMinutes ?? 0) ? Math.max(0, Math.round(input.cleanupMinutes ?? 0)) : 0;
  const validDur = Number.isFinite(input.durationMinutes) && input.durationMinutes > 0;
  const validStart = Number.isFinite(input.startMs);

  const safeStart = validStart ? input.startMs : 0;
  const durMs = validDur ? Math.round(input.durationMinutes) * 60000 : 0;
  const endMs = safeStart + durMs;
  const prepStartMs = safeStart - prepMinutes * 60000;
  const blockEndMs = endMs + cleanupMinutes * 60000;

  const failedRequirements: MultiResourceCheckResult['failedRequirements'] = [];

  if (!validStart || !validDur) {
    failedRequirements.push({
      requirement: input.requirements[0] ?? { resourceId: 'input', resourceKind: 'equipment', quantity: 1 },
      reason: 'invalid_interval',
      remainingCapacity: 0,
    });
    return {
      available: false,
      failedRequirements,
      prepStartUtcIso: new Date(prepStartMs).toISOString(),
      startUtcIso: new Date(safeStart).toISOString(),
      endUtcIso: new Date(endMs).toISOString(),
      blockEndUtcIso: new Date(blockEndMs).toISOString(),
      clientSideDemoCaveat: 'Kiểm tra khả dụng chạy cục bộ trên trình duyệt (PUBLIC_DEMO).',
    };
  }

  if (input.enforceFutureDate && input.nowMs !== undefined && safeStart < input.nowMs) {
    failedRequirements.push({
      requirement: input.requirements[0] ?? { resourceId: 'input', resourceKind: 'equipment', quantity: 1 },
      reason: 'past_date_rejected',
      remainingCapacity: 0,
    });
    return {
      available: false,
      failedRequirements,
      prepStartUtcIso: new Date(prepStartMs).toISOString(),
      startUtcIso: new Date(safeStart).toISOString(),
      endUtcIso: new Date(endMs).toISOString(),
      blockEndUtcIso: new Date(blockEndMs).toISOString(),
      clientSideDemoCaveat: 'Không thể đặt dịch vụ ở thời điểm trong quá khứ.',
    };
  }

  // Aggregate duplicate resource requirements BEFORE checking capacity!
  const aggregated = aggregateResourceRequirements(input.requirements);

  for (const req of aggregated) {
    const res = input.resourcesById[req.resourceId];
    const check = checkSharedResourceAvailability({
      resource: res,
      startMs: safeStart,
      endMs,
      prepMinutes,
      bufferMinutes: cleanupMinutes,
      requestedCapacity: req.quantity,
      expectedSupplierId: input.expectedSupplierId,
      expectedKind: req.resourceKind,
      blocks: input.existingBlocks,
      excludeRefId: input.excludeRefId,
      nowMs: input.nowMs,
    });
    if (!check.available) {
      failedRequirements.push({
        requirement: req,
        reason: check.reason ?? 'capacity_exceeded',
        remainingCapacity: check.remainingCapacity,
      });
    }
  }

  return {
    available: failedRequirements.length === 0,
    failedRequirements,
    prepStartUtcIso: new Date(prepStartMs).toISOString(),
    startUtcIso: new Date(safeStart).toISOString(),
    endUtcIso: new Date(endMs).toISOString(),
    blockEndUtcIso: new Date(blockEndMs).toISOString(),
    clientSideDemoCaveat:
      'Kiểm tra khả dụng chạy cục bộ trên trình duyệt (PUBLIC_DEMO) — không bảo đảm khóa nguyên tử giữa nhiều thiết bị.',
  };
}

export interface UnifiedFinancialSummary {
  subtotalVnd: number;
  discountVnd: number;
  voucherDiscountVnd: number;
  serviceFeeVnd: number;
  taxVnd: number;
  extraChargesVnd: number;
  totalChargeVnd: number; // excludes refundable security deposit
  refundableSecurityDepositVnd: number;
  payableNowVnd: number;
  payableLaterVnd: number;
  grandCashOutflowNowVnd: number;
  collectedVnd: number;
  refundedVnd: number;
  netRetainedVnd: number; // derived strictly from collected - refunded
}

export function computeUnifiedFinancials(input: {
  quantity: number;
  rules: UnifiedPricingRules;
  collectedVnd?: number;
  refundedVnd?: number;
}): UnifiedFinancialSummary {
  if (!Number.isFinite(input.quantity) || Math.trunc(input.quantity) <= 0) {
    throw new Error('INVALID_QUANTITY');
  }
  const r = input.rules;
  if (!Number.isFinite(r.basePriceVnd) || r.basePriceVnd < 0) {
    throw new Error('INVALID_PRICE');
  }
  if (!Number.isFinite(r.taxRatePercent) || r.taxRatePercent < 0 || r.taxRatePercent > 100) {
    throw new Error('INVALID_TAX_RATE');
  }

  const qty = Math.trunc(input.quantity);
  const subtotalVnd = Math.round(r.basePriceVnd) * qty;
  const discountVnd = Math.min(subtotalVnd, Math.max(0, Math.round(r.discountVnd)));
  const afterPromo = Math.max(0, subtotalVnd - discountVnd);
  const voucherDiscountVnd = Math.min(afterPromo, Math.max(0, Math.round(r.voucherDiscountVnd)));
  const discountedSubtotal = Math.max(0, afterPromo - voucherDiscountVnd);

  const serviceFeeVnd = Math.max(0, Math.round(r.serviceFeeVnd));
  const extraChargesVnd = Math.max(0, Math.round(r.extraChargesVnd));
  const taxBase = discountedSubtotal + serviceFeeVnd + extraChargesVnd;
  const taxVnd = Math.round((taxBase * r.taxRatePercent) / 100);

  const totalChargeVnd = Math.max(0, taxBase + taxVnd);
  const refundableSecurityDepositVnd = Math.max(0, Math.round(r.refundableSecurityDepositVnd));

  let payableNowVnd = totalChargeVnd;
  if (r.paymentMode === 'PAY_AT_VENUE') {
    payableNowVnd = 0;
  } else if (r.paymentMode === 'DEPOSIT' || r.paymentMode === 'PARTIAL') {
    payableNowVnd = Math.min(totalChargeVnd, Math.max(0, Math.round(r.depositRequiredVnd)));
  }

  const payableLaterVnd = Math.max(0, totalChargeVnd - payableNowVnd);
  const grandCashOutflowNowVnd = payableNowVnd + (r.paymentMode === 'PAY_AT_VENUE' ? 0 : refundableSecurityDepositVnd);

  // Authoritative net retained cash = collected - refunded (NEVER totalCharge - refunded!)
  const collectedVnd =
    input.collectedVnd !== undefined
      ? Math.max(0, Math.round(input.collectedVnd))
      : payableNowVnd;
  const refundedVnd = Math.min(collectedVnd, Math.max(0, Math.round(input.refundedVnd ?? 0)));
  const netRetainedVnd = Math.max(0, collectedVnd - refundedVnd);

  return {
    subtotalVnd,
    discountVnd,
    voucherDiscountVnd,
    serviceFeeVnd,
    taxVnd,
    extraChargesVnd,
    totalChargeVnd,
    refundableSecurityDepositVnd,
    payableNowVnd,
    payableLaterVnd,
    grandCashOutflowNowVnd,
    collectedVnd,
    refundedVnd,
    netRetainedVnd,
  };
}

export function createFixedQuote(input: {
  subtotalVnd: number;
  totalChargeVnd: number;
  payableNowVnd: number;
  payableLaterVnd: number;
  refundableSecurityDepositVnd?: number;
  ttlMinutes?: number;
  nowMs?: number;
}): QuoteSnapshot {
  const nowMs = input.nowMs ?? Date.now();
  const ttlMs = Math.max(1, input.ttlMinutes ?? 15) * 60000;
  return {
    quoteId: `qt-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + ttlMs,
    subtotalVnd: Math.max(0, Math.round(input.subtotalVnd)),
    totalChargeVnd: Math.max(0, Math.round(input.totalChargeVnd)),
    payableNowVnd: Math.max(0, Math.round(input.payableNowVnd)),
    payableLaterVnd: Math.max(0, Math.round(input.payableLaterVnd)),
    refundableSecurityDepositVnd: Math.max(0, Math.round(input.refundableSecurityDepositVnd ?? 0)),
    currency: 'VND',
  };
}

export function isQuoteExpired(quote: QuoteSnapshot, nowMs = Date.now()): boolean {
  return quote.expiresAtMs <= nowMs;
}

// ============================================================
// AUTHORITATIVE APPEND-ONLY FINANCIAL LEDGER (INTEGER VND)
// ============================================================

export function summarizeLedger(entries: FinancialLedgerEntry[]): LedgerSummary & { receivableCancelledVnd: number } {
  let serviceCharges = 0;
  let discounts = 0;
  let taxesAndFees = 0;
  let totalCollectedVnd = 0;
  let refundPendingVnd = 0;
  let totalRefundedVnd = 0;
  let receivableCancelledVnd = 0;
  let securityDepositHeldVnd = 0;
  let securityDepositReturnedVnd = 0;
  let commissionAccruedVnd = 0;
  let commissionReversedVnd = 0;

  for (const e of entries) {
    if (!Number.isFinite(e.amountVnd) || e.amountVnd < 0) continue;
    const amt = Math.max(0, Math.round(e.amountVnd));
    switch (e.type) {
      case 'SERVICE_CHARGE':
      case 'ADDITIONAL_CHARGE':
        serviceCharges += amt;
        break;
      case 'DISCOUNT':
      case 'VOUCHER':
        discounts += amt;
        break;
      case 'TAX':
      case 'SERVICE_FEE':
        taxesAndFees += amt;
        break;
      case 'DEPOSIT':
      case 'PAYMENT_COLLECTION':
        totalCollectedVnd += amt;
        break;
      case 'REFUND_REQUEST':
      case 'REFUND_APPROVED':
        refundPendingVnd += amt;
        break;
      case 'REFUND_FAILED':
        refundPendingVnd = Math.max(0, refundPendingVnd - amt);
        break;
      case 'REFUND_COMPLETED':
        totalRefundedVnd += amt;
        refundPendingVnd = Math.max(0, refundPendingVnd - amt);
        break;
      case 'RECEIVABLE_CANCELLED':
        receivableCancelledVnd += amt;
        break;
      case 'SECURITY_DEPOSIT':
        securityDepositHeldVnd += amt;
        break;
      case 'SECURITY_DEPOSIT_RETURN':
        securityDepositReturnedVnd += amt;
        securityDepositHeldVnd = Math.max(0, securityDepositHeldVnd - amt);
        break;
      case 'COMMISSION':
        commissionAccruedVnd += amt;
        break;
      case 'COMMISSION_REVERSAL':
        commissionReversedVnd += amt;
        break;
    }
  }

  const totalChargesVnd = Math.max(0, serviceCharges + taxesAndFees - discounts);
  const outstandingBalanceVnd = Math.max(0, totalChargesVnd - totalCollectedVnd - receivableCancelledVnd);
  const netRetainedVnd = Math.max(0, totalCollectedVnd - totalRefundedVnd);
  const netCommissionVnd = Math.max(0, commissionAccruedVnd - commissionReversedVnd);

  return {
    totalChargesVnd,
    discountsVnd: discounts,
    taxesAndFeesVnd: taxesAndFees,
    totalCollectedVnd,
    outstandingBalanceVnd,
    refundPendingVnd,
    totalRefundedVnd,
    receivableCancelledVnd,
    securityDepositHeldVnd,
    securityDepositReturnedVnd,
    netRetainedVnd,
    commissionAccruedVnd,
    commissionReversedVnd,
    netCommissionVnd,
  };
}

/**
 * Deterministic proportional deposit allocation across sub-orders (integer VND).
 * Uses largest-remainder method so allocated amounts ALWAYS sum exactly to
 * Math.min(totalCharge, totalDeposit). Never dumps all deposits onto the first provider.
 */
export function allocateDepositProportionally(subOrderChargesVnd: number[], totalDepositVnd: number): number[] {
  const n = subOrderChargesVnd.length;
  if (n === 0) return [];
  const safeCharges = subOrderChargesVnd.map((c) => (Number.isFinite(c) && c > 0 ? Math.round(c) : 0));
  const totalCharge = safeCharges.reduce((s, c) => s + c, 0);
  if (totalCharge === 0 || !Number.isFinite(totalDepositVnd) || totalDepositVnd <= 0) {
    return safeCharges.map(() => 0);
  }
  const target = Math.min(totalCharge, Math.round(totalDepositVnd));
  const raw = safeCharges.map((c, idx) => {
    const exact = (target * c) / totalCharge;
    const floorVal = Math.floor(exact);
    return { idx, floorVal, frac: exact - floorVal, cap: c };
  });
  let allocated = raw.reduce((s, r) => s + r.floorVal, 0);
  const ordered = [...raw].sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : a.idx - b.idx));
  const out = raw.map((r) => r.floorVal);
  for (const item of ordered) {
    if (allocated >= target) break;
    if (out[item.idx] < item.cap) {
      out[item.idx] += 1;
      allocated += 1;
    }
  }
  return out;
}

/**
 * Applies explicit cancellation policy math capped strictly at eligible collected cash.
 */
export function applyCancellationPolicyRefund(input: {
  collectedVnd: number;
  totalChargeVnd: number;
  policy: UnifiedBookableService['cancellationPolicy'];
  hoursBeforeStart: number;
  isProviderFault?: boolean;
}): { refundEligibleVnd: number; penaltyVnd: number; cancelledReceivableVnd: number } {
  const collected = Math.max(0, Math.round(input.collectedVnd));
  const total = Math.max(collected, Math.round(input.totalChargeVnd));
  const uncollected = Math.max(0, total - collected);

  if (input.isProviderFault) {
    return { refundEligibleVnd: collected, penaltyVnd: 0, cancelledReceivableVnd: uncollected };
  }

  let refundRatio = 1;
  switch (input.policy) {
    case 'free_24h':
      refundRatio = input.hoursBeforeStart >= 24 ? 1 : 0;
      break;
    case 'free_48h':
      refundRatio = input.hoursBeforeStart >= 48 ? 1 : 0.5;
      break;
    case 'partial_50':
      refundRatio = input.hoursBeforeStart >= 24 ? 0.5 : 0;
      break;
    case 'non_refundable':
      refundRatio = 0;
      break;
  }

  const refundEligibleVnd = Math.min(collected, Math.round(collected * refundRatio));
  const penaltyVnd = Math.max(0, collected - refundEligibleVnd);
  return { refundEligibleVnd, penaltyVnd, cancelledReceivableVnd: uncollected };
}

/**
 * Partial-reversal-safe commission transition engine (V4.0 P0).
 * Supports multiple successive partial cancellations and provider rejections,
 * prevents duplicate reversals via reversalKey, and never exceeds originalCommissionVnd.
 */
export function reverseCommissionAllocation(input: {
  record: CommissionAllocationRecord;
  reversalAmountVnd: number;
  reversalKey: string;
  nowIso?: string;
}): { ok: boolean; reason?: 'duplicate_reversal' | 'already_fully_reversed'; record: CommissionAllocationRecord; actualReversedVnd: number } {
  const { record, reversalKey } = input;
  if (record.reversedKeys.includes(reversalKey)) {
    return { ok: false, reason: 'duplicate_reversal', record, actualReversedVnd: 0 };
  }
  const available = Math.max(0, record.originalCommissionVnd - record.reversedCommissionVnd);
  if (available === 0) {
    return { ok: false, reason: 'already_fully_reversed', record, actualReversedVnd: 0 };
  }
  const req = Number.isFinite(input.reversalAmountVnd) ? Math.max(0, Math.round(input.reversalAmountVnd)) : 0;
  const actualReversedVnd = Math.min(available, req);
  const totalReversed = record.reversedCommissionVnd + actualReversedVnd;
  const remaining = Math.max(0, record.originalCommissionVnd - totalReversed);
  const nextStatus = remaining === 0 ? 'REVERSED' : totalReversed > 0 ? 'PARTIALLY_REVERSED' : record.status;

  return {
    ok: true,
    actualReversedVnd,
    record: {
      ...record,
      reversedCommissionVnd: totalReversed,
      remainingCommissionVnd: remaining,
      eligibleCommissionVnd: Math.min(record.eligibleCommissionVnd, remaining),
      status: nextStatus,
      reversedKeys: [...record.reversedKeys, reversalKey],
      updatedAtIso: input.nowIso ?? new Date().toISOString(),
    },
  };
}

export function appendLedgerEntry(
  existing: FinancialLedgerEntry[],
  input: {
    idempotencyKey: string;
    masterOrderId: string;
    subOrderId?: string;
    bookingItemId?: string;
    type: LedgerEntryType;
    amountVnd: number;
    direction: FinancialLedgerEntry['direction'];
    description: string;
    nowIso?: string;
  }
): {
  ok: boolean;
  reason?: 'duplicate_financial_event' | 'invalid_amount' | 'refund_exceeds_collected' | 'security_return_exceeds_held';
  entry?: FinancialLedgerEntry;
  entries: FinancialLedgerEntry[];
} {
  const key = input.idempotencyKey.trim();
  if (!key) {
    return { ok: false, reason: 'invalid_amount', entries: existing };
  }
  if (existing.some((e) => e.idempotencyKey === key)) {
    return { ok: false, reason: 'duplicate_financial_event', entries: existing };
  }
  if (!Number.isFinite(input.amountVnd) || Math.round(input.amountVnd) < 0) {
    return { ok: false, reason: 'invalid_amount', entries: existing };
  }

  const amt = Math.round(input.amountVnd);
  const orderEntries = existing.filter((e) => e.masterOrderId === input.masterOrderId);
  const summary = summarizeLedger(orderEntries);

  if (input.type === 'REFUND_REQUEST' || input.type === 'REFUND_COMPLETED') {
    const eligibleRemaining = Math.max(0, summary.totalCollectedVnd - summary.totalRefundedVnd);
    if (amt > eligibleRemaining) {
      return { ok: false, reason: 'refund_exceeds_collected', entries: existing };
    }
  }
  if (input.type === 'SECURITY_DEPOSIT_RETURN' && amt > summary.securityDepositHeldVnd) {
    return { ok: false, reason: 'security_return_exceeds_held', entries: existing };
  }

  const entry: FinancialLedgerEntry = {
    entryId: `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    idempotencyKey: key,
    masterOrderId: input.masterOrderId,
    subOrderId: input.subOrderId,
    bookingItemId: input.bookingItemId,
    type: input.type,
    amountVnd: amt,
    direction: input.direction,
    description: input.description,
    createdAtIso: input.nowIso ?? new Date().toISOString(),
    isDemo: true,
  };

  return { ok: true, entry, entries: [...existing, entry] };
}

export function deduplicateOrderSubmission<T extends { idempotencyKey?: string }>(
  existingOrders: T[],
  idempotencyKey: string
): { isDuplicate: boolean; existingOrder?: T } {
  const key = idempotencyKey.trim();
  if (!key) return { isDuplicate: false };
  const match = existingOrders.find((o) => o.idempotencyKey === key);
  if (match) return { isDuplicate: true, existingOrder: match };
  return { isDuplicate: false };
}

export function buildUnifiedContractSummary(service: UnifiedBookableService) {
  const advanceCheck = isAdvanceBookable(service.confirmationMode);
  return {
    advanceBookable: advanceCheck.allowed,
    status: advanceCheck.allowed ? resolveConfirmationStatus(service.confirmationMode) : ('REQUESTED' as const),
    blockedReason: advanceCheck.reason,
    financials: computeUnifiedFinancials({ quantity: service.quantity, rules: service.pricingRules }),
    requiresProviderAction: service.confirmationMode === 'PROVIDER_APPROVAL' || service.confirmationMode === 'REQUEST_ONLY',
    timezone: service.timezone || 'Asia/Ho_Chi_Minh',
  };
}

/**
 * Partial-failure resilient sub-order evaluator:
 * If one supplier rejects its sub-order, refund is strictly capped at `collectedVnd`
 * (NEVER full order value when only a deposit was collected!).
 * Outstanding receivable is cancelled/adjusted cleanly.
 */
export interface SupplierSubOrder {
  subOrderId: string;
  supplierId: string;
  supplierName: string;
  title: string;
  amountVnd: number;
  collectedVnd?: number; // Defaults to amountVnd for full-prepaid callers if omitted
  status: UnifiedReservationStatus;
  cancellationPolicy: UnifiedBookableService['cancellationPolicy'];
  refundVnd: number;
  cancelledReceivableVnd?: number;
  dependsOnSubOrderId?: string;
}

export function resolveMasterOrderWithSupplierRejection(
  subOrders: SupplierSubOrder[],
  rejectedSubOrderId: string
): {
  updatedSubOrders: SupplierSubOrder[];
  activeTotalVnd: number;
  refundedTotalVnd: number;
  cancelledReceivableTotalVnd: number;
  preservedCount: number;
  affectedDependentIds: string[];
} {
  const affectedDependentIds: string[] = [];
  const updatedSubOrders = subOrders.map((so) => {
    if (so.subOrderId === rejectedSubOrderId) {
      const collected = Math.min(so.amountVnd, Math.max(0, Math.round(so.collectedVnd ?? so.amountVnd)));
      const outstanding = Math.max(0, so.amountVnd - collected);
      return {
        ...so,
        status: 'REJECTED' as UnifiedReservationStatus,
        refundVnd: collected,
        cancelledReceivableVnd: outstanding,
      };
    }
    if (so.dependsOnSubOrderId === rejectedSubOrderId && so.status !== 'CANCELLED') {
      affectedDependentIds.push(so.subOrderId);
    }
    return so;
  });

  const activeTotalVnd = updatedSubOrders
    .filter((s) => s.status !== 'REJECTED' && s.status !== 'CANCELLED')
    .reduce((sum, s) => sum + s.amountVnd, 0);
  const refundedTotalVnd = updatedSubOrders.reduce((sum, s) => sum + s.refundVnd, 0);
  const cancelledReceivableTotalVnd = updatedSubOrders.reduce((sum, s) => sum + (s.cancelledReceivableVnd ?? 0), 0);
  const preservedCount = updatedSubOrders.filter((s) => s.status === 'CONFIRMED' || s.status === 'PENDING_APPROVAL').length;

  return {
    updatedSubOrders,
    activeTotalVnd,
    refundedTotalVnd,
    cancelledReceivableTotalVnd,
    preservedCount,
    affectedDependentIds,
  };
}
