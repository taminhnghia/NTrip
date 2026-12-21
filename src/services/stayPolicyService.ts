import { addDays, addHours, format } from 'date-fns';
import type { Property } from '@/types';
import type { AvailabilityBlock, RoomUnit, StayBookingMode, StayRatePlan } from '@/types/stay';
import type {
  EarlyLatePricingRule,
  InstantAvailabilityCode,
  InstantAvailabilityInfo,
  MonthlyPolicyType,
  SmartStayMode,
  StayPolicy,
} from '@/types/smartStay';
import { getEffectiveBlockEndMs, halfOpenOverlaps, localToUtcMs, utcMsToLocalParts } from './flexibleStayEngine';

export const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const DEFAULT_HOLD_TTL_MINUTES = 10;
export const DEFAULT_QUOTE_TTL_MINUTES = 15;

export const PLATFORM_DEFAULT_STAY_POLICY: StayPolicy = {
  policyId: 'platform-default-v15',
  policyVersion: '1.5.0',
  timezone: DEFAULT_TIMEZONE,
  supportedModes: ['instant', 'hourly', 'day_use', 'overnight', 'daily', 'full_24h', 'weekly', 'monthly', 'custom'],
  incrementMinutes: 30,
  hourlyMinHours: 1,
  hourlyMaxHours: 12,
  hourlyDurations: [1, 2, 3, 4, 5, 6, 8, 10, 12, 18, 24],
  dayUseStart: '08:00',
  dayUseEnd: '18:00',
  overnightStart: '20:00',
  overnightEnd: '12:00',
  dailyCheckIn: '14:00',
  dailyCheckOut: '12:00',
  minAdvanceMinutes: 0,
  maxAdvanceDays: 365,
  cleaningBufferMinutes: 30,
  openingHours: { open: '00:00', close: '23:59', is24h: true },
  receptionHours: { open: '06:00', close: '23:00', is24h: false },
  monthlyPolicy: 'calendar_month',
  blackoutDates: [],
  lateArrivalPolicy: {
    vi: 'Giữ phòng tối đa 2 giờ sau giờ nhận dự kiến nếu chưa báo trước.',
    en: 'Room held up to 2 hours past expected check-in without prior notice.',
    zh: '未提前告知情况下保留至预计入住后2小时。',
    ja: '事前連絡なしの場合、予定時刻から2時間まで保持します。',
  },
  noShowPolicy: {
    vi: 'Phí không đến (No-show) theo chính sách hủy áp dụng cho gói giá.',
    en: 'No-show fee follows the cancellation policy of the selected rate plan.',
    zh: '未入住费用按所选价格方案退改政策执行。',
    ja: 'ノーショー料金は選択プランのキャンセル規定に従います。',
  },
  earlyCheckInPolicy: {
    enabled: true,
    pricingType: 'per_hour',
    value: 50000,
    maxHours: 4,
    requiresApproval: false,
  },
  lateCheckoutPolicy: {
    enabled: true,
    pricingType: 'per_hour',
    value: 60000,
    maxHours: 4,
    requiresApproval: false,
  },
  cancellationPolicy: 'flexible',
};

/**
 * Policy inheritance resolver:
 * Platform defaults -> Property policy -> RoomType policy -> RatePlan policy
 */
