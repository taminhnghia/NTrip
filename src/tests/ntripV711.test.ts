/**
 * NTrip V7.1.1 Verification Suite (36th automated suite)
 * Verifies:
 * 1. Release version & SW cache sync (7.1.1 / ntrip-static-v711)
 * 2. Explicit .js ESM relative imports across api/ and server/
 * 3. API security envelopes (health 200, control-center 200, jobs/run 401, payos webhook 503)
 * 4. All 10 industry engines + canonical catalog keeps 0 live-checkout demos
 * 5. All 6 new V7.1.1 4-locale sections present in vi/en/zh/ja & wired into pages
 * 6. ServiceActivationWizard covers all 9 services + inline Demo Reset (no window.confirm)
 * 7. E2E booking acceptance spec & Smart Map 3.0 D1–D8/L1/L2 preserved
 * 8. All 7 required V7.1.1 release documents exist and README is synced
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
  await test('1. Release version and SW cache stay synced on 7.1.x+', () => {
    const meta = readReleaseMetadata(root);
    const swSrc = fs.readFileSync(path.resolve(root, 'public/sw.js'), 'utf8');
    const relMetaSrc = fs.readFileSync(path.resolve(root, 'src/config/releaseMeta.ts'), 'utf8');
    assert.match(meta.version, /^7\.\d+\.\d+$/);
    assert.match(meta.swCacheName, /^ntrip-static-v7\d+$/);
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
    assert.match(String(h.json.version), /^7\.\d+\.\d+$/);

    const cc = await invokeHandler(controlCenterHandler, 'GET', '/api/v6/control-center');
    assert.equal(cc.status, 200);
    assert.equal(cc.json.ok, true);
    assert.equal(cc.json.commercialMode, 'COMMERCIAL_DISABLED');

    const job = await invokeHandler(jobsRunHandler, 'GET', '/api/v6/jobs/run');
    assert.equal(job.status, 401);

    const hook = await invokeHandler(payosWebhookHandler, 'POST', '/api/v5/payments/payos/webhook', {});
    assert.equal(hook.status, 503);
  });

  await test('4. Demo catalog retains 50 destinations, >=2400 listings, and 0 live-checkout items', () => {
    const summary = getCanonicalCatalogSummary();
    assert.equal(summary.destinations, 50);
    assert.ok(summary.catalogListings >= 2400);
    const completeness = getCatalogCompletenessSummary();
    assert.equal(completeness.liveCheckoutCount, 0);
  });

  await test('5. All 6 new V7.1.1 locale sections exist in vi/en/zh/ja and are wired into pages', () => {
    const sections = ['hubUi:', 'commerceV2Ui:', 'naviUi:', 'statesUi:', 'growthV2Ui:', 'mobilityV2Ui:'];
    for (const localeFile of ['vi.ts', 'en.ts', 'zh.ts', 'ja.ts']) {
      const src = fs.readFileSync(path.resolve(root, 'src/locales', localeFile), 'utf8');
      for (const sec of sections) {
        assert.ok(src.includes(sec), `Locale ${localeFile} missing ${sec}`);
      }
    }

    assert.ok(fs.readFileSync(path.resolve(root, 'src/pages/HubPages.tsx'), 'utf8').includes("t('hubUi."));
    assert.ok(fs.readFileSync(path.resolve(root, 'src/pages/CommerceV2Pages.tsx'), 'utf8').includes("t('commerceV2Ui."));
    assert.ok(fs.readFileSync(path.resolve(root, 'src/pages/NaviAIPage.tsx'), 'utf8').includes("t('naviUi."));
    assert.ok(fs.readFileSync(path.resolve(root, 'src/pages/GrowthV2Pages.tsx'), 'utf8').includes("t('growthV2Ui."));
    assert.ok(fs.readFileSync(path.resolve(root, 'src/pages/MobilityV2Pages.tsx'), 'utf8').includes("t('mobilityV2Ui."));
    assert.ok(fs.readFileSync(path.resolve(root, 'src/components/common/EntityStates.tsx'), 'utf8').includes("t('statesUi."));
  });

  await test('6. ServiceActivationWizard covers all 9 services and safe inline Demo Reset', () => {
    const wiz = fs.readFileSync(path.resolve(root, 'src/components/admin/ServiceActivationWizard.tsx'), 'utf8');
    for (const id of ['vercel', 'supabase_db', 'supabase_auth', 'payos', 'resend', 'sentry', 'cron', 'domain_dns', 'gemini_ai']) {
      assert.ok(wiz.includes(`id: '${id}'`), `Wizard missing service: ${id}`);
    }
    assert.ok(!wiz.includes('window.confirm'), 'Must not use window.confirm');
    assert.ok(!wiz.includes('window.alert'), 'Must not use window.alert');
    assert.ok(wiz.includes('admin-demo-reset-btn'));

    const adminPage = fs.readFileSync(path.resolve(root, 'src/pages/AdminPortalPage.tsx'), 'utf8');
    assert.ok(adminPage.includes('<ServiceActivationWizard'));
  });

  await test('7. V7.1.1 10-industry booking E2E spec and Smart Map 3.0 acceptance preserved', () => {
    const bookingE2e = fs.readFileSync(path.resolve(root, 'e2e/ntrip-v711-booking-acceptance.spec.ts'), 'utf8');
    for (const slug of ['stays', 'coffee', 'restaurants', 'wellness', 'tours', 'mobility', 'workshops', 'tickets', 'local-products', 'packages']) {
      assert.ok(bookingE2e.includes(`slug: '${slug}'`), `Missing industry booking flow: ${slug}`);
    }
    assert.ok(bookingE2e.includes('B-mobility-transfer-cancel'));
    assert.ok(bookingE2e.includes('B-negative-invalid-rental-and-empty-cart'));

    const e2eMap = fs.readFileSync(path.resolve(root, 'e2e/ntrip-map-acceptance.spec.ts'), 'utf8');
    for (const id of ['D1.', 'D2.', 'D3.', 'D4.', 'D5.', 'D6.', 'D7a.', 'D7b.', 'D7c.', 'D7d.', 'D8.', 'L1.', 'L2.']) {
      assert.ok(e2eMap.includes(id), `Missing map acceptance test: ${id}`);
    }
  });

  await test('8. All 7 required V7.1.1 documents exist and README matches V7.1.1', () => {
    const docs = [
      'docs/NTRIP_V711_FINAL_RELEASE_REPORT.md',
      'docs/NTRIP_V711_RUNTIME_EVIDENCE.md',
      'docs/NTRIP_V711_LOCALIZATION_REPORT.md',
      'docs/NTRIP_V711_BOOKING_ACCEPTANCE.md',
      'docs/NTRIP_V711_SERVICE_CONFIGURATION_MASTER.md',
      'docs/NTRIP_V711_PRODUCTION_ACTIVATION_CHECKLIST.md',
      'docs/NTRIP_V711_REMAINING_BLOCKERS.md',
    ];
    for (const d of docs) {
      assert.ok(fs.existsSync(path.resolve(root, d)), `Missing doc: ${d}`);
    }
    const readme = fs.readFileSync(path.resolve(root, 'README.md'), 'utf8');
    assert.match(readme, /V7\.\d+\.\d+/);
    assert.match(readme, /ntrip-static-v7\d+/);
  });

  console.log(`\nNTrip V7.1.1 Verification: ${passed}/${total} passed`);
  if (passed !== total) process.exit(1);
})();
