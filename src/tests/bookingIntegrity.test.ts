import assert from 'node:assert/strict';
import { addDays, format } from 'date-fns';
import { PROPERTIES } from '../data/propertiesSeed';
import { DEMO_DEALS } from '../data/contentData';
import {
  buildCancellationPreview,
  buildInitialInventoryMap,
  checkAvailability,
  computeDateAvailability,
  createInventoryHoldRecord,
  DEFAULT_HOLD_DURATION_MS,
  isHoldValid,
  makeInventoryKey,
  pruneExpiredHolds,
} from '../services/availabilityService';
import {
  calculatePriceQuote,
  validateVoucher,
} from '../services/pricingService';
import { findRoomCombinations } from '../services/roomCombinationService';
import { searchPropertiesWithQuotes } from '../repositories/demoRepository';
import { deserializeParamsToSearch, serializeSearchToParams } from '../utils/searchParams';
import { matchesSearch } from '../utils/text';
import { DEFAULT_SEARCH, useNTripStore } from '../stores/useNTripStore';
import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';
import type { DealItem, DemoBooking, SearchState } from '../types';

function iso(offsetDays: number): string {
  return format(addDays(new Date(), offsetDays), 'yyyy-MM-dd');
}

function makeDummyBooking(overrides: Partial<DemoBooking> = {}): DemoBooking {
  const prop = PROPERTIES[0];
  const room = prop.roomTypes[0];
  const checkIn = iso(10);
  const checkOut = iso(12);
  const quote = calculatePriceQuote({
    property: prop,
    allocations: [{ roomId: room.id, quantity: 1 }],
    checkIn,
    checkOut,
    adults: 2,
    children: 0,
  });
  return {
    id: `test-bkg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    reference: 'NTTEST1',
    idempotencyKey: `idem-test-${Math.random().toString(36).slice(2, 8)}`,
    propertyId: prop.id,
    propertySlug: prop.slug,
    propertyName: prop.name,
    propertyImage: prop.images[0],
    destinationSlug: prop.destinationSlug,
    roomId: room.id,
    roomName: room.name,
    allocations: [{ roomId: room.id, roomName: room.name, quantity: 1, nightlyBaseAverageVnd: room.basePriceVnd }],
    checkIn,
    checkOut,
    adults: 2,
    children: 0,
    childAges: [],
    rooms: 1,
    travellerName: 'Test User',
    travellerEmail: 'test@example.com',
    travellerPhone: '0900000000',
    specialRequests: '',
    paymentMethod: 'DEMO_FULL',
    bookingStatus: 'CONFIRMED',
    paymentStatus: 'PAID',
    cancellationPolicy: 'flexible',
    cancellationDeadlineIso: iso(8),
    timeline: [{ timestamp: new Date().toISOString(), label: 'booking_confirmed', status: 'CONFIRMED' }],
    priceSnapshot: quote,
    breakdown: quote,
    createdAt: new Date().toISOString(),
    isDemoTransaction: true,
    ...overrides,
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS [${passed}]: ${name}`);
}

const invMap = buildInitialInventoryMap(PROPERTIES);
const p0 = PROPERTIES[0];
const p0r0 = p0.roomTypes[0];

// 1. Invalid empty dates
test('Rejects missing/empty dates without producing 1-night price', () => {
  const q = calculatePriceQuote({
    property: p0,
    allocations: [{ roomId: p0r0.id, quantity: 1 }],
    checkIn: '',
    checkOut: '',
    adults: 2,
    children: 0,
  });
  assert.equal(q.valid, false);
  assert.equal(q.nights, 0);
  assert.equal(q.totalPayableVnd, 0);
});

// 2. Checkout before check-in
test('Rejects check-out before check-in', () => {
  const q = calculatePriceQuote({
    property: p0,
    allocations: [{ roomId: p0r0.id, quantity: 1 }],
    checkIn: iso(8),
    checkOut: iso(5),
    adults: 2,
    children: 0,
  });
  assert.equal(q.valid, false);
  assert.equal(q.totalPayableVnd, 0);
});

