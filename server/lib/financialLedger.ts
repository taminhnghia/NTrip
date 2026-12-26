/**
 * NTrip V5.5 — Append-Only Integer-VND Financial Control Engine
 * - Uses BigInt arithmetic internally for zero floating-point drift
 * - Hash-chains every ledger entry (SHA-256) to detect retroactive tampering
 * - Reconciles GBV, platform fees, partner/creator commissions, discounts, refund liabilities, and settlements
 */

import crypto from 'node:crypto';
import { ApiError } from './errors.js';

export type LedgerEntryType =
  | 'CHARGE'
  | 'DISCOUNT'
  | 'DEPOSIT_COLLECTED'
  | 'DEPOSIT_REFUNDED'
  | 'PAYMENT_RECEIVED'
  | 'PLATFORM_FEE'
  | 'PARTNER_COMMISSION'
  | 'CREATOR_COMMISSION'
  | 'COMMISSION_REVERSAL'
  | 'REFUND_ISSUED'
  | 'SETTLEMENT_PAYOUT';

export interface ImmutableLedgerEntry {
  sequenceNo: number;
  masterOrderId: string;
  organizationId: string;
  entryType: LedgerEntryType;
  direction: 'DEBIT' | 'CREDIT';
  amountVnd: number;
  idempotencyKey: string;
  prevHash: string;
  entryHash: string;
  createdAt: string;
}

export interface ReconciliationReport {
  totalEntries: number;
  chainValid: boolean;
  grossBookingValueVnd: number;
  totalDiscountsVnd: number;
  netChargesVnd: number;
  totalPaymentsCollectedVnd: number;
  totalDepositsHeldVnd: number;
  platformFeesVnd: number;
  partnerPayableVnd: number;
  creatorPayableVnd: number;
  refundLiabilityVnd: number;
  totalSettlementsPaidVnd: number;
  unreconciledDeltaVnd: number;
  exceptions: string[];
}

