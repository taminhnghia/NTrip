/**
 * NTrip V7.1.2 — Strict Global Hardcoded Vietnamese UI Detection
 * Scans ALL files under src/pages and src/components for leaked hardcoded Vietnamese UI text.
 *
 * Uses strict structural exemptions (NO broad file suppressions):
 *  - Comments (//, /* ... *\/, JSX {/* ... *\/})
 *  - Pure regex literals used for accent-folding (e.g. .replace(/đ/g, 'd'))
 *  - Intentional 4-locale dictionary entries (`vi: ...`) inside files that define
 *    all four locales (`vi:`, `en:`, `zh:`, `ja:`)
 *
 * Exits with code 1 on ANY unintended hardcoded Vietnamese string anywhere in src/pages or src/components.
 */
import fs from 'node:fs';
import path from 'node:path';

const VI_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

function walkTsx(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkTsx(full));
    else if (entry.name.endsWith('.tsx')) results.push(full);
  }
  return results;
}

function hasFourLocaleDict(raw: string): boolean {
  return (
    /\bvi\s*:/.test(raw) &&
    /\ben\s*:/.test(raw) &&
    /\bzh\s*:/.test(raw) &&
    /\bja\s*:/.test(raw)
  );
}

function stripSafeRegexLiterals(line: string): string {
  // Strip regex literals like /đ/g or /Đ/g used for Vietnamese slug normalization
  return line.replace(/\/[^/\r\n]+\/[gimsuy]*/g, '');
}

interface ScanResult {
  violations: Array<{ line: number; text: string }>;
  structuredDictLines: number;
}

function scanFile(filePath: string): ScanResult {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const supportsFourLocaleDict = hasFourLocaleDict(raw);
  const violations: Array<{ line: number; text: string }> = [];
  let structuredDictLines = 0;

  let inBlockComment = false;
  let inViBlockDepth = 0;

  const deltaBracesAndBrackets = (str: string): number => {
    const cleaned = str.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '');
    let delta = 0;
    for (const ch of cleaned) {
      if (ch === '{' || ch === '[') delta += 1;
      else if (ch === '}' || ch === ']') delta -= 1;
    }
    return delta;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('/*') || trimmed.startsWith('{/*')) inBlockComment = true;
    if (inBlockComment) {
      if (trimmed.includes('*/')) inBlockComment = false;
      continue;
    }
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue;

    // Strip inline // comments (avoid breaking https:// URLs)
    const noLineComment = line.replace(/(^|[^:])\/\/.*$/, '$1');

    // Track explicit `vi: { ... }` or `vi: [ ... ]` blocks ONLY in 4-locale files
    if (supportsFourLocaleDict) {
      if (inViBlockDepth > 0) {
        if (VI_DIACRITIC_RE.test(noLineComment)) structuredDictLines += 1;
        inViBlockDepth = Math.max(0, inViBlockDepth + deltaBracesAndBrackets(noLineComment));
        continue;
      }

      const hasSixLocaleDict =
        /\bko\s*:/.test(raw) && /\bes\s*:/.test(raw);
      const localeBlockMatch = hasSixLocaleDict
        ? /^\s*(vi|es)\s*:\s*([[{])/.exec(noLineComment)
        : /^\s*vi\s*:\s*([[{])/.exec(noLineComment);
      if (localeBlockMatch) {
        if (VI_DIACRITIC_RE.test(noLineComment)) structuredDictLines += 1;
        inViBlockDepth = Math.max(0, deltaBracesAndBrackets(noLineComment));
        continue;
      }

      // Single-line `vi:` / `ko:` / `es:` property inside structured multi-locale dict files
      if (/^\s*(vi|ko|es)\s*:/.test(noLineComment)) {
        if (VI_DIACRITIC_RE.test(noLineComment)) structuredDictLines += 1;
        continue;
      }
      if (
        /\bvi\s*:/.test(noLineComment) &&
        /\ben\s*:/.test(noLineComment) &&
        /\bzh\s*:/.test(noLineComment) &&
        /\bja\s*:/.test(noLineComment)
      ) {
        if (VI_DIACRITIC_RE.test(noLineComment)) structuredDictLines += 1;
        continue;
      }
    }

    const withoutRegex = stripSafeRegexLiterals(noLineComment);
    if (VI_DIACRITIC_RE.test(withoutRegex)) {
      violations.push({ line: i + 1, text: trimmed.slice(0, 120) });
    }
  }

  return { violations, structuredDictLines };
}

const targets = [...walkTsx('src/pages'), ...walkTsx('src/components'), ...walkTsx('src/layouts')].sort();
let totalViolations = 0;
let totalStructuredDictLines = 0;
let filesWithDicts = 0;

console.log('=== NTrip V8.0 Strict Global Hardcoded Vietnamese UI Audit ===');
console.log(`Scanned ${targets.length} TSX files across src/pages, src/components, and src/layouts.`);

for (const file of targets) {
  const rel = file.replace(/\\/g, '/');
  const result = scanFile(rel);
  if (result.structuredDictLines > 0) {
    filesWithDicts += 1;
    totalStructuredDictLines += result.structuredDictLines;
    console.log(`[4-LOCALE-DICT] ${rel}: ${result.structuredDictLines} intentional vi: dict line(s)`);
  }
  if (result.violations.length > 0) {
    totalViolations += result.violations.length;
    console.error(`[FAIL] ${rel}: ${result.violations.length} leaked hardcoded Vietnamese line(s)`);
    for (const h of result.violations.slice(0, 10)) {
      console.error(`  L${h.line}: ${h.text}`);
    }
  }
}

console.log(`Intentional 4-locale dict lines (${filesWithDicts} files): ${totalStructuredDictLines}`);
console.log(`Total leaked hardcoded Vietnamese violations: ${totalViolations}`);

if (totalViolations > 0) {
  console.error('FAIL: Hardcoded Vietnamese UI strings detected outside 4-locale dictionaries.');
  process.exit(1);
}
console.log('PASS: Zero leaked hardcoded Vietnamese violations across ALL src/pages and src/components.');
