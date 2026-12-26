/**
 * NTrip V7.1.1 — Automated Hardcoded Vietnamese UI Detection
 * Scans src/pages and src/components for non-comment Vietnamese diacritic characters.
 * Fails (exit 1) if any STRICT localized core file contains leaked hardcoded Vietnamese.
 */
import fs from 'node:fs';
import path from 'node:path';

const VI_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

const STRICT_ZERO_FILES = [
  'src/pages/HubPages.tsx',
  'src/pages/CommerceV2Pages.tsx',
  'src/pages/GrowthV2Pages.tsx',
  'src/pages/MobilityV2Pages.tsx',
  'src/components/common/EntityStates.tsx',
  'src/components/property/DiscoverAroundHotel.tsx',
];

const ALLOWLIST_MULTILINGUAL_FILES = new Set([
  'src/pages/NaviAIPage.tsx', // Contains intentional 4-locale QUICK_ACTIONS_BY_LOCALE dictionary
  'src/pages/CatalogItemDetailPage.tsx', // Contains intentional 4-locale COPY dictionary
]);

function walkTsx(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkTsx(full));
    else if (entry.name.endsWith('.tsx')) results.push(full);
  }
  return results;
}

function countHardcodedViLines(filePath: string): Array<{ line: number; text: string }> {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const hits: Array<{ line: number; text: string }> = [];
  let inBlockComment = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('/*')) inBlockComment = true;
    if (inBlockComment) {
      if (trimmed.includes('*/')) inBlockComment = false;
      continue;
    }
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue;
    // Skip explicit vi: '...' entries inside 4-locale dictionaries
    if (/^\s*vi\s*:/.test(lines[i])) continue;
    if (VI_DIACRITIC_RE.test(lines[i])) {
      hits.push({ line: i + 1, text: trimmed.slice(0, 120) });
    }
  }
  return hits;
}

const targets = [...walkTsx('src/pages'), ...walkTsx('src/components')].sort();
let strictFailures = 0;
let totalOtherHits = 0;

console.log('=== NTrip V7.1.1 Hardcoded Vietnamese UI Audit ===');
for (const file of targets) {
  const rel = file.replace(/\\/g, '/');
  const hits = countHardcodedViLines(rel);
  if (hits.length === 0) continue;

  if (STRICT_ZERO_FILES.includes(rel)) {
    strictFailures += hits.length;
    console.error(`[FAIL-STRICT] ${rel}: ${hits.length} hardcoded line(s)`);
    for (const h of hits.slice(0, 5)) console.error(`  L${h.line}: ${h.text}`);
  } else if (ALLOWLIST_MULTILINGUAL_FILES.has(rel)) {
    console.log(`[ALLOWLIST-I18N-DICT] ${rel}: ${hits.length} line(s) (embedded 4-locale dict)`);
  } else {
    totalOtherHits += hits.length;
    console.log(`[REPORT] ${rel}: ${hits.length} line(s)`);
  }
}

console.log(`Strict core violations: ${strictFailures}`);
console.log(`Other reported lines (data/secondary/fallbacks): ${totalOtherHits}`);

if (strictFailures > 0) {
  console.error('Hardcoded Vietnamese detected in strict V7.1.1 localized core files.');
  process.exit(1);
}
console.log('PASS: Zero hardcoded Vietnamese violations in strict V7.1.1 core files.');
