/**
 * NTrip V2.5 Centralized Trip Budget & Smart Itinerary Generator Engine
 * Prevents double counting when an itinerary activity is already linked to a confirmed booking.
 */

import { addDays, format } from 'date-fns';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { DEMO_WORKSHOPS } from '@/data/localV2Data';
import { DEMO_TOURS } from '@/data/toursData';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import type { ItineraryActivity, Locale, TripItinerary } from '@/types';

export type BudgetCategory =
  | 'accommodation'
  | 'transportation'
  | 'meals'
  | 'coffee'
  | 'activities'
  | 'tickets'
  | 'shopping'
  | 'additional'
  | 'contingency';

export interface LinkedBookingCost {
  refId: string;
  category: Exclude<BudgetCategory, 'contingency'>;
  amountVnd: number;
  paidVnd: number;
  refundableDepositVnd: number;
  confirmed: boolean;
}

export interface TripBudgetBreakdown {
  byCategory: Record<BudgetCategory, number>;
  estimatedUnbookedVnd: number;
  confirmedVnd: number;
  contingencyVnd: number;
  estimatedTotalVnd: number;
  alreadyPaidVnd: number;
  outstandingVnd: number;
  refundableDepositsVnd: number;
  remainingBudgetVnd: number;
  perPersonEstimateVnd: number;
  deduplicatedCount: number;
  savingsTip?: string;
}

function mapActivityCategory(act: ItineraryActivity): Exclude<BudgetCategory, 'contingency'> {
  const titleLower = act.title.toLowerCase();
  if (act.type === 'stay' || titleLower.includes('khách sạn') || titleLower.includes('nhận phòng')) return 'accommodation';
  if (act.type === 'transport' || titleLower.includes('xe') || titleLower.includes('đưa đón')) return 'transportation';
  if (titleLower.includes('cà phê') || titleLower.includes('cafe') || titleLower.includes('coffee')) return 'coffee';
  if (act.type === 'food' || titleLower.includes('ăn') || titleLower.includes('nhà hàng')) return 'meals';
  if (titleLower.includes('vé')) return 'tickets';
  if (titleLower.includes('đặc sản') || titleLower.includes('mua')) return 'shopping';
  return 'activities';
}

export function computeTripBudget(
  trip: TripItinerary,
  linkedBookings: LinkedBookingCost[] = [],
  contingencyPercent = 10
): TripBudgetBreakdown {
  const byCategory: Record<BudgetCategory, number> = {
    accommodation: 0,
    transportation: 0,
    meals: 0,
    coffee: 0,
    activities: 0,
    tickets: 0,
    shopping: 0,
    additional: 0,
    contingency: 0,
  };

  const bookedRefIds = new Set(linkedBookings.map((b) => b.refId));
  let estimatedUnbookedVnd = 0;
  let deduplicatedCount = 0;

  for (const day of trip.days) {
    for (const act of day.activities) {
      // Prevent double counting if the activity links to a confirmed booking already counted below
      if (act.linkedPropertyId && bookedRefIds.has(act.linkedPropertyId)) {
        deduplicatedCount += 1;
        continue;
      }
      if (act.id && bookedRefIds.has(act.id)) {
        deduplicatedCount += 1;
        continue;
      }
      const cat = mapActivityCategory(act);
      const cost = Math.max(0, Math.round(act.estimatedCostVnd || 0));
      byCategory[cat] += cost;
      estimatedUnbookedVnd += cost;
    }
  }

  let confirmedVnd = 0;
  let alreadyPaidVnd = 0;
  let refundableDepositsVnd = 0;

  for (const b of linkedBookings) {
    if (!b.confirmed) continue;
    byCategory[b.category] += Math.max(0, Math.round(b.amountVnd));
    confirmedVnd += Math.max(0, Math.round(b.amountVnd));
    alreadyPaidVnd += Math.max(0, Math.round(b.paidVnd));
    refundableDepositsVnd += Math.max(0, Math.round(b.refundableDepositVnd));
  }

  const baseSubtotal = estimatedUnbookedVnd + confirmedVnd;
  const pct = Math.max(0, Math.min(30, contingencyPercent));
  const contingencyVnd = Math.round((baseSubtotal * pct) / 100);
  byCategory.contingency = contingencyVnd;

  const estimatedTotalVnd = baseSubtotal + contingencyVnd;
  const outstandingVnd = Math.max(0, confirmedVnd - alreadyPaidVnd);
  const remainingBudgetVnd = trip.budgetVnd - estimatedTotalVnd;
  const pax = Math.max(1, trip.travellers || 1);
  const perPersonEstimateVnd = Math.round(estimatedTotalVnd / pax);

  let savingsTip: string | undefined;
  if (remainingBudgetVnd < 0) {
    savingsTip = 'Ngân sách đang vượt dự kiến. Bạn có thể chuyển sang combo tiết kiệm hoặc giảm chi phí lưu trú mỗi đêm.';
  } else if (byCategory.accommodation > trip.budgetVnd * 0.5 && trip.budgetVnd > 0) {
    savingsTip = 'Lưu trú chiếm hơn 50% ngân sách — cân nhắc homestay hoặc ưu đãi đặt sớm để tiết kiệm hơn.';
  }

  return {
    byCategory,
    estimatedUnbookedVnd,
    confirmedVnd,
    contingencyVnd,
    estimatedTotalVnd,
    alreadyPaidVnd,
    outstandingVnd,
    refundableDepositsVnd,
    remainingBudgetVnd,
    perPersonEstimateVnd,
    deduplicatedCount,
    savingsTip,
  };
}

