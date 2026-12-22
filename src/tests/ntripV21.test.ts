/**
 * NTrip V2.1.0 Verification Suite
 * Covers env validation, version parity, Vercel config, unsafe fallback removal,
 * safeStorage corruption/fallback isolation, Global Search V2.1 aliases & 10 NL queries,
 * workshop pricing integrity, and diagnostics sanitization.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS, resolveAppMode } from '../config/appConfig';
import { parseGlobalSearchIntent, resolveCityAlias } from '../services/globalSearchV2';
import { createSafeStorage, type StorageLike } from '../utils/safeStorage';
import {
  classifyRuntimeError,
  clearDiagnosticEvents,
  getDiagnosticEvents,
  getDiagnosticSnapshot,
  recordDiagnosticError,
} from '../services/diagnosticsService';
import { DEMO_WORKSHOPS } from '../data/localV2Data';

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

const rootDir = path.resolve(process.cwd());

console.log('\nNTrip V2.1.0 Test Suite');

test('01. default app mode is PUBLIC_DEMO and invalid env falls back safely', () => {
  assert.equal(resolveAppMode(undefined).mode, 'PUBLIC_DEMO');
  assert.equal(resolveAppMode('').mode, 'PUBLIC_DEMO');
  const invalid = resolveAppMode('SUPER_FAKE_MODE');
  assert.equal(invalid.mode, 'PUBLIC_DEMO');
  assert.ok(invalid.warning && invalid.warning.includes('SUPER_FAKE_MODE'));
  assert.equal(resolveAppMode('staging').mode, 'STAGING');
  assert.equal(resolveAppMode('DEMO').mode, 'DEMO');
  assert.equal(resolveAppMode('PRODUCTION').mode, 'PRODUCTION');
});

test('02. all real transactional capability flags are false in PUBLIC_DEMO', () => {
  const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
  assert.equal(realFlags.length, 9);
  for (const [key, value] of realFlags) {
    assert.equal(value, false, `Expected ${key} to be false in PUBLIC_DEMO`);
  }
  assert.equal(CAPABILITY_FLAGS.ENABLE_DEMO_BOOKING, true);
  assert.equal(CAPABILITY_FLAGS.ENABLE_DEMO_PAYMENT, true);
});

test('03. single version source matches package.json (>= 2.1.0)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  const [major, minor] = pkg.version.split('.').map(Number);
  assert.ok(major > 2 || (major === 2 && minor >= 1), `Expected version >= 2.1.0, got ${pkg.version}`);
  assert.equal(APP_CONFIG.version, pkg.version);
});

test('04. stale v1.3.0 and V2.0 welcome strings removed from locales and stores', () => {
  for (const loc of ['vi', 'en', 'zh', 'ja']) {
    const content = fs.readFileSync(path.join(rootDir, 'src/locales', `${loc}.ts`), 'utf8');
    assert.equal(content.includes('1.3.0'), false, `Found stale 1.3.0 in ${loc}.ts`);
  }
  const store1 = fs.readFileSync(path.join(rootDir, 'src/stores/useNTripStore.ts'), 'utf8');
  assert.equal(store1.includes('v1.3.0'), false, 'Found stale v1.3.0 in useNTripStore.ts');
  const store2 = fs.readFileSync(path.join(rootDir, 'src/stores/useNTripV2Store.ts'), 'utf8');
  assert.equal(store2.includes('NTrip V2.0 (Demo)'), false, 'Found stale V2.0 label in useNTripV2Store.ts');
});

test('05. vercel.json excludes static/API assets from SPA fallback and robots.txt disallows crawling', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  const spaRewrite = vercel.rewrites.find((r) => r.destination === '/index.html');
  assert.ok(spaRewrite, 'Missing SPA rewrite to /index.html');
  const re = new RegExp(`^${spaRewrite.source}$`);
  for (const excludedPath of ['/api/health', '/assets/index-abc.js', '/build-meta.json', '/manifest.webmanifest', '/icon.svg', '/robots.txt', '/favicon.ico']) {
    assert.equal(re.test(excludedPath), false, `SPA rewrite must NOT capture ${excludedPath}`);
  }
  for (const spaPath of ['/vi', '/vi/stays', '/vi/coffee/morning-mist-roasters-da-lat-demo/menu', '/vi/directory']) {
    assert.equal(re.test(spaPath), true, `SPA rewrite MUST capture ${spaPath}`);
  }
  const robots = fs.readFileSync(path.join(rootDir, 'public/robots.txt'), 'utf8');
  assert.ok(robots.includes('Disallow: /'), 'robots.txt must disallow indexing in PUBLIC_DEMO');
});

test('06. unsafe DEMO_VENUES[0] fallbacks removed from LocalV2Pages.tsx', () => {
  const src = fs.readFileSync(path.join(rootDir, 'src/pages/LocalV2Pages.tsx'), 'utf8');
  assert.equal(src.includes('?? DEMO_VENUES[0]'), false, 'Unsafe DEMO_VENUES[0] fallback still present');
  assert.ok(src.includes('EntityNotFound'), 'LocalV2Pages should render EntityNotFound for invalid slugs');
});

test('07. safeStorage isolates corrupted JSON key without wiping unrelated keys', () => {
  const map = new Map<string, string>([
    ['good-key', JSON.stringify({ ok: true })],
    ['bad-key', '{corrupted json'],
  ]);
  const backing: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
  const safe = createSafeStorage(backing);
  assert.equal(safe.storage.getItem('bad-key'), null);
  assert.equal(map.has('bad-key'), false, 'Corrupt key should be removed cleanly');
  assert.equal(map.has('good-key'), true, 'Unrelated valid key must stay intact');
  assert.equal(safe.storage.getItem('good-key'), JSON.stringify({ ok: true }));
  assert.ok(safe.getMeta().isolatedCorruptKeys.includes('bad-key'));
});

test('08. safeStorage falls back to in-memory Map when quota throws', () => {
  const quotaBacking: StorageLike = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {},
  };
  const safe = createSafeStorage(quotaBacking);
  safe.storage.setItem('k1', JSON.stringify({ saved: 1 }));
  assert.equal(safe.getMeta().usingMemoryFallback, true);
  assert.equal(safe.storage.getItem('k1'), JSON.stringify({ saved: 1 }));
});

test('09. city alias resolver handles Saigon/TP.HCM and Dalat/Da Lat variants', () => {
  assert.equal(resolveCityAlias('Sài Gòn'), 'tp-hcm');
  assert.equal(resolveCityAlias('TP.HCM'), 'tp-hcm');
  assert.equal(resolveCityAlias('HCM'), 'tp-hcm');
  assert.equal(resolveCityAlias('Đà Lạt'), 'da-lat');
  assert.equal(resolveCityAlias('Dalat'), 'da-lat');
  assert.equal(resolveCityAlias('Da Lat'), 'da-lat');
});

test('10. global search intent parser handles 10 realistic Vietnamese NL queries', () => {
  const cases = [
    { q: 'khách sạn Đà Lạt dưới 1 triệu 2 người', cat: 'stay', city: 'da-lat', budget: 1000000, guests: 2 },
    { q: 'nghỉ trưa khách sạn 3 tiếng TP.HCM', cat: 'hourly', city: 'tp-hcm', hours: 3 },
    { q: 'cà phê muối gần tôi', cat: 'coffee', nearMe: true },
    { q: 'nhà hàng sân vườn Đà Lạt xác nhận ngay', cat: 'restaurant', city: 'da-lat', garden: true, instant: true },
    { q: 'spa massage 2 người Đà Nẵng', cat: 'spa', city: 'da-nang', guests: 2 },
    { q: 'thuê xe máy điện Dalat', cat: 'vehicle', city: 'da-lat' },
    { q: 'đưa đón sân bay Sài Gòn', cat: 'transfer', city: 'tp-hcm' },
    { q: 'workshop gốm HCM', cat: 'workshop', city: 'tp-hcm' },
    { q: 'combo Nha Trang 2 người', cat: 'combo', city: 'nha-trang', guests: 2 },
    { q: 'homestay view núi Sa Pa', cat: 'stay', city: 'sa-pa' },
  ];
  for (const c of cases) {
    const res = parseGlobalSearchIntent(c.q);
    assert.equal(res.detectedCategory, c.cat, `Category mismatch for "${c.q}"`);
    if (c.city) assert.equal(res.detectedCitySlug, c.city, `City mismatch for "${c.q}"`);
    if (c.budget) assert.equal(res.maxBudgetVnd, c.budget, `Budget mismatch for "${c.q}"`);
    if (c.guests) assert.equal(res.guests, c.guests, `Guests mismatch for "${c.q}"`);
    if (c.hours) assert.equal(res.durationHours, c.hours, `Hours mismatch for "${c.q}"`);
    if (c.nearMe) assert.equal(res.nearMe, true, `nearMe mismatch for "${c.q}"`);
    if (c.garden) assert.equal(res.requiresGarden, true, `garden mismatch for "${c.q}"`);
    if (c.instant) assert.equal(res.instantConfirmOnly, true, `instant mismatch for "${c.q}"`);
  }
});

test('11. workshop pricing integrity: coffee-brewing-dalat-demo x 2 = 640,000 VND', () => {
  const ws = DEMO_WORKSHOPS.find((w) => w.slug === 'coffee-brewing-dalat-demo');
  assert.ok(ws, 'Missing coffee-brewing-dalat-demo workshop');
  assert.equal(ws.pricePerPersonVnd, 320000);
  assert.equal(ws.pricePerPersonVnd * 2, 640000);
});

test('12. diagnostics categorizes chunk errors and redacts tokens/emails', () => {
  clearDiagnosticEvents();
  assert.equal(classifyRuntimeError(new Error('Failed to fetch dynamically imported module')), 'CHUNK_LOAD_ERROR');
  assert.equal(classifyRuntimeError(new Error('QuotaExceededError localStorage')), 'STORAGE_ERROR');
  recordDiagnosticError({
    category: 'ROUTE_ERROR',
    code: 'TEST_REDACT',
    message: 'Failed Bearer secret123 user@example.com?token=abc',
    route: '/vi/stays?secret=123',
  });
  const events = getDiagnosticEvents();
  assert.equal(events.length, 1);
  assert.equal(events[0].message.includes('secret123'), false);
  assert.equal(events[0].message.includes('user@example.com'), false);
  assert.equal(events[0].route, '/vi/stays');
  const snap = getDiagnosticSnapshot();
  assert.equal(snap.version, APP_CONFIG.version);
  assert.equal(snap.realIntegrationsEnabled.length, 0);
  clearDiagnosticEvents();
});

console.log(`\nNTrip V2.1.0 suite passed: ${passed}/${passed} checks.\n`);