export function resolveStayPolicy(
  property: Property,
  roomTypeId?: string,
  ratePlan?: StayRatePlan,
  overrides?: {
    propertyOverride?: Partial<StayPolicy>;
    roomOverride?: Partial<StayPolicy>;
    ratePlanOverride?: Partial<StayPolicy>;
  }
): StayPolicy {
  const isFlexibleCategory = ['hotel', 'apartment', 'homestay', 'hostel'].includes(property.category);
  const isBungalow = property.category === 'bungalow';

  const propModes: SmartStayMode[] = isFlexibleCategory
    ? ['instant', 'hourly', 'day_use', 'overnight', 'daily', 'full_24h', 'weekly', 'monthly', 'custom']
    : isBungalow
      ? ['day_use', 'overnight', 'daily', 'full_24h', 'weekly', 'monthly']
      : ['daily', 'full_24h', 'weekly', 'monthly'];

  const cleaningBufferMinutes =
    property.category === 'villa' || property.category === 'resort' ? 45 : 30;

  const propertyPolicy: Partial<StayPolicy> = {
    policyId: `prop-pol-${property.id}`,
    supportedModes: propModes,
    dailyCheckIn: property.checkInTime || '14:00',
    dailyCheckOut: property.checkOutTime || '12:00',
    cleaningBufferMinutes,
    cancellationPolicy: property.cancellationPolicy,
    earlyCheckInPolicy: {
      ...PLATFORM_DEFAULT_STAY_POLICY.earlyCheckInPolicy,
      value: property.category === 'villa' || property.category === 'resort' ? 120000 : 50000,
    },
    lateCheckoutPolicy: {
      ...PLATFORM_DEFAULT_STAY_POLICY.lateCheckoutPolicy,
      value: property.category === 'villa' || property.category === 'resort' ? 150000 : 60000,
    },
    ...overrides?.propertyOverride,
  };

  const roomPolicy: Partial<StayPolicy> = roomTypeId
    ? {
        policyId: `room-pol-${roomTypeId}`,
        ...overrides?.roomOverride,
      }
    : {};

  const planPolicy: Partial<StayPolicy> = {
    ...(ratePlan
      ? {
          policyId: `plan-pol-${ratePlan.id}`,
          incrementMinutes: ratePlan.stepMinutes,
          cancellationPolicy: ratePlan.cancellationPolicy,
        }
      : {}),
    ...overrides?.ratePlanOverride,
  };

  return {
    ...PLATFORM_DEFAULT_STAY_POLICY,
    ...propertyPolicy,
    ...roomPolicy,
    ...planPolicy,
    earlyCheckInPolicy: {
      ...PLATFORM_DEFAULT_STAY_POLICY.earlyCheckInPolicy,
      ...(propertyPolicy.earlyCheckInPolicy ?? {}),
      ...(roomPolicy.earlyCheckInPolicy ?? {}),
      ...(planPolicy.earlyCheckInPolicy ?? {}),
    },
    lateCheckoutPolicy: {
      ...PLATFORM_DEFAULT_STAY_POLICY.lateCheckoutPolicy,
      ...(propertyPolicy.lateCheckoutPolicy ?? {}),
      ...(roomPolicy.lateCheckoutPolicy ?? {}),
      ...(planPolicy.lateCheckoutPolicy ?? {}),
    },
  };
}

/**
 * Checks whether a year is a Gregorian leap year.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Exact number of days in a calendar month (1-indexed month: 1=Jan..12=Dec).
 */
export function daysInMonth(year: number, month1To12: number): number {
  if (month1To12 === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month1To12)) return 30;
  return 31;
}

/**
 * Calendar-accurate month addition with end-of-month clamping and cross-year handling.
 * Example: '2026-01-31' + 1 month -> '2026-02-28'
 *          '2024-01-31' + 1 month -> '2024-02-29' (leap year!)
 *          '2026-12-15' + 2 months -> '2027-02-15' (cross-year!)
 */