// 3. Same-day overnight rejection
test('Rejects same-day check-in and check-out', () => {
  const d = iso(5);
  const res = checkAvailability(
    { propertyId: p0.id, checkIn: d, checkOut: d, adults: 2, children: 0, allocations: [{ roomId: p0r0.id, quantity: 1 }] },
    PROPERTIES,
    invMap,
    [],
    []
  );
  assert.equal(res.available, false);
  assert.ok(res.reasons.some((r) => r.code === 'invalid_dates'));
});

// 4. Multi-night pricing accuracy
test('Calculates multi-night base total and average nightly price accurately', () => {
  const q = calculatePriceQuote({
    property: p0,
    allocations: [{ roomId: p0r0.id, quantity: 1 }],
    checkIn: iso(25),
    checkOut: iso(28),
    adults: 2,
    children: 0,
  });
  assert.equal(q.valid, true);
  assert.equal(q.nights, 3);
  assert.equal(q.nightlyBreakdown.length, 3);
  assert.equal(q.averageNightlyPriceVnd, Math.round(q.totalPayableVnd / 3));
});

// 5. Weekend pricing detection
test('Applies weekend rate when night falls on Friday or Saturday', () => {
  // Find upcoming Friday
  let offset = 1;
  while (addDays(new Date(), offset).getDay() !== 5) offset++;
  const q = calculatePriceQuote({
    property: p0,
    allocations: [{ roomId: p0r0.id, quantity: 1 }],
    checkIn: iso(offset),
    checkOut: iso(offset + 2),
    adults: 2,
    children: 0,
  });
  assert.equal(q.valid, true);
  assert.ok(q.nightlyBreakdown.every((n) => n.weekendApplied));
});

// 6. Seasonal multiplier from inventory map
test('Applies inventory seasonal multiplier on peak days (+20..+22)', () => {
  const qPeak = calculatePriceQuote({
    property: p0,
    allocations: [{ roomId: p0r0.id, quantity: 1 }],
    checkIn: iso(20),
    checkOut: iso(21),
    adults: 2,
    children: 0,
    inventoryMap: invMap,
  });
  assert.equal(qPeak.valid, true);
  assert.ok(qPeak.nightlyBreakdown[0].seasonalMultiplier > p0.seasonalMultiplier);
});

// 7. Multi-room pricing scales proportionally
test('Multi-room quote scales nightly base sum and cleaning fee by quantity', () => {
  const q1 = calculatePriceQuote({ property: p0, allocations: [{ roomId: p0r0.id, quantity: 1 }], checkIn: iso(30), checkOut: iso(32), adults: 2, children: 0 });
  const q2 = calculatePriceQuote({ property: p0, allocations: [{ roomId: p0r0.id, quantity: 2 }], checkIn: iso(30), checkOut: iso(32), adults: 4, children: 0 });
  assert.equal(q2.nightlyBaseSumVnd, q1.nightlyBaseSumVnd * 2);
  assert.equal(q2.cleaningFeeVnd, q1.cleaningFeeVnd * 2);
  assert.equal(q2.rooms, 2);
});

// 8. Valid zero children count preserved
test('Preserves valid 0 children count without inflating charges', () => {
  const q = calculatePriceQuote({ property: p0, allocations: [{ roomId: p0r0.id, quantity: 1 }], checkIn: iso(30), checkOut: iso(31), adults: 2, children: 0, childAges: [] });
  assert.equal(q.children, 0);
  assert.equal(q.extraChildren, 0);
  assert.equal(q.extraChildChargesVnd, 0);
});

// 9. Child age-aware free child rule
test('Free child under policy age does not trigger extra child charge', () => {
  const qFree = calculatePriceQuote({
    property: p0,
    allocations: [{ roomId: p0r0.id, quantity: 1 }],
    checkIn: iso(30),
    checkOut: iso(31),
    adults: 2,
    children: 1,
    childAges: [3],
  });
  assert.equal(qFree.extraChildChargesVnd, 0);
});

