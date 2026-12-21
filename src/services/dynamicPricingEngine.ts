import type { Property } from '@/types';
import type { AvailabilityBlock, RoomUnit } from '@/types/stay';
import type {
  BestPricePackageOption,
  PriceRuleApplication,
  PricingRule,
  SmartStayMode,
  StayPolicy,
} from '@/types/smartStay';
import { toIntVnd } from './bookingFinancialEngine';
import { findContinuouslyAvailableUnits, localToUtcMs, utcMsToLocalParts } from './flexibleStayEngine';
import { addCalendarMonthsSafe, mapSmartModeToLegacyMode, resolveStayPolicy } from './stayPolicyService';

export const PRICING_ENGINE_VERSION = '1.5.0';

/** Fixed Vietnam public holidays (MM-DD) used for deterministic holiday pricing */
const VN_HOLIDAYS_MM_DD = new Set([
  '01-01', // New Year
  '04-30', // Reunification Day
  '05-01', // Labour Day
  '09-02', // National Day
  '09-03', // National Day Holiday
]);

export function isVietnamHoliday(dateIso: string): boolean {
  return VN_HOLIDAYS_MM_DD.has(dateIso.slice(5, 10));
}

export function isWeekendDate(dateIso: string): boolean {
  const day = new Date(`${dateIso}T12:00:00Z`).getUTCDay();
  return day === 0 || day === 6; // Sun or Sat
}

export function buildDefaultPricingRules(property: Property): PricingRule[] {
  return [
    {
      id: `rule-wknd-${property.id}`,
      version: PRICING_ENGINE_VERSION,
      kind: 'weekend',
      label: { vi: 'Phụ thu cuối tuần', en: 'Weekend rate', zh: '周末调价', ja: '週末料金' },
      priority: 10,
      combinable: true,
      adjustmentType: 'percent_add',
      value: 15,
      applicableDaysOfWeek: [0, 6],
      taxIncluded: false,
    },
    {
      id: `rule-hol-${property.id}`,
      version: PRICING_ENGINE_VERSION,
      kind: 'holiday',
      label: { vi: 'Phụ thu ngày lễ', en: 'Public holiday rate', zh: '节假日调价', ja: '祝日料金' },
      priority: 20,
      combinable: false, // Replaces weekend surcharge (never double-stacks with weekend!)
      adjustmentType: 'percent_add',
      value: 30,
      taxIncluded: false,
    },
    {
      id: `rule-peak-${property.id}`,
      version: PRICING_ENGINE_VERSION,
      kind: 'peak_hour',
      label: { vi: 'Khung giờ cao điểm (18:00–22:00)', en: 'Peak hour (18:00–22:00)', zh: '高峰时段 (18:00–22:00)', ja: 'ピーク時間 (18:00–22:00)' },
      priority: 15,
      combinable: true,
      adjustmentType: 'percent_add',
      value: 10,
      applicableHours: { startHour: 18, endHour: 22 },
      taxIncluded: false,
    },
    {
      id: `rule-member-${property.id}`,
      version: PRICING_ENGINE_VERSION,
      kind: 'member',
      label: { vi: 'Ưu đãi thành viên NTrip', en: 'Member discount', zh: '会员专享优惠', ja: '会員割引' },
      priority: 30,
      combinable: true,
      adjustmentType: 'percent_discount',
      value: 5,
      maxDiscountVnd: 200000,
      applicableSegments: ['member', 'vip'],
      taxIncluded: false,
    },
  ];
}

export interface DynamicPriceCalculation {
  pricingRuleVersion: string;
  baseAmountVnd: number;
  appliedRules: PriceRuleApplication[];
  adjustmentsSumVnd: number;
  extraAdultFeeVnd: number;
  childFeeVnd: number;
  extraBedFeeVnd: number;
  promoDiscountVnd: number;
  serviceFeeVnd: number;
  taxVnd: number;
  totalPayableVnd: number;
  refundableSecurityDepositVnd: number;
  currency: 'VND';
}

/**
 * Deterministic Dynamic Pricing Engine (integer VND).
 * Prevents duplicate discounts, unintentional discount stacking, double taxation, and negative totals.
 */
