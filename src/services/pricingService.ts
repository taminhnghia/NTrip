import type { DealItem, PriceBreakdown, Property, RoomType } from '@/types';
import { getNightsList, isWeekendNight } from '@/utils/date';

export interface CalculateBookingInput {
  property: Property;
  room: RoomType;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
  voucher?: DealItem | null;
}

export function calculateBookingPrice(input: CalculateBookingInput): PriceBreakdown {
  const { property, room, checkIn, checkOut, adults, children, rooms, voucher } = input;
  const nightsList = getNightsList(checkIn, checkOut);
  const nights = Math.max(1, nightsList.length);
  const safeRooms = Math.max(1, rooms);

  let perRoomNightSum = 0;
  if (nightsList.length > 0) {
    for (const date of nightsList) {
      const base = isWeekendNight(date) ? room.weekendPriceVnd : room.basePriceVnd;
      perRoomNightSum += Math.round(base * property.seasonalMultiplier);
    }
  } else {
    perRoomNightSum = Math.round(room.basePriceVnd * property.seasonalMultiplier);
  }

  const nightlyBaseSumVnd = perRoomNightSum * safeRooms;
  const totalGuests = adults + children;
  const includedCapacity = room.baseGuests * safeRooms;
  const extraGuests = Math.max(0, totalGuests - includedCapacity);
  const extraGuestFeeVnd = extraGuests * property.extraGuestFeeVnd * nights;
  const cleaningFeeVnd = property.cleaningFeeVnd * safeRooms;

  const promoDiscountVnd = Math.round((nightlyBaseSumVnd * property.discountPercent) / 100);
  const preVoucherSubtotal = nightlyBaseSumVnd + extraGuestFeeVnd + cleaningFeeVnd - promoDiscountVnd;

  let voucherDiscountVnd = 0;
  if (voucher && preVoucherSubtotal >= voucher.minSpendVnd) {
    if (!voucher.destinationSlug || voucher.destinationSlug === property.destinationSlug) {
      if (voucher.discountType === 'percent') {
        voucherDiscountVnd = Math.min(
          voucher.maxDiscountVnd,
          Math.round((preVoucherSubtotal * voucher.discountValue) / 100)
        );
      } else {
        voucherDiscountVnd = Math.min(voucher.maxDiscountVnd, voucher.discountValue);
      }
    }
  }

  const subtotalAfterDiscountsVnd = Math.max(0, preVoucherSubtotal - voucherDiscountVnd);
  const taxVnd = Math.round((subtotalAfterDiscountsVnd * property.taxRatePercent) / 100);
  const totalVnd = subtotalAfterDiscountsVnd + taxVnd;
  const depositVnd = Math.round(totalVnd * 0.3);
  const remainingBalanceVnd = Math.max(0, totalVnd - depositVnd);

  return {
    nights,
    rooms: safeRooms,
    nightlyBaseSumVnd,
    extraGuests,
    extraGuestFeeVnd,
    cleaningFeeVnd,
    promoDiscountVnd,
    voucherDiscountVnd,
    subtotalAfterDiscountsVnd,
    taxVnd,
    totalVnd,
    depositVnd,
    remainingBalanceVnd,
  };
}

export function getDiscountedNightlyPrice(basePriceVnd: number, discountPercent: number): number {
  if (discountPercent <= 0) return Math.round(basePriceVnd);
  return Math.round(basePriceVnd * (1 - discountPercent / 100));
}

export function validateVoucher(
  code: string,
  deals: DealItem[],
  subtotalVnd: number,
  destinationSlug?: string,
  now: Date = new Date()
): { valid: boolean; deal?: DealItem; reason?: string } {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { valid: false, reason: 'empty' };
  const deal = deals.find((d) => d.code.toUpperCase() === normalized);
  if (!deal) return { valid: false, reason: 'not_found' };
  if (new Date(deal.expiresAt).getTime() < now.getTime()) return { valid: false, reason: 'expired' };
  if (deal.remainingDemoCount <= 0) return { valid: false, reason: 'exhausted' };
  if (deal.destinationSlug && destinationSlug && deal.destinationSlug !== destinationSlug) {
    return { valid: false, reason: 'destination_mismatch' };
  }
  if (subtotalVnd < deal.minSpendVnd) return { valid: false, reason: 'min_spend' };
  return { valid: true, deal };
}
