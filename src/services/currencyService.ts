import type { CurrencyCode, Locale } from '@/types';
import { LOCALE_META } from '@/config/appConfig';

export interface ExchangeRateInfo {
  code: CurrencyCode;
  rateFromVnd: number; // Multiply VND by this value
  source: 'demo_fixed_rates';
  updatedAt: string;
}

/**
 * Demonstration exchange rates anchored to integer VND base amounts.
 * In production, replace with a cached server-side FX provider response.
 */
export const DEMO_EXCHANGE_RATES: Record<CurrencyCode, ExchangeRateInfo> = {
  VND: { code: 'VND', rateFromVnd: 1, source: 'demo_fixed_rates', updatedAt: '2026-12-20' },
  USD: { code: 'USD', rateFromVnd: 1 / 25400, source: 'demo_fixed_rates', updatedAt: '2026-12-20' },
  CNY: { code: 'CNY', rateFromVnd: 1 / 3520, source: 'demo_fixed_rates', updatedAt: '2026-12-20' },
  JPY: { code: 'JPY', rateFromVnd: 1 / 165, source: 'demo_fixed_rates', updatedAt: '2026-12-20' },
};

export function convertFromVnd(amountVnd: number, targetCurrency: CurrencyCode): number {
  const rate = DEMO_EXCHANGE_RATES[targetCurrency].rateFromVnd;
  const raw = amountVnd * rate;
  if (targetCurrency === 'VND' || targetCurrency === 'JPY') {
    return Math.round(raw);
  }
  return Math.round(raw * 100) / 100;
}

export function formatCurrency(amountVnd: number, currency: CurrencyCode, locale: Locale): string {
  const bcp47 = LOCALE_META[locale].bcp47;
  const converted = convertFromVnd(amountVnd, currency);
  const formatted = new Intl.NumberFormat(bcp47, {
    style: 'currency',
    currency,
    currencyDisplay: currency === 'CNY' || currency === 'JPY' ? 'code' : 'symbol',
    maximumFractionDigits: currency === 'VND' || currency === 'JPY' ? 0 : 2,
    minimumFractionDigits: currency === 'VND' || currency === 'JPY' ? 0 : 0,
  }).format(converted);
  return formatted;
}

export function formatCompactVnd(amountVnd: number, currency: CurrencyCode, locale: Locale): string {
  if (currency !== 'VND') return formatCurrency(amountVnd, currency, locale);
  const rounded = Math.round(amountVnd);
  return `${new Intl.NumberFormat(LOCALE_META[locale].bcp47).format(rounded)}đ`;
}
