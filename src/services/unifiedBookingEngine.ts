/**
 * NTrip V3.0 Unified Booking & Financial Integrity Engine
 * Reuses checkSharedResourceAvailability without duplicating availability logic.
 * Enforces confirmation mode guards, multi-resource checks, UTC half-open intervals,
 * integer-VND financial parity, and idempotent duplicate-checkout prevention.
 */

import { checkSharedResourceAvailability } from './resourceAvailabilityService';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type {
  ResourceRequirement,
  UnifiedBookableService,
  UnifiedConfirmationMode,
  UnifiedPricingRules,
  UnifiedReservationStatus,
} from '@/types/v3';

export function resolveConfirmationStatus(mode: UnifiedConfirmationMode): UnifiedReservationStatus {
  switch (mode) {
    case 'INSTANT':
      return 'CONFIRMED';
    case 'PROVIDER_APPROVAL':
      return 'PENDING_APPROVAL'; // Never auto-confirm!
    case 'REQUEST_ONLY':
      return 'REQUESTED';        // Never auto-confirm!
    case 'WALK_IN_ONLY':
      return 'REQUESTED';
  }
}

export interface MultiResourceCheckResult {
  available: boolean;
  failedRequirements: Array<{
    requirement: ResourceRequirement;
    reason: string;
    remainingCapacity: number;
  }>;
  startUtcIso: string;
  endUtcIso: string;
  blockEndUtcIso: string;
  clientSideDemoCaveat: string;
}

/**
 * Atomically validates ALL required resources (e.g., spa room + therapist + equipment)
 * over half-open interval [startMs, endMs + prep + cleanup).
 */
export function validateMultiResourceBooking(input: {
  requirements: ResourceRequirement[];
  resourcesById: Record<string, SharedResource | undefined>;
  existingBlocks: ResourceBlock[];
  startMs: number;
  durationMinutes: number;
  prepMinutes?: number;
  cleanupMinutes?: number;
  excludeRefId?: string;
  nowMs?: number;
}): MultiResourceCheckResult {
  const durMs = Math.max(1, Math.round(input.durationMinutes)) * 60000;
  const endMs = input.startMs + durMs;
  const bufferMinutes = Math.max(0, Math.round((input.prepMinutes ?? 0) + (input.cleanupMinutes ?? 0)));
  const blockEndMs = endMs + bufferMinutes * 60000;

  const failedRequirements: MultiResourceCheckResult['failedRequirements'] = [];

  for (const req of input.requirements) {
    const res = input.resourcesById[req.resourceId];
    const check = checkSharedResourceAvailability({
      resource: res,
      startMs: input.startMs,
      endMs,
      bufferMinutes,
      requestedCapacity: req.quantity,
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
    startUtcIso: new Date(input.startMs).toISOString(),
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
  totalChargeVnd: number; // excludes refundable security deposit!
  refundableSecurityDepositVnd: number;
  payableNowVnd: number;
  payableLaterVnd: number;
  grandCashOutflowNowVnd: number;
  refundedVnd: number;
  netRetainedVnd: number;
}

/**
 * Single authoritative integer-VND calculation shared across detail, cart, checkout,
 * sub-orders, confirmation, history, refund summary, budget, and affiliate attribution.
 * Never double-counts discounts or refundable security deposits.
 */
export function computeUnifiedFinancials(input: {
  quantity: number;
  rules: UnifiedPricingRules;
  refundedVnd?: number;
}): UnifiedFinancialSummary {
  const qty = Math.max(1, Math.trunc(input.quantity));
  const r = input.rules;

  const subtotalVnd = Math.max(0, Math.round(r.basePriceVnd) * qty);
  const discountVnd = Math.min(subtotalVnd, Math.max(0, Math.round(r.discountVnd)));
  const afterPromo = Math.max(0, subtotalVnd - discountVnd);
  const voucherDiscountVnd = Math.min(afterPromo, Math.max(0, Math.round(r.voucherDiscountVnd)));
  const discountedSubtotal = Math.max(0, afterPromo - voucherDiscountVnd);

  const serviceFeeVnd = Math.max(0, Math.round(r.serviceFeeVnd));
  const extraChargesVnd = Math.max(0, Math.round(r.extraChargesVnd));
  const taxBase = discountedSubtotal + serviceFeeVnd + extraChargesVnd;
  const taxVnd = Math.round((taxBase * Math.max(0, r.taxRatePercent)) / 100);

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

  const refundedVnd = Math.min(payableNowVnd, Math.max(0, Math.round(input.refundedVnd ?? 0)));
  const netRetainedVnd = Math.max(0, totalChargeVnd - refundedVnd);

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
    refundedVnd,
    netRetainedVnd,
  };
}

/**
 * Ensures duplicate checkout submission with the same idempotencyKey returns
 * the existing order instead of creating a duplicate master order (Journey 10).
 */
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
  return {
    status: resolveConfirmationStatus(service.confirmationMode),
    financials: computeUnifiedFinancials({ quantity: service.quantity, rules: service.pricingRules }),
    requiresProviderAction: service.confirmationMode === 'PROVIDER_APPROVAL' || service.confirmationMode === 'REQUEST_ONLY',
    timezone: service.timezone || 'Asia/Ho_Chi_Minh',
  };
}

/**
 * Partial-failure resilient sub-order evaluator:
 * If one supplier rejects its sub-order, valid independent sub-orders remain CONFIRMED.
 */
export interface SupplierSubOrder {
  subOrderId: string;
  supplierId: string;
  supplierName: string;
  title: string;
  amountVnd: number;
  status: UnifiedReservationStatus;
  cancellationPolicy: UnifiedBookableService['cancellationPolicy'];
  refundVnd: number;
  dependsOnSubOrderId?: string;
}

export function resolveMasterOrderWithSupplierRejection(
  subOrders: SupplierSubOrder[],
  rejectedSubOrderId: string
): {
  updatedSubOrders: SupplierSubOrder[];
  activeTotalVnd: number;
  refundedTotalVnd: number;
  preservedCount: number;
  affectedDependentIds: string[];
} {
  const affectedDependentIds: string[] = [];
  const updatedSubOrders = subOrders.map((so) => {
    if (so.subOrderId === rejectedSubOrderId) {
      return { ...so, status: 'REJECTED' as UnifiedReservationStatus, refundVnd: so.amountVnd };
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
  const preservedCount = updatedSubOrders.filter((s) => s.status === 'CONFIRMED' || s.status === 'PENDING_APPROVAL').length;

  return { updatedSubOrders, activeTotalVnd, refundedTotalVnd, preservedCount, affectedDependentIds };
}
