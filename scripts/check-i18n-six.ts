/**
 * NTRIP V8.0 UNIFIED — Strict Six-Language Integrity & Anti-Fake-Fallback Gate
 * 1. Verifies V8_I18N has 100% parity across all 6 locales (vi-VN, en, zh-CN, ja-JP, ko-KR, es-419).
 * 2. Verifies ko-KR & es-419 overlays contain ZERO lazily copied English values
 *    (allowing only intentional brand names/identifiers like "NAVI", "Business Local OS", "NTRIP V8.0 Unified").
 * 3. Reports exact remaining core dictionary counts (supports --strict-six to fail until 100% translated).
 */
import { vi } from '../src/locales/vi';
import { en } from '../src/locales/en';
import { UNIFIED_LOCALES_6, V8_I18N } from '../src/core/v8/i18nV8';
import { CORE_OVERLAY_KO_ES } from '../src/core/v8/coreSixLocaleOverlay';

const BRAND_EXEMPT_VALUES = new Set(['NAVI', 'Business Local OS', 'NTRIP V8.0 Unified', 'Reels']);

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

const enFlat = flatten(en as unknown as Record<string, unknown>);
const viFlat = flatten(vi as unknown as Record<string, unknown>);
const coreTotal = viFlat.size;

for (const loc of ['ko-KR', 'es-419'] as const) {
  const overlay = CORE_OVERLAY_KO_ES[loc];
  const keys = Object.keys(overlay);
  const copiedFromEn: string[] = [];
  for (const k of keys) {
    const val = overlay[k]?.trim() || '';
    if (!val) {
      console.error(`[FAIL] Empty overlay key ${loc}.${k}`);
      hasError = true;
      continue;
    }
    const enVal = enFlat.get(k)?.trim();
    if (enVal && val === enVal && !BRAND_EXEMPT_VALUES.has(val)) {
      copiedFromEn.push(`${k}="${val}"`);
    }
  }
  if (copiedFromEn.length > 0) {
    console.error(`[FAIL] ${loc} has ${copiedFromEn.length} value(s) identical to English:`, copiedFromEn.join(', '));
    hasError = true;
  } else {
    console.log(`[OK] ${loc}: ${keys.length}/${coreTotal} authentic translated keys (0 fake English copies, ${coreTotal - keys.length} remaining)`);
  }
  if (strictSix && keys.length < coreTotal) {
    console.error(`[STRICT-SIX FAIL] ${loc} missing ${coreTotal - keys.length} core translations.`);
    hasError = true;
  }
}

if (hasError) process.exit(1);
console.log(`PASS: V8.0 6-locale parity (${refV8Keys.length}/${refV8Keys.length}) & anti-fake-English check passed.`);
