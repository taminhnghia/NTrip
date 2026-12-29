/**
 * NTRIP V8.0 UNIFIED — Honest Six-Language Coverage Report Generator
 * Reports exact factual counts across all 6 canonical dictionaries:
 *  1. V8.0 Unified & Business Local OS (vi-VN, en, zh-CN, ja-JP, ko-KR, es-419)
 *  2. Core App 4-Workspace Canonical Dictionaries (vi, en, zh, ja, ko, es)
 */
import { vi } from '../src/locales/vi';
import { en } from '../src/locales/en';
import { zh } from '../src/locales/zh';
import { ja } from '../src/locales/ja';
import { ko } from '../src/locales/ko';
import { es } from '../src/locales/es';
import { UNIFIED_LOCALES_6, V8_I18N } from '../src/core/v8/i18nV8';

function countLeaves(obj: Record<string, unknown>): number {
  let total = 0;
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      total += countLeaves(val as Record<string, unknown>);
    } else {
      total += 1;
    }
  }
  return total;
}

const coreTotal = countLeaves(vi as unknown as Record<string, unknown>);
const coreCounts = {
  'vi-VN': coreTotal,
  en: countLeaves(en as unknown as Record<string, unknown>),
  'zh-CN': countLeaves(zh as unknown as Record<string, unknown>),
  'ja-JP': countLeaves(ja as unknown as Record<string, unknown>),
  'ko-KR': countLeaves(ko as unknown as Record<string, unknown>),
  'es-419': countLeaves(es as unknown as Record<string, unknown>),
};

const v8RefCount = Object.keys(V8_I18N['vi-VN']).length;
const v8Counts = Object.fromEntries(
  UNIFIED_LOCALES_6.map((loc) => [loc.code, Object.keys(V8_I18N[loc.code]).length])
);

console.log('=== NTRIP V8.0 Six-Language Honest Coverage Report ===');
console.log(`\n[A] V8.0 Unified & Business Local OS (ref=${v8RefCount} keys):`);
for (const loc of UNIFIED_LOCALES_6) {
  const n = v8Counts[loc.code];
  const pct = ((n / v8RefCount) * 100).toFixed(1);
  console.log(`  - ${loc.code.padEnd(6)}: ${n}/${v8RefCount} (${pct}%) missing=${v8RefCount - n}`);
}

console.log(`\n[B] Core 4-Workspace Canonical Dictionary (ref=${coreTotal} keys):`);
for (const loc of UNIFIED_LOCALES_6) {
  const n = coreCounts[loc.code];
  const pct = ((n / coreTotal) * 100).toFixed(1);
  const missing = coreTotal - n;
  console.log(`  - ${loc.code.padEnd(6)}: ${n}/${coreTotal} (${pct}%) missing=${missing}`);
}