export function calculateDynamicPrice(input: {
  property: Property;
  roomTypeId: string;
  mode: SmartStayMode;
  startUtcMs: number;
  endUtcMs: number;
  rooms: number;
  adults: number;
  children: number;
  extraBeds?: number;
  segment?: 'guest' | 'member' | 'vip';
  promoDiscountPercent?: number;
  promoMaxDiscountVnd?: number;
  allowPromoStackWithMember?: boolean;
  rules?: PricingRule[];
  policy?: StayPolicy;
}): DynamicPriceCalculation {
  const prop = input.property;
  const room = prop.roomTypes.find((r) => r.id === input.roomTypeId) ?? prop.roomTypes[0];
  const rooms = Math.max(1, Math.trunc(input.rooms));
  const startLocal = utcMsToLocalParts(input.startUtcMs);
  const durationHours = Math.max(1, Math.ceil((input.endUtcMs - input.startUtcMs) / 3600000));
  const nightsEq = Math.max(1, Math.ceil(durationHours / 24));
  const startHour = Number(startLocal.time.slice(0, 2));
  const segment = input.segment ?? 'guest';

  // Deterministic base rate by mode (scaled cleanly to room price)
  const dailyRate = toIntVnd(room?.basePriceVnd ?? prop.basePriceVnd);
  let perRoomBase = dailyRate;

  if (input.mode === 'hourly' || input.mode === 'instant' || input.mode === 'custom') {
    if (prop.id === 'prop-1') {
      // Demonstration curve: 2h=150k, 3h=180k, 4h=240k, 5h=300k, 6h package=250k!
      const table: Record<number, number> = { 1: 120000, 2: 150000, 3: 180000, 4: 240000, 5: 300000, 6: 250000 };
      perRoomBase = table[durationHours] ?? (durationHours <= 6 ? 150000 + (durationHours - 2) * 50000 : 250000 + (durationHours - 6) * 40000);
    } else {
      const first2h = Math.max(150000, Math.round((dailyRate * 0.3) / 10000) * 10000);
      const extraH = Math.max(40000, Math.round((dailyRate * 0.08) / 10000) * 10000);
      if (durationHours <= 1) perRoomBase = Math.round((first2h * 0.8) / 10000) * 10000;
      else if (durationHours <= 2) perRoomBase = first2h;
      else if (durationHours === 6) perRoomBase = Math.round((first2h + 2.5 * extraH) / 10000) * 10000;
      else perRoomBase = first2h + (durationHours - 2) * extraH;
    }
  } else if (input.mode === 'day_use') {
    perRoomBase = Math.round((dailyRate * 0.55) / 10000) * 10000;
  } else if (input.mode === 'overnight') {
    perRoomBase = prop.id === 'prop-1' ? 300000 : Math.round((dailyRate * 0.72) / 10000) * 10000;
  } else if (input.mode === 'full_24h') {
    perRoomBase = prop.id === 'prop-1' ? 450000 : Math.round((dailyRate * 1.1) / 10000) * 10000;
  } else if (input.mode === 'weekly') {
    const weeks = Math.max(1, Math.round(nightsEq / 7));
    perRoomBase = Math.round(dailyRate * 7 * weeks * 0.85);
  } else if (input.mode === 'monthly') {
    const months = Math.max(1, Math.round(nightsEq / 30));
    perRoomBase = Math.round(dailyRate * 30 * months * 0.65);
  } else {
    perRoomBase = dailyRate * nightsEq;
  }

  const baseAmountVnd = toIntVnd(perRoomBase * rooms);
  const rules = [...(input.rules ?? buildDefaultPricingRules(prop))].sort((a, b) => a.priority - b.priority);

  const isHol = isVietnamHoliday(startLocal.date);
  const isWknd = isWeekendDate(startLocal.date);
  const appliedRules: PriceRuleApplication[] = [];
  let running = baseAmountVnd;
  let memberDiscountApplied = false;

  for (const r of rules) {
    if (r.effectiveFromIso && startLocal.date < r.effectiveFromIso) continue;
    if (r.effectiveToIso && startLocal.date > r.effectiveToIso) continue;
    if (r.applicableRoomTypeIds && !r.applicableRoomTypeIds.includes(input.roomTypeId)) continue;
    if (r.applicableSegments && !r.applicableSegments.includes(segment)) continue;

    if (r.kind === 'weekend' && (!isWknd || isHol)) continue; // Holiday overrides weekend
    if (r.kind === 'holiday' && !isHol) continue;
    if (r.kind === 'peak_hour') {
      if (!['hourly', 'instant'].includes(input.mode)) continue;
      const range = r.applicableHours;
      if (range && (startHour < range.startHour || startHour >= range.endHour)) continue;
    }

    let delta = 0;
    if (r.adjustmentType === 'percent_add') {
      delta = Math.round((baseAmountVnd * r.value) / 100);
    } else if (r.adjustmentType === 'fixed_add') {
      delta = toIntVnd(r.value) * rooms;
    } else if (r.adjustmentType === 'percent_discount') {
      delta = -Math.round((running * r.value) / 100);
      if (r.maxDiscountVnd && Math.abs(delta) > r.maxDiscountVnd) delta = -toIntVnd(r.maxDiscountVnd);
      if (r.kind === 'member') memberDiscountApplied = true;
    } else if (r.adjustmentType === 'fixed_discount') {
      delta = -toIntVnd(r.value);
    }

    if (delta !== 0) {
      running = Math.max(r.minSellingPriceVnd ?? 0, running + delta);
      if (r.maxSellingPriceVnd) running = Math.min(r.maxSellingPriceVnd, running);
      appliedRules.push({ ruleId: r.id, kind: r.kind, label: r.label, deltaVnd: delta });
    }
  }

  // Prevent unintentional discount stacking between promo & member discount unless explicitly allowed
  let promoDiscountVnd = 0;
  if ((input.promoDiscountPercent ?? 0) > 0 && (!memberDiscountApplied || input.allowPromoStackWithMember)) {
    promoDiscountVnd = Math.round((running * (input.promoDiscountPercent ?? 0)) / 100);
    if (input.promoMaxDiscountVnd) {
      promoDiscountVnd = Math.min(promoDiscountVnd, toIntVnd(input.promoMaxDiscountVnd));
    }
    promoDiscountVnd = Math.min(promoDiscountVnd, running);
  }

  // Extra adult / child / bed fees
  const includedAdults = (room?.baseGuests ?? 2) * rooms;
  const extraAdults = Math.max(0, input.adults - includedAdults);
  const billUnits = ['hourly', 'instant', 'day_use'].includes(input.mode) ? 1 : nightsEq;
  const extraAdultFeeVnd = extraAdults * toIntVnd(prop.extraGuestFeeVnd) * (input.mode === 'hourly' ? 0 : billUnits);
  const childFeeVnd = Math.max(0, input.children - rooms) * Math.round(toIntVnd(prop.extraGuestFeeVnd) * 0.5) * (input.mode === 'hourly' ? 0 : billUnits);
  const extraBedFeeVnd = Math.max(0, Math.trunc(input.extraBeds ?? 0)) * 200000 * billUnits;

  const subtotalBeforeFees = Math.max(0, running - promoDiscountVnd + extraAdultFeeVnd + childFeeVnd + extraBedFeeVnd);
  const serviceFeeVnd = Math.round((subtotalBeforeFees * (prop.serviceFeeRatePercent ?? 5)) / 100);
  // Tax applied strictly once on net taxable subtotal (no double taxation!)
  const taxVnd = Math.round(((subtotalBeforeFees + serviceFeeVnd) * (prop.taxRatePercent ?? 8)) / 100);
  const totalPayableVnd = Math.max(0, subtotalBeforeFees + serviceFeeVnd + taxVnd);

  const refundableSecurityDepositVnd = ['hourly', 'instant', 'day_use'].includes(input.mode)
    ? 0
    : toIntVnd(prop.securityDepositVnd ?? (prop.category === 'villa' ? 2000000 : 0));

  return {
    pricingRuleVersion: PRICING_ENGINE_VERSION,
    baseAmountVnd,
    appliedRules,
    adjustmentsSumVnd: running - baseAmountVnd,
    extraAdultFeeVnd,
    childFeeVnd,
    extraBedFeeVnd,
    promoDiscountVnd,
    serviceFeeVnd,
    taxVnd,
    totalPayableVnd,
    refundableSecurityDepositVnd,
    currency: 'VND',
  };
}

