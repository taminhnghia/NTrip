/**
 * NTrip V7.1.0 Verification Suite (35th automated suite)
 * Verifies:
 * 1. Release version & SW cache sync (7.1.0 / ntrip-static-v710)
 * 2. Explicit .js ESM relative imports across api/ and server/
 * 3. API security envelopes (health 200, control-center 200, jobs/run 401, payos webhook 503)
 * 4. All 10 business industry engines exist and canonical catalog keeps 0 live-checkout demos
 * 5. Four-language localization sections present in vi/en/zh/ja and wired into target pages
 * 6. Smart Map 3.0 baseline + D1–D8/L1/L2 + V7.1.0 10-industry E2E spec intact
 * 7. All 6 V7.1.0 release/runtime/acceptance/blocker/setup docs present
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

  await test('2. All relative imports inside api/ and server/ keep explicit .js ESM extensions', () => {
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

  await test('4. All 10 industry engines exist and catalog exposes zero live-checkout demos', () => {
    const requiredEngines = [
      'flexibleStayEngine.ts',
      'availabilityService.ts',
      'localServicesEngine.ts',
      'tourAvailabilityService.ts',
      'mobilityEngine.ts',
      'vehicleAvailabilityService.ts',
      'ticketTransferService.ts',
      'canonicalCatalogService.ts',
      'comboAndGroupEngine.ts',
      'commerceStateMachine.ts',
      'listingCompletenessEngine.ts',
    ];
    for (const engine of requiredEngines) {
      assert.ok(fs.existsSync(path.resolve(root, 'src/services', engine)), `Missing engine: ${engine}`);
    }

    const summary = getCanonicalCatalogSummary();
    assert.ok(summary.catalogListings >= 2400, `Expected >=2400 catalog listings, got ${summary.catalogListings}`);
    assert.equal(summary.destinations, 50, 'Expected 50 destinations');
    const completeness = getCatalogCompletenessSummary();
    assert.equal(completeness.liveCheckoutCount, 0, 'Demo catalog must never enable live checkout');
  });

  await test('5. Four-locale dictionary sections & V7.1.0 UI wiring verified', () => {
    const sections = [
      'localServicesUi:',
      'todayUi:',
      'passUi:',
      'plannerCat:',
      'plannerUi:',
      'nearMeV2:',
      'homeServices:',
      'localHub:',
      'searchUi:',
    ];
    for (const localeFile of ['vi.ts', 'en.ts', 'zh.ts', 'ja.ts']) {
      const src = fs.readFileSync(path.resolve(root, 'src/locales', localeFile), 'utf8');
      for (const sec of sections) {
        assert.ok(src.includes(sec), `Locale ${localeFile} missing ${sec}`);
      }
    }

    const planner = fs.readFileSync(path.resolve(root, 'src/pages/PlannerPage.tsx'), 'utf8');
    const today = fs.readFileSync(path.resolve(root, 'src/pages/TodayPage.tsx'), 'utf8');
    const pass = fs.readFileSync(path.resolve(root, 'src/pages/PassPage.tsx'), 'utf8');
    const localSvc = fs.readFileSync(path.resolve(root, 'src/pages/LocalServicesPages.tsx'), 'utf8');
    assert.ok(planner.includes("t('plannerUi.tabBudget')"));
    assert.ok(planner.includes('CATEGORY_LABEL_KEYS'));
    assert.ok(today.includes("t('todayUi."));
    assert.ok(pass.includes("t('passUi."));
    assert.ok(localSvc.includes("t('localServicesUi."));
  });

  await test('6. Smart Map 3.0 engine & Playwright E2E acceptance specs preserved', () => {
    const mapCanvas = fs.readFileSync(path.resolve(root, 'src/components/maps/NTripSmartMapCanvas.tsx'), 'utf8');
    for (const token of ['cluster', 'ResizeObserver', 'fullscreen', 'radiusKm', 'onBoundsChange', 'moveend']) {
      assert.ok(mapCanvas.includes(token), `Smart Map missing capability: ${token}`);
    }

    const e2eMap = fs.readFileSync(path.resolve(root, 'e2e/ntrip-map-acceptance.spec.ts'), 'utf8');
    for (const id of ['D1.', 'D2.', 'D3.', 'D4.', 'D5.', 'D6.', 'D7a.', 'D7b.', 'D7c.', 'D7d.', 'D8.', 'L1.', 'L2.']) {
      assert.ok(e2eMap.includes(id), `Missing map acceptance test: ${id}`);
    }

    const e2eV710 = fs.readFileSync(path.resolve(root, 'e2e/ntrip-v710-industries.spec.ts'), 'utf8');
    for (const slug of ['stays', 'coffee', 'restaurants', 'wellness', 'tours', 'mobility', 'workshops', 'tickets', 'local-products', 'packages']) {
      assert.ok(e2eV710.includes(`'${slug}'`), `Missing industry E2E route: ${slug}`);
    }
    for (const loc of ['vi', 'en', 'zh', 'ja']) {
      assert.ok(e2eV710.includes(`code: '${loc}'`), `Missing locale E2E check: ${loc}`);
    }
  });

  await test('7. All 6 required V7.1.0 documents exist and README is synced', () => {
    const docs = [
      'docs/NTRIP_MASTER_SERVICE_SETUP.md',
      'docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md',
      'docs/NTRIP_V710_RELEASE_REPORT.md',
      'docs/NTRIP_V710_RUNTIME_EVIDENCE.md',
      'docs/NTRIP_V710_E2E_ACCEPTANCE_MATRIX.md',
      'docs/NTRIP_V710_REMAINING_BLOCKERS.md',
    ];
    for (const d of docs) {
      assert.ok(fs.existsSync(path.resolve(root, d)), `Missing doc: ${d}`);
    }
    const readme = fs.readFileSync(path.resolve(root, 'README.md'), 'utf8');
    assert.match(readme, /V7\.\d+\.\d+/);
    assert.match(readme, /ntrip-static-v7\d+/);
  });

  console.log(`\nNTrip V7.1.0 Verification: ${passed}/${total} passed`);
  if (passed !== total) process.exit(1);
})();
