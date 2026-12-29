/**
 * NTRIP V8.0 UNIFIED — Dynamic Per-Locale Dictionary Loader (All 6 Languages)
 * Only the active UI locale chunk (locale-vi, locale-en, locale-zh, locale-ja, locale-ko, locale-es)
 * is fetched in the browser, cutting unused locale transfer from the initial load.
 */
import type { Locale } from '@/types';
import type { TranslationDict } from './vi';
import { V8_LOCALE_STORAGE_KEY, type UnifiedLocaleCode } from '@/core/v8/i18nV8';

export type UiLocale = 'vi' | 'en' | 'zh' | 'ja' | 'ko' | 'es';

export const UI_LOCALES: readonly UiLocale[] = ['vi', 'en', 'zh', 'ja', 'ko', 'es'] as const;

export const UI_LOCALE_META: Record<
  UiLocale,
  {
    code: UiLocale;
    bcp47: UnifiedLocaleCode;
    htmlLang: string;
    label: string;
    shortLabel: string;
    coreDataLocale: Locale;
  }
> = {
  vi: { code: 'vi', bcp47: 'vi-VN', htmlLang: 'vi', label: 'Tiếng Việt', shortLabel: 'VI', coreDataLocale: 'vi' },
  en: { code: 'en', bcp47: 'en', htmlLang: 'en', label: 'English', shortLabel: 'EN', coreDataLocale: 'en' },
  zh: { code: 'zh', bcp47: 'zh-CN', htmlLang: 'zh-CN', label: '简体中文', shortLabel: 'ZH', coreDataLocale: 'zh' },
  ja: { code: 'ja', bcp47: 'ja-JP', htmlLang: 'ja', label: '日本語', shortLabel: 'JA', coreDataLocale: 'ja' },
  ko: { code: 'ko', bcp47: 'ko-KR', htmlLang: 'ko-KR', label: '한국어', shortLabel: 'KO', coreDataLocale: 'en' },
  es: { code: 'es', bcp47: 'es-419', htmlLang: 'es-419', label: 'Español (LatAm)', shortLabel: 'ES', coreDataLocale: 'en' },
};

const cache = new Map<UiLocale, TranslationDict>();
const inflight = new Map<UiLocale, Promise<TranslationDict>>();
const listeners = new Set<() => void>();
let cacheVersion = 0;

function notify() {
  cacheVersion += 1;
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribeLocaleLoaded(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getLocaleCacheVersion(): number {
  return cacheVersion;
}

export function isValidUiLocale(value?: string | null): value is UiLocale {
  return Boolean(value && (UI_LOCALES as readonly string[]).includes(value));
}

export function toUiLocale(value?: string | null): UiLocale {
  if (!value) return 'vi';
  const low = value.trim().toLowerCase();
  if (low === 'ko' || low.startsWith('ko-')) return 'ko';
  if (low === 'es' || low.startsWith('es-')) return 'es';
  if (low === 'zh' || low.startsWith('zh-')) return 'zh';
  if (low === 'ja' || low.startsWith('ja-')) return 'ja';
  if (low === 'en' || low.startsWith('en-')) return 'en';
  return 'vi';
}

export function toCoreDataLocale(uiLocale: UiLocale): Locale {
  return UI_LOCALE_META[uiLocale].coreDataLocale;
}

export function detectInitialUiLocale(): UiLocale {
  if (typeof window === 'undefined') return 'vi';
  const firstSegment = window.location.pathname.split('/').filter(Boolean)[0];
  if (isValidUiLocale(firstSegment)) return firstSegment;
  try {
    const v8Saved = window.localStorage.getItem(V8_LOCALE_STORAGE_KEY);
    if (v8Saved) return toUiLocale(v8Saved);
    const storeRaw = window.localStorage.getItem('ntrip-store');
    if (storeRaw) {
      const parsed = JSON.parse(storeRaw) as { state?: { locale?: string } };
      if (isValidUiLocale(parsed?.state?.locale)) return parsed.state.locale;
    }
  } catch {
    // ignore storage restriction
  }
  return 'vi';
}

export function persistUiLocale(uiLocale: UiLocale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(V8_LOCALE_STORAGE_KEY, UI_LOCALE_META[uiLocale].bcp47);
  } catch {
    // ignore storage restriction
  }
}

export async function loadLocaleAsync(locale: UiLocale | string): Promise<TranslationDict> {
  const key = toUiLocale(locale);
  const existing = cache.get(key);
  if (existing) return existing;

  const pending = inflight.get(key);
  if (pending) return pending;

  const promise = (async () => {
    let dict: TranslationDict;
    switch (key) {
      case 'en': {
        const mod = await import('./en');
        dict = mod.en;
        break;
      }
      case 'zh': {
        const mod = await import('./zh');
        dict = mod.zh;
        break;
      }
      case 'ja': {
        const mod = await import('./ja');
        dict = mod.ja;
        break;
      }
      case 'ko': {
        const mod = await import('./ko');
        dict = mod.ko;
        break;
      }
      case 'es': {
        const mod = await import('./es');
        dict = mod.es;
        break;
      }
      case 'vi':
      default: {
        const mod = await import('./vi');
        dict = mod.vi;
        break;
      }
    }
    cache.set(key, dict);
    inflight.delete(key);
    notify();
    return dict;
  })();

  inflight.set(key, promise);
  return promise;
}

export function getCachedLocale(locale: UiLocale | string): TranslationDict | undefined {
  return cache.get(toUiLocale(locale));
}

function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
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

/**
 * Synchronous translation lookup over loaded dynamic locale cache.
 * Zero silent fallback to English to conceal missing keys: returns the key path if not yet loaded.
 */
export function translateCached(
  locale: UiLocale | string,
  key: string,
  params?: Record<string, string | number>
): string {
  const uiLocale = toUiLocale(locale);
  const dict = cache.get(uiLocale);
  if (!dict) {
    void loadLocaleAsync(uiLocale);
    return key;
  }
  let template = getNestedValue(dict as unknown as Record<string, unknown>, key) ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return template;
}
