import { addDays, differenceInCalendarDays, format, isValid, nextSaturday, parseISO } from 'date-fns';

export function formatIsoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function getDefaultStayDates(): { checkIn: string; checkOut: string } {
  const today = new Date();
  const checkInDate = addDays(today, 3);
  const checkOutDate = addDays(today, 5);
  return {
    checkIn: formatIsoDate(checkInDate),
    checkOut: formatIsoDate(checkOutDate),
  };
}

export function getQuickDateRange(preset: 'today' | 'tomorrow' | 'weekend' | 'next_week' | 'flexible'): {
  checkIn: string;
  checkOut: string;
} {
  const today = new Date();
  switch (preset) {
    case 'today':
      return { checkIn: formatIsoDate(today), checkOut: formatIsoDate(addDays(today, 1)) };
    case 'tomorrow':
      return { checkIn: formatIsoDate(addDays(today, 1)), checkOut: formatIsoDate(addDays(today, 2)) };
    case 'weekend': {
      const sat = nextSaturday(today);
      return { checkIn: formatIsoDate(sat), checkOut: formatIsoDate(addDays(sat, 2)) };
    }
    case 'next_week':
      return { checkIn: formatIsoDate(addDays(today, 7)), checkOut: formatIsoDate(addDays(today, 10)) };
    case 'flexible':
      return { checkIn: formatIsoDate(addDays(today, 14)), checkOut: formatIsoDate(addDays(today, 16)) };
  }
}

export function validateDateRange(checkIn: string, checkOut: string): { valid: boolean; nights: number; error?: string } {
  if (!checkIn || !checkOut) return { valid: false, nights: 0, error: 'missing_dates' };
  const start = parseISO(checkIn);
  const end = parseISO(checkOut);
  if (!isValid(start) || !isValid(end)) return { valid: false, nights: 0, error: 'invalid_date' };
  const nights = differenceInCalendarDays(end, start);
  if (nights <= 0) return { valid: false, nights: 0, error: 'checkout_before_checkin' };
  if (nights > 60) return { valid: false, nights, error: 'stay_too_long' };
  return { valid: true, nights };
}

export function isWeekendNight(date: Date): boolean {
  const day = date.getDay();
  return day === 5 || day === 6; // Friday & Saturday nights
}

export function getNightsList(checkIn: string, checkOut: string): Date[] {
  const start = parseISO(checkIn);
  const end = parseISO(checkOut);
  if (!isValid(start) || !isValid(end)) return [];
  const nights = differenceInCalendarDays(end, start);
  if (nights <= 0 || nights > 60) return [];
  return Array.from({ length: nights }, (_, idx) => addDays(start, idx));
}

export function formatShortDate(isoDate: string, bcp47: string): string {
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return isoDate;
  return new Intl.DateTimeFormat(bcp47, { day: '2-digit', month: 'short' }).format(parsed);
}
