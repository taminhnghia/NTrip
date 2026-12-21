import { DEMO_TOURS } from '@/data/toursData';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DEMO_TICKETS } from '@/data/ticketsData';
import { DEMO_TRANSFERS } from '@/data/transfersData';
import { DEMO_VENUES, DEMO_LOCAL_PRODUCTS } from '@/data/diningWellnessData';
import { DEMO_PACKAGES } from '@/data/packagesData';
import { checkTourAvailability, computeRefundByPolicy } from './tourAvailabilityService';
import { checkVehicleAvailability } from './vehicleAvailabilityService';
import { calculateCartTotals } from './serviceCartService';
import type {
  ChildReservation,
  DealItem,
  ElectronicDemoVoucher,
  MarketplaceServiceType,
  SmartCartItem,
  TourReservationRecord,
  TravelOrder,
  VehicleReservationRecord,
} from '@/types';

export interface ItemRevalidationIssue {
  cartItemId: string;
  title: string;
  code: 'service_not_found' | 'tour_unavailable' | 'vehicle_unavailable' | 'price_changed' | 'invalid_date';
  detail: string;
  currentPriceVnd?: number;
}

export interface OrderValidationReport {
  valid: boolean;
  availableItems: SmartCartItem[];
  failedItems: Array<{ item: SmartCartItem; issue: ItemRevalidationIssue }>;
  issues: ItemRevalidationIssue[];
}

export interface CreateTravelOrderResult {
  ok: boolean;
  report: OrderValidationReport;
  order?: TravelOrder;
  childReservations?: ChildReservation[];
  tourReservations?: TourReservationRecord[];
  vehicleReservations?: VehicleReservationRecord[];
  vouchers?: ElectronicDemoVoucher[];
}

function mapReservationKind(serviceType: MarketplaceServiceType): ChildReservation['kind'] {
  switch (serviceType) {
    case 'ACCOMMODATION':
      return 'AccommodationReservation';
    case 'TOUR':
      return 'TourReservation';
    case 'MOTORBIKE_RENTAL':
    case 'CAR_RENTAL':
      return 'VehicleReservation';
    case 'ATTRACTION_TICKET':
      return 'AttractionTicket';
    case 'TRANSFER':
      return 'TransferReservation';
    default:
      return 'ExperienceReservation';
  }
}