export function generateSmartItinerary(input: {
  destinationSlug: string;
  startDate: string;
  daysCount: number;
  travellers: number;
  budgetVnd: number;
  pace: 'relaxed' | 'balanced' | 'active';
  locale?: Locale;
  title?: string;
}): TripItinerary {
  const locale = input.locale ?? 'vi';
  const clampedDays = Math.max(1, Math.min(7, Math.round(input.daysCount)));
  const start = new Date(`${input.startDate}T00:00:00`);
  const endDate = format(addDays(start, Math.max(0, clampedDays - 1)), 'yyyy-MM-dd');

  const stay = PROPERTIES.find((p) => p.destinationSlug === input.destinationSlug) ?? PROPERTIES[0];
  const stayPrice = getDiscountedNightlyPrice(stay.basePriceVnd, stay.discountPercent);
  const cafe = DEMO_VENUES.find((v) => v.kind === 'coffee' && v.destinationSlug === input.destinationSlug) ?? DEMO_VENUES.find((v) => v.kind === 'coffee');
  const restaurant = DEMO_VENUES.find((v) => v.kind === 'restaurant' && v.destinationSlug === input.destinationSlug) ?? DEMO_VENUES.find((v) => v.kind === 'restaurant');
  const spa = DEMO_VENUES.find((v) => v.kind === 'wellness' && v.destinationSlug === input.destinationSlug) ?? DEMO_VENUES.find((v) => v.kind === 'wellness');
  const workshop = DEMO_WORKSHOPS.find((w) => w.destinationSlug === input.destinationSlug) ?? DEMO_WORKSHOPS[0];
  const tour = DEMO_TOURS.find((t) => t.destinationSlug === input.destinationSlug) ?? DEMO_TOURS[0];

  const days = Array.from({ length: clampedDays }, (_, idx) => {
    const dayDate = format(addDays(start, idx), 'yyyy-MM-dd');
    const acts: ItineraryActivity[] = [];

    if (idx === 0) {
      acts.push({
        id: `smart-${Date.now()}-${idx}-stay`,
        time: '14:00',
        slot: 'afternoon',
        type: 'stay',
        title: `Nhận phòng: ${stay.name[locale]}`,
        note: 'Lưu trú đề xuất từ danh mục có sẵn (chưa đặt giữ phòng).',
        estimatedCostVnd: stayPrice,
        linkedPropertyId: stay.id,
      });
      if (restaurant) {
        acts.push({
          id: `smart-${Date.now()}-${idx}-din`,
          time: '19:00',
          slot: 'evening',
          type: 'food',
          title: `Ăn tối tại ${restaurant.title[locale]}`,
          note: `Khung giờ mở cửa ${restaurant.openingHours} · nghỉ ngơi sau khi di chuyển.`,
          estimatedCostVnd: (restaurant.options[0]?.priceVnd ?? 180000) * input.travellers,
        });
      }
    } else if (idx === clampedDays - 1) {
      if (cafe) {
        acts.push({
          id: `smart-${Date.now()}-${idx}-cf`,
          time: '08:30',
          slot: 'morning',
          type: 'coffee',
          title: `Cà phê sáng: ${cafe.title[locale]}`,
          note: `Giờ mở cửa ${cafe.openingHours}`,
          estimatedCostVnd: 55000 * input.travellers,
        });
      }
      acts.push({
        id: `smart-${Date.now()}-${idx}-shop`,
        time: '10:30',
        slot: 'morning',
        type: 'attraction',
        title: 'Mua đặc sản địa phương & trả phòng',
        note: 'Dự trù thời gian di chuyển ra bến xe/sân bay.',
        estimatedCostVnd: 200000,
      });
    } else {
      if (cafe) {
        acts.push({
          id: `smart-${Date.now()}-${idx}-cf`,
          time: '08:30',
          slot: 'morning',
          type: 'coffee',
          title: `Cà phê sáng: ${cafe.title[locale]}`,
          note: 'Bắt đầu ngày mới nhẹ nhàng.',
          estimatedCostVnd: 50000 * input.travellers,
        });
      }
      if (idx % 2 === 1 && workshop) {
        acts.push({
          id: `smart-${Date.now()}-${idx}-ws`,
          time: '10:00',
          slot: 'morning',
          type: 'attraction',
          title: workshop.title[locale],
          note: `Thời lượng ${workshop.durationMinutes} phút · kiểm tra sĩ số trước khi đặt.`,
          estimatedCostVnd: workshop.pricePerPersonVnd * input.travellers,
        });
      } else if (tour) {
        acts.push({
          id: `smart-${Date.now()}-${idx}-tour`,
          time: '09:30',
          slot: 'morning',
          type: 'attraction',
          title: tour.title[locale],
          note: 'Tour khám phá địa phương.',
          estimatedCostVnd: tour.adultPriceVnd * input.travellers,
        });
      }
      if (input.pace !== 'relaxed' && spa) {
        acts.push({
          id: `smart-${Date.now()}-${idx}-spa`,
          time: '16:00',
          slot: 'afternoon',
          type: 'attraction',
          title: `Thư giãn tại ${spa.title[locale]}`,
          note: 'Khoảng nghỉ phục hồi năng lượng.',
          estimatedCostVnd: (spa.options[0]?.priceVnd ?? 320000) * input.travellers,
        });
      }
      acts.push({
        id: `smart-${Date.now()}-${idx}-stay`,
        time: '20:30',
        slot: 'evening',
        type: 'stay',
        title: `Nghỉ đêm tại ${stay.name[locale]}`,
        note: 'Đêm lưu trú dự kiến.',
        estimatedCostVnd: stayPrice,
        linkedPropertyId: stay.id,
      });
    }

    return { dayNumber: idx + 1, date: dayDate, activities: acts };
  });

  return {
    id: `trip-smart-${Date.now()}`,
    title: input.title || `Lịch trình thông minh ${clampedDays} ngày`,
    destinationSlug: input.destinationSlug,
    startDate: input.startDate,
    endDate,
    travellers: Math.max(1, input.travellers),
    budgetVnd: Math.max(500000, input.budgetVnd),
    days,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSharedDemo: false,
  };
}
