/**
 * NTRIP V8.0 UNIFIED — Dynamic Per-Locale Dictionary Loader
 * Enables on-demand loading of individual locale chunks (locale-vi, locale-en, locale-zh, locale-ja)
 * without pulling all dictionaries eagerly during async boot flows.
 */
import type { Locale } from '@/types';
import type { TranslationDict } from './vi';

const cache = new Map<Locale, TranslationDict>();

export async function loadLocaleAsync(locale: Locale): Promise<TranslationDict> {
  const existing = cache.get(locale);
  if (existing) return existing;

  let dict: TranslationDict;
  switch (locale) {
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
    case 'vi':
    default: {
      const mod = await import('./vi');
      dict = mod.vi;
      break;
    }
  }
  cache.set(locale, dict);
  return dict;
}

export function getCachedLocale(locale: Locale): TranslationDict | undefined {
  return cache.get(locale);
}
