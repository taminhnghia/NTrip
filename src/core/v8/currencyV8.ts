/**
 * NTRIP V8.0 UNIFIED — 8-Currency Integer Minor-Unit Display Engine
 * Strictly separates Display / Catalog / Transaction / Settlement currencies.
 * Honest PayOS notice: PayOS currently settles in VND only.
 */

export type CurrencyV8 = 'VND' | 'USD' | 'CNY' | 'JPY' | 'KRW' | 'EUR' | 'MXN' | 'BRL';

export interface CurrencyMetaV8 {
  code: CurrencyV8;
  symbol: string;
  decimals: 0 | 2;
  indicativeRateFromVnd: number; // Scaled per 1 unit of target currency in VND (integer snapshot)
  payosSupported: boolean;
  label: string;
}

export const CURRENCIES_V8: readonly CurrencyMetaV8[] = [
  { code: 'VND', symbol: '₫', decimals: 0, indicativeRateFromVnd: 1, payosSupported: true, label: 'Vietnamese Dong (VND)' },
  { code: 'USD', symbol: '$', decimals: 2, indicativeRateFromVnd: 25_400, payosSupported: false, label: 'US Dollar (USD)' },
  { code: 'CNY', symbol: '¥', decimals: 2, indicativeRateFromVnd: 3_520, payosSupported: false, label: 'Chinese Yuan (CNY)' },
  { code: 'JPY', symbol: '¥', decimals: 0, indicativeRateFromVnd: 168, payosSupported: false, label: 'Japanese Yen (JPY)' },
  { code: 'KRW', symbol: '₩', decimals: 0, indicativeRateFromVnd: 18, payosSupported: false, label: 'Korean Won (KRW)' },
  { code: 'EUR', symbol: '€', decimals: 2, indicativeRateFromVnd: 27_600, payosSupported: false, label: 'Euro (EUR)' },
  { code: 'MXN', symbol: 'MX$', decimals: 2, indicativeRateFromVnd: 1_280, payosSupported: false, label: 'Mexican Peso (MXN)' },
  { code: 'BRL', symbol: 'R$', decimals: 2, indicativeRateFromVnd: 4_350, payosSupported: false, label: 'Brazilian Real (BRL)' },
] as const;

export const CURRENCY_MAP_V8: Record<CurrencyV8, CurrencyMetaV8> = Object.fromEntries(
  CURRENCIES_V8.map((c) => [c.code, c])
) as Record<CurrencyV8, CurrencyMetaV8>;

export interface MultiCurrencyQuote {
  catalogCurrency: 'VND';
  catalogAmountVnd: number;
  displayCurrency: CurrencyV8;
  displayMinorUnits: number;
  displayFormatted: string;
  transactionCurrency: 'VND';
  settlementCurrency: 'VND';
  isIndicative: boolean;
  exchangeRateSnapshotVndPerUnit: number;
}

/**
 * Uses BigInt integer arithmetic to avoid floating-point rounding drift.
 */
export function convertVndToMinorUnits(amountVnd: number, target: CurrencyV8): number {
  if (!Number.isFinite(amountVnd) || amountVnd < 0) {
    throw new Error('Amount must be a finite non-negative number.');
  }
  const meta = CURRENCY_MAP_V8[target];
  const vndInt = BigInt(Math.round(amountVnd));
  if (target === 'VND') return Number(vndInt);
  const scale = meta.decimals === 2 ? 100n : 1n;
  const rate = BigInt(meta.indicativeRateFromVnd);
  // Round half up using pure integer division
  const numerator = vndInt * scale + rate / 2n;
  return Number(numerator / rate);
}

export function formatCurrencyV8(amountVnd: number, target: CurrencyV8, htmlLocale = 'vi-VN'): MultiCurrencyQuote {
  const meta = CURRENCY_MAP_V8[target];
  const safeVnd = Math.max(0, Math.round(amountVnd));
  const minorUnits = convertVndToMinorUnits(safeVnd, target);
  const displayValue = meta.decimals === 2 ? minorUnits / 100 : minorUnits;
  const formatted = new Intl.NumberFormat(htmlLocale, {
    style: 'currency',
    currency: target,
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(displayValue);

  return {
    catalogCurrency: 'VND',
    catalogAmountVnd: safeVnd,
    displayCurrency: target,
    displayMinorUnits: minorUnits,
    displayFormatted: target === 'VND' ? formatted : `≈ ${formatted}`,
    transactionCurrency: 'VND',
    settlementCurrency: 'VND',
    isIndicative: target !== 'VND',
    exchangeRateSnapshotVndPerUnit: meta.indicativeRateFromVnd,
  };
}
