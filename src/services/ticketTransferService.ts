import { addDays, format } from 'date-fns';
import type { TicketItem, TicketOption, TransferItem } from '@/types';

export interface TicketValidationResult {
  valid: boolean;
  reason?: 'invalid_date' | 'slot_required' | 'invalid_option' | 'exceeds_max_order' | 'empty_quantity';
  subtotalVnd: number;
  serviceFeeVnd: number;
  totalVnd: number;
  validUntilIso: string;
}

export function validateAndPriceTicket(input: {
  ticket: TicketItem;
  option: TicketOption | undefined;
  quantity: number;
  date?: string;
  timeSlot?: string;
}): TicketValidationResult {
  const { ticket, option, quantity, date, timeSlot } = input;
  if (!option) {
    return { valid: false, reason: 'invalid_option', subtotalVnd: 0, serviceFeeVnd: 0, totalVnd: 0, validUntilIso: '' };
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { valid: false, reason: 'empty_quantity', subtotalVnd: 0, serviceFeeVnd: 0, totalVnd: 0, validUntilIso: '' };
  }
  if (quantity > option.maxPerOrder) {
    return { valid: false, reason: 'exceeds_max_order', subtotalVnd: 0, serviceFeeVnd: 0, totalVnd: 0, validUntilIso: '' };
  }
  if (ticket.validityType !== 'OPEN_DATE') {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { valid: false, reason: 'invalid_date', subtotalVnd: 0, serviceFeeVnd: 0, totalVnd: 0, validUntilIso: '' };
    }
  }
  if (ticket.validityType === 'TIMED_ENTRY' && ticket.timeSlots.length > 0 && !timeSlot) {
    return { valid: false, reason: 'slot_required', subtotalVnd: 0, serviceFeeVnd: 0, totalVnd: 0, validUntilIso: '' };
  }

  const subtotalVnd = option.priceVnd * quantity;
  const serviceFeeVnd = Math.round(subtotalVnd * 0.04);
  const totalVnd = subtotalVnd + serviceFeeVnd;
  const validUntilIso =
    ticket.validityType === 'OPEN_DATE'
      ? format(addDays(new Date(), ticket.validDaysAfterPurchase), 'yyyy-MM-dd')
      : date || format(new Date(), 'yyyy-MM-dd');

  return {
    valid: true,
    subtotalVnd,
    serviceFeeVnd,
    totalVnd,
    validUntilIso,
  };
}

export interface TransferQuoteResult {
  valid: boolean;
  reason?: 'invalid_timestamp' | 'exceeds_passengers' | 'exceeds_luggage';
  baseFareVnd: number;
  nightSurchargeApplied: boolean;
  nightSurchargeVnd: number;
  roundTrip: boolean;
  serviceFeeVnd: number;
  totalVnd: number;
}

export function calculateTransferQuote(input: {
  transfer: TransferItem;
  pickupTime: string; // HH:mm
  passengers: number;
  luggage: number;
  roundTrip?: boolean;
}): TransferQuoteResult {
  const { transfer, pickupTime, passengers, luggage, roundTrip = false } = input;
  if (passengers < 1 || passengers > transfer.maxPassengers) {
    return {
      valid: false,
      reason: 'exceeds_passengers',
      baseFareVnd: 0,
      nightSurchargeApplied: false,
      nightSurchargeVnd: 0,
      roundTrip,
      serviceFeeVnd: 0,
      totalVnd: 0,
    };
  }
  if (luggage < 0 || luggage > transfer.maxLuggage) {
    return {
      valid: false,
      reason: 'exceeds_luggage',
      baseFareVnd: 0,
      nightSurchargeApplied: false,
      nightSurchargeVnd: 0,
      roundTrip,
      serviceFeeVnd: 0,
      totalVnd: 0,
    };
  }

  const hour = Number((pickupTime || '10:00').split(':')[0]);
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) {
    return {
      valid: false,
      reason: 'invalid_timestamp',
      baseFareVnd: 0,
      nightSurchargeApplied: false,
      nightSurchargeVnd: 0,
      roundTrip,
      serviceFeeVnd: 0,
      totalVnd: 0,
    };
  }

  const isNight = hour >= 22 || hour < 6;
  const multiplier = roundTrip ? 1.9 : 1; // 10% roundtrip discount on demo return leg
  const baseFareVnd = Math.round(transfer.baseFareVnd * multiplier);
  const nightSurchargeVnd = isNight ? transfer.nightSurchargeVnd : 0;
  const subtotal = baseFareVnd + nightSurchargeVnd;
  const serviceFeeVnd = Math.round(subtotal * 0.04);

  return {
    valid: true,
    baseFareVnd,
    nightSurchargeApplied: isNight,
    nightSurchargeVnd,
    roundTrip,
    serviceFeeVnd,
    totalVnd: subtotal + serviceFeeVnd,
  };
}

/**
 * Deterministic SVG matrix generator for demonstration QR codes.
 * Clearly labeled NOT VALID FOR REAL-WORLD ADMISSION in UI.
 */
export function buildDemoQrMatrix(payload: string, size = 21): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let state = hash >>> 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTL = r < 8 && c < 8;
      const inTR = r < 8 && c >= size - 8;
      const inBL = r >= size - 8 && c < 8;
      if (inTL || inTR || inBL) continue;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      grid[r][c] = (state & 3) !== 0 ? (state & 1) === 1 : false;
    }
  }
  return grid;
}
