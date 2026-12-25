/**
 * NTrip V6.3.0 Universal Commerce & Fulfillment State Machine
 * Covers all 12 commerce modes, industry-specific fulfillment transitions
 * (Coffee, Restaurant, Spa, Workshop, Ticket, Local Retail), and safe partial cancellation
 * across multi-service orders without corrupting sibling order lines.
 */

export type CommerceModeV63 =
  | 'discovery_only'
  | 'free_reservation'
  | 'deposit_booking'
  | 'full_prepayment'
  | 'advance_food_order'
  | 'product_purchase'
  | 'appointment'
  | 'quotation_request'
  | 'multi_use_package'
  | 'multi_service_combo'
  | 'pay_at_venue'
  | 'supplier_confirmed';

export const ALL_COMMERCE_MODES: readonly CommerceModeV63[] = [
  'discovery_only',
  'free_reservation',
  'deposit_booking',
  'full_prepayment',
  'advance_food_order',
  'product_purchase',
  'appointment',
  'quotation_request',
  'multi_use_package',
  'multi_service_combo',
  'pay_at_venue',
  'supplier_confirmed',
] as const;

export type CoffeeOrderStatus =
  | 'NEW'
  | 'PENDING'
  | 'ACCEPTED'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'COLLECTED'
  | 'COMPLETED'
  | 'CANCELLED';

const COFFEE_TRANSITIONS: Record<CoffeeOrderStatus, readonly CoffeeOrderStatus[]> = {
  NEW: ['ACCEPTED', 'CONFIRMED', 'CANCELLED'],
  PENDING: ['ACCEPTED', 'CONFIRMED', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'CANCELLED'],
  CONFIRMED: ['ACCEPTED', 'PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COLLECTED', 'CANCELLED'],
  COLLECTED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function transitionCoffeeOrderStatus(
  from: CoffeeOrderStatus,
  to: CoffeeOrderStatus
): { allowed: boolean; nextStatus: CoffeeOrderStatus; reason?: string } {
  if (from === to) return { allowed: true, nextStatus: from };
  if (COFFEE_TRANSITIONS[from].includes(to)) {
    return { allowed: true, nextStatus: to };
  }
  return {
    allowed: false,
    nextStatus: from,
    reason: `Invalid coffee fulfillment transition: ${from} -> ${to}`,
  };
}

export type RetailOrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PACKED'
  | 'SHIPPED'
  | 'READY_FOR_PICKUP'
  | 'DELIVERED'
  | 'RETURN_REQUESTED'
  | 'RETURNED'
  | 'CANCELLED';

const RETAIL_TRANSITIONS: Record<RetailOrderStatus, readonly RetailOrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'READY_FOR_PICKUP', 'CANCELLED'],
  PACKED: ['SHIPPED', 'READY_FOR_PICKUP', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'RETURN_REQUESTED'],
  READY_FOR_PICKUP: ['DELIVERED', 'CANCELLED'],
  DELIVERED: ['RETURN_REQUESTED'],
  RETURN_REQUESTED: ['RETURNED', 'DELIVERED'],
  RETURNED: [],
  CANCELLED: [],
};

export function transitionRetailOrderStatus(
  from: RetailOrderStatus,
  to: RetailOrderStatus
): { allowed: boolean; nextStatus: RetailOrderStatus; reason?: string } {
  if (from === to) return { allowed: true, nextStatus: from };
  if (RETAIL_TRANSITIONS[from].includes(to)) {
    return { allowed: true, nextStatus: to };
  }
  return {
    allowed: false,
    nextStatus: from,
    reason: `Invalid retail fulfillment transition: ${from} -> ${to}`,
  };
}

export interface MultiServiceOrderLine {
  lineId: string;
  serviceType: string;
  title: string;
  amountVnd: number;
  depositPaidVnd: number;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'REFUND_REQUESTED';
}

