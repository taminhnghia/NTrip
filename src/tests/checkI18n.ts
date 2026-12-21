import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Set<string> {
  const keys = new Set<string>();
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const child of flattenKeys(v as Record<string, unknown>, full)) {
        keys.add(child);
      }
    } else {
      keys.add(full);
    }
  }
  return keys;
}

const base = flattenKeys(vi as unknown as Record<string, unknown>);
const targets: Array<[string, Record<string, unknown>]> = [
  ['en', en as unknown as Record<string, unknown>],
  ['zh', zh as unknown as Record<string, unknown>],
  ['ja', ja as unknown as Record<string, unknown>],
];

let hasErrors = false;
for (const [code, dict] of targets) {
  const set = flattenKeys(dict);
  const missing = [...base].filter((k) => !set.has(k));
  const extra = [...set].filter((k) => !base.has(k));
  if (missing.length > 0 || extra.length > 0) {
    hasErrors = true;
    console.error(`[i18n:${code}] missing=${missing.length}, extra=${extra.length}`);
    if (missing.length) console.error('  Missing:', missing.join(', '));
    if (extra.length) console.error('  Extra:', extra.join(', '));
  } else {
    console.log(`[i18n:${code}] OK (${set.size} keys match vi)`);
  }
}

if (hasErrors) {
  process.exit(1);
}
console.log(`\nI18N PARITY VERIFIED: ${base.size} keys across vi, en, zh, ja.`);