/**
 * Best Price Recommendation Engine:
 * Evaluates all eligible packages for the requested window and recommends cheaper longer/better-value packs
 * ONLY when continuously available on the same room unit(s) & satisfying occupancy/policy rules.
 * Never auto-changes the customer's window!
 */
export function evaluateBestPriceRecommendations(input: {
  property: Property;
  roomTypeId: string;
  selectedMode: SmartStayMode;
  startUtcMs: number;
  endUtcMs: number;
  rooms: number;
  adults: number;
  children: number;
  units: RoomUnit[];
  allBlocks: AvailabilityBlock[];
  policy?: StayPolicy;
}): { currentTotalVnd: number; recommendations: BestPricePackageOption[] } {
  const policy = input.policy ?? resolveStayPolicy(input.property, input.roomTypeId);
  const currentQuote = calculateDynamicPrice({
    property: input.property,
    roomTypeId: input.roomTypeId,
    mode: input.selectedMode,
    startUtcMs: input.startUtcMs,
    endUtcMs: input.endUtcMs,
    rooms: input.rooms,
    adults: input.adults,
    children: input.children,
    policy,
  });

  const selectedHours = Math.max(1, Math.ceil((input.endUtcMs - input.startUtcMs) / 3600000));
  const candidates: Array<{ mode: SmartStayMode; hrs: number; label: BestPricePackageOption['label'] }> = [];

  if (policy.supportedModes.includes('hourly') && selectedHours < 6) {
    candidates.push({
      mode: 'hourly',
      hrs: 6,
      label: { vi: 'Gói 6 giờ tiết kiệm', en: '6-Hour Saver Pack', zh: '6小时特惠套餐', ja: '6時間お得パック' },
    });
  }
  if (policy.supportedModes.includes('overnight') && selectedHours < 12) {
    candidates.push({
      mode: 'overnight',
      hrs: 12,
      label: { vi: 'Gói qua đêm', en: 'Overnight Pack', zh: '过夜套餐', ja: 'オーバーナイトパック' },
    });
  }
  if (policy.supportedModes.includes('full_24h') && selectedHours >= 8 && selectedHours < 24) {
    candidates.push({
      mode: 'full_24h',
      hrs: 24,
      label: { vi: 'Gói trọn 24 giờ', en: 'Full 24-Hour Pack', zh: '全天24小时套餐', ja: '24時間フルパック' },
    });
  }

  const recommendations: BestPricePackageOption[] = [];

  for (const cand of candidates) {
    const candEndMs = input.startUtcMs + cand.hrs * 3600000;
    const avail = findContinuouslyAvailableUnits({
      propertyId: input.property.id,
      roomTypeId: input.roomTypeId,
      startUtcMs: input.startUtcMs,
      endUtcMs: candEndMs,
      requestedCount: input.rooms,
      units: input.units,
      allBlocks: input.allBlocks,
    });
    if (!avail.available) continue;

    const candQuote = calculateDynamicPrice({
      property: input.property,
      roomTypeId: input.roomTypeId,
      mode: cand.mode,
      startUtcMs: input.startUtcMs,
      endUtcMs: candEndMs,
      rooms: input.rooms,
      adults: input.adults,
      children: input.children,
      policy,
    });

    const savings = currentQuote.totalPayableVnd - candQuote.totalPayableVnd;
    if (savings > 0) {
      recommendations.push({
        id: `bpr-${input.roomTypeId}-${cand.mode}-${cand.hrs}h`,
        ratePlanId: `${input.roomTypeId}-rp-${cand.mode === 'hourly' ? 'pkg6' : cand.mode}`,
        mode: cand.mode,
        mappedLegacyMode: mapSmartModeToLegacyMode(cand.mode),
        label: cand.label,
        checkInLocalIso: utcMsToLocalParts(input.startUtcMs).isoLocal,
        checkOutLocalIso: utcMsToLocalParts(candEndMs).isoLocal,
        checkInUtcIso: new Date(input.startUtcMs).toISOString(),
        checkOutUtcIso: new Date(candEndMs).toISOString(),
        durationHours: cand.hrs,
        originalPriceVnd: currentQuote.totalPayableVnd,
        recommendedPriceVnd: candQuote.totalPayableVnd,
        savingsVnd: savings,
        conditions: {
          vi: `Phòng trống liên tục ${cand.hrs} giờ (đã gồm thời gian dọn phòng). Không tự động đổi khung giờ.`,
          en: `Continuously free for ${cand.hrs}h (incl. cleaning buffer). Requires explicit selection.`,
          zh: `连续${cand.hrs}小时可用（含保洁缓冲），需手动确认切换。`,
          ja: `${cand.hrs}時間連続空室（清掃時間含む）。自動変更はされません。`,
        },
        cancellationPolicy: policy.cancellationPolicy,
        eligible: true,
      });
    }
  }

  return {
    currentTotalVnd: currentQuote.totalPayableVnd,
    recommendations: recommendations.sort((a, b) => b.savingsVnd - a.savingsVnd),
  };
}

/** Re-export for convenience in calendar-month UI displays */
export { addCalendarMonthsSafe };