export function addCalendarMonthsSafe(dateIso: string, monthsToAdd: number): string {
  const m = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error(`Invalid date ISO: ${dateIso}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const totalMonths = y * 12 + (mo - 1) + Math.trunc(monthsToAdd);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const targetDay = Math.min(d, maxDay);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${targetYear}-${pad(targetMonth)}-${pad(targetDay)}`;
}

/**
 * Resolves end date for monthly stay according to configured MonthlyPolicyType.
 */
export function resolveMonthlyEndDate(
  startDateIso: string,
  months: number,
  monthlyPolicy: MonthlyPolicyType = 'calendar_month',
  customDays?: number
): string {
  const safeMonths = Math.max(1, Math.trunc(months));
  if (monthlyPolicy === 'calendar_month') {
    return addCalendarMonthsSafe(startDateIso, safeMonths);
  }
  const perMonthDays =
    monthlyPolicy === 'fixed_28'
      ? 28
      : monthlyPolicy === 'custom_days'
        ? Math.max(1, customDays ?? 30)
        : 30;
  const start = new Date(`${startDateIso}T12:00:00Z`);
  return format(addDays(start, perMonthDays * safeMonths), 'yyyy-MM-dd');
}

export function mapSmartModeToLegacyMode(mode: SmartStayMode): StayBookingMode {
  if (mode === 'instant' || mode === 'hourly' || mode === 'custom') return 'hourly';
  if (mode === 'day_use') return 'day_use';
  if (mode === 'overnight') return 'overnight';
  if (mode === 'weekly' || mode === 'monthly') return 'long_stay';
  return 'daily';
}

export interface ResolvedStayWindow {
  valid: boolean;
  errorCode?: 'invalid_date' | 'checkout_before_checkin' | 'blackout_date' | 'duration_out_of_bounds';
  startUtcMs: number;
  endUtcMs: number;
  startLocalIso: string;
  endLocalIso: string;
  durationMinutes: number;
  durationHours: number;
  crossesMidnight: boolean;
  monthlyPolicyApplied?: MonthlyPolicyType;
}

/**
 * Strictly validates and resolves a stay window using property StayPolicy.
 * NEVER silently swaps or generates a fake window when checkout <= check-in!
 */
export function resolveAndValidateStayWindow(input: {
  mode: SmartStayMode;
  policy: StayPolicy;
  date: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  durationHours?: number;
  weeks?: number;
  months?: number;
  nowMs?: number;
}): ResolvedStayWindow {
  const { mode, policy } = input;
  const invalid = (errorCode: ResolvedStayWindow['errorCode']): ResolvedStayWindow => ({
    valid: false,
    errorCode,
    startUtcMs: 0,
    endUtcMs: 0,
    startLocalIso: '',
    endLocalIso: '',
    durationMinutes: 0,
    durationHours: 0,
    crossesMidnight: false,
  });

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return invalid('invalid_date');
  if (policy.blackoutDates.includes(input.date)) return invalid('blackout_date');

  let startUtcMs = 0;
  let endUtcMs = 0;
  let monthlyPolicyApplied: MonthlyPolicyType | undefined;

  if (mode === 'instant') {
    const now = input.nowMs ?? Date.now();
    const incMs = policy.incrementMinutes * 60000;
    startUtcMs = Math.ceil(now / incMs) * incMs;
    const hrs = Math.max(policy.hourlyMinHours, Math.min(policy.hourlyMaxHours, input.durationHours ?? 2));
    endUtcMs = startUtcMs + hrs * 3600000;
  } else if (mode === 'hourly') {
    const sTime = input.startTime || '14:00';
    const hrs = input.durationHours ?? 3;
    if (hrs < policy.hourlyMinHours || hrs > 24) return invalid('duration_out_of_bounds');
    startUtcMs = localToUtcMs(input.date, sTime);
    endUtcMs = startUtcMs + hrs * 3600000;
  } else if (mode === 'day_use') {
    startUtcMs = localToUtcMs(input.date, policy.dayUseStart);
    endUtcMs = localToUtcMs(input.date, policy.dayUseEnd);
  } else if (mode === 'overnight') {
    const nextDate = format(addDays(new Date(`${input.date}T12:00:00Z`), 1), 'yyyy-MM-dd');
    startUtcMs = localToUtcMs(input.date, policy.overnightStart);
    endUtcMs = localToUtcMs(nextDate, policy.overnightEnd);
  } else if (mode === 'full_24h') {
    const sTime = input.startTime || policy.dailyCheckIn;
    startUtcMs = localToUtcMs(input.date, sTime);
    endUtcMs = addHours(new Date(startUtcMs), 24).getTime();
  } else if (mode === 'weekly') {
    const weeks = Math.max(1, Math.trunc(input.weeks ?? 1));
    const endDate = format(addDays(new Date(`${input.date}T12:00:00Z`), weeks * 7), 'yyyy-MM-dd');
    startUtcMs = localToUtcMs(input.date, policy.dailyCheckIn);
    endUtcMs = localToUtcMs(endDate, policy.dailyCheckOut);
  } else if (mode === 'monthly') {
    monthlyPolicyApplied = policy.monthlyPolicy;
    const endDate = resolveMonthlyEndDate(
      input.date,
      input.months ?? 1,
      policy.monthlyPolicy,
      policy.monthlyCustomDays
    );
    startUtcMs = localToUtcMs(input.date, policy.dailyCheckIn);
    endUtcMs = localToUtcMs(endDate, policy.dailyCheckOut);
  } else if (mode === 'custom') {
    if (!input.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) return invalid('invalid_date');
    startUtcMs = localToUtcMs(input.date, input.startTime || policy.dailyCheckIn);
    endUtcMs = localToUtcMs(input.endDate, input.endTime || policy.dailyCheckOut);
  } else {
    // daily
    if (input.endDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) return invalid('invalid_date');
      startUtcMs = localToUtcMs(input.date, policy.dailyCheckIn);
      endUtcMs = localToUtcMs(input.endDate, policy.dailyCheckOut);
    } else {
      const nextDate = format(addDays(new Date(`${input.date}T12:00:00Z`), 1), 'yyyy-MM-dd');
      startUtcMs = localToUtcMs(input.date, policy.dailyCheckIn);
      endUtcMs = localToUtcMs(nextDate, policy.dailyCheckOut);
    }
  }

  if (!Number.isFinite(startUtcMs) || !Number.isFinite(endUtcMs) || endUtcMs <= startUtcMs) {
    return invalid('checkout_before_checkin');
  }

  const startLocal = utcMsToLocalParts(startUtcMs);
  const endLocal = utcMsToLocalParts(endUtcMs);
  const durationMinutes = Math.round((endUtcMs - startUtcMs) / 60000);

  return {
    valid: true,
    startUtcMs,
    endUtcMs,
    startLocalIso: startLocal.isoLocal,
    endLocalIso: endLocal.isoLocal,
    durationMinutes,
    durationHours: Math.round((durationMinutes / 60) * 100) / 100,
    crossesMidnight: startLocal.date !== endLocal.date,
    monthlyPolicyApplied,
  };
}