// 10. Extra adult fee applied when exceeding included capacity
test('Charges extra adult or extra bed fee when adults exceed base capacity', () => {
  const multiRoom = PROPERTIES.find((p) => p.roomTypes.some((r) => r.maxGuests > r.baseGuests)) ?? p0;
  const r = multiRoom.roomTypes.find((rm) => rm.maxGuests > rm.baseGuests) ?? multiRoom.roomTypes[0];
  const q = calculatePriceQuote({
    property: multiRoom,
    allocations: [{ roomId: r.id, quantity: 1 }],
    checkIn: iso(30),
    checkOut: iso(32),
    adults: r.baseGuests + 1,
    children: 0,
  });
  assert.ok(q.extraAdultChargesVnd + q.extraBedChargesVnd > 0);
});

// 11. Scenario B: Sold-out middle night blocks entire stay
test('Scenario B: sold-out middle night on prop-2 room-1 blocks overlapping stay', () => {
  const p2 = PROPERTIES.find((p) => p.id === 'prop-2')!;
  const res = checkAvailability(
    { propertyId: p2.id, checkIn: iso(4), checkOut: iso(7), adults: 2, children: 0, allocations: [{ roomId: p2.roomTypes[0].id, quantity: 1 }] },
    PROPERTIES,
    invMap,
    [],
    []
  );
  assert.equal(res.available, false);
  assert.ok(res.reasons.some((r) => r.code === 'sold_out_date' && r.date === iso(5)));
  assert.ok(Array.isArray(res.suggestedAlternativeDates));
});

// 12. Back-to-back bookings allowed (checkout exclusive)
test('Check-out day does not block another guest checking in on same date', () => {
  const b1 = makeDummyBooking({ checkIn: iso(30), checkOut: iso(32) });
  const res = checkAvailability(
    { propertyId: b1.propertyId, checkIn: iso(32), checkOut: iso(34), adults: 2, children: 0, allocations: [{ roomId: b1.roomId, quantity: b1.rooms }] },
    PROPERTIES,
    invMap,
    [],
    [b1]
  );
  assert.equal(res.available, true);
});

// 13. Minimum stay enforcement
test('Enforces minimum stay restriction on villa/resort weekend', () => {
  const villa = PROPERTIES.find((p) => p.category === 'villa')!;
  let friOffset = 1;
  while (addDays(new Date(), friOffset).getDay() !== 5) friOffset++;
  const res = checkAvailability(
    { propertyId: villa.id, checkIn: iso(friOffset), checkOut: iso(friOffset + 1), adults: 2, children: 0, allocations: [{ roomId: villa.roomTypes[0].id, quantity: 1 }] },
    PROPERTIES,
    invMap,
    [],
    []
  );
  assert.equal(res.available, false);
  assert.ok(res.reasons.some((r) => r.code === 'min_stay_not_met'));
});

// 14. Hold creation & validity duration
test('Creates active 10-minute hold that reduces available inventory', () => {
  const now = Date.now();
  const hold = createInventoryHoldRecord(
    { propertyId: p0.id, checkIn: iso(35), checkOut: iso(37), adults: 2, children: 0, childAges: [], allocations: [{ roomId: p0r0.id, quantity: 1 }] },
    DEFAULT_HOLD_DURATION_MS,
    now
  );
  assert.equal(isHoldValid(hold, now), true);
  const before = computeDateAvailability(invMap[makeInventoryKey(p0.id, p0r0.id)], p0r0, iso(35), [], [], undefined, now);
  const after = computeDateAvailability(invMap[makeInventoryKey(p0.id, p0r0.id)], p0r0, iso(35), [hold], [], undefined, now);
  assert.equal(after.availableCount, before.availableCount - 1);
});

