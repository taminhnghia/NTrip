import type { Locale } from '@/types';
import { vi, type TranslationDict } from './vi';
import { en } from './en';
import { zh } from './zh';
import { ja } from './ja';

export const TRANSLATIONS: Record<Locale, TranslationDict> = {
  vi,
  en,
  zh,
  ja,
};

export function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function translate(
  locale: Locale,
  key: string,
  params?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[locale] as unknown as Record<string, unknown>;
  const fallback = TRANSLATIONS.vi as unknown as Record<string, unknown>;
  let template = getNestedValue(dict, key) ?? getNestedValue(fallback, key) ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return template;
}

export function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') {
      keys.push(...flattenKeys(v as Record<string, unknown>, nextKey));
    } else {
      keys.push(nextKey);
    }
  }
  return keys;
}

/**
 * Translation completeness checker verifying parity across vi, en, zh, ja.
 */
export function checkTranslationParity(): Record<Exclude<Locale, 'vi'>, string[]> {
  const baseKeys = flattenKeys(vi as unknown as Record<string, unknown>);
  const locales: Array<Exclude<Locale, 'vi'>> = ['en', 'zh', 'ja'];
  const report: Record<Exclude<Locale, 'vi'>, string[]> = { en: [], zh: [], ja: [] };
  for (const loc of locales) {
    const locKeys = new Set(flattenKeys(TRANSLATIONS[loc] as unknown as Record<string, unknown>));
    report[loc] = baseKeys.filter((k) => !locKeys.has(k));
  }
  return report;
}