/**
 * Computes real earliest check-in & Instant Availability status across physical room units.
 * Zero fake scarcity or artificial availability.
 */
export function computeInstantAvailabilityStatus(input: {
  propertyId: string;
  roomTypeId?: string;
  units: RoomUnit[];
  allBlocks: AvailabilityBlock[];
  minDurationHours?: number;
  nowMs?: number;
}): InstantAvailabilityInfo {
  const nowMs = input.nowMs ?? Date.now();
  const minDurMs = Math.max(1, input.minDurationHours ?? 2) * 3600000;
  const candidates = input.units.filter(
    (u) => u.propertyId === input.propertyId && (!input.roomTypeId || u.roomTypeId === input.roomTypeId)
  );
  if (candidates.length === 0) {
    return {
      code: 'OUT_OF_SERVICE',
      available: false,
      earliestCheckInUtcMs: null,
      earliestCheckInLocalIso: null,
      waitMinutes: null,
      freeUnitCount: 0,
      assignedUnitId: null,
    };
  }

  const activeCandidates = candidates.filter((u) => u.status !== 'Out of Service');
  if (activeCandidates.length === 0) {
    return {
      code: 'OUT_OF_SERVICE',
      available: false,
      earliestCheckInUtcMs: null,
      earliestCheckInLocalIso: null,
      waitMinutes: null,
      freeUnitCount: 0,
      assignedUnitId: null,
    };
  }

  const checkOffsetsMin = [0, 15, 30, 60, 120, 180, 240];
  let bestWaitMin: number | null = null;
  let bestUnitId: string | null = null;
  let freeNowCount = 0;
  let cleaningBlocked = false;

  for (const unit of activeCandidates) {
    const unitBlocks = input.allBlocks.filter((b) => b.roomUnitId === unit.id);
    const reqEndNow = nowMs + minDurMs + unit.turnaroundMinutes * 60000;
    const hitNow = unitBlocks.find((b) =>
      halfOpenOverlaps(nowMs, reqEndNow, b.startUtcMs, getEffectiveBlockEndMs(b))
    );
    if (!hitNow) {
      freeNowCount++;
      if (bestWaitMin === null || bestWaitMin > 0) {
        bestWaitMin = 0;
        bestUnitId = unit.id;
      }
      continue;
    }
    if (hitNow.kind === 'cleaning' || (nowMs >= hitNow.endUtcMs && nowMs < getEffectiveBlockEndMs(hitNow))) {
      cleaningBlocked = true;
    }
    for (const waitMin of checkOffsetsMin.slice(1)) {
      const s = nowMs + waitMin * 60000;
      const e = s + minDurMs + unit.turnaroundMinutes * 60000;
      const hit = unitBlocks.some((b) => halfOpenOverlaps(s, e, b.startUtcMs, getEffectiveBlockEndMs(b)));
      if (!hit) {
        if (bestWaitMin === null || waitMin < bestWaitMin) {
          bestWaitMin = waitMin;
          bestUnitId = unit.id;
        }
        break;
      }
    }
  }

  if (bestWaitMin === null) {
    return {
      code: cleaningBlocked ? 'CLEANING' : 'SOLD_OUT',
      available: false,
      earliestCheckInUtcMs: null,
      earliestCheckInLocalIso: null,
      waitMinutes: null,
      freeUnitCount: 0,
      assignedUnitId: null,
    };
  }

  let code: InstantAvailabilityCode = 'AVAILABLE_SOON';
  if (bestWaitMin === 0) code = 'AVAILABLE_NOW';
  else if (bestWaitMin <= 15) code = 'READY_15M';
  else if (bestWaitMin <= 30) code = 'READY_30M';
  else if (bestWaitMin <= 60) code = 'READY_60M';
  else if (cleaningBlocked) code = 'CLEANING';

  const earliestUtcMs = nowMs + bestWaitMin * 60000;
  return {
    code,
    available: true,
    earliestCheckInUtcMs: earliestUtcMs,
    earliestCheckInLocalIso: utcMsToLocalParts(earliestUtcMs).isoLocal,
    waitMinutes: bestWaitMin,
    freeUnitCount: bestWaitMin === 0 ? freeNowCount : 1,
    assignedUnitId: bestUnitId,
  };
}

/** Calculates Early Check-in or Late Checkout charge in integer VND */
export function calculateEarlyLateFee(
  rule: EarlyLatePricingRule,
  hours: number,
  dailyRateVnd: number
): number {
  if (!rule.enabled || hours <= 0) return 0;
  const clampedHours = Math.min(Math.max(0.5, hours), rule.maxHours);
  switch (rule.pricingType) {
    case 'free':
      return 0;
    case 'fixed':
      return Math.max(0, Math.round(rule.value));
    case 'per_hour':
      return Math.max(0, Math.round(rule.value * clampedHours));
    case 'percent_daily':
      return Math.max(0, Math.round((dailyRateVnd * rule.value) / 100));
    case 'half_day':
      return Math.max(0, Math.round(dailyRateVnd * 0.5));
    case 'full_day':
      return Math.max(0, Math.round(dailyRateVnd));
    default:
      return 0;
  }
}