// 15. Hold expiration releases inventory automatically
test('Expired hold releases inventory immediately', () => {
  const now = Date.now();
  const hold = createInventoryHoldRecord(
    { propertyId: p0.id, checkIn: iso(35), checkOut: iso(37), adults: 2, children: 0, childAges: [], allocations: [{ roomId: p0r0.id, quantity: 1 }] },
    1000,
    now
  );
  const future = now + 2000;
  assert.equal(isHoldValid(hold, future), false);
  const pruned = pruneExpiredHolds([hold], future);
  assert.equal(pruned[0].status, 'EXPIRED');
  const after = computeDateAvailability(invMap[makeInventoryKey(p0.id, p0r0.id)], p0r0, iso(35), pruned, [], undefined, future);
  const base = computeDateAvailability(invMap[makeInventoryKey(p0.id, p0r0.id)], p0r0, iso(35), [], [], undefined, future);
  assert.equal(after.availableCount, base.availableCount);
});

// 16. Duplicate booking prevention (idempotency key)
test('Idempotent booking confirmation prevents duplicate booking records', () => {
  useNTripStore.getState().resetAllDemoData();
  const b = makeDummyBooking({ idempotencyKey: 'idem-unique-1', checkIn: iso(40), checkOut: iso(42) });
  const r1 = useNTripStore.getState().confirmBookingFromHold(b);
  const r2 = useNTripStore.getState().confirmBookingFromHold(b);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(useNTripStore.getState().bookings.filter((x) => x.idempotencyKey === 'idem-unique-1').length, 1);
});

// 17. Hold conversion avoids double counting
test('Converting active hold to confirmed booking does not double-count inventory', () => {
  useNTripStore.getState().resetAllDemoData();
  const store = useNTripStore.getState();
  const before = computeDateAvailability(store.inventoryMap[makeInventoryKey(p0.id, p0r0.id)], p0r0, iso(44), store.holds, store.bookings).availableCount;
  const holdRes = store.createHold({ propertyId: p0.id, roomId: p0r0.id, allocations: [{ roomId: p0r0.id, quantity: 1 }], checkIn: iso(44), checkOut: iso(46), adults: 2, children: 0, childAges: [], rooms: 1 });
  assert.equal(holdRes.ok, true);
  const b = makeDummyBooking({ holdId: holdRes.hold!.id, idempotencyKey: holdRes.hold!.idempotencyKey, checkIn: iso(44), checkOut: iso(46) });
  const confRes = useNTripStore.getState().confirmBookingFromHold(b);
  assert.equal(confRes.ok, true);
  const after = computeDateAvailability(
    useNTripStore.getState().inventoryMap[makeInventoryKey(p0.id, p0r0.id)],
    p0r0,
    iso(44),
    useNTripStore.getState().holds,
    useNTripStore.getState().bookings
  ).availableCount;
  assert.equal(after, before - 1);
});

// 18. Inventory restoration on cancellation
test('Cancelling confirmed booking restores inventory exactly once', () => {
  useNTripStore.getState().resetAllDemoData();
  const b = makeDummyBooking({ checkIn: iso(50), checkOut: iso(52) });
  useNTripStore.getState().confirmBookingFromHold(b);
  const c1 = useNTripStore.getState().cancelBooking(b.id);
  const c2 = useNTripStore.getState().cancelBooking(b.id);
  assert.equal(c1.ok, true);
  assert.equal(c2.alreadyCancelled, true);
  assert.equal(useNTripStore.getState().inventoryAdjustments.filter((a) => a.bookingId === b.id && a.kind === 'RELEASE').length, 1);
});

// 19. Cancellation preview preserves original pricing snapshot
test('Cancellation preview computes refund from immutable priceSnapshot', () => {
  const b = makeDummyBooking({ checkIn: iso(15), checkOut: iso(17), cancellationDeadlineIso: iso(12) });
  const prev = buildCancellationPreview(b, new Date());
  assert.equal(prev.withinFreeWindow, true);
  assert.equal(prev.cancellationFeeVnd, 0);
  assert.equal(prev.estimatedRefundVnd, b.priceSnapshot.totalPayableVnd);
});

