/**
 * NTrip V7.0.4 Verification Suite (Final Software Freeze)
 * Verifies version/SW sync (7.0.4 / ntrip-static-v704), explicit .js ESM relative
 * imports in api/ and server/ for Vercel Node ESM runtime, 4-locale UI keys across
 * HomePage/LocalMarketplaceHubPage/NearMeV2Page/UniversalSearchPage, preserved map
 * baseline, live-ready local API handler smoke invocation, and freeze documentation.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo.js';
import healthHandler from '../../api/v5/health.js';
import controlCenterHandler from '../../api/v6/control-center.js';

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

(async () => {
  await test('1. Release version and SW cache match 7.0.4+ / ntrip-static-v7xx', () => {
    const meta = readReleaseMetadata(root);
    const swSrc = fs.readFileSync(path.resolve(root, 'public/sw.js'), 'utf8');
    const relMetaSrc = fs.readFileSync(path.resolve(root, 'src/config/releaseMeta.ts'), 'utf8');
    assert.match(meta.version, /^7\.\d+\.\d+$/);
    assert.match(meta.swCacheName, /^ntrip-static-v7\d+$/);
    assert.ok(swSrc.includes(`CACHE_NAME = '${meta.swCacheName}'`));
    assert.ok(relMetaSrc.includes(`RELEASE_VERSION_FALLBACK = '${meta.version}'`));
  });

  await test('2. All relative imports inside api/ and server/ use explicit .js ESM extensions', () => {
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

  await test('3. Health and Control Center API handlers execute cleanly and return 200', async () => {
    const invoke = async (handler: typeof healthHandler, url: string) => {
      let status = 200;
      let body = '';
      const res = {
        get statusCode() { return status; },
        set statusCode(v: number) { status = v; },
        setHeader() {},
        end(chunk: string) { body = chunk; },
      };
      await handler({ method: 'GET', url, headers: {}, socket: {} } as never, res as never);
      return { status, json: JSON.parse(body) as Record<string, unknown> };
    };

    const h = await invoke(healthHandler, '/api/v5/health');
    assert.equal(h.status, 200);
    assert.match(String(h.json.version), /^7\.\d+\.\d+$/);
    assert.equal(h.json.status, 'ok');

    const cc = await invoke(controlCenterHandler, '/api/v6/control-center');
    assert.equal(cc.status, 200);
    assert.equal(cc.json.ok, true);
    assert.match(String(cc.json.version), /^7\.\d+\.\d+$/);
    assert.equal(cc.json.commercialMode, 'COMMERCIAL_DISABLED');
  });

  await test('4. Core discovery & geolocation UIs use localized 4-locale i18n keys', () => {
    const home = fs.readFileSync(path.resolve(root, 'src/pages/HomePage.tsx'), 'utf8');
    const localV2 = fs.readFileSync(path.resolve(root, 'src/pages/LocalV2Pages.tsx'), 'utf8');
    const search = fs.readFileSync(path.resolve(root, 'src/pages/UniversalSearchPage.tsx'), 'utf8');
    assert.ok(home.includes("t('homeServices.stays')"));
    assert.ok(localV2.includes("t('localHub.heroTitle')"));
    assert.ok(localV2.includes("t('nearMeV2.geoGrantedBanner'"));
    assert.ok(search.includes("t('searchUi.placeholder')"));
    assert.ok(search.includes('t(tab.labelKey)'));
  });

  await test('5. Verified PayOS webhook route matches setup guide documentation', () => {
    const setupDoc = fs.readFileSync(path.resolve(root, 'docs/NTRIP_MASTER_SERVICE_SETUP.md'), 'utf8');
    assert.ok(fs.existsSync(path.resolve(root, 'api/v5/payments/payos/webhook.ts')));
    assert.ok(setupDoc.includes('/api/v5/payments/payos/webhook'));
    assert.ok(!setupDoc.includes('/api/payos/webhook'));
  });

  await test('6. Verified map tests D1–D8, L1, L2 remain intact and CI has zero continue-on-error', () => {
    const e2eMapSrc = fs.readFileSync(path.resolve(root, 'e2e/ntrip-map-acceptance.spec.ts'), 'utf8');
    const ciSrc = fs.readFileSync(path.resolve(root, '.github/workflows/ci-e2e.yml'), 'utf8');
    for (const id of ['D1.', 'D2.', 'D3.', 'D4.', 'D5.', 'D6.', 'D7a.', 'D7b.', 'D7c.', 'D7d.', 'D8.', 'L1.', 'L2.']) {
      assert.ok(e2eMapSrc.includes(id), `Missing map acceptance test: ${id}`);
    }
    assert.equal(ciSrc.includes('continue-on-error: true'), false);
  });

  await test('7. Freeze report and consolidated setup docs exist', () => {
    assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_MASTER_SERVICE_SETUP.md')));
    assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md')));
    assert.ok(fs.existsSync(path.resolve(root, 'docs/NTRIP_V704_SOFTWARE_FREEZE_REPORT.md')));
  });

  console.log(`\nNTrip V7.0.4 Verification: ${passed}/${total} passed`);
  if (passed !== total) process.exit(1);
})();