export interface MultiServiceOrderSummary {
  orderId: string;
  lines: MultiServiceOrderLine[];
  activeTotalVnd: number;
  cancelledTotalVnd: number;
  refundEligibleVnd: number;
}

/**
 * Cancels ONE line in a multi-service order without mutating or corrupting sibling lines.
 * Returns a fresh immutable copy with recalculated active, cancelled, and refundable totals.
 */
export function cancelOrderLineSafely(
  order: { orderId: string; lines: MultiServiceOrderLine[] },
  targetLineId: string,
  refundable: boolean
): MultiServiceOrderSummary {
  let found = false;
  const updatedLines = order.lines.map((line) => {
    if (line.lineId !== targetLineId) return { ...line };
    found = true;
    if (line.status === 'CANCELLED' || line.status === 'COMPLETED') {
      return { ...line };
    }
    return {
      ...line,
      status: (refundable && line.depositPaidVnd > 0 ? 'REFUND_REQUESTED' : 'CANCELLED') as MultiServiceOrderLine['status'],
    };
  });

  if (!found) {
    throw new Error(`Order line "${targetLineId}" not found in order "${order.orderId}".`);
  }

  let activeTotalVnd = 0;
  let cancelledTotalVnd = 0;
  let refundEligibleVnd = 0;

  for (const line of updatedLines) {
    if (line.status === 'CANCELLED' || line.status === 'REFUND_REQUESTED') {
      cancelledTotalVnd += line.amountVnd;
      if (line.status === 'REFUND_REQUESTED') refundEligibleVnd += line.depositPaidVnd;
    } else {
      activeTotalVnd += line.amountVnd;
    }
  }

  return {
    orderId: order.orderId,
    lines: updatedLines,
    activeTotalVnd,
    cancelledTotalVnd,
    refundEligibleVnd,
  };
}

/** Validates whether a commerce mode permits immediate online checkout vs. inquiry/walk-in */
export function isCheckoutPermittedForMode(mode: CommerceModeV63): boolean {
  return mode !== 'discovery_only' && mode !== 'quotation_request';
}

/** Evaluates whether a ticket can be transferred and/or redeemed */
export function evaluateTicketTransfer(ticket: {
  status: 'ACTIVE' | 'USED' | 'EXPIRED' | 'CANCELLED';
  transferable: boolean;
  transferCount: number;
  maxTransfers: number;
}): { allowed: boolean; reason?: 'not_transferable' | 'status_ineligible' | 'transfer_limit_reached' } {
  if (ticket.status !== 'ACTIVE') return { allowed: false, reason: 'status_ineligible' };
  if (!ticket.transferable) return { allowed: false, reason: 'not_transferable' };
  if (ticket.transferCount >= ticket.maxTransfers) return { allowed: false, reason: 'transfer_limit_reached' };
  return { allowed: true };
}

/** Prevents duplicate QR ticket redemption and rejects expired/cancelled tickets. */
export function redeemTicketSafely(ticket: {
  ticketId: string;
  status: 'ACTIVE' | 'USED' | 'EXPIRED' | 'CANCELLED';
  expiresAtMs?: number;
}, nowMs = Date.now()): { allowed: boolean; nextStatus: 'ACTIVE' | 'USED' | 'EXPIRED' | 'CANCELLED'; reason?: 'already_used' | 'expired' | 'cancelled' } {
  if (ticket.status === 'USED') return { allowed: false, nextStatus: 'USED', reason: 'already_used' };
  if (ticket.status === 'CANCELLED') return { allowed: false, nextStatus: 'CANCELLED', reason: 'cancelled' };
  if (ticket.status === 'EXPIRED' || (ticket.expiresAtMs !== undefined && nowMs > ticket.expiresAtMs)) {
    return { allowed: false, nextStatus: 'EXPIRED', reason: 'expired' };
  }
  return { allowed: true, nextStatus: 'USED' };
}

export type RestaurantReservationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ARRIVED'
  | 'SEATED'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'CANCELLED';

