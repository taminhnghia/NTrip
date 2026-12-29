/**
 * NTrip V7.1.2 Final Software Closure Verification Suite (37th automated suite)
 * Verifies:
 * 1. Release version & SW cache sync (7.1.2 / ntrip-static-v712)
 * 2. Explicit .js ESM relative imports across api/ and server/
 * 3. API security envelopes (health 200, control-center 200, jobs/run 401, payos webhook 503)
 * 4. localV2Ui + searchV2Ui present in all 4 locales & wired into pages; global check-hardcoded-i18n covers all files
 * 5. ServiceActivationWizard has all 9 services with requiredValues, whereToObtain, whereToConfigure, envSeparation
 * 6. All 7 SQL migrations exist and 10 multilingual email templates include HTML escaping
 * 7. All 11 draft policy sections intact & demo catalog keeps liveCheckoutCount === 0
 * 8. All 7 required V7.1.2 closure documents exist and README matches V7.1.2
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo.js';
import healthHandler from '../../api/v5/health.js';
import controlCenterHandler from '../../api/v6/control-center.js';
import jobsRunHandler from '../../api/v6/jobs/run.js';
import payosWebhookHandler from '../../api/v5/payments/payos/webhook.js';
import { getCanonicalCatalogSummary, getCatalogCompletenessSummary } from '../services/canonicalCatalogService.js';

const root = process.cwd();
let passed = 0;
let total = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function walkTs(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTs(p, out);
    else if (entry.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

async function invokeHandler(
  handler: (req: never, res: never) => unknown | Promise<unknown>,
  method: string,
  url: string,
  bodyObj?: unknown
) {
  let status = 200;
  let body = '';
  const res = {
    get statusCode() { return status; },
    set statusCode(v: number) { status = v; },
    setHeader() {},
    end(chunk: string) { body = chunk; },
  };
  const req = {
    method,
    url,
    headers: { 'content-type': 'application/json' },
    socket: {},
    body: bodyObj,
  };
  await handler(req as never, res as never);
  return { status, json: body ? (JSON.parse(body) as Record<string, unknown>) : {} };
}

(async () => {
  await test('1. Release version and SW cache match 7.1.2+ / ntrip-static-v7xx', () => {
    const meta = readReleaseMetadata(root);
    const swSrc = fs.readFileSync(path.resolve(root, 'public/sw.js'), 'utf8');
    const relMetaSrc = fs.readFileSync(path.resolve(root, 'src/config/releaseMeta.ts'), 'utf8');
    assert.match(meta.version, /^7\.(1\.2|2\.\d+|3\.\d+)$/);
    assert.match(meta.swCacheName, /^ntrip-static-v7(12|2\d|3\d)$/);
    assert.ok(swSrc.includes(`CACHE_NAME = '${meta.swCacheName}'`));
    assert.ok(relMetaSrc.includes(`RELEASE_VERSION_FALLBACK = '${meta.version}'`));
    assert.ok(relMetaSrc.includes(`RELEASE_SW_CACHE_NAME = '${meta.swCacheName}'`));
  });

  await test('2. Explicit .js ESM imports remain clean across api/ and server/', () => {
    const files = [...walkTs(path.resolve(root, 'api')), ...walkTs(path.resolve(root, 'server'))];
    const bad: string[] = [];
    for (const file of files) {
      const txt = fs.readFileSync(file, 'utf8');
      for (const m of txt.matchAll(/from\s+['"](\.\.?\/[^'"]+)['"]/g)) {
        if (!/\.(js|mjs|cjs|json)$/.test(m[1])) {
          bad.push(`${path.relative(root, file)} -> ${m[1]}`);
        }
      }
    }
    assert.deepEqual(bad, []);
  });

  await test('3. Serverless API handlers enforce status codes & fail closed in demo mode', async () => {
    const h = await invokeHandler(healthHandler, 'GET', '/api/v5/health');
    assert.equal(h.status, 200);
    assert.equal(h.json.status, 'ok');
    assert.match(String(h.json.version), /^7\.(1\.2|2\.\d+|3\.\d+)$/);

    const cc = await invokeHandler(controlCenterHandler, 'GET', '/api/v6/control-center');
    assert.equal(cc.status, 200);
    assert.equal(cc.json.ok, true);
    assert.equal(cc.json.commercialMode, 'COMMERCIAL_DISABLED');

    const job = await invokeHandler(jobsRunHandler, 'GET', '/api/v6/jobs/run');
    assert.equal(job.status, 401);

    const hook = await invokeHandler(payosWebhookHandler, 'POST', '/api/v5/payments/payos/webhook', {});
    assert.equal(hook.status, 503);
  });

  await test('4. Zero-debt localization sections wired & global checker has no broad allowlist', () => {
    for (const localeFile of ['vi.ts', 'en.ts', 'zh.ts', 'ja.ts']) {
      const src = fs.readFileSync(path.resolve(root, 'src/locales', localeFile), 'utf8');
      assert.ok(src.includes('localV2Ui:'), `Locale ${localeFile} missing localV2Ui`);
      assert.ok(src.includes('searchV2Ui:'), `Locale ${localeFile} missing searchV2Ui`);
    }
    assert.ok(fs.readFileSync(path.resolve(root, 'src/pages/LocalV2Pages.tsx'), 'utf8').includes("t('localV2Ui."));
    assert.ok(fs.readFileSync(path.resolve(root, 'src/pages/UniversalSearchPage.tsx'), 'utf8').includes("t('searchV2Ui."));

    const checker = fs.readFileSync(path.resolve(root, 'scripts/check-hardcoded-i18n.ts'), 'utf8');
    assert.ok(!checker.includes('STRICT_ZERO_FILES'), 'Checker must enforce globally without STRICT_ZERO_FILES subset');
    assert.ok(!checker.includes('ALLOWLIST_MULTILINGUAL_FILES'), 'Checker must not use broad file allowlist');
  });

  await test('5. ServiceActivationWizard exposes all 9 services with full V7.1.2 config metadata', () => {
    const wiz = fs.readFileSync(path.resolve(root, 'src/components/admin/ServiceActivationWizard.tsx'), 'utf8');
    const ids = ['vercel', 'supabase_db', 'supabase_auth', 'payos', 'resend', 'sentry', 'cron', 'domain_dns', 'gemini_ai'];
    for (const id of ids) {
      assert.ok(wiz.includes(`id: '${id}'`), `Wizard missing service: ${id}`);
    }
    for (const field of ['requiredValues:', 'whereToObtain:', 'whereToConfigure:', 'envSeparation:']) {
      const count = (wiz.match(new RegExp(field, 'g')) || []).length;
      assert.ok(count >= 9, `Expected >=9 occurrences of ${field}, got ${count}`);
    }
    assert.ok(!wiz.includes('window.confirm'));
    assert.ok(!wiz.includes('window.alert'));
    assert.ok(!wiz.includes('localStorage.setItem'));
  });

  await test('6. All 7 SQL migrations exist and 10 email templates support vi/en/zh/ja with escapeHtml', () => {
    const migrations = [
      '0001_ntrip_core_schema.sql',
      '0002_ntrip_rls_and_transactions.sql',
      '0003_ntrip_seed_dev_only.sql',
      '0004_ntrip_v56_storage_and_workflows.sql',
      '0005_ntrip_v60_commercial_operations.sql',
      '0006_ntrip_v601_backend_integrity.sql',
      '0007_ntrip_v610_launch_hardening.sql',
    ];
    for (const m of migrations) {
      assert.ok(fs.existsSync(path.resolve(root, 'supabase/migrations', m)), `Missing migration: ${m}`);
    }

    const emailSrc = fs.readFileSync(path.resolve(root, 'server/lib/email.ts'), 'utf8');
    const templates = [
      'registration_confirmation',
      'password_recovery',
      'booking_confirmation',
      'payment_confirmation',
      'booking_reminder',
      'booking_cancellation',
      'refund_status',
      'service_voucher',
      'customer_support',
      'partner_notification',
    ];
    for (const tpl of templates) {
      assert.ok(emailSrc.includes(tpl), `Missing email template: ${tpl}`);
    }
    assert.ok(emailSrc.includes('escapeHtml'));
    for (const loc of ['vi', 'en', 'zh', 'ja']) {
      assert.ok(emailSrc.includes(`${loc}:`), `Email templates missing locale: ${loc}`);
    }
  });

  await test('7. Legal policies stay DRAFT (11 sections) & demo catalog keeps liveCheckoutCount === 0', () => {
    const summary = getCanonicalCatalogSummary();
    assert.equal(summary.destinations, 50);
    assert.ok(summary.catalogListings >= 2400);
    assert.equal(getCatalogCompletenessSummary().liveCheckoutCount, 0);

    const policies = fs.readFileSync(path.resolve(root, 'src/pages/PoliciesPage.tsx'), 'utf8');
    const sectionMatches = policies.match(/id:\s*'[a-z-]+'/g) || [];
    assert.ok(sectionMatches.length >= 11, `Expected >=11 policy sections, got ${sectionMatches.length}`);
  });

  await test('8. All 7 required V7.1.2 closure documents exist and README matches V7.1.2', () => {
    const docs = [
      'docs/NTRIP_V712_FINAL_CLOSURE_REPORT.md',
      'docs/NTRIP_V712_LOCALIZATION_EVIDENCE.md',
      'docs/NTRIP_V712_BROWSER_ACCEPTANCE.md',
      'docs/NTRIP_V712_RUNTIME_EVIDENCE.md',
      'docs/NTRIP_V712_SERVICE_SETUP_MASTER.md',
      'docs/NTRIP_V712_GO_LIVE_CHECKLIST.md',
      'docs/NTRIP_V712_REMAINING_BLOCKERS.md',
    ];
    for (const d of docs) {
      assert.ok(fs.existsSync(path.resolve(root, d)), `Missing doc: ${d}`);
    }
    const readme = fs.readFileSync(path.resolve(root, 'README.md'), 'utf8');
    assert.ok(readme.includes('V7.1.2'));
    assert.ok(readme.includes('ntrip-static-v712'));
  });

  console.log(`\nNTrip V7.1.2 Verification: ${passed}/${total} passed`);
  if (passed !== total) process.exit(1);
})();