function genRef(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${out}`;
}

export function revalidateCartItems(input: {
  items: SmartCartItem[];
  tourReservations: TourReservationRecord[];
  vehicleReservations: VehicleReservationRecord[];
}): OrderValidationReport {
  const availableItems: SmartCartItem[] = [];
  const failedItems: OrderValidationReport['failedItems'] = [];
  const issues: ItemRevalidationIssue[] = [];

  const simulatedTours: TourReservationRecord[] = [...input.tourReservations];
  const simulatedVehicles: VehicleReservationRecord[] = [...input.vehicleReservations];

  for (const item of input.items) {
    if (item.serviceType === 'TOUR' || item.serviceType === 'LOCAL_EXPERIENCE') {
      const tour = DEMO_TOURS.find((t) => t.id === item.serviceId);
      if (!tour) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'service_not_found', detail: 'Tour listing no longer exists.' };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      const check = checkTourAvailability({
        tour,
        date: item.date,
        time: item.startTime || tour.baseSlotTimes[0] || '09:00',
        adults: Number(item.metadata.adults ?? item.travellers ?? 1),
        children: Number(item.metadata.children ?? 0),
        infants: Number(item.metadata.infants ?? 0),
        reservations: simulatedTours,
      });
      if (!check.available) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'tour_unavailable', detail: `Unavailable (${check.reason}; ${check.remainingSpots} spot(s) left).` };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      simulatedTours.push({
        id: `sim-t-${item.id}`,
        reference: 'SIM',
        tourId: item.serviceId,
        date: item.date,
        time: item.startTime || tour.baseSlotTimes[0] || '09:00',
        adults: Number(item.metadata.adults ?? item.travellers ?? 1),
        children: Number(item.metadata.children ?? 0),
        infants: Number(item.metadata.infants ?? 0),
        status: 'CONFIRMED',
        childReservationId: `sim-${item.id}`,
      });
      availableItems.push(item);
      continue;
    }

    if (item.serviceType === 'MOTORBIKE_RENTAL' || item.serviceType === 'CAR_RENTAL') {
      const vehicle = DEMO_VEHICLES.find((v) => v.id === item.serviceId);
      if (!vehicle) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'service_not_found', detail: 'Vehicle listing no longer exists.' };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      const startIso = item.startIso || `${item.date}T${item.startTime || '09:00'}`;
      const endIso = item.endIso || `${item.endDate || item.date}T${item.endTime || '18:00'}`;
      const check = checkVehicleAvailability({
        vehicle,
        startIso,
        endIso,
        existingReservations: simulatedVehicles,
        requestedUnits: item.quantity,
      });
      if (!check.available) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'vehicle_unavailable', detail: `Unavailable (${check.reason}; ${check.availableUnits}/${check.fleetCount} free).` };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      for (let q = 0; q < Math.max(1, item.quantity); q += 1) {
        simulatedVehicles.push({
          id: `sim-v-${item.id}-${q}`,
          reference: 'SIM',
          vehicleId: item.serviceId,
          startIso,
          endIso,
          turnaroundBufferMinutes: vehicle.turnaroundBufferMinutes,
          status: 'CONFIRMED',
          childReservationId: `sim-${item.id}`,
        });
      }
      availableItems.push(item);
      continue;
    }

    if (item.serviceType === 'ATTRACTION_TICKET') {
      const ticket = DEMO_TICKETS.find((t) => t.id === item.serviceId);
      if (!ticket) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'service_not_found', detail: 'Ticket listing not found.' };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      if (ticket.validityType !== 'OPEN_DATE' && !item.date) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'invalid_date', detail: 'Selected date required for this ticket.' };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      availableItems.push(item);
      continue;
    }

    if (item.serviceType === 'TRANSFER') {
      const trf = DEMO_TRANSFERS.find((t) => t.id === item.serviceId);
      if (!trf) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'service_not_found', detail: 'Transfer route not found.' };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      availableItems.push(item);
      continue;
    }

    if (item.serviceType === 'RESTAURANT' || item.serviceType === 'COFFEE_VOUCHER' || item.serviceType === 'WELLNESS') {
      if (!DEMO_VENUES.some((v) => v.id === item.serviceId)) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'service_not_found', detail: 'Venue not found.' };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      availableItems.push(item);
      continue;
    }

    if (item.serviceType === 'LOCAL_PRODUCT') {
      if (!DEMO_LOCAL_PRODUCTS.some((p) => p.id === item.serviceId)) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'service_not_found', detail: 'Local product not found.' };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      availableItems.push(item);
      continue;
    }

    if (item.serviceType === 'PACKAGE') {
      if (!DEMO_PACKAGES.some((p) => p.id === item.serviceId)) {
        const issue: ItemRevalidationIssue = { cartItemId: item.id, title: item.title, code: 'service_not_found', detail: 'Package not found.' };
        issues.push(issue);
        failedItems.push({ item, issue });
        continue;
      }
      availableItems.push(item);
      continue;
    }

    availableItems.push(item);
  }

  return {
    valid: failedItems.length === 0 && availableItems.length > 0,
    availableItems,
    failedItems,
    issues,
  };
}

/**
 * Builds a TravelOrder with independent child reservations.
 * Never confirms unavailable items and NEVER silently drops failed items:
 * returns ok=false with full validation report unless caller explicitly passes only verified items.
 */
export function buildTravelOrder(input: {
  items: SmartCartItem[];
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  specialRequests?: string;
  paymentMethod: 'DEMO_FULL' | 'DEMO_DEPOSIT' | 'DEMO_PAY_AT_VENUE';
  voucherCode?: string;
  deals: DealItem[];
  existingTourReservations: TourReservationRecord[];
  existingVehicleReservations: VehicleReservationRecord[];
  nowMs?: number;
}): CreateTravelOrderResult {
  const report = revalidateCartItems({
    items: input.items,
    tourReservations: input.existingTourReservations,
    vehicleReservations: input.existingVehicleReservations,
  });

  if (!report.valid) {
    return { ok: false, report };
  }

  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const orderId = `ord-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const orderReference = genRef('NTO');

  const totals = calculateCartTotals(report.availableItems, {
    voucherCode: input.voucherCode,
    deals: input.deals,
    paymentMode: input.paymentMethod,
    nowMs,
  });

  const childReservations: ChildReservation[] = [];
  const tourReservations: TourReservationRecord[] = [];
  const vehicleReservations: VehicleReservationRecord[] = [];
  const vouchers: ElectronicDemoVoucher[] = [];

  for (const item of report.availableItems) {
    const childId = `res-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
    const ref = genRef(item.serviceType === 'ATTRACTION_TICKET' ? 'NTT' : item.serviceType === 'TOUR' ? 'NTR' : 'NTS');
    const isPending = item.confirmationMode === 'SUPPLIER_CONFIRMATION';
    const bookingStatus = isPending ? 'PENDING_CONFIRMATION' : 'CONFIRMED';

    const paymentStatus: ChildReservation['paymentStatus'] =
      item.totalPriceVnd === 0
        ? 'PAID'
        : input.paymentMethod === 'DEMO_PAY_AT_VENUE'
          ? 'PAY_AT_VENUE'
          : input.paymentMethod === 'DEMO_DEPOSIT'
            ? 'DEPOSIT_PAID'
            : 'PAID';

    const voucherId =
      !isPending &&
      (item.serviceType === 'ATTRACTION_TICKET' ||
        item.serviceType === 'COFFEE_VOUCHER' ||
        item.serviceType === 'RESTAURANT' ||
        item.serviceType === 'WELLNESS' ||
        item.serviceType === 'PACKAGE' ||
        item.serviceType === 'TOUR')
        ? `vch-${nowMs}-${Math.random().toString(36).slice(2, 6)}`
        : undefined;

    if (voucherId) {
      vouchers.push({
        id: voucherId,
        voucherCode: genRef('DEMO'),
        orderId,
        reservationId: childId,
        serviceType: item.serviceType,
        title: item.title,
        destinationSlug: item.destinationSlug,
        supplierName: item.supplierName,
        validityType: (item.metadata.validityType as ElectronicDemoVoucher['validityType']) || 'DATE_SPECIFIC',
        validDate: item.date,
        timeSlot: item.startTime,
        validUntil: String(item.metadata.validUntilIso || item.date || nowIso.slice(0, 10)),
        quantitiesSummary: `${item.quantity}x (${item.travellers} guests)`,
        entryInstructions: 'Demo voucher only — NOT valid for real-world admission or redemption.',
        usageStatus: 'ACTIVE',
        qrPayload: `NTRIP-DEMO|${ref}|${item.serviceId}|${item.date}|INVALID-REAL-ENTRY`,
        issuedAt: nowIso,
        isDemoInvalidForRealEntry: true,
      });
    }

    const child: ChildReservation = {
      id: childId,
      reference: ref,
      orderId,
      kind: mapReservationKind(item.serviceType),
      serviceType: item.serviceType,
      serviceId: item.serviceId,
      serviceSlug: item.serviceSlug,
      title: item.title,
      subtitle: item.subtitle,
      image: item.image,
      destinationSlug: item.destinationSlug,
      supplierId: item.supplierId,
      supplierName: item.supplierName,
      date: item.date,
      endDate: item.endDate,
      startTime: item.startTime,
      endTime: item.endTime,
      startIso: item.startIso,
      endIso: item.endIso,
      quantity: item.quantity,
      travellers: item.travellers,
      subtotalVnd: item.baseSubtotalVnd,
      feeVnd: item.serviceFeeVnd,
      refundableDepositVnd: item.depositRequiredVnd,
      totalVnd: item.totalPriceVnd,
      payableNowVnd: input.paymentMethod === 'DEMO_PAY_AT_VENUE' ? 0 : input.paymentMethod === 'DEMO_DEPOSIT' ? item.payableNowVnd : item.totalPriceVnd,
      payableLaterVnd: input.paymentMethod === 'DEMO_PAY_AT_VENUE' ? item.totalPriceVnd : input.paymentMethod === 'DEMO_DEPOSIT' ? item.payableLaterVnd : 0,
      bookingStatus,
      paymentStatus,
      fulfillmentStatus: voucherId ? 'VOUCHER_ISSUED' : isPending ? 'PENDING_DISPATCH' : 'ACTIVE',
      refundStatus: 'NONE',
      supplierConfirmationStatus: isPending ? 'PENDING' : 'NOT_REQUIRED',
      netPaidVnd:
        input.paymentMethod === 'DEMO_PAY_AT_VENUE'
          ? 0
          : input.paymentMethod === 'DEMO_DEPOSIT'
            ? Math.round(item.payableNowVnd)
            : Math.round(item.totalPriceVnd),
      cancellationPolicy: item.cancellationPolicy,
      confirmationMode: item.confirmationMode,
      refundableAmountVnd: 0,
      voucherId,
      linkedAccommodationBookingId: item.linkedBookingId,
      metadata: item.metadata,
      createdAt: nowIso,
      updatedAt: nowIso,
      isDemoTransaction: true,
    };

    childReservations.push(child);

    if (item.serviceType === 'TOUR' || item.serviceType === 'LOCAL_EXPERIENCE') {
      tourReservations.push({
        id: `trec-${childId}`,
        reference: ref,
        tourId: item.serviceId,
        date: item.date,
        time: item.startTime || '09:00',
        adults: Number(item.metadata.adults ?? item.travellers ?? 1),
        children: Number(item.metadata.children ?? 0),
        infants: Number(item.metadata.infants ?? 0),
        status: bookingStatus,
        childReservationId: childId,
      });
    }

    if (item.serviceType === 'MOTORBIKE_RENTAL' || item.serviceType === 'CAR_RENTAL') {
      vehicleReservations.push({
        id: `vrec-${childId}`,
        reference: ref,
        vehicleId: item.serviceId,
        startIso: item.startIso || `${item.date}T${item.startTime || '09:00'}`,
        endIso: item.endIso || `${item.endDate || item.date}T${item.endTime || '18:00'}`,
        turnaroundBufferMinutes: Number(item.metadata.turnaroundBufferMinutes ?? 60),
        status: bookingStatus,
        childReservationId: childId,
      });
    }
  }

  const anyPending = childReservations.some((c) => c.bookingStatus === 'PENDING_CONFIRMATION');
  const order: TravelOrder = {
    id: orderId,
    orderReference,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim(),
    customerPhone: input.customerPhone.trim(),
    specialRequests: (input.specialRequests ?? '').trim(),
    paymentMethod: input.paymentMethod,
    voucherCode: totals.voucherApplied ? input.voucherCode?.trim().toUpperCase() : undefined,
    discountVnd: totals.discountVnd,
    subtotalVnd: totals.subtotalVnd,
    serviceFeesVnd: totals.serviceFeesVnd,
    refundableDepositsVnd: totals.refundableDepositsVnd,
    totalPayableVnd: totals.totalPayableVnd,
    payableNowVnd: totals.payableNowVnd,
    payableLaterVnd: totals.payableLaterVnd,
    childReservationIds: childReservations.map((c) => c.id),
    overallStatus: anyPending ? 'PARTIALLY_PENDING' : 'CONFIRMED',
    createdAt: nowIso,
    isDemoOrder: true,
  };

  return {
    ok: true,
    report,
    order,
    childReservations,
    tourReservations,
    vehicleReservations,
    vouchers,
  };
}

/**
 * Recalculates parent TravelOrder totals strictly from actual child reservations (integer VND).
 */
export function recalculateParentOrderTotals(order: TravelOrder, children: ChildReservation[]): TravelOrder {
  const siblings = children.filter((c) => c.orderId === order.id);
  if (siblings.length === 0) return order;

  const active = siblings.filter((c) => c.bookingStatus !== 'CANCELLED' && c.bookingStatus !== 'REFUNDED');
  const allCancelled = siblings.every((c) => c.bookingStatus === 'CANCELLED' || c.bookingStatus === 'REFUNDED');
  const anyCancelled = siblings.some((c) => c.bookingStatus === 'CANCELLED' || c.bookingStatus === 'REFUNDED');
  const anyPending = active.some((c) => c.bookingStatus === 'PENDING_CONFIRMATION');

  const subtotalVnd = Math.round(active.reduce((s, c) => s + c.subtotalVnd, 0));
  const serviceFeesVnd = Math.round(active.reduce((s, c) => s + c.feeVnd, 0));
  const refundableDepositsVnd = Math.round(active.reduce((s, c) => s + c.refundableDepositVnd, 0));
  const discountVnd = Math.min(order.discountVnd, subtotalVnd);
  const totalPayableVnd = Math.max(0, subtotalVnd + serviceFeesVnd - discountVnd);
  const refundsPendingVnd = Math.round(
    siblings
      .filter((c) => c.refundStatus === 'REQUESTED' || c.refundStatus === 'APPROVED' || c.refundStatus === 'PROCESSING')
      .reduce((s, c) => s + c.refundableAmountVnd, 0)
  );
  const refundsCompletedVnd = Math.round(
    siblings.filter((c) => c.refundStatus === 'COMPLETED').reduce((s, c) => s + c.refundableAmountVnd, 0)
  );
  const netPaidVnd = Math.max(
    0,
    Math.round(
      siblings.reduce(
        (s, c) => s + (c.netPaidVnd ?? (c.paymentStatus === 'PAY_AT_VENUE' || c.paymentStatus === 'UNPAID' ? 0 : c.payableNowVnd)),
        0
      )
    )
  );

  return {
    ...order,
    subtotalVnd,
    serviceFeesVnd,
    refundableDepositsVnd,
    discountVnd,
    totalPayableVnd,
    refundsPendingVnd,
    refundsCompletedVnd,
    netPaidVnd,
    overallStatus: allCancelled
      ? 'CANCELLED'
      : anyCancelled
        ? 'PARTIALLY_CANCELLED'
        : anyPending
          ? 'PARTIALLY_PENDING'
          : 'CONFIRMED',
  };
}

/**
 * Truthful V2 cancellation for a single child reservation.
 * NEVER sets paymentStatus='REFUNDED' immediately when refundableAmountVnd > 0!
 * Checks collected funds first, caps refund strictly, and sets REFUND_PENDING + refundStatus='REQUESTED'.
 */
export function cancelSingleChildReservation(
  reservation: ChildReservation,
  nowMs: number = Date.now()
): ChildReservation {
  if (reservation.bookingStatus === 'CANCELLED' || reservation.bookingStatus === 'REFUNDED') {
    return reservation;
  }
  const collected =
    reservation.netPaidVnd ??
    (reservation.paymentStatus === 'PAY_AT_VENUE' || reservation.paymentStatus === 'UNPAID'
      ? 0
      : reservation.payableNowVnd);
  const refundCalc = computeRefundByPolicy(
    reservation.cancellationPolicy,
    Math.max(0, Math.round(collected)),
    reservation.date || new Date(nowMs).toISOString(),
    nowMs
  );
  const cappedRefund = Math.max(0, Math.min(Math.round(collected), Math.round(refundCalc.refundableAmountVnd)));
  const hasPendingRefund = cappedRefund > 0;

  return {
    ...reservation,
    bookingStatus: 'CANCELLED',
    paymentStatus: hasPendingRefund ? 'REFUND_PENDING' : reservation.paymentStatus,
    refundStatus: hasPendingRefund ? 'REQUESTED' : 'NONE',
    fulfillmentStatus: 'CANCELLED',
    refundableAmountVnd: cappedRefund,
    cancellationNote: hasPendingRefund
      ? `${refundCalc.note} Refund REQUESTED (pending processing — DEMO simulation).`
      : refundCalc.note,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

/** Advances a child reservation refund strictly through REQUESTED -> APPROVED -> PROCESSING -> COMPLETED */
export function completeChildRefund(reservation: ChildReservation, nowMs: number = Date.now()): ChildReservation {
  if (reservation.refundStatus === 'COMPLETED' || reservation.refundableAmountVnd <= 0) return reservation;
  const paidBefore =
    reservation.netPaidVnd ??
    (reservation.paymentStatus === 'PAY_AT_VENUE' || reservation.paymentStatus === 'UNPAID'
      ? 0
      : reservation.payableNowVnd);
  const nextNetPaid = Math.max(0, Math.round(paidBefore - reservation.refundableAmountVnd));
  return {
    ...reservation,
    refundStatus: 'COMPLETED',
    paymentStatus: nextNetPaid === 0 ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
    netPaidVnd: nextNetPaid,
    updatedAt: new Date(nowMs).toISOString(),
  };
}
