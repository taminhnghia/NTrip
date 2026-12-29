/**
 * NTRIP V8.0 UNIFIED — Six-Language Locale-Aware Formatters & Multilingual Business Content Resolver
 * Uses standard Web Intl APIs (zero paid translation APIs, zero external dependencies).
 * Preserves original merchant text and transparently flags untranslated fallbacks.
 */

import type { UnifiedLocaleCode } from './i18nV8';

export type MultilingualField = Partial<Record<UnifiedLocaleCode, string>>;

export interface ResolvedBusinessText {
  text: string;
  resolvedLocale: UnifiedLocaleCode;
  originalLocale: UnifiedLocaleCode;
  isUntranslatedFallback: boolean;
  noticeLabel: string | null;
}

const UNTRANSLATED_BADGE: Record<UnifiedLocaleCode, string> = {
  'vi-VN': 'Nội dung gốc chưa dịch',
  en: 'Original content (not yet translated)',
  'zh-CN': '原始内容（尚未翻译）',
  'ja-JP': '原文のまま（未翻訳）',
  'ko-KR': '원본 콘텐츠(미번역)',
  'es-419': 'Contenido original (sin traducir)',
};

const BCP47_MAP: Record<UnifiedLocaleCode, string> = {
  'vi-VN': 'vi-VN',
  en: 'en-US',
  'zh-CN': 'zh-CN',
  'ja-JP': 'ja-JP',
  'ko-KR': 'ko-KR',
  'es-419': 'es-419',
};

/**
 * Resolves merchant-supplied multilingual fields WITHOUT fabricating translations.
 * Always flags `isUntranslatedFallback: true` when falling back to original merchant copy.
 */
export function resolveMultilingualField(
  fields: MultilingualField,
  targetLocale: UnifiedLocaleCode,
  originalLocale: UnifiedLocaleCode = 'vi-VN'
): ResolvedBusinessText {
  const direct = fields[targetLocale]?.trim();
  if (direct) {
    return {
      text: direct,
      resolvedLocale: targetLocale,
      originalLocale,
      isUntranslatedFallback: false,
      noticeLabel: null,
    };
  }

  const orig = fields[originalLocale]?.trim();
  if (orig) {
    return {
      text: orig,
      resolvedLocale: originalLocale,
      originalLocale,
      isUntranslatedFallback: targetLocale !== originalLocale,
      noticeLabel: targetLocale !== originalLocale ? UNTRANSLATED_BADGE[targetLocale] : null,
    };
  }

  for (const [loc, val] of Object.entries(fields) as Array<[UnifiedLocaleCode, string | undefined]>) {
    if (val && val.trim()) {
      return {
        text: val.trim(),
        resolvedLocale: loc,
        originalLocale: loc,
        isUntranslatedFallback: targetLocale !== loc,
        noticeLabel: targetLocale !== loc ? UNTRANSLATED_BADGE[targetLocale] : null,
      };
    }
  }

  return {
    text: '',
    resolvedLocale: originalLocale,
    originalLocale,
    isUntranslatedFallback: false,
    noticeLabel: null,
  };
}

export function formatDateV8(
  input: Date | string | number,
  locale: UnifiedLocaleCode,
  timeZone = 'Asia/Ho_Chi_Minh'
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(BCP47_MAP[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone,
  }).format(date);
}

export function formatTimeV8(
  input: Date | string | number,
  locale: UnifiedLocaleCode,
  timeZone = 'Asia/Ho_Chi_Minh'
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(BCP47_MAP[locale], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: locale === 'en',
    timeZone,
  }).format(date);
}

export function formatDateTimeV8(
  input: Date | string | number,
  locale: UnifiedLocaleCode,
  timeZone = 'Asia/Ho_Chi_Minh'
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(BCP47_MAP[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: locale === 'en',
    timeZone,
  }).format(date);
}

export function formatNumberV8(
  value: number,
  locale: UnifiedLocaleCode,
  options?: Intl.NumberFormatOptions
): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat(BCP47_MAP[locale], options).format(value);
}

export interface AddressPartsV8 {
  street?: string;
  ward?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
}

export function formatAddressV8(parts: AddressPartsV8, locale: UnifiedLocaleCode): string {
  const clean = (s?: string) => (s || '').trim();
  if (locale === 'ja-JP' || locale === 'zh-CN' || locale === 'ko-KR') {
    // East Asian descending order: Country, Postal, Region, City, Ward, Street
    return [parts.country, parts.postalCode, parts.region, parts.city, parts.ward, parts.street]
      .map(clean)
      .filter(Boolean)
      .join(' ');
  }
  // Western / Vietnamese ascending order: Street, Ward, City, Region, Postal, Country
  return [parts.street, parts.ward, parts.city, parts.region, parts.postalCode, parts.country]
    .map(clean)
    .filter(Boolean)
    .join(', ');
}

export function compareStringsV8(a: string, b: string, locale: UnifiedLocaleCode): number {
  return new Intl.Collator(BCP47_MAP[locale], { sensitivity: 'base', numeric: true }).compare(a, b);
}

export function getUntranslatedBadge(locale: UnifiedLocaleCode): string {
  return UNTRANSLATED_BADGE[locale];
}
