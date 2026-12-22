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

export function summarizeLedger(entries: FinancialLedgerEntry[]): LedgerSummary {
  let serviceCharges = 0;
  let discounts = 0;
  let taxesAndFees = 0;
  let totalCollectedVnd = 0;
  let refundPendingVnd = 0;
  let totalRefundedVnd = 0;
  let securityDepositHeldVnd = 0;
  let securityDepositReturnedVnd = 0;
  let commissionAccruedVnd = 0;
  let commissionReversedVnd = 0;

  for (const e of entries) {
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
        refundPendingVnd += amt;
        break;
      case 'REFUND_COMPLETED':
        totalRefundedVnd += amt;
        refundPendingVnd = Math.max(0, refundPendingVnd - amt);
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
  const outstandingBalanceVnd = Math.max(0, totalChargesVnd - totalCollectedVnd);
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
    securityDepositHeldVnd,
    securityDepositReturnedVnd,
    netRetainedVnd,
    commissionAccruedVnd,
    commissionReversedVnd,
    netCommissionVnd,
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