const RESTAURANT_TRANSITIONS: Record<RestaurantReservationStatus, readonly RestaurantReservationStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['ARRIVED', 'NO_SHOW', 'CANCELLED'],
  ARRIVED: ['SEATED', 'CANCELLED'],
  SEATED: ['COMPLETED'],
  COMPLETED: [],
  NO_SHOW: [],
  CANCELLED: [],
};

export function transitionRestaurantReservationStatus(
  from: RestaurantReservationStatus,
  to: RestaurantReservationStatus
): { allowed: boolean; nextStatus: RestaurantReservationStatus; reason?: string } {
  if (from === to) return { allowed: true, nextStatus: from };
  if (RESTAURANT_TRANSITIONS[from].includes(to)) return { allowed: true, nextStatus: to };
  return { allowed: false, nextStatus: from, reason: `Invalid dining transition: ${from} -> ${to}` };
}

export type SpaAppointmentLifecycleStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ARRIVED'
  | 'IN_SERVICE'
  | 'RESCHEDULED'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'CANCELLED';

const SPA_TRANSITIONS: Record<SpaAppointmentLifecycleStatus, readonly SpaAppointmentLifecycleStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['ARRIVED', 'RESCHEDULED', 'NO_SHOW', 'CANCELLED'],
  RESCHEDULED: ['CONFIRMED', 'CANCELLED'],
  ARRIVED: ['IN_SERVICE', 'CANCELLED'],
  IN_SERVICE: ['COMPLETED'],
  COMPLETED: [],
  NO_SHOW: [],
  CANCELLED: [],
};

export function transitionSpaAppointmentStatus(
  from: SpaAppointmentLifecycleStatus,
  to: SpaAppointmentLifecycleStatus
): { allowed: boolean; nextStatus: SpaAppointmentLifecycleStatus; reason?: string } {
  if (from === to) return { allowed: true, nextStatus: from };
  if (SPA_TRANSITIONS[from].includes(to)) return { allowed: true, nextStatus: to };
  return { allowed: false, nextStatus: from, reason: `Invalid spa transition: ${from} -> ${to}` };
}

export type StayLifecycleStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'NO_SHOW'
  | 'CANCELLED';

const STAY_TRANSITIONS: Record<StayLifecycleStatus, readonly StayLifecycleStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'NO_SHOW', 'CANCELLED'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: [],
  NO_SHOW: [],
  CANCELLED: [],
};

export function transitionStayLifecycleStatus(
  from: StayLifecycleStatus,
  to: StayLifecycleStatus
): { allowed: boolean; nextStatus: StayLifecycleStatus; reason?: string } {
  if (from === to) return { allowed: true, nextStatus: from };
  if (STAY_TRANSITIONS[from].includes(to)) return { allowed: true, nextStatus: to };
  return { allowed: false, nextStatus: from, reason: `Invalid stay transition: ${from} -> ${to}` };
}

export type MobilityFulfillmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'DRIVER_ASSIGNED'
  | 'HANDED_OVER'
  | 'RETURNED'
  | 'COMPLETED'
  | 'CANCELLED';

const MOBILITY_TRANSITIONS: Record<MobilityFulfillmentStatus, readonly MobilityFulfillmentStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['DRIVER_ASSIGNED', 'HANDED_OVER', 'CANCELLED'],
  DRIVER_ASSIGNED: ['HANDED_OVER', 'CANCELLED'],
  HANDED_OVER: ['RETURNED', 'COMPLETED'],
  RETURNED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function transitionMobilityFulfillmentStatus(
  from: MobilityFulfillmentStatus,
  to: MobilityFulfillmentStatus
): { allowed: boolean; nextStatus: MobilityFulfillmentStatus; reason?: string } {
  if (from === to) return { allowed: true, nextStatus: from };
  if (MOBILITY_TRANSITIONS[from].includes(to)) return { allowed: true, nextStatus: to };
  return { allowed: false, nextStatus: from, reason: `Invalid mobility transition: ${from} -> ${to}` };
}

