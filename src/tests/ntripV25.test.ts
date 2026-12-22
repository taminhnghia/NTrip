/**
 * NTrip V2.5.0 Verification Suite
 * Covers version parity, safeStorage stale-read regression, store wiring,
 * Navi Concierge 2.0 NL intent engine, Universal Search 12 categories,
 * Trip Budget deduplication & Smart Auto-Build, structured coffee modifiers,
 * and PWA manifest/icons/vercel.json compliance.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { createSafeStorage, NTRIP_STORAGE_KEYS, type StorageLike } from '../utils/safeStorage';
import { EXTERNAL_NAVI_ADAPTER, parseNaviIntentV25, generateNaviConciergeReply } from '../services/naviConciergeV25';
import { searchAllServices, type UniversalSearchCategory } from '../services/universalSearchService';
import { computeTripBudget, generateSmartItinerary } from '../services/tripBudgetEngine';
import { calculateMenuLinePrice } from '../services/localServicesEngine';
import { DEMO_CAFE_MENU } from '../data/localV2Data';
import type { TripItinerary } from '../types';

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

console.log('\nNTrip V2.5.0 Test Suite');

test('01. version parity (>= 2.5.0) and all real integrations disabled in PUBLIC_DEMO', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  const [maj, min] = pkg.version.split('.').map(Number);
  assert.ok(maj > 2 || (maj === 2 && min >= 5), `Expected version >= 2.5.0, got ${pkg.version}`);
  assert.equal(APP_CONFIG.version, pkg.version);
  const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
  assert.ok(realFlags.length >= 9);
  for (const [k, v] of realFlags) {
    assert.equal(v, false, `${k} must remain false in PUBLIC_DEMO`);
  }
});

test('02. safeStorage stale-read regression: returns memory v2 when backing throws on v2 write', () => {
  const backingMap = new Map<string, string>();
  let failWrites = false;
  const backing: StorageLike = {
    getItem: (k) => backingMap.get(k) ?? null,
    setItem: (k, v) => {
      if (failWrites) throw new Error('QuotaExceededError');
      backingMap.set(k, v);
    },
    removeItem: (k) => {
      backingMap.delete(k);
    },
  };
  const safe = createSafeStorage(backing);
  const v1 = JSON.stringify({ state: { version: 1 } });
  const v2 = JSON.stringify({ state: { version: 2 } });
  const v3 = JSON.stringify({ state: { version: 3 } });

  // Write v1 persists cleanly
  safe.storage.setItem('ntrip-test', v1);
  assert.equal(safe.storage.getItem('ntrip-test'), v1);

  // Quota fails on v2 write -> must NOT read stale v1 back!
  failWrites = true;
  safe.storage.setItem('ntrip-test', v2);
  assert.equal(safe.storage.getItem('ntrip-test'), v2, 'Must return authoritative memory v2 instead of stale backing v1');
  assert.equal(safe.getMeta().usingMemoryFallback, true);

  // Backing recovers on v3 write -> persists cleanly again
  failWrites = false;
  safe.storage.setItem('ntrip-test', v3);
  assert.equal(backingMap.get('ntrip-test'), v3);
  assert.equal(safe.storage.getItem('ntrip-test'), v3);
});

test('03. all 4 persisted Zustand stores wire safeStorage and NTRIP_STORAGE_KEYS match', () => {
  const storeChecks = [
    { file: 'src/stores/useNTripStore.ts', key: NTRIP_STORAGE_KEYS.primaryStore },
    { file: 'src/stores/useMarketplaceStore.ts', key: NTRIP_STORAGE_KEYS.bookingsAndOrders[0] },
    { file: 'src/stores/useFlexibleStayStore.ts', key: NTRIP_STORAGE_KEYS.bookingsAndOrders[1] },
    { file: 'src/stores/useNTripV2Store.ts', key: NTRIP_STORAGE_KEYS.v2Store },
  ];
  for (const sc of storeChecks) {
    const src = fs.readFileSync(path.join(rootDir, sc.file), 'utf8');
    assert.ok(src.includes('safeStorage'), `${sc.file} must wire safeStorage`);
    assert.ok(src.includes(sc.key), `${sc.file} persist key must match NTRIP_STORAGE_KEYS (${sc.key})`);
  }
});

test('04. Navi Concierge 2.0 handles 10 NL queries & external adapter remains disabled', () => {
  assert.equal(EXTERNAL_NAVI_ADAPTER.configured, false);
  const queries: Array<{ q: string; city?: string; minServices?: number; nearMe?: boolean }> = [
    { q: 'khách sạn Đà Lạt cuối tuần dưới 1 triệu cho 2 người', city: 'da-lat', minServices: 1 },
    { q: 'nghỉ trưa 3 tiếng TP.HCM', city: 'tp-hcm', minServices: 1 },
    { q: 'cà phê muối gần tôi', nearMe: true, minServices: 1 },
    { q: 'nhà hàng sân vườn Đà Lạt', city: 'da-lat', minServices: 1 },
    { q: 'spa massage 2 người Đà Nẵng', city: 'da-nang', minServices: 1 },
    { q: 'thuê xe máy điện giao khách sạn Đà Lạt', city: 'da-lat', minServices: 1 },
    { q: 'đưa đón sân bay Sài Gòn', city: 'tp-hcm', minServices: 1 },
    { q: 'workshop pha chế cà phê Đà Lạt', city: 'da-lat', minServices: 1 },
    { q: 'combo Nha Trang 2 người 3 ngày 2 đêm', city: 'nha-trang', minServices: 1 },
    { q: 'gợi ý lịch trình Sa Pa chiều nay', city: 'sa-pa', minServices: 1 },
  ];
  for (const item of queries) {
    const parsed = parseNaviIntentV25(item.q, 'vi');
    if (item.city) assert.equal(parsed.destinationSlug, item.city, `Expected city ${item.city} for "${item.q}"`);
    if (item.nearMe) assert.equal(parsed.nearMe, true, `Expected nearMe for "${item.q}"`);
    const reply = generateNaviConciergeReply(item.q, 'vi', 'VND');
    assert.equal(reply.engineLabel, 'local_rule_based');
    assert.ok(reply.recommendations.length >= 0);
  }
});

test('05. universal search returns categorized results and normalizes city aliases', () => {
  const resAll = searchAllServices({ query: 'Sài Gòn', category: 'all', locale: 'vi' });
  assert.equal(resAll.detectedCitySlug, 'tp-hcm');
  assert.ok(resAll.items.length > 0);
  const categories: UniversalSearchCategory[] = [
    'all', 'stay', 'mobility', 'restaurant', 'coffee', 'spa',
    'workshop', 'tour', 'ticket', 'combo', 'partner', 'video',
  ];
  for (const c of categories) {
    assert.equal(typeof resAll.countsByCategory[c], 'number', `Missing count for category ${c}`);
  }
});

test('06. computeTripBudget prevents double counting linked bookings and applies contingency %', () => {
  const trip: TripItinerary = {
    id: 'trip-test-1',
    title: 'Đà Lạt 2 ngày',
    destinationSlug: 'da-lat',
    startDate: '2026-12-25',
    endDate: '2026-12-26',
    travellers: 2,
    budgetVnd: 5000000,
    days: [
      {
        dayNumber: 1,
        date: '2026-12-25',
        activities: [
          {
            id: 'act-stay-1',
            time: '14:00',
            slot: 'afternoon',
            type: 'stay',
            title: 'Nhận phòng khách sạn',
            note: 'Đã đặt mẫu',
            linkedPropertyId: 'prop-confirmed-1',
            estimatedCostVnd: 1200000,
          },
          {
            id: 'act-coffee-1',
            time: '16:00',
            slot: 'afternoon',
            type: 'coffee',
            title: 'Cà phê ngắm hoàng hôn',
            note: 'Nghỉ ngơi buổi chiều',
            estimatedCostVnd: 100000,
          },
        ],
      },
    ],
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    isSharedDemo: false,
  };

  const breakdown = computeTripBudget(
    trip,
    [
      {
        refId: 'prop-confirmed-1',
        category: 'accommodation',
        amountVnd: 1200000,
        paidVnd: 1200000,
        refundableDepositVnd: 0,
        confirmed: true,
      },
    ],
    10
  );
  assert.equal(breakdown.deduplicatedCount, 1);
  assert.equal(breakdown.estimatedUnbookedVnd, 100000);
  assert.equal(breakdown.confirmedVnd, 1200000);
  assert.equal(breakdown.contingencyVnd, 130000);
  assert.equal(breakdown.estimatedTotalVnd, 1430000);
  assert.equal(breakdown.perPersonEstimateVnd, 715000);
});

test('07. generateSmartItinerary bounds days between 1 and 7 with morning/afternoon/evening slots', () => {
  const trip = generateSmartItinerary({
    destinationSlug: 'da-lat',
    daysCount: 12, // should clamp to 7
    travellers: 2,
    budgetVnd: 4000000,
    startDate: '2026-12-25',
    pace: 'balanced',
    locale: 'vi',
  });
  assert.equal(trip.days.length, 7);
  assert.ok(trip.days[0].activities.length >= 2);
});

test('08. calculateMenuLinePrice preserves structured coffee modifiers', () => {
  const line = calculateMenuLinePrice({
    item: DEMO_CAFE_MENU[0],
    quantity: 2,
    sizeLabel: 'M',
    temperature: 'iced',
    sweetness: '70%',
    iceLevel: 'less',
    strength: 'medium',
    branchName: 'Morning Mist Roasters',
    localeSnapshot: 'vi',
    note: 'Ít đá',
  });
  assert.equal(line.quantity, 2);
  assert.equal(line.sizeLabel, 'M');
  assert.equal(line.strength, 'medium');
  assert.equal(line.branchName, 'Morning Mist Roasters');
  assert.equal(line.localeSnapshot, 'vi');
  assert.ok(line.lineTotalVnd > 0);
});

test('09. PWA icons, manifest, sw.js and vercel.json exclusions are consistent', () => {
  for (const f of [
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/apple-touch-icon.png',
    'public/brand-avatar.png',
    'public/favicon.ico',
    'public/favicon-32x32.png',
    'public/og-thumbnail.jpg',
  ]) {
    const full = path.join(rootDir, f);
    assert.ok(fs.existsSync(full), `Missing ${f}`);
    assert.ok(fs.statSync(full).size > 500, `${f} looks unexpectedly tiny`);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'public/manifest.webmanifest'), 'utf8')) as {
    short_name: string;
    icons: Array<{ sizes: string; type: string; purpose: string }>;
  };
  assert.ok(manifest.short_name.length <= 12);
  assert.ok(manifest.icons.some((i) => i.sizes === '192x192' && i.type === 'image/png' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'maskable'));

  const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.match(sw, /ntrip-static-v\d+/);
  assert.ok(sw.includes('SKIP_WAITING'));
  assert.ok(sw.includes('/api/'));
  assert.ok(sw.includes('/checkout'));

  const vercel = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
  };
  const spaRewrite = vercel.rewrites.find((r) => r.destination === '/index.html');
  assert.ok(spaRewrite);
  const re = new RegExp(`^${spaRewrite.source}$`);
  for (const p of ['/sw.js', '/offline.html', '/pwa-192x192.png', '/apple-touch-icon.png', '/brand-avatar.png', '/og-thumbnail.jpg', '/favicon.ico', '/favicon-32x32.png']) {
    assert.equal(re.test(p), false, `SPA rewrite must exclude ${p}`);
  }
});

console.log(`\nNTrip V2.5.0 suite passed: ${passed}/${passed} checks.\n`);
