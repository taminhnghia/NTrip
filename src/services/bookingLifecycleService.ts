import type {
  AuditTransitionEvent,
  BookingLifecycleStatus,
  BookingPaymentStatus,
  RefundStatus,
} from '@/types/smartStay';
import type { FlexibleStayStatus } from '@/types/stay';

export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingLifecycleStatus, BookingLifecycleStatus[]> = {
  DRAFT: ['HELD', 'PENDING_PAYMENT', 'PENDING_CONFIRMATION', 'CANCELLED', 'EXPIRED'],
  HELD: ['PENDING_PAYMENT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED', 'EXPIRED'],
  PENDING_CONFIRMATION: ['PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED'],
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED', 'EXPIRED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_HOUSE', 'CHECKED_OUT', 'COMPLETED'],
  IN_HOUSE: ['CHECKED_OUT', 'COMPLETED'],
  CHECKED_OUT: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
  EXPIRED: [],
};

export const ALLOWED_PAYMENT_TRANSITIONS: Record<BookingPaymentStatus, BookingPaymentStatus[]> = {
  UNPAID: ['PARTIALLY_PAID', 'PAID', 'PAYMENT_FAILED'],
  PAYMENT_FAILED: ['PARTIALLY_PAID', 'PAID', 'UNPAID'],
  PARTIALLY_PAID: ['PAID', 'REFUND_PENDING', 'PARTIALLY_REFUNDED'],
  PAID: ['REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED'],
  REFUND_PENDING: ['PARTIALLY_REFUNDED', 'REFUNDED', 'PAID'],
  PARTIALLY_REFUNDED: ['REFUND_PENDING', 'REFUNDED'],
  REFUNDED: [],
};

export const ALLOWED_REFUND_TRANSITIONS: Record<RefundStatus, RefundStatus[]> = {
  REQUESTED: ['APPROVED', 'REJECTED', 'FAILED'],
  APPROVED: ['PROCESSING', 'REJECTED', 'FAILED'],
  PROCESSING: ['COMPLETED', 'FAILED'],
  COMPLETED: [],
  REJECTED: [],
  FAILED: ['REQUESTED'],
};

export function canTransitionBooking(from: BookingLifecycleStatus, to: BookingLifecycleStatus): boolean {
  return ALLOWED_BOOKING_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionPayment(from: BookingPaymentStatus, to: BookingPaymentStatus): boolean {
  return ALLOWED_PAYMENT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionRefund(from: RefundStatus, to: RefundStatus): boolean {
  return ALLOWED_REFUND_TRANSITIONS[from]?.includes(to) ?? false;
}

export function mapLegacyStatusToLifecycle(status: FlexibleStayStatus): BookingLifecycleStatus {
  switch (status) {
    case 'PENDING_CONFIRMATION':
      return 'PENDING_CONFIRMATION';
    case 'AWAITING_PAYMENT':
      return 'PENDING_PAYMENT';
    case 'CONFIRMED':
      return 'CONFIRMED';
    case 'CHECKED_IN':
      return 'CHECKED_IN';
    case 'COMPLETED':
      return 'COMPLETED';
    case 'CANCELLED':
    case 'REFUNDING':
      return 'CANCELLED';
    default:
      return 'CONFIRMED';
  }
}

export function canExtendBooking(status: BookingLifecycleStatus): boolean {
  return status === 'CONFIRMED' || status === 'CHECKED_IN' || status === 'IN_HOUSE';
}

export function canAddServiceToBooking(status: BookingLifecycleStatus): boolean {
  return status === 'PENDING_PAYMENT' || status === 'CONFIRMED' || status === 'CHECKED_IN' || status === 'IN_HOUSE';
}

export function canCancelBooking(status: BookingLifecycleStatus): boolean {
  return (
    status === 'DRAFT' ||
    status === 'HELD' ||
    status === 'PENDING_CONFIRMATION' ||
    status === 'PENDING_PAYMENT' ||
    status === 'CONFIRMED'
  );
}

export function canSubmitVerifiedReview(status: BookingLifecycleStatus): boolean {
  return status === 'COMPLETED';
}

export function makeAuditEvent(params: {
  bookingId: string;
  category: AuditTransitionEvent['category'];
  fromStatus?: string;
  toStatus?: string;
  actor: string;
  note: string;
  timestamp?: string;
}): AuditTransitionEvent {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    bookingId: params.bookingId,
    category: params.category,
    fromStatus: params.fromStatus,
    toStatus: params.toStatus,
    actor: params.actor,
    timestamp: params.timestamp ?? new Date().toISOString(),
    note: params.note,
  };
}
