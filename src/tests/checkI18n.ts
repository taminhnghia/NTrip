import fs from 'node:fs';
import path from 'node:path';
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

function scanSourceLiteralKeys(dir: string, out: Map<string, string[]> = new Map()): Map<string, string[]> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'locales' || entry.name === 'tests') continue;
      scanSourceLiteralKeys(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      const content = fs.readFileSync(full, 'utf8');
      const re = /\bt\(\s*['"]([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)['"]/g;
      let match: RegExpExecArray | null;
      while ((match = re.exec(content))) {
        const key = match[1];
        const files = out.get(key) ?? [];
        if (!files.includes(full)) files.push(full);
        out.set(key, files);
      }
    }
  }
  return out;
}

const usedKeys = scanSourceLiteralKeys(path.resolve(process.cwd(), 'src'));
const missingUsed = [...usedKeys.entries()].filter(([k]) => !baseKeys.has(k));
if (missingUsed.length > 0) {
  hasErrors = true;
  console.error(`[i18n:usage] FAILED missing=${missingUsed.length} literal t('...') key(s) used in src/`);
  for (const [k, files] of missingUsed) {
    console.error(`  - ${k} (${files.map((f) => path.relative(process.cwd(), f)).join(', ')})`);
  }
} else {
  console.log(`[i18n:usage] OK (${usedKeys.size} static t('...') keys verified in all locales)`);
}

if (hasErrors) {
  process.exit(1);
}
console.log(`\nI18N PARITY VERIFIED: ${baseEntries.size} keys across vi, en, zh, ja.`);
