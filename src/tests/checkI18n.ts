import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';

function flattenEntries(obj: Record<string, unknown>, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [ck, cv] of flattenEntries(v as Record<string, unknown>, full)) {
        entries.set(ck, cv);
      }
    } else {
      entries.set(full, typeof v === 'string' ? v : String(v ?? ''));
    }
  }
  return entries;
}

function extractPlaceholders(text: string): string[] {
  const matches = text.match(/\{[a-zA-Z0-9_]+\}/g) ?? [];
  return [...new Set(matches)].sort();
}

const baseEntries = flattenEntries(vi as unknown as Record<string, unknown>);
const baseKeys = new Set(baseEntries.keys());
const targets: Array<[string, Record<string, unknown>]> = [
  ['vi', vi as unknown as Record<string, unknown>],
  ['en', en as unknown as Record<string, unknown>],
  ['zh', zh as unknown as Record<string, unknown>],
  ['ja', ja as unknown as Record<string, unknown>],
];

let hasErrors = false;

for (const [code, dict] of targets) {
  const entries = flattenEntries(dict);
  const keys = new Set(entries.keys());
  const missing = [...baseKeys].filter((k) => !keys.has(k));
  const extra = [...keys].filter((k) => !baseKeys.has(k));
  const emptyValues = [...entries.entries()]
    .filter(([, val]) => val.trim().length === 0)
    .map(([k]) => k);
  const placeholderMismatches: string[] = [];

  for (const [k, baseVal] of baseEntries.entries()) {
    const targetVal = entries.get(k);
    if (targetVal === undefined) continue;
    const basePh = extractPlaceholders(baseVal);
    const targetPh = extractPlaceholders(targetVal);
    if (basePh.join(',') !== targetPh.join(',')) {
      placeholderMismatches.push(`${k} (vi=[${basePh.join(',')}] vs ${code}=[${targetPh.join(',')}])`);
    }
  }

  if (missing.length || extra.length || emptyValues.length || placeholderMismatches.length) {
    hasErrors = true;
    console.error(
      `[i18n:${code}] FAILED missing=${missing.length} extra=${extra.length} empty=${emptyValues.length} placeholders=${placeholderMismatches.length}`
    );
    if (missing.length) console.error('  Missing:', missing.join(', '));
    if (extra.length) console.error('  Extra:', extra.join(', '));
    if (emptyValues.length) console.error('  Empty:', emptyValues.join(', '));
    if (placeholderMismatches.length) console.error('  Placeholder mismatch:', placeholderMismatches.join('; '));
  } else {
    console.log(`[i18n:${code}] OK (${entries.size} keys, 0 empty, placeholder parity verified)`);
  }
}

if (hasErrors) {
  process.exit(1);
}
console.log(`\nI18N PARITY VERIFIED: ${baseEntries.size} keys across vi, en, zh, ja.`);
