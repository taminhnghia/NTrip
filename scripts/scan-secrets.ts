/**
 * NTrip V5.5 — Automated Secret Scanner
 * Scans source, API, server, and SQL migration files for accidental hardcoded credentials.
 */

import fs from 'node:fs';
import path from 'node:path';

export interface SecretFinding {
  file: string;
  line: number;
  rule: string;
}

const SECRET_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: 'google_api_key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { rule: 'openai_or_stripe_secret', regex: /\bsk-(?:live|test|proj)?[0-9A-Za-z_-]{20,}\b/ },
  { rule: 'github_pat', regex: /\bgh[pousr]_[0-9A-Za-z]{30,}\b/ },
  { rule: 'private_key_block', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { rule: 'aws_access_key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
];

const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', '.aistudio', 'playwright-report', 'test-results']);

export function scanDirectoryForSecrets(rootDir: string, subdirs = ['src', 'api', 'server', 'supabase']): SecretFinding[] {
  const findings: SecretFinding[] = [];

  function walk(dir: string) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(ts|tsx|js|jsx|sql|json|yml|yaml|env)$/i.test(entry.name)) {
        const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          for (const pat of SECRET_PATTERNS) {
            if (pat.regex.test(line)) {
              findings.push({
                file: path.relative(rootDir, full),
                line: idx + 1,
                rule: pat.rule,
              });
            }
          }
        });
      }
    }
  }

  for (const sub of subdirs) {
    walk(path.join(rootDir, sub));
  }
  return findings;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const findings = scanDirectoryForSecrets(process.cwd());
  if (findings.length > 0) {
    console.error('SECRET SCAN FAILED:', findings);
    process.exit(1);
  }
  console.log('SECRET SCAN OK: 0 hardcoded credentials detected in src/, api/, server/, supabase/.');
}
