import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PROPERTIES } from '@/data/propertiesSeed';
import {
  buildRatePlansForRoom,
  buildStayFlashDeals,
  EXPERIENCE_COLLECTIONS,
  generateRoomUnits,
  PROPERTY_TYPES_MASTER,
  STAY_ADDONS,
} from '@/data/stayMasterData';
import {
  buildAllActiveBlocks,
  calculateFlexibleStayQuote,
  checkStayExtension,
  findContinuouslyAvailableUnits,
  getEffectiveBlockEndMs,
  isRoomUnitContinuouslyFree,
  localToUtcMs,
  parseStayNaturalQuery,
  straightLineDistanceKm,
  validateFlexibleHoldForConfirm,
} from '@/services/flexibleStayEngine';
import { calculatePriceQuote } from '@/services/pricingService';
import { useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { vi } from '@/locales/vi';
import { en } from '@/locales/en';
import { zh } from '@/locales/zh';
import { ja } from '@/locales/ja';
import type { AvailabilityBlock, DemoBooking, RoomUnit } from '@/types';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

console.log('\nNTrip V1.3.1 — Flexible Stay Integrity & Engine Tests\n');

const prop1 = PROPERTIES[0];
const room1 = prop1.roomTypes[0];
const unitA: RoomUnit = {
  id: 'u-test-a',
  propertyId: prop1.id,
  roomTypeId: room1.id,
  unitCode: '101',
  floor: 1,
  status: 'Available',
  turnaroundMinutes: 30,
};
const unitB: RoomUnit = {
  id: 'u-test-b',
  propertyId: prop1.id,
  roomTypeId: room1.id,
  unitCode: '102',
  floor: 1,
  status: 'Available',
  turnaroundMinutes: 30,
};
const DATE = '2026-12-25';
const NEXT = '2026-12-26';

test('01. Turnaround buffer: 09:00-12:00 + 30m rejects 12:15 and allows 12:30', () => {
  const blocks: AvailabilityBlock[] = [{
    id: 'b1',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unitA.id,
    startUtcMs: localToUtcMs(DATE, '09:00'),
    endUtcMs: localToUtcMs(DATE, '12:00'),
    turnaroundMinutes: 30,
    kind: 'booking',
    refId: 'REF-1',
  }];
  assert.equal(
    isRoomUnitContinuouslyFree(unitA, localToUtcMs(DATE, '12:15'), localToUtcMs(DATE, '14:15'), blocks),
    false
  );
  assert.equal(
    isRoomUnitContinuouslyFree(unitA, localToUtcMs(DATE, '12:30'), localToUtcMs(DATE, '14:30'), blocks),
    true
  );
});

test('02. Explicit cleaning block is NOT double-counted', () => {
  const blkWithExplicit: AvailabilityBlock = {
    id: 'b-exp',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unitA.id,
    startUtcMs: localToUtcMs(DATE, '09:00'),
    endUtcMs: localToUtcMs(DATE, '12:00'),
    turnaroundMinutes: 30,
    hasExplicitCleaningBlock: true,
    kind: 'booking',
    refId: 'REF-EXP',
  };
  const cleanBlk: AvailabilityBlock = {
    id: 'b-clean',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unitA.id,
    startUtcMs: localToUtcMs(DATE, '12:00'),
    endUtcMs: localToUtcMs(DATE, '12:30'),
    turnaroundMinutes: 0,
    kind: 'cleaning',
  };
  assert.equal(getEffectiveBlockEndMs(blkWithExplicit), localToUtcMs(DATE, '12:00'));
  assert.equal(getEffectiveBlockEndMs(cleanBlk), localToUtcMs(DATE, '12:30'));
  // Free exactly at 12:30 — NOT pushed to 13:00!
  assert.equal(
    isRoomUnitContinuouslyFree(unitA, localToUtcMs(DATE, '12:30'), localToUtcMs(DATE, '14:30'), [blkWithExplicit, cleanBlk]),
    true
  );
});

test('03. Overnight 22:00-08:00 blocks 07:00-09:00 next day on same unit', () => {
  const overnightBlk: AvailabilityBlock[] = [{
    id: 'b-on',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unitA.id,
    startUtcMs: localToUtcMs(DATE, '22:00'),
    endUtcMs: localToUtcMs(NEXT, '08:00'),
    turnaroundMinutes: 30,
    kind: 'booking',
    refId: 'REF-ON',
  }];
  assert.equal(
    isRoomUnitContinuouslyFree(unitA, localToUtcMs(NEXT, '07:00'), localToUtcMs(NEXT, '09:00'), overnightBlk),
    false
  );
  assert.equal(
    isRoomUnitContinuouslyFree(unitA, localToUtcMs(NEXT, '08:30'), localToUtcMs(NEXT, '10:30'), overnightBlk),
    true
  );
});

test('04. No stitching: unitA free morning + unitB free afternoon cannot satisfy continuous stay', () => {
  const blocks: AvailabilityBlock[] = [
    {
      id: 'ba-pm',
      propertyId: prop1.id,
      roomTypeId: room1.id,
      roomUnitId: unitA.id,
      startUtcMs: localToUtcMs(DATE, '12:00'),
      endUtcMs: localToUtcMs(DATE, '18:00'),
      turnaroundMinutes: 30,
      kind: 'booking',
    },
    {
      id: 'bb-am',
      propertyId: prop1.id,
      roomTypeId: room1.id,
      roomUnitId: unitB.id,
      startUtcMs: localToUtcMs(DATE, '08:00'),
      endUtcMs: localToUtcMs(DATE, '12:00'),
      turnaroundMinutes: 30,
      kind: 'booking',
    },
  ];
  const res = findContinuouslyAvailableUnits({
    propertyId: prop1.id,
    roomTypeId: room1.id,
    startUtcMs: localToUtcMs(DATE, '09:00'),
    endUtcMs: localToUtcMs(DATE, '15:00'),
    requestedCount: 1,
    units: [unitA, unitB],
    allBlocks: blocks,
  });
  assert.equal(res.available, false);
  assert.equal(res.assignedUnitIds.length, 0);
});

test('05. Legacy nightly booking blocks overlapping hourly slots conservatively', () => {
  const quoteFixture = calculatePriceQuote({
    property: prop1,
    allocations: [{ roomId: room1.id, quantity: 1, roomName: room1.name }],
    checkIn: DATE,
    checkOut: NEXT,
    adults: 2,
    children: 0,
    childAges: [],
    inventoryMap: {},
  });
  const legacy: DemoBooking = {
    id: 'leg-1',
    reference: 'NTR-LEG1',
    idempotencyKey: 'idem-leg-1',
    propertyId: prop1.id,
    propertySlug: prop1.slug,
    propertyName: prop1.name,
    propertyImage: prop1.images[0],
    destinationSlug: prop1.destinationSlug,
    roomId: room1.id,
    roomName: room1.name,
    allocations: [{ roomId: room1.id, quantity: 1, roomName: room1.name, nightlyBaseAverageVnd: 600000 }],
    checkIn: DATE,
    checkOut: NEXT,
    adults: 2,
    children: 0,
    childAges: [],
    rooms: 1,
    travellerName: 'Test Guest',
    travellerEmail: 'guest@example.com',
    travellerPhone: '0901234567',
    specialRequests: '',
    paymentMethod: 'DEMO_FULL',
    paymentStatus: 'PAID',
    bookingStatus: 'CONFIRMED',
    cancellationPolicy: 'flexible',
    cancellationDeadlineIso: new Date(localToUtcMs(DATE, '00:00')).toISOString(),
    timeline: [],
    priceSnapshot: quoteFixture,
    breakdown: quoteFixture,
    createdAt: new Date(localToUtcMs(DATE, '08:00')).toISOString(),
    isDemoTransaction: true,
  };
  const active = buildAllActiveBlocks({
    baseBlocks: [],
    flexBookings: [],
    flexHolds: [],
    legacyBookings: [legacy],
    units: [unitA],
  });
  assert.equal(
    isRoomUnitContinuouslyFree(unitA, localToUtcMs(DATE, '15:00'), localToUtcMs(DATE, '18:00'), active),
    false
  );
});

test('06. Smart 6h package suggestion shown ONLY when hour 6 + turnaround is free', () => {
  const freeQuote = calculateFlexibleStayQuote({
    property: prop1,
    roomTypeId: room1.id,
    mode: 'hourly',
    startUtcMs: localToUtcMs(DATE, '13:00'),
    endUtcMs: localToUtcMs(DATE, '18:00'), // 5h = 350k vs 6h = 320k
    rooms: 1,
    adults: 2,
    children: 0,
    units: [unitA],
    allBlocks: [],
  });
  assert.ok(freeQuote.smartSuggestion, 'Expected smartSuggestion when 6h window is free');
  assert.equal(freeQuote.smartSuggestion?.addedHours, 1);
  assert.ok((freeQuote.smartSuggestion?.savingsVnd ?? 0) > 0);

  // Now block hour 6 (18:00-19:30)
  const blockedHour6: AvailabilityBlock[] = [{
    id: 'blk-h6',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unitA.id,
    startUtcMs: localToUtcMs(DATE, '18:30'),
    endUtcMs: localToUtcMs(DATE, '20:30'),
    turnaroundMinutes: 30,
    kind: 'booking',
  }];
  const blockedQuote = calculateFlexibleStayQuote({
    property: prop1,
    roomTypeId: room1.id,
    mode: 'hourly',
    startUtcMs: localToUtcMs(DATE, '13:00'),
    endUtcMs: localToUtcMs(DATE, '18:00'),
    rooms: 1,
    adults: 2,
    children: 0,
    units: [unitA],
    allBlocks: blockedHour6,
  });
  assert.equal(blockedQuote.smartSuggestion, undefined, 'Must hide smartSuggestion when hour 6 is blocked');
});

test('07. Hold strictly bound: 14:00-16:00 cannot confirm 15:00-17:00', () => {
  const nowMs = localToUtcMs(DATE, '10:00');
  const plans = buildRatePlansForRoom(prop1, room1.id);
  const hourly = plans.find((p) => p.code === 'HOURLY_STD')!;
  const res = validateFlexibleHoldForConfirm({
    hold: {
      id: 'h-1',
      idempotencyKey: 'idem-1',
      checkoutIdentity: 'sess-1',
      propertyId: prop1.id,
      roomTypeId: room1.id,
      roomUnitIds: [unitA.id],
      ratePlanId: hourly.id,
      bookingMode: 'hourly',
      startUtcIso: new Date(localToUtcMs(DATE, '14:00')).toISOString(),
      endUtcIso: new Date(localToUtcMs(DATE, '16:00')).toISOString(),
      startLocalIso: `${DATE}T14:00`,
      endLocalIso: `${DATE}T16:00`,
      turnaroundMinutes: 30,
      adults: 2,
      children: 0,
      childAges: [],
      rooms: 1,
      expectedTotalVnd: 207900,
      quoteExpiresAt: new Date(nowMs + 900000).toISOString(),
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + 600000).toISOString(),
      status: 'ACTIVE',
    },
    expectedPropertyId: prop1.id,
    expectedStartUtcIso: new Date(localToUtcMs(DATE, '15:00')).toISOString(),
    expectedEndUtcIso: new Date(localToUtcMs(DATE, '17:00')).toISOString(),
    expectedRatePlanId: hourly.id,
    expectedAdults: 2,
    expectedChildren: 0,
    expectedRooms: 1,
    expectedCheckoutIdentity: 'sess-1',
    recalculatedTotalVnd: 207900,
    nowMs,
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'hold_mismatch');
});

test('08. Store lifecycle: expired hold, idempotency replay, payment failure release, single add-on cancel, review gating', () => {
  const store = useFlexibleStayStore.getState();
  store.resetFlexibleStay();
  const baseMs = localToUtcMs(DATE, '10:00');
  const startMs = localToUtcMs('2026-12-28', '14:00');
  const endMs = localToUtcMs('2026-12-28', '17:00');

  // Expired hold rejected
  const hExp = useFlexibleStayStore.getState().createFlexibleHold({
    propertyId: prop1.id,
    roomTypeId: room1.id,
    mode: 'hourly',
    startUtcMs: startMs,
    endUtcMs: endMs,
    adults: 2,
    children: 0,
    rooms: 1,
    checkoutIdentity: 'u1',
    nowMs: baseMs,
    holdDurationMs: 1000,
  });
  assert.equal(hExp.ok, true);
  const expConfirm = useFlexibleStayStore.getState().confirmFlexibleBooking({
    holdId: hExp.hold!.id,
    idempotencyKey: 'idem-exp',
    checkoutIdentity: 'u1',
    travellerName: 'A',
    travellerEmail: 'a@b.com',
    travellerPhone: '0901234567',
    paymentMethod: 'DEMO_FULL',
    nowMs: baseMs + 5000,
  });
  assert.equal(expConfirm.ok, false);
  assert.equal(expConfirm.reason, 'hold_expired');

  // Simulated payment failure releases hold cleanly
  const hFail = useFlexibleStayStore.getState().createFlexibleHold({
    propertyId: prop1.id,
    roomTypeId: room1.id,
    mode: 'hourly',
    startUtcMs: startMs,
    endUtcMs: endMs,
    adults: 2,
    children: 0,
    rooms: 1,
    checkoutIdentity: 'u1',
    nowMs: baseMs + 6000,
  });
  const payFail = useFlexibleStayStore.getState().confirmFlexibleBooking({
    holdId: hFail.hold!.id,
    idempotencyKey: 'idem-fail',
    checkoutIdentity: 'u1',
    travellerName: 'A',
    travellerEmail: 'a@b.com',
    travellerPhone: '0901234567',
    paymentMethod: 'DEMO_FULL',
    simulatePaymentFailure: true,
    nowMs: baseMs + 7000,
  });
  assert.equal(payFail.ok, false);
  assert.equal(payFail.reason, 'payment_failed');
  assert.equal(
    useFlexibleStayStore.getState().flexHolds.find((h) => h.id === hFail.hold!.id)?.status,
    'RELEASED'
  );

  // Valid confirm + idempotency replay + add-on single cancel + review strictly gated to COMPLETED
  const hOk = useFlexibleStayStore.getState().createFlexibleHold({
    propertyId: prop1.id,
    roomTypeId: room1.id,
    mode: 'hourly',
    startUtcMs: startMs,
    endUtcMs: endMs,
    adults: 2,
    children: 0,
    rooms: 1,
    checkoutIdentity: 'u1',
    nowMs: baseMs + 8000,
  });
  const ok1 = useFlexibleStayStore.getState().confirmFlexibleBooking({
    holdId: hOk.hold!.id,
    idempotencyKey: 'idem-ok-1',
    checkoutIdentity: 'u1',
    travellerName: 'Nguyen Van A',
    travellerEmail: 'a@ntrip.vn',
    travellerPhone: '0901234567',
    paymentMethod: 'DEMO_FULL',
    addOns: [{ item: STAY_ADDONS[0], quantity: 1 }],
    nowMs: baseMs + 9000,
  });
  assert.equal(ok1.ok, true);
  const ok2 = useFlexibleStayStore.getState().confirmFlexibleBooking({
    holdId: hOk.hold!.id,
    idempotencyKey: 'idem-ok-1',
    checkoutIdentity: 'u1',
    travellerName: 'Nguyen Van A',
    travellerEmail: 'a@ntrip.vn',
    travellerPhone: '0901234567',
    paymentMethod: 'DEMO_FULL',
    nowMs: baseMs + 9500,
  });
  assert.equal(ok2.ok, true);
  assert.equal(ok2.idempotentReplay, true);
  assert.equal(useFlexibleStayStore.getState().flexBookings.length, 1);

  const bk = ok1.booking!;
  // Review MUST fail before COMPLETED
  const earlyRev = useFlexibleStayStore.getState().submitVerifiedReview({
    bookingId: bk.id,
    propertyId: bk.propertyId,
    bookingMode: bk.bookingMode,
    authorName: 'A',
    cleanliness: 5, location: 5, amenities: 5, service: 5, accuracy: 5, value: 5, checkInExperience: 5, privacy: 5,
    comment: 'Too early review',
  });
  assert.equal(earlyRev.ok, false);

  // Cancel single add-on preserves room booking and creates truthful pending refund (V1.5)
  assert.equal(useFlexibleStayStore.getState().cancelSingleAddOn(bk.id, bk.addOns[0].id), true);
  const afterAddonCancel = useFlexibleStayStore.getState().flexBookings.find((b) => b.id === bk.id)!;
  assert.equal(afterAddonCancel.status, 'CONFIRMED');
  assert.equal(afterAddonCancel.addOns[0].bookingStatus, 'CANCELLED');
  assert.equal(afterAddonCancel.paymentLifecycleStatus, 'REFUND_PENDING');
  assert.equal(afterAddonCancel.refunds?.[0]?.status, 'REQUESTED');

  // Complete stay -> review succeeds with Verified Stay badge
  useFlexibleStayStore.getState().markBookingCompleted(bk.id);
  const doneRev = useFlexibleStayStore.getState().submitVerifiedReview({
    bookingId: bk.id,
    propertyId: bk.propertyId,
    bookingMode: bk.bookingMode,
    authorName: 'A',
    cleanliness: 5, location: 5, amenities: 5, service: 5, accuracy: 5, value: 5, checkInExperience: 5, privacy: 5,
    comment: 'Verified completed stay!',
  });
  assert.equal(doneRev.ok, true);
  assert.equal(useFlexibleStayStore.getState().verifiedReviews[0].verifiedStay, true);

  store.resetFlexibleStay();
});

test('09. Stay extension allowed when free and blocked when next booking exists', () => {
  const startMs = localToUtcMs('2026-12-29', '10:00');
  const endMs = localToUtcMs('2026-12-29', '13:00');
  const fakeBooking = {
    id: 'bk-ext',
    reference: 'NTS-EXT1',
    idempotencyKey: 'ik-ext',
    checkoutIdentity: 'u1',
    holdId: 'h-ext',
    propertyId: prop1.id,
    propertySlug: prop1.slug,
    propertyName: prop1.name,
    propertyImage: prop1.images[0],
    destinationSlug: prop1.destinationSlug,
    roomTypeId: room1.id,
    roomTypeName: room1.name,
    roomUnitIds: [unitA.id],
    ratePlanId: 'rp',
    bookingMode: 'hourly' as const,
    startUtcIso: new Date(startMs).toISOString(),
    endUtcIso: new Date(endMs).toISOString(),
    startLocalIso: '2026-12-29T10:00',
    endLocalIso: '2026-12-29T13:00',
    turnaroundMinutes: 30,
    adults: 2,
    children: 0,
    childAges: [],
    rooms: 1,
    travellerName: 'A',
    travellerEmail: 'a@b.com',
    travellerPhone: '0901234567',
    specialRequests: '',
    paymentMethod: 'DEMO_FULL' as const,
    paymentStatus: 'PAID' as const,
    status: 'CHECKED_IN' as const,
    priceSnapshot: calculateFlexibleStayQuote({
      property: prop1, roomTypeId: room1.id, mode: 'hourly', startUtcMs: startMs, endUtcMs: endMs, rooms: 1, adults: 2, children: 0, units: [unitA], allBlocks: [],
    }),
    addOns: [],
    paidAmountVnd: 0,
    remainingDueVnd: 0,
    refundableDepositVnd: 0,
    estimatedExtrasVnd: 0,
    digitalCheckIn: { checkedInOnline: true, checkedOutOnline: false, supportRequests: [] },
    cancellationPolicy: 'flexible' as const,
    createdAt: new Date(startMs).toISOString(),
    updatedAt: new Date(startMs).toISOString(),
    isDemoTransaction: true as const,
  };

  const freeExt = checkStayExtension({ booking: fakeBooking, additionalHours: 2, units: [unitA], allBlocks: [] });
  assert.equal(freeExt.available, true);

  const conflictBlock: AvailabilityBlock[] = [{
    id: 'blk-next',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unitA.id,
    startUtcMs: localToUtcMs('2026-12-29', '14:00'),
    endUtcMs: localToUtcMs('2026-12-29', '16:00'),
    turnaroundMinutes: 30,
    kind: 'booking',
    refId: 'NTS-OTHER',
  }];
  const blockedExt = checkStayExtension({ booking: fakeBooking, additionalHours: 2, units: [unitA], allBlocks: conflictBlock });
  assert.equal(blockedExt.available, false);
  assert.equal(blockedExt.reason, 'next_booking_conflict');
});

test('10. parseStayNaturalQuery parses Vietnamese hourly query with HCMC tp-hcm slug', () => {
  const parsed = parseStayNaturalQuery('Phòng gần sân bay Tân Sơn Nhất 3 giờ chiều nay dưới 500k 2 người');
  assert.equal(parsed.mode, 'hourly');
  assert.equal(parsed.durationHours, 3);
  assert.equal(parsed.startTime, '14:00');
  assert.equal(parsed.maxBudgetVnd, 500000);
  assert.equal(parsed.guests, 2);
  assert.equal(parsed.destinationSlug, 'tp-hcm');
});

test('11. Haversine straightLineDistanceKm returns sensible positive distance', () => {
  const km = straightLineDistanceKm(10.8231, 106.6297, 10.7769, 106.7009);
  assert.ok(km > 5 && km < 15, `Expected ~9.3km, got ${km}`);
});

test('12. Master data minimums, vercel.json rewrite, and 4-locale stay.* parity', () => {
  const units = generateRoomUnits(PROPERTIES);
  const deals = buildStayFlashDeals();
  assert.ok(PROPERTIES.length >= 60);
  assert.ok(PROPERTIES.reduce((s, p) => s + p.roomTypes.length, 0) >= 180);
  assert.ok(units.length >= 300, `Expected >= 300 units, got ${units.length}`);
  assert.equal(PROPERTY_TYPES_MASTER.length, 26);
  assert.equal(EXPERIENCE_COLLECTIONS.length, 24);
  assert.ok(STAY_ADDONS.length >= 100);
  assert.equal(deals.length, 20);
  assert.equal(fs.existsSync('vercel.json'), true);

  const viKeys = Object.keys(vi.stay).sort();
  assert.deepEqual(Object.keys(en.stay).sort(), viKeys);
  assert.deepEqual(Object.keys(zh.stay).sort(), viKeys);
  assert.deepEqual(Object.keys(ja.stay).sort(), viKeys);
  assert.ok(viKeys.length >= 120);
});

console.log(`\nALL ${passed} FLEXIBLE STAY TESTS PASSED\n`);