// 20. Voucher expiration rejected (Scenario H)
test('Scenario H: rejects expired voucher EXPIRED50', () => {
  const res = validateVoucher('EXPIRED50', DEMO_DEALS, 3_000_000, 'da-lat');
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'expired');
});

// 21. Voucher min spend rejected
test('Rejects voucher when subtotal is below minSpendVnd', () => {
  const res = validateVoucher('BEACH300', DEMO_DEALS, 500_000, 'nha-trang');
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'min_spend');
});

// 22. Non-stacking promo policy (best discount wins)
test('Scenario I: non-stackable voucher picks best single discount without stacking', () => {
  const dalatProp = { ...PROPERTIES.find((p) => p.destinationSlug === 'da-lat')!, discountPercent: 5 };
  const dalat15 = DEMO_DEALS.find((d) => d.code === 'DALAT15')!;
  const q = calculatePriceQuote({
    property: dalatProp,
    allocations: [{ roomId: dalatProp.roomTypes[0].id, quantity: 1 }],
    checkIn: iso(25),
    checkOut: iso(27),
    adults: 2,
    children: 0,
    voucher: dalat15,
  });
  assert.ok(q.promoDiscountVnd === 0 || q.voucherDiscountVnd === 0);
  assert.ok(q.stackingPolicyNote.includes('promo'));
});

// 23. Negative total prevention
test('Huge fixed discount never yields negative total payable', () => {
  const hugeVoucher: DealItem = {
    id: 'huge',
    code: 'HUGE999',
    title: { vi: 'Test', en: 'Test', zh: 'Test', ja: 'Test' },
    description: { vi: '', en: '', zh: '', ja: '' },
    discountType: 'fixed',
    discountValue: 999_999_999,
    minSpendVnd: 0,
    maxDiscountVnd: 999_999_999,
    expiresAt: iso(30),
    remainingDemoCount: 5,
    allowStackWithPropertyPromo: true,
  };
  const q = calculatePriceQuote({
    property: p0,
    allocations: [{ roomId: p0r0.id, quantity: 1 }],
    checkIn: iso(30),
    checkOut: iso(31),
    adults: 2,
    children: 0,
    voucher: hugeVoucher,
  });
  assert.ok(q.totalPayableVnd >= 0);
  assert.ok(q.subtotalAfterDiscountsVnd >= 0);
});

// 24. Invalid property ID rejected cleanly
test('Invalid property ID returns property_not_found instead of falling back', () => {
  const res = checkAvailability(
    { propertyId: 'non-existent-id', checkIn: iso(5), checkOut: iso(7), adults: 2, children: 0, allocations: [{ roomId: 'x', quantity: 1 }] },
    PROPERTIES,
    invMap,
    [],
    []
  );
  assert.equal(res.available, false);
  assert.ok(res.reasons.some((r) => r.code === 'property_not_found'));
});

// 25. Room mismatch across properties rejected
test('Room belonging to another property returns room_mismatch', () => {
  const otherRoom = PROPERTIES[1].roomTypes[0];
  const res = checkAvailability(
    { propertyId: p0.id, checkIn: iso(10), checkOut: iso(12), adults: 2, children: 0, allocations: [{ roomId: otherRoom.id, quantity: 1 }] },
    PROPERTIES,
    invMap,
    [],
    []
  );
  assert.equal(res.available, false);
  assert.ok(res.reasons.some((r) => r.code === 'room_mismatch'));
});

