import type {
  CancellationPolicyType,
  TourDepartureSlot,
  TourItem,
  TourReservationRecord,
} from '@/types';

export interface TourAvailabilityCheck {
  available: boolean;
  reason?:
    | 'invalid_date'
    | 'invalid_slot'
    | 'slot_closed'
    | 'min_participants_not_met'
    | 'max_group_exceeded'
    | 'insufficient_capacity';
  remainingSpots: number;
  capacity: number;
  bookedCount: number;
}

export interface TourPriceBreakdown {
  adultTotalVnd: number;
  childTotalVnd: number;
  infantTotalVnd: number;
  subtotalVnd: number;
  serviceFeeVnd: number;
  totalVnd: number;
  depositDueVnd: number;
  remainingDueVnd: number;
  participantsCount: number;
  requiresSupplierConfirmation: boolean;
}

const SERVICE_FEE_RATE = 0.05;

export function getTourDepartureSlots(
  tour: TourItem,
  date: string,
  reservations: TourReservationRecord[] = []
): TourDepartureSlot[] {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  return tour.baseSlotTimes.map((time, idx) => {
    const activeBooked = reservations
      .filter(
        (r) =>
          r.tourId === tour.id &&
          r.date === date &&
          r.time === time &&
          r.status !== 'CANCELLED' &&
          r.status !== 'REFUNDED'
      )
      .reduce((sum, r) => sum + r.adults + r.children, 0);

    // Deterministic minor baseline seed so remaining counts look natural
    const daySeed = Number(date.slice(8, 10)) || 1;
    const seedBooked = (daySeed + idx * 3 + tour.id.length) % Math.max(2, Math.floor(tour.baseSlotCapacity * 0.45));

    return {
      id: `${tour.id}::${date}::${time}`,
      date,
      time,
      capacity: tour.baseSlotCapacity,
      booked: Math.min(tour.baseSlotCapacity, seedBooked + activeBooked),
    };
  });
}

export function checkTourAvailability(input: {
  tour: TourItem;
  date: string;
  time: string;
  adults: number;
  children: number;
  infants?: number;
  reservations?: TourReservationRecord[];
}): TourAvailabilityCheck {
  const { tour, date, time, adults, children, reservations = [] } = input;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { available: false, reason: 'invalid_date', remainingSpots: 0, capacity: tour.baseSlotCapacity, bookedCount: 0 };
  }
  const slots = getTourDepartureSlots(tour, date, reservations);
  const slot = slots.find((s) => s.time === time);
  if (!slot) {
    return { available: false, reason: 'invalid_slot', remainingSpots: 0, capacity: tour.baseSlotCapacity, bookedCount: 0 };
  }
  if (slot.closed) {
    return { available: false, reason: 'slot_closed', remainingSpots: 0, capacity: slot.capacity, bookedCount: slot.booked };
  }
  const seatsNeeded = Math.max(0, adults) + Math.max(0, children);
  const remainingSpots = Math.max(0, slot.capacity - slot.booked);
  if (seatsNeeded < tour.minParticipants) {
    return { available: false, reason: 'min_participants_not_met', remainingSpots, capacity: slot.capacity, bookedCount: slot.booked };
  }
  if (seatsNeeded > tour.maxGroupSize) {
    return { available: false, reason: 'max_group_exceeded', remainingSpots, capacity: slot.capacity, bookedCount: slot.booked };
  }
  if (seatsNeeded > remainingSpots) {
    return { available: false, reason: 'insufficient_capacity', remainingSpots, capacity: slot.capacity, bookedCount: slot.booked };
  }
  return { available: true, remainingSpots, capacity: slot.capacity, bookedCount: slot.booked };
}

export function calculateTourPrice(input: {
  tour: TourItem;
  adults: number;
  children: number;
  infants?: number;
}): TourPriceBreakdown {
  const { tour } = input;
  const adults = Math.max(0, Math.floor(input.adults));
  const children = Math.max(0, Math.floor(input.children));
  const infants = Math.max(0, Math.floor(input.infants ?? 0));

  const adultTotalVnd = adults * tour.adultPriceVnd;
  const childTotalVnd = children * tour.childPriceVnd;
  const infantTotalVnd = infants * tour.infantPriceVnd;
  const subtotalVnd = adultTotalVnd + childTotalVnd + infantTotalVnd;
  const serviceFeeVnd = Math.round(subtotalVnd * SERVICE_FEE_RATE);
  const totalVnd = subtotalVnd + serviceFeeVnd;
  const depositDueVnd = Math.round((totalVnd * tour.depositPercent) / 100);
  const remainingDueVnd = Math.max(0, totalVnd - depositDueVnd);

  return {
    adultTotalVnd,
    childTotalVnd,
    infantTotalVnd,
    subtotalVnd,
    serviceFeeVnd,
    totalVnd,
    depositDueVnd,
    remainingDueVnd,
    participantsCount: adults + children + infants,
    requiresSupplierConfirmation: tour.confirmationMode === 'SUPPLIER_CONFIRMATION',
  };
}

export function computeRefundByPolicy(
  policy: CancellationPolicyType,
  paidAmountVnd: number,
  serviceDateIso: string,
  nowMs: number = Date.now()
): { refundableAmountVnd: number; refundPercent: number; note: string } {
  if (paidAmountVnd <= 0) {
    return { refundableAmountVnd: 0, refundPercent: 0, note: 'No upfront payment collected.' };
  }
  const targetMs = new Date(`${serviceDateIso.slice(0, 10)}T08:00:00`).getTime();
  const hoursUntil = (targetMs - nowMs) / 3600000;

  if (policy === 'non_refundable') {
    return { refundableAmountVnd: 0, refundPercent: 0, note: 'Non-refundable demo policy.' };
  }
  if (policy === 'free_24h') {
    const pct = hoursUntil >= 24 ? 100 : 0;
    return { refundableAmountVnd: Math.round((paidAmountVnd * pct) / 100), refundPercent: pct, note: pct === 100 ? 'Free cancellation (>=24h prior).' : 'Within 24h cutoff.' };
  }
  if (policy === 'free_48h') {
    const pct = hoursUntil >= 48 ? 100 : hoursUntil >= 24 ? 50 : 0;
    return { refundableAmountVnd: Math.round((paidAmountVnd * pct) / 100), refundPercent: pct, note: pct === 100 ? 'Free cancellation (>=48h prior).' : pct === 50 ? '50% refund (24–48h prior).' : 'Within 24h cutoff.' };
  }
  const pct = hoursUntil >= 24 ? 50 : 0;
  return { refundableAmountVnd: Math.round((paidAmountVnd * pct) / 100), refundPercent: pct, note: pct === 50 ? '50% refundable prior to 24h.' : 'Non-refundable inside 24h.' };
}
