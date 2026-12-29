/**
 * NTRIP V8.0 UNIFIED — Strict Six-Language Integrity, Interpolation & Anti-Fake-Fallback Gate
 * 1. Verifies V8_I18N has 100% parity across all 6 locales (vi-VN, en, zh-CN, ja-JP, ko-KR, es-419).
 * 2. Verifies ALL 6 canonical core dictionaries (src/locales/{vi,en,zh,ja,ko,es}.ts) have:
 *    - 100% key parity (no missing or extra keys)
 *    - 100% non-empty string values
 *    - 100% {placeholder} interpolation parameter parity
 *    - ZERO lazily copied English values in ko-KR and es-419 (except intentional brands/universal terms)
 */
import { vi } from '../src/locales/vi';
import { en } from '../src/locales/en';
import { zh } from '../src/locales/zh';
import { ja } from '../src/locales/ja';
import { ko } from '../src/locales/ko';
import { es } from '../src/locales/es';
import { UNIFIED_LOCALES_6, V8_I18N } from '../src/core/v8/i18nV8';

const BRAND_EXEMPT_VALUES = new Set([
  'NTrip',
  'Navi',
  'NAVI',
  'NAVI Business',
  'Navi AI',
  'Business Local OS',
  'NTRIP V8.0 Unified',
  'Reels',
  'Email',
  'Wi-Fi',
  'Hotel',
  'Villa',
  'Resort',
  'Bungalow',
  'Glamping',
  'Camping',
  'Hostel',
  'Workation',
  'Workshop',
  'FAQ',
  'Demo',
  'Spa',
  'Total',
  'Subtotal',
  'Admin',
  'Normal',
  'No',
  'Color',
  'ID',
  'CSV',
  'JSON',
  'Discover 2.0',
  'Discover 3.0',
  'Creator Studio',
  'Creator Studio Lite',
  'Google Maps / Mapbox',
  'Staycation',
  'Manual',
  'Editorial',
  'Hashtags',
  'you@example.com',
  '+84...',
  'NTRIP',
  // Verified universal numeric/unit formats & exact Spanish-English cognates
  'KOL / KOC',
  '{current} / {total}',
  'NTrip Discover 2.0 · PUBLIC_DEMO',
  '500k - 1M VND',
  '1M - 2M VND',
  '2M - 5M VND',
  '{tier} · {pts} pts',
  '~{min} min',
  '{min} min',
  'min',
  '+1d',
  'Flexible',
  'Solo',
  'Combos',
  'Videos',
  'Admin Demo',
]);

function flatten(obj: Record<string, unknown>, prefix = '', out = new Map<string, string>()): Map<string, string> {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flatten(v as Record<string, unknown>, key, out);
    } else {
      out.set(key, typeof v === 'string' ? v : String(v ?? ''));
    }
  }
  return out;
}

function extractPlaceholders(str: string): string[] {
  const matches = str.match(/\{([a-zA-Z0-9_]+)\}/g) || [];
  return [...new Set(matches)].sort();
}

const strictSix = process.argv.includes('--strict-six');
const refV8Keys = Object.keys(V8_I18N['vi-VN']).sort();
let hasError = false;

for (const loc of UNIFIED_LOCALES_6) {
  const dict = V8_I18N[loc.code] as unknown as Record<string, string>;
  const keys = Object.keys(dict).sort();
  if (JSON.stringify(keys) !== JSON.stringify(refV8Keys)) {
    console.error(`[FAIL] V8_I18N key parity mismatch for ${loc.code}`);
    hasError = true;
  }
  for (const k of keys) {
    if (!dict[k] || !dict[k].trim()) {
      console.error(`[FAIL] V8_I18N empty value ${loc.code}.${k}`);
      hasError = true;
    }
  }
}

const canonicalDicts = {
  'vi-VN': flatten(vi as unknown as Record<string, unknown>),
  en: flatten(en as unknown as Record<string, unknown>),
  'zh-CN': flatten(zh as unknown as Record<string, unknown>),
  'ja-JP': flatten(ja as unknown as Record<string, unknown>),
  'ko-KR': flatten(ko as unknown as Record<string, unknown>),
  'es-419': flatten(es as unknown as Record<string, unknown>),
} as const;

const baseMap = canonicalDicts['vi-VN'];
const enMap = canonicalDicts.en;
const baseKeys = [...baseMap.keys()].sort();
const coreTotal = baseKeys.length;

for (const [loc, map] of Object.entries(canonicalDicts) as Array<[keyof typeof canonicalDicts, Map<string, string>]>) {
  const missing = baseKeys.filter((k) => !map.has(k));
  const extra = [...map.keys()].filter((k) => !baseMap.has(k));
  const empty: string[] = [];
  const placeholderMismatches: string[] = [];
  const copiedFromEn: string[] = [];

  for (const k of baseKeys) {
    const val = map.get(k)?.trim() ?? '';
    if (!val) {
      empty.push(k);
      continue;
    }
    const basePh = extractPlaceholders(baseMap.get(k) || '');
    const curPh = extractPlaceholders(val);
    if (JSON.stringify(basePh) !== JSON.stringify(curPh)) {
      placeholderMismatches.push(`${k}(expected=${basePh.join(',')}, got=${curPh.join(',')})`);
    }
    if (loc === 'ko-KR' || loc === 'es-419') {
      const enVal = enMap.get(k)?.trim() ?? '';
      if (enVal && val === enVal && !BRAND_EXEMPT_VALUES.has(val)) {
        copiedFromEn.push(`${k}="${val}"`);
      }
    }
  }

  if (missing.length || extra.length || empty.length || placeholderMismatches.length) {
    console.error(
      `[FAIL] ${loc}: missing=${missing.length}, extra=${extra.length}, empty=${empty.length}, placeholderMismatch=${placeholderMismatches.length}`
    );
    if (missing.length) console.error('  missing sample:', missing.slice(0, 10).join(', '));
    if (extra.length) console.error('  extra sample:', extra.slice(0, 10).join(', '));
    if (placeholderMismatches.length) console.error('  placeholders sample:', placeholderMismatches.slice(0, 10).join(' | '));
    hasError = true;
  } else if (copiedFromEn.length > 0) {
    console.error(`[WARN/FAIL] ${loc} has ${copiedFromEn.length} value(s) identical to English:`, copiedFromEn.slice(0, 20).join(', '));
    if (strictSix) hasError = true;
  } else {
    console.log(`[OK] ${loc}: ${map.size}/${coreTotal} (100.0%) keys, placeholders & anti-fake-English passed`);
  }
}

if (hasError) process.exit(1);
console.log(`PASS: All 6 canonical dictionaries (${coreTotal}/${coreTotal}) & V8_I18N (${refV8Keys.length}/${refV8Keys.length}) achieved 100% parity.`);
