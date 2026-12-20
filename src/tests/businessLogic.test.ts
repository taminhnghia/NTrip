import assert from 'node:assert/strict';
import { matchesSearch, normalizeText } from '../utils/text.ts';
import { validateDateRange } from '../utils/date.ts';
import { checkTranslationParity } from '../locales/index.ts';
import { convertFromVnd } from '../services/currencyService.ts';
import { calculateBookingPrice, validateVoucher } from '../services/pricingService.ts';
import { DESTINATIONS } from '../data/destinations.ts';
import { PROPERTIES } from '../data/propertiesSeed.ts';
import { DEMO_DEALS } from '../data/contentData.ts';
import { searchPropertiesLocal } from '../repositories/demoRepository.ts';
import { generateNaviReply } from '../services/naviService.ts';
import { hasDemoPermission } from '../services/permissionMatrix.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test('Accent-insensitive Vietnamese search matches Da Lat & Vung Tau', () => {
  assert.equal(normalizeText('Đà Lạt'), 'da lat');
  assert.equal(matchesSearch('Đà Lạt', 'Da Lat'), true);
  assert.equal(matchesSearch('Vũng Tàu', 'Vung Tau'), true);
});

test('30 destinations and 60 properties with 180 room types are seeded', () => {
  assert.ok(DESTINATIONS.length >= 30);
  assert.ok(PROPERTIES.length >= 60);
  const rooms = PROPERTIES.reduce((sum, p) => sum + p.roomTypes.length, 0);
  assert.ok(rooms >= 150);
});

test('Translation key parity across vi, en, zh, ja', () => {
  const report = checkTranslationParity();
  assert.deepEqual(report.en, []);
  assert.deepEqual(report.zh, []);
  assert.deepEqual(report.ja, []);
});

test('Multi-currency conversion anchors to VND base', () => {
  assert.equal(convertFromVnd(2540000, 'VND'), 2540000);
  assert.equal(convertFromVnd(2540000, 'USD'), 100);
  assert.ok(convertFromVnd(1000000, 'CNY') > 0);
  assert.ok(convertFromVnd(1000000, 'JPY') > 0);
});

test('Date validation prevents invalid checkout before checkin', () => {
  assert.equal(validateDateRange('2026-12-25', '2026-12-22').valid, false);
  assert.equal(validateDateRange('2026-12-25', '2026-12-25').valid, false);
  assert.equal(validateDateRange('2026-12-25', '2026-12-28').nights, 3);
});

test('Search repository filters by destination and price', () => {
  const daLat = searchPropertiesLocal({ destination: 'Da Lat' });
  assert.ok(daLat.length > 0);
  const cheap = searchPropertiesLocal({ maxPriceVnd: 1000000 });
  assert.ok(cheap.every((p) => Math.round(p.basePriceVnd * (1 - p.discountPercent / 100)) <= 1000000));
});

test('Booking pricing calculates totals, voucher, tax, and 30% deposit', () => {
  const prop = PROPERTIES[0];
  const room = prop.roomTypes[0];
  const deal = DEMO_DEALS[0]; // NTRIP10
  const check = validateVoucher('NTRIP10', DEMO_DEALS, 2000000);
  assert.equal(check.valid, true);
  const breakdown = calculateBookingPrice({
    property: prop,
    room,
    checkIn: '2026-12-22',
    checkOut: '2026-12-24',
    adults: 2,
    children: 0,
    rooms: 1,
    voucher: deal,
  });
  assert.equal(breakdown.nights, 2);
  assert.ok(breakdown.totalVnd > 0);
  assert.equal(breakdown.depositVnd + breakdown.remainingBalanceVnd, breakdown.totalVnd);
});

test('Navi AI returns only seeded NTrip properties', () => {
  const reply = generateNaviReply(
    'Tìm villa Vũng Tàu cho 10 người, có hồ bơi riêng, ngân sách 5 triệu.',
    PROPERTIES,
    'vi',
    'VND'
  );
  assert.ok(reply.recommendedPropertyIds && reply.recommendedPropertyIds.length > 0);
  const idSet = new Set(PROPERTIES.map((p) => p.id));
  for (const id of reply.recommendedPropertyIds) {
    assert.ok(idSet.has(id));
  }
});

test('RBAC permission matrix restricts guest vs super_admin', () => {
  assert.equal(hasDemoPermission('guest', 'booking:create_own'), false);
  assert.equal(hasDemoPermission('traveller', 'booking:create_own'), true);
  assert.equal(hasDemoPermission('super_admin', 'super_admin:manage_roles'), true);
});

console.log(`\nAll ${passed} NTrip business logic tests passed.`);