function assertNonNegIntVnd(value: number, field: string): bigint {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be a non-negative safe integer in VND.`);
  }
  return BigInt(value);
}

function toSafeInt(value: bigint): number {
  const max = BigInt(Number.MAX_SAFE_INTEGER);
  const min = BigInt(Number.MIN_SAFE_INTEGER);
  if (value > max || value < min) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Monetary integer overflow detected.');
  }
  return Number(value);
}

function computeEntryHash(entry: Omit<ImmutableLedgerEntry, 'entryHash'>): string {
  const canonical = JSON.stringify({
    sequenceNo: entry.sequenceNo,
    masterOrderId: entry.masterOrderId,
    organizationId: entry.organizationId,
    entryType: entry.entryType,
    direction: entry.direction,
    amountVnd: entry.amountVnd,
    idempotencyKey: entry.idempotencyKey,
    prevHash: entry.prevHash,
    createdAt: entry.createdAt,
  });
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export class AppendOnlyFinancialLedger {
  private readonly entries: ImmutableLedgerEntry[] = [];
  private readonly seenKeys = new Set<string>();

  append(params: {
    masterOrderId: string;
    organizationId: string;
    entryType: LedgerEntryType;
    direction: 'DEBIT' | 'CREDIT';
    amountVnd: number;
    idempotencyKey: string;
    createdAt?: string;
  }): { entry: ImmutableLedgerEntry; duplicate: boolean } {
    assertNonNegIntVnd(params.amountVnd, 'amountVnd');
    const existing = this.entries.find((e) => e.idempotencyKey === params.idempotencyKey);
    if (existing) {
      return { entry: existing, duplicate: true };
    }

    const prevHash = this.entries.length > 0 ? this.entries[this.entries.length - 1].entryHash : 'GENESIS';
    const base: Omit<ImmutableLedgerEntry, 'entryHash'> = {
      sequenceNo: this.entries.length + 1,
      masterOrderId: params.masterOrderId,
      organizationId: params.organizationId,
      entryType: params.entryType,
      direction: params.direction,
      amountVnd: params.amountVnd,
      idempotencyKey: params.idempotencyKey,
      prevHash,
      createdAt: params.createdAt ?? new Date().toISOString(),
    };
    const entry: ImmutableLedgerEntry = Object.freeze({
      ...base,
      entryHash: computeEntryHash(base),
    });

    this.entries.push(entry);
    this.seenKeys.add(entry.idempotencyKey);
    return { entry, duplicate: false };
  }

  list(): readonly ImmutableLedgerEntry[] {
    return Object.freeze([...this.entries]);
  }

  verifyIntegrity(): boolean {
    let expectedPrev = 'GENESIS';
    for (let i = 0; i < this.entries.length; i += 1) {
      const e = this.entries[i];
      if (e.sequenceNo !== i + 1 || e.prevHash !== expectedPrev) return false;
      const { entryHash, ...rest } = e;
      if (computeEntryHash(rest) !== entryHash) return false;
      expectedPrev = entryHash;
    }
    return true;
  }

  reconcile(): ReconciliationReport {
    let gbv = 0n;
    let discounts = 0n;
    let depositsCollected = 0n;
    let depositsRefunded = 0n;
    let payments = 0n;
    let platformFees = 0n;
    let partnerPayable = 0n;
    let creatorPayable = 0n;
    let commissionReversals = 0n;
    let refunds = 0n;
    let settlements = 0n;
    const exceptions: string[] = [];

    for (const e of this.entries) {
      const amt = BigInt(e.amountVnd);
      switch (e.entryType) {
        case 'CHARGE':
          gbv += amt;
          break;
        case 'DISCOUNT':
          discounts += amt;
          break;
        case 'DEPOSIT_COLLECTED':
          depositsCollected += amt;
          break;
        case 'DEPOSIT_REFUNDED':
          depositsRefunded += amt;
          break;
        case 'PAYMENT_RECEIVED':
          payments += amt;
          break;
        case 'PLATFORM_FEE':
          platformFees += amt;
          break;
        case 'PARTNER_COMMISSION':
          partnerPayable += amt;
          break;
        case 'CREATOR_COMMISSION':
          creatorPayable += amt;
          break;
        case 'COMMISSION_REVERSAL':
          commissionReversals += amt;
          break;
        case 'REFUND_ISSUED':
          refunds += amt;
          break;
        case 'SETTLEMENT_PAYOUT':
          settlements += amt;
          break;
      }
    }

    const chainValid = this.verifyIntegrity();
    if (!chainValid) exceptions.push('LEDGER_HASH_CHAIN_BROKEN');

    const netCharges = gbv - discounts;
    const depositsHeld = depositsCollected - depositsRefunded;
    if (depositsHeld < 0n) exceptions.push('NEGATIVE_DEPOSIT_BALANCE');

    const effectivePartnerPayable = partnerPayable - commissionReversals - settlements;
    if (refunds > payments) exceptions.push('REFUNDS_EXCEED_COLLECTED_PAYMENTS');

    const unreconciledDelta = payments - (netCharges - refunds);
    if (netCharges > 0n && payments > 0n && unreconciledDelta !== 0n) {
      exceptions.push('UNRECONCILED_PAYMENT_DELTA');
    }

    return {
      totalEntries: this.entries.length,
      chainValid,
      grossBookingValueVnd: toSafeInt(gbv),
      totalDiscountsVnd: toSafeInt(discounts),
      netChargesVnd: toSafeInt(netCharges < 0n ? 0n : netCharges),
      totalPaymentsCollectedVnd: toSafeInt(payments),
      totalDepositsHeldVnd: toSafeInt(depositsHeld < 0n ? 0n : depositsHeld),
      platformFeesVnd: toSafeInt(platformFees),
      partnerPayableVnd: toSafeInt(effectivePartnerPayable < 0n ? 0n : effectivePartnerPayable),
      creatorPayableVnd: toSafeInt(creatorPayable),
      refundLiabilityVnd: toSafeInt(refunds),
      totalSettlementsPaidVnd: toSafeInt(settlements),
      unreconciledDeltaVnd: toSafeInt(unreconciledDelta),
      exceptions,
    };
  }
}

/** Integer basis-point fee split using exact BigInt math (zero floats). */
export function calculateCommissionSplitVnd(netAmountVnd: number, platformFeeBps: number, creatorBps = 0) {
  const net = assertNonNegIntVnd(netAmountVnd, 'netAmountVnd');
  if (!Number.isSafeInteger(platformFeeBps) || platformFeeBps < 0 || platformFeeBps > 5000) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'platformFeeBps must be between 0 and 5000.');
  }
  if (!Number.isSafeInteger(creatorBps) || creatorBps < 0 || creatorBps > 2000) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'creatorBps must be between 0 and 2000.');
  }
  if (platformFeeBps + creatorBps > 5000) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Combined fees cannot exceed 50%.');
  }
  const platformFee = (net * BigInt(platformFeeBps)) / 10000n;
  const creatorCommission = (net * BigInt(creatorBps)) / 10000n;
  const partnerNet = net - platformFee - creatorCommission;
  return {
    netAmountVnd: toSafeInt(net),
    platformFeeVnd: toSafeInt(platformFee),
    creatorCommissionVnd: toSafeInt(creatorCommission),
    partnerNetVnd: toSafeInt(partnerNet),
  };
}
