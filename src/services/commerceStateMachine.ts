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
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'COLLECTED'
  | 'COMPLETED'
  | 'CANCELLED';

const COFFEE_TRANSITIONS: Record<CoffeeOrderStatus, readonly CoffeeOrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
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
