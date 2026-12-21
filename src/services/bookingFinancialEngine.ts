import type { FlexibleStayBooking } from '@/types/stay';
import type {
  BookingPaymentStatus,
  CancellationPolicyConfig,
  CancellationQuote,
  FinancialSummary,
  LedgerEntry,
  LedgerEntryStatus,
  LedgerEntryType,
  RefundRecord,
} from '@/types/smartStay';

/** Safely converts any numeric input into a non-negative integer VND amount */
export function toIntVnd(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

/**
 * Idempotent immutable ledger entry creator & appender.
 * Prevents duplicate entries with the same idempotencyKey.
 */
export function appendLedgerEntry(
  ledger: LedgerEntry[],
  input: {
    bookingId: string;
    entryType: LedgerEntryType;
    amountVnd: number;
    source: LedgerEntry['source'];
    referenceId: string;
    idempotencyKey: string;
    description: string;
    status?: LedgerEntryStatus;
    createdAt?: string;
  }
): { ledger: LedgerEntry[]; appended: boolean; entry: LedgerEntry } {
  const existing = ledger.find((e) => e.idempotencyKey === input.idempotencyKey);
  if (existing) {
    return { ledger, appended: false, entry: existing };
  }
  const entry: LedgerEntry = {
    id: `ldg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    bookingId: input.bookingId,
    entryType: input.entryType,
    amountVnd: toIntVnd(input.amountVnd),
    currency: 'VND',
    createdAt: input.createdAt ?? new Date().toISOString(),
    source: input.source,
    referenceId: input.referenceId,
    idempotencyKey: input.idempotencyKey,
    description: input.description,
    status: input.status ?? 'POSTED',
  };
  return { ledger: [...ledger, entry], appended: true, entry };
}

/**
 * Single source of truth financial calculator (integer VND).
 *
 * Booking total =
 *   Original confirmed charges
 *   + Additional charges
 *   + Extension charges
 *   + Applicable cancellation fees
 *   - Discounts
 *   - Reversed charges
 *
 * Net paid = Successful payments - Completed refunds
 * Outstanding balance = max(0, booking total - net paid)
 * Customer credit = max(0, net paid - booking total)
 * Security deposit is tracked SEPARATELY and excluded from booking total / net paid.
 */
export function computeBookingFinancialSummary(ledger: LedgerEntry[]): FinancialSummary {
  let originalConfirmedChargesVnd = 0;
  let additionalChargesVnd = 0;
  let extensionChargesVnd = 0;
  let cancellationFeesVnd = 0;
  let discountsVnd = 0;
  let reversedChargesVnd = 0;
  let paymentsReceivedVnd = 0;
  let refundsPendingVnd = 0;
  let refundsCompletedVnd = 0;
  let depositHeld = 0;
  let depositReleased = 0;

  for (const e of ledger) {
    if (e.status === 'VOIDED' || e.status === 'FAILED') continue;
    const amt = toIntVnd(e.amountVnd);

    switch (e.entryType) {
      case 'BASE_CHARGE':
      case 'EXTRA_GUEST':
      case 'EXTRA_BED':
      case 'TAX':
      case 'SERVICE_FEE':
        if (e.status === 'POSTED') originalConfirmedChargesVnd += amt;
        break;
      case 'ROOM_UPGRADE':
      case 'EARLY_CHECKIN':
      case 'LATE_CHECKOUT':
      case 'ADD_ON':
        if (e.status === 'POSTED') additionalChargesVnd += amt;
        break;
      case 'EXTENSION_CHARGE':
        if (e.status === 'POSTED') extensionChargesVnd += amt;
        break;
      case 'CANCELLATION_FEE':
        if (e.status === 'POSTED') cancellationFeesVnd += amt;
        break;
      case 'VOUCHER_DISCOUNT':
      case 'LOYALTY_DISCOUNT':
      case 'PROMO_DISCOUNT':
        if (e.status === 'POSTED') discountsVnd += amt;
        break;
      case 'REVERSED_CHARGE':
        if (e.status === 'POSTED') reversedChargesVnd += amt;
        break;
      case 'PAYMENT':
        if (e.status === 'POSTED') paymentsReceivedVnd += amt;
        break;
      case 'REFUND_REQUEST':
        if (e.status === 'PENDING') refundsPendingVnd += amt;
        break;
      case 'REFUND_COMPLETED':
        if (e.status === 'POSTED') refundsCompletedVnd += amt;
        break;
      case 'SECURITY_DEPOSIT_HOLD':
        if (e.status === 'POSTED') depositHeld += amt;
        break;
      case 'SECURITY_DEPOSIT_RELEASE':
        if (e.status === 'POSTED') depositReleased += amt;
        break;
    }
  }

  const bookingTotalVnd = Math.max(
    0,
    originalConfirmedChargesVnd +
      additionalChargesVnd +
      extensionChargesVnd +
      cancellationFeesVnd -
      discountsVnd -
      reversedChargesVnd
  );
  const netPaidVnd = Math.max(0, paymentsReceivedVnd - refundsCompletedVnd);
  const outstandingBalanceVnd = Math.max(0, bookingTotalVnd - netPaidVnd);
  const customerCreditVnd = Math.max(0, netPaidVnd - bookingTotalVnd);
  const securityDepositHeldVnd = Math.max(0, depositHeld - depositReleased);

  return {
    originalConfirmedChargesVnd,
    additionalChargesVnd,
    extensionChargesVnd,
    cancellationFeesVnd,
    discountsVnd,
    reversedChargesVnd,
    bookingTotalVnd,
    paymentsReceivedVnd,
    refundsPendingVnd,
    refundsCompletedVnd,
    netPaidVnd,
    outstandingBalanceVnd,
    customerCreditVnd,
    securityDepositHeldVnd,
    currency: 'VND',
  };
}

/**
 * Derives an initial immutable ledger from a newly confirmed OR legacy persisted booking
 * without ever charging the customer again during migration.
 */
export function buildInitialLedgerForBooking(booking: FlexibleStayBooking): LedgerEntry[] {
  let ledger: LedgerEntry[] = [];
  const snap = booking.priceSnapshot;
  const created = booking.createdAt || new Date().toISOString();

  ledger = appendLedgerEntry(ledger, {
    bookingId: booking.id,
    entryType: 'BASE_CHARGE',
    amountVnd: toIntVnd(snap.roomBaseVnd + snap.cleaningFeeVnd),
    source: 'checkout',
    referenceId: booking.reference,
    idempotencyKey: `init-base-${booking.id}`,
    description: `Base stay charge (${booking.bookingMode})`,
    createdAt: created,
  }).ledger;

  if (snap.extraChargesVnd > 0) {
    ledger = appendLedgerEntry(ledger, {
      bookingId: booking.id,
      entryType: 'EXTRA_GUEST',
      amountVnd: toIntVnd(snap.extraChargesVnd),
      source: 'checkout',
      referenceId: booking.reference,
      idempotencyKey: `init-extra-${booking.id}`,
      description: 'Extra guest charges',
      createdAt: created,
    }).ledger;
  }

  if (snap.serviceFeeVnd > 0) {
    ledger = appendLedgerEntry(ledger, {
      bookingId: booking.id,
      entryType: 'SERVICE_FEE',
      amountVnd: toIntVnd(snap.serviceFeeVnd),
      source: 'checkout',
      referenceId: booking.reference,
      idempotencyKey: `init-sfee-${booking.id}`,
      description: 'Service fee',
      createdAt: created,
    }).ledger;
  }

  if (snap.taxVnd > 0) {
    ledger = appendLedgerEntry(ledger, {
      bookingId: booking.id,
      entryType: 'TAX',
      amountVnd: toIntVnd(snap.taxVnd),
      source: 'checkout',
      referenceId: booking.reference,
      idempotencyKey: `init-tax-${booking.id}`,
      description: 'VAT / taxes',
      createdAt: created,
    }).ledger;
  }

  if (snap.discountVnd > 0) {
    ledger = appendLedgerEntry(ledger, {
      bookingId: booking.id,
      entryType: 'PROMO_DISCOUNT',
      amountVnd: toIntVnd(snap.discountVnd),
      source: 'checkout',
      referenceId: booking.reference,
      idempotencyKey: `init-disc-${booking.id}`,
      description: 'Promotional / long-stay discount',
      createdAt: created,
    }).ledger;
  }

  for (const line of booking.addOns ?? []) {
    ledger = appendLedgerEntry(ledger, {
      bookingId: booking.id,
      entryType: 'ADD_ON',
      amountVnd: toIntVnd(line.totalVnd),
      source: 'addon',
      referenceId: line.id,
      idempotencyKey: `init-addon-${booking.id}-${line.id}`,
      description: `Add-on: ${line.title.en || line.title.vi} x${line.quantity}`,
      createdAt: created,
    }).ledger;

    if (line.bookingStatus === 'CANCELLED' || line.bookingStatus === 'REFUNDED') {
      ledger = appendLedgerEntry(ledger, {
        bookingId: booking.id,
        entryType: 'REVERSED_CHARGE',
        amountVnd: toIntVnd(line.totalVnd),
        source: 'cancellation',
        referenceId: line.id,
        idempotencyKey: `init-addon-rev-${booking.id}-${line.id}`,
        description: `Reversed cancelled add-on: ${line.title.en || line.title.vi}`,
        createdAt: booking.updatedAt || created,
      }).ledger;
    }
  }

  if (booking.paidAmountVnd > 0) {
    ledger = appendLedgerEntry(ledger, {
      bookingId: booking.id,
      entryType: 'PAYMENT',
      amountVnd: toIntVnd(booking.paidAmountVnd),
      source: 'payment',
      referenceId: booking.reference,
      idempotencyKey: `init-pay-${booking.id}`,
      description: `Payment (${booking.paymentMethod})`,
      createdAt: created,
    }).ledger;
  }

  if (booking.refundableDepositVnd > 0) {
    ledger = appendLedgerEntry(ledger, {
      bookingId: booking.id,
      entryType: 'SECURITY_DEPOSIT_HOLD',
      amountVnd: toIntVnd(booking.refundableDepositVnd),
      source: 'checkout',
      referenceId: booking.reference,
      idempotencyKey: `init-dep-${booking.id}`,
      description: 'Refundable security deposit (held separately)',
      createdAt: created,
    }).ledger;
  }

  // Handle legacy booking whose paymentStatus was already marked REFUNDED
  if (booking.paymentStatus === 'REFUNDED' && booking.paidAmountVnd > 0) {
    ledger = appendLedgerEntry(ledger, {
      bookingId: booking.id,
      entryType: 'REFUND_COMPLETED',
      amountVnd: toIntVnd(booking.paidAmountVnd),
      source: 'refund',
      referenceId: booking.reference,
      idempotencyKey: `init-ref-${booking.id}`,
      description: 'Migrated completed demo refund',
      createdAt: booking.updatedAt || created,
    }).ledger;
  }

  return ledger;
}

/**
 * Derives BookingPaymentStatus accurately from FinancialSummary and refunds.
 * Never conflates REFUND_PENDING with REFUNDED!
 */
export function derivePaymentStatus(
  summary: FinancialSummary,
  previousStatus?: BookingPaymentStatus
): BookingPaymentStatus {
  if (previousStatus === 'PAYMENT_FAILED' && summary.paymentsReceivedVnd === 0) {
    return 'PAYMENT_FAILED';
  }
  if (summary.refundsPendingVnd > 0) {
    return 'REFUND_PENDING';
  }
  if (summary.refundsCompletedVnd > 0 && summary.netPaidVnd === 0) {
    return 'REFUNDED';
  }
  if (summary.refundsCompletedVnd > 0 && summary.netPaidVnd > 0) {
    return 'PARTIALLY_REFUNDED';
  }
  if (summary.bookingTotalVnd > 0 && summary.outstandingBalanceVnd === 0) {
    return 'PAID';
  }
  if (summary.netPaidVnd > 0 && summary.outstandingBalanceVnd > 0) {
    return 'PARTIALLY_PAID';
  }
  return 'UNPAID';
}

export const DEFAULT_CANCELLATION_POLICIES: Record<CancellationPolicyConfig['category'], CancellationPolicyConfig> = {
  accommodation: {
    category: 'accommodation',
    mode: 'time_based',
    freeBeforeHours: 24,
    feePercent: 30,
    noShowPercent: 100,
    earlyDepartureFeePercent: 50,
    processingTimeLabel: { vi: '3–5 ngày làm việc (Demo)', en: '3–5 business days (Demo)', zh: '3–5个工作日（演示）', ja: '3〜5営業日（デモ）' },
  },
  addon: {
    category: 'addon',
    mode: 'free',
    freeBeforeHours: 12,
    processingTimeLabel: { vi: '1–3 ngày làm việc (Demo)', en: '1–3 business days (Demo)', zh: '1–3个工作日（演示）', ja: '1〜3営業日（デモ）' },
  },
  transport: {
    category: 'transport',
    mode: 'time_based',
    freeBeforeHours: 24,
    feePercent: 50,
    processingTimeLabel: { vi: '2–5 ngày làm việc (Demo)', en: '2–5 business days (Demo)', zh: '2–5个工作日（演示）', ja: '2〜5営業日（デモ）' },
  },
  activity: {
    category: 'activity',
    mode: 'partial_percent',
    feePercent: 20,
    processingTimeLabel: { vi: '3–5 ngày làm việc (Demo)', en: '3–5 business days (Demo)', zh: '3–5个工作日（演示）', ja: '3〜5営業日（デモ）' },
  },
  food: {
    category: 'food',
    mode: 'non_refundable',
    processingTimeLabel: { vi: 'Không hoàn tiền', en: 'Non-refundable', zh: '不可退款', ja: '返金不可' },
  },
  spa: {
    category: 'spa',
    mode: 'time_based',
    freeBeforeHours: 24,
    feePercent: 25,
    processingTimeLabel: { vi: '2–4 ngày làm việc (Demo)', en: '2–4 business days (Demo)', zh: '2–4个工作日（演示）', ja: '2〜4営業日（デモ）' },
  },
  other: {
    category: 'other',
    mode: 'free',
    processingTimeLabel: { vi: '1–3 ngày làm việc (Demo)', en: '1–3 business days (Demo)', zh: '1–3个工作日（演示）', ja: '1〜3営業日（デモ）' },
  },
};

/**
 * Evaluates cancellation fee & refund WITHOUT ever exceeding the refundable amount collected.
 */
export function evaluateCancellationRefund(input: {
  policy: 'flexible' | 'moderate' | 'strict' | 'non_refundable';
  chargeAmountVnd: number;
  collectedAmountVnd: number;
  hoursUntilStart: number;
  isNoShow?: boolean;
  refundMethod?: string;
}): CancellationQuote {
  const charge = toIntVnd(input.chargeAmountVnd);
  const collected = toIntVnd(input.collectedAmountVnd);
  let feePct = 0;

  if (input.isNoShow) {
    feePct = input.policy === 'flexible' ? 50 : 100;
  } else if (input.policy === 'non_refundable') {
    feePct = 100;
  } else if (input.policy === 'strict') {
    feePct = input.hoursUntilStart >= 168 ? 50 : 100;
  } else if (input.policy === 'moderate') {
    feePct = input.hoursUntilStart >= 48 ? 0 : 50;
  } else {
    feePct = input.hoursUntilStart >= 24 ? 0 : 20;
  }

  const cancellationFeeVnd = Math.round((charge * feePct) / 100);
  const refundableCap = Math.max(0, Math.min(collected, charge - cancellationFeeVnd));
  const nonRefundableChargesVnd = Math.min(charge, cancellationFeeVnd);
  const remainingOutstandingVnd = Math.max(0, nonRefundableChargesVnd - collected);

  return {
    amountPaidVnd: collected,
    cancellationFeeVnd,
    nonRefundableChargesVnd,
    estimatedRefundVnd: refundableCap,
    remainingOutstandingVnd,
    refundMethod: input.refundMethod ?? 'Original demo payment method',
    processingTimeLabel: DEFAULT_CANCELLATION_POLICIES.accommodation.processingTimeLabel,
    isDemoSimulation: true,
  };
}

/**
 * Completes a pending RefundRecord in the ledger — prevents duplicate refunds!
 */
export function settleRefundInLedger(
  ledger: LedgerEntry[],
  refund: RefundRecord,
  completedAtIso?: string
): { ledger: LedgerEntry[]; ok: boolean; reason?: string } {
  const existingDone = ledger.find(
    (e) => e.entryType === 'REFUND_COMPLETED' && e.referenceId === refund.id
  );
  if (existingDone) {
    return { ledger, ok: false, reason: 'duplicate_refund' };
  }

  // Mark pending REFUND_REQUEST entry as VOIDED so it isn't double-counted in refundsPendingVnd
  const updated = ledger.map((e) =>
    e.entryType === 'REFUND_REQUEST' && e.referenceId === refund.id && e.status === 'PENDING'
      ? { ...e, status: 'VOIDED' as const }
      : e
  );

  const appended = appendLedgerEntry(updated, {
    bookingId: refund.bookingId,
    entryType: 'REFUND_COMPLETED',
    amountVnd: toIntVnd(refund.approvedAmountVnd),
    source: 'refund',
    referenceId: refund.id,
    idempotencyKey: `refund-done-${refund.id}`,
    description: `Completed demo refund (${refund.reason})`,
    status: 'POSTED',
    createdAt: completedAtIso,
  });

  return { ledger: appended.ledger, ok: appended.appended, reason: appended.appended ? undefined : 'duplicate_refund' };
}