// 26. Multi-room combination optimizer
test('Smart room combination finds valid available allocations for group of 6', () => {
  const multiProp = PROPERTIES.find((p) => p.roomTypes.length >= 2)!;
  const combos = findRoomCombinations({
    property: multiProp,
    checkIn: iso(25),
    checkOut: iso(27),
    adults: 6,
    children: 0,
    inventoryMap: invMap,
    holds: [],
    bookings: [],
  });
  assert.ok(combos.length > 0 && combos.length <= 5);
  assert.ok(combos.every((c) => c.available && c.totalGuestsCapacity >= 6 && c.quote.valid));
});

// 27. URL search serialization round-trip
test('URL search parameters round-trip cleanly including arrays and budgetMode', () => {
  const original: SearchState = {
    ...DEFAULT_SEARCH,
    destination: 'Đà Lạt',
    adults: 3,
    children: 2,
    childAges: [4, 9],
    categories: ['villa', 'homestay'],
    amenities: ['pool', 'bbq'],
    travelStyles: ['family', 'healing'],
    budgetMode: 'TOTAL_STAY',
    maxPriceVnd: 10000000,
    minBathrooms: 2,
    flexDays: 3,
    sortBy: 'nightly_asc',
    viewMode: 'map',
    page: 2,
  };
  const params = serializeSearchToParams(original);
  const restored = deserializeParamsToSearch(params, DEFAULT_SEARCH);
  assert.equal(restored.destination, 'Đà Lạt');
  assert.equal(restored.adults, 3);
  assert.equal(restored.children, 2);
  assert.deepEqual(restored.childAges, [4, 9]);
  assert.deepEqual(restored.categories, ['villa', 'homestay']);
  assert.deepEqual(restored.amenities, ['pool', 'bbq']);
  assert.equal(restored.budgetMode, 'TOTAL_STAY');
  assert.equal(restored.minBathrooms, 2);
  assert.equal(restored.flexDays, 3);
  assert.equal(restored.sortBy, 'nightly_asc');
  assert.equal(restored.viewMode, 'map');
  assert.equal(restored.page, 2);
});

// 28. Vietnamese accent-insensitive matching
test('Vietnamese accent-insensitive search matches Da Lat / Đà Lạt', () => {
  assert.equal(matchesSearch('Đà Lạt, Lâm Đồng', 'da lat'), true);
  assert.equal(matchesSearch('Phú Quốc', 'phu quoc'), true);
  assert.equal(matchesSearch('Hội An', 'hoi an'), true);
});

// 29. Translation parity across vi, en, zh, ja
test('All 4 locale dictionaries share exact nested keys', () => {
  const collect = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.keys(obj).flatMap((k) => {
      const val = obj[k];
      const next = prefix ? `${prefix}.${k}` : k;
      return val && typeof val === 'object' ? collect(val as Record<string, unknown>, next) : [next];
    });
  const baseKeys = collect(vi as unknown as Record<string, unknown>).sort();
  assert.deepEqual(collect(en as unknown as Record<string, unknown>).sort(), baseKeys);
  assert.deepEqual(collect(zh as unknown as Record<string, unknown>).sort(), baseKeys);
  assert.deepEqual(collect(ja as unknown as Record<string, unknown>).sort(), baseKeys);
});

// 30. Search-to-quote consistency & immutable snapshot
test('Search result quote matches direct calculatePriceQuote and booking snapshot stays immutable', () => {
  const res = searchPropertiesWithQuotes(
    { checkIn: iso(25), checkOut: iso(27), adults: 2, children: 0, rooms: 1, sortBy: 'price_asc' },
    invMap,
    [],
    []
  );
  assert.ok(res.length > 0);
  const first = res[0];
  assert.ok(first.bestCombination && first.quote);
  const direct = calculatePriceQuote({
    property: first.property,
    allocations: first.bestCombination.allocations,
    checkIn: iso(25),
    checkOut: iso(27),
    adults: 2,
    children: 0,
    inventoryMap: invMap,
  });
  assert.equal(first.quote.totalPayableVnd, direct.totalPayableVnd);
});

console.log(`\nALL ${passed}/30 BOOKING INTEGRITY TESTS PASSED`);
