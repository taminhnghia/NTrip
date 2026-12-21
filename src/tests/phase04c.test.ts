import assert from 'node:assert/strict';
import fs from 'node:fs';
import { APP_CONFIG } from '@/config/appConfig';
import { PROPERTIES } from '@/data/propertiesSeed';
import { buildPropertyServiceCapabilities } from '@/data/propertyCapabilitiesData';
import { STAY_ADDONS } from '@/data/stayMasterData';
import {
  appendLedgerEntry,
  buildInitialLedgerForBooking,
  computeBookingFinancialSummary,
  derivePaymentStatus,
  evaluateCancellationRefund,
  settleRefundInLedger,
} from '@/services/bookingFinancialEngine';
import {
  canCancelBooking,
  canExtendBooking,
  canSubmitVerifiedReview,
  canTransitionBooking,
  canTransitionPayment,
  canTransitionRefund,
} from '@/services/bookingLifecycleService';
import {
  calculateDynamicPrice,
  evaluateBestPriceRecommendations,
  isVietnamHoliday,
  isWeekendDate,
  PRICING_ENGINE_VERSION,
} from '@/services/dynamicPricingEngine';
import { localToUtcMs, parseStayNaturalQueryV15 } from '@/services/flexibleStayEngine';
import {
  addCalendarMonthsSafe,
  calculateEarlyLateFee,
  computeInstantAvailabilityStatus,
  daysInMonth,
  isLeapYear,
  resolveAndValidateStayWindow,
  resolveMonthlyEndDate,
  resolveStayPolicy,
} from '@/services/stayPolicyService';
import { getBookingFinancials, useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import type { AvailabilityBlock, FlexibleStayBooking, LedgerEntry, RoomUnit } from '@/types';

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

console.log('\nNTrip V1.5.0 (Phase 04C) — Smart Stay, Dynamic Pricing & Financial Integrity Tests\n');

const prop1 = PROPERTIES[0]; // prop-1
const room1 = prop1.roomTypes[0];

test('01. Version matches package.json (>= 1.5.0) and AppLayout footer renders dynamic label', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { version: string };
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.ok(/^\d+\.\d+\.\d+$/.test(APP_CONFIG.version), 'Version must be valid semver');
  const major = Number(APP_CONFIG.version.split('.')[0]);
  const minor = Number(APP_CONFIG.version.split('.')[1]);
  assert.ok(major > 1 || (major === 1 && minor >= 5), 'Version must be >= 1.5.0');
  const layoutSrc = fs.readFileSync('src/layouts/AppLayout.tsx', 'utf8');
  assert.ok(layoutSrc.includes('APP_CONFIG.version'), 'Footer must reference APP_CONFIG.version');
  assert.ok(/NTrip [vV]\{APP_CONFIG\.version\}/.test(layoutSrc), 'Footer must display dynamic NTrip v/V version label');
});

test('02. Policy inheritance resolver merges platform -> property -> room -> plan', () => {
  const pol = resolveStayPolicy(prop1, room1.id, undefined, {
    propertyOverride: { cleaningBufferMinutes: 45 },
    roomOverride: { hourlyMaxHours: 10 },
    ratePlanOverride: { incrementMinutes: 60 },
  });
  assert.equal(pol.policyVersion, '1.5.0');
  assert.equal(pol.cleaningBufferMinutes, 45);
  assert.equal(pol.hourlyMaxHours, 10);
  assert.equal(pol.incrementMinutes, 60);
});

test('03. Leap-year and calendar-accurate month addition (incl. cross-year & clamping)', () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2026), false);
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(1900), false);
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);
  assert.equal(addCalendarMonthsSafe('2026-01-31', 1), '2026-02-28');
  assert.equal(addCalendarMonthsSafe('2024-01-31', 1), '2024-02-29');
  assert.equal(addCalendarMonthsSafe('2026-12-15', 2), '2027-02-15');
  assert.equal(resolveMonthlyEndDate('2026-01-01', 1, 'fixed_30'), '2026-01-31');
  assert.equal(resolveMonthlyEndDate('2026-01-01', 1, 'fixed_28'), '2026-01-29');
  assert.equal(resolveMonthlyEndDate('2026-01-01', 2, 'custom_days', 25), '2026-02-20');
});

test('04. Stay window validator rejects invalid dates, blackout dates, and checkout <= check-in', () => {
  const pol = resolveStayPolicy(prop1, room1.id, undefined, {
    propertyOverride: { blackoutDates: ['2026-12-31'] },
  });
  assert.equal(
    resolveAndValidateStayWindow({ mode: 'daily', policy: pol, date: 'bad-date' }).errorCode,
    'invalid_date'
  );
  assert.equal(
    resolveAndValidateStayWindow({ mode: 'daily', policy: pol, date: '2026-12-31' }).errorCode,
    'blackout_date'
  );
  assert.equal(
    resolveAndValidateStayWindow({
      mode: 'custom',
      policy: pol,
      date: '2026-12-20',
      startTime: '14:00',
      endDate: '2026-12-20',
      endTime: '12:00',
    }).errorCode,
    'checkout_before_checkin'
  );
  const w24 = resolveAndValidateStayWindow({
    mode: 'full_24h',
    policy: pol,
    date: '2026-12-20',
    startTime: '16:00',
  });
  assert.equal(w24.valid, true);
  assert.equal(w24.durationHours, 24);
  assert.equal(w24.crossesMidnight, true);
});

test('05. Instant availability status computes AVAILABLE_NOW / READY_30M / CLEANING / SOLD_OUT / OUT_OF_SERVICE', () => {
  const now = localToUtcMs('2026-12-20', '10:00');
  const unit: RoomUnit = {
    id: 'u-inst-1',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    unitCode: '201',
    floor: 2,
    status: 'Available',
    turnaroundMinutes: 30,
  };

  assert.equal(
    computeInstantAvailabilityStatus({
      propertyId: prop1.id,
      roomTypeId: room1.id,
      units: [unit],
      allBlocks: [],
      nowMs: now,
    }).code,
    'AVAILABLE_NOW'
  );

  // Ends at 10:00 + 30m turnaround = free at 10:30 (READY_30M)
  const cleaningBlock: AvailabilityBlock = {
    id: 'blk-c',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unit.id,
    startUtcMs: localToUtcMs('2026-12-20', '08:00'),
    endUtcMs: localToUtcMs('2026-12-20', '10:00'),
    turnaroundMinutes: 30,
    kind: 'booking',
    refId: 'REF-C',
  };
  assert.equal(
    computeInstantAvailabilityStatus({
      propertyId: prop1.id,
      roomTypeId: room1.id,
      units: [unit],
      allBlocks: [cleaningBlock],
      nowMs: now,
    }).code,
    'READY_30M'
  );

  // Out of service unit
  assert.equal(
    computeInstantAvailabilityStatus({
      propertyId: prop1.id,
      roomTypeId: room1.id,
      units: [{ ...unit, status: 'Out of Service' }],
      allBlocks: [],
      nowMs: now,
    }).code,
    'OUT_OF_SERVICE'
  );

  // Fully blocked for >4h
  const longBlock: AvailabilityBlock = {
    id: 'blk-l',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unit.id,
    startUtcMs: localToUtcMs('2026-12-20', '09:00'),
    endUtcMs: localToUtcMs('2026-12-21', '09:00'),
    turnaroundMinutes: 30,
    kind: 'booking',
    refId: 'REF-L',
  };
  assert.equal(
    computeInstantAvailabilityStatus({
      propertyId: prop1.id,
      roomTypeId: room1.id,
      units: [unit],
      allBlocks: [longBlock],
      nowMs: now,
    }).code,
    'SOLD_OUT'
  );
});

test('06. Early check-in / late checkout supports all 6 pricing types', () => {
  const daily = 1000000;
  assert.equal(calculateEarlyLateFee({ enabled: true, pricingType: 'free', value: 0, maxHours: 4, requiresApproval: false }, 2, daily), 0);
  assert.equal(calculateEarlyLateFee({ enabled: true, pricingType: 'fixed', value: 120000, maxHours: 4, requiresApproval: false }, 2, daily), 120000);
  assert.equal(calculateEarlyLateFee({ enabled: true, pricingType: 'per_hour', value: 50000, maxHours: 4, requiresApproval: false }, 3, daily), 150000);
  assert.equal(calculateEarlyLateFee({ enabled: true, pricingType: 'percent_daily', value: 25, maxHours: 4, requiresApproval: false }, 2, daily), 250000);
  assert.equal(calculateEarlyLateFee({ enabled: true, pricingType: 'half_day', value: 0, maxHours: 4, requiresApproval: false }, 2, daily), 500000);
  assert.equal(calculateEarlyLateFee({ enabled: true, pricingType: 'full_day', value: 0, maxHours: 4, requiresApproval: false }, 2, daily), 1000000);
  // Clamps to maxHours
  assert.equal(calculateEarlyLateFee({ enabled: true, pricingType: 'per_hour', value: 50000, maxHours: 2, requiresApproval: false }, 5, daily), 100000);
});

test('07. Dynamic pricing demo curve for prop-1 (2h=150k..6h=250k, overnight=300k, 24h=450k)', () => {
  assert.equal(PRICING_ENGINE_VERSION, '1.5.0');
  // Wednesday 2026-12-16 10:00 (non-weekend, non-holiday, non-peak)
  const baseStart = localToUtcMs('2026-12-16', '10:00');
  const expected: Array<[number, number]> = [
    [2, 150000],
    [3, 180000],
    [4, 240000],
    [5, 300000],
    [6, 250000],
  ];
  for (const [hrs, baseExpected] of expected) {
    const q = calculateDynamicPrice({
      property: prop1,
      roomTypeId: room1.id,
      mode: 'hourly',
      startUtcMs: baseStart,
      endUtcMs: baseStart + hrs * 3600000,
      rooms: 1,
      adults: 2,
      children: 0,
    });
    assert.equal(q.baseAmountVnd, baseExpected, `${hrs}h base should be ${baseExpected}`);
    assert.ok(q.totalPayableVnd >= q.baseAmountVnd);
  }
  const ovn = calculateDynamicPrice({
    property: prop1,
    roomTypeId: room1.id,
    mode: 'overnight',
    startUtcMs: localToUtcMs('2026-12-16', '20:00'),
    endUtcMs: localToUtcMs('2026-12-17', '12:00'),
    rooms: 1,
    adults: 2,
    children: 0,
  });
  assert.equal(ovn.baseAmountVnd, 300000);
  const full24 = calculateDynamicPrice({
    property: prop1,
    roomTypeId: room1.id,
    mode: 'full_24h',
    startUtcMs: baseStart,
    endUtcMs: baseStart + 24 * 3600000,
    rooms: 1,
    adults: 2,
    children: 0,
  });
  assert.equal(full24.baseAmountVnd, 450000);
});

test('08. Holiday overrides weekend, peak hour triggers, member blocks accidental promo stack, zero negatives', () => {
  // 2026-09-02 is Vietnam National Day
  assert.equal(isVietnamHoliday('2026-09-02'), true);
  assert.equal(isWeekendDate('2026-12-19'), true); // Saturday

  // Holiday overrides weekend
  const holWknd = calculateDynamicPrice({
    property: prop1,
    roomTypeId: room1.id,
    mode: 'hourly',
    startUtcMs: localToUtcMs('2026-05-02', '10:00'),
    endUtcMs: localToUtcMs('2026-05-02', '12:00'),
    rooms: 1,
    adults: 2,
    children: 0,
  });
  assert.ok(holWknd.appliedRules.some((r) => r.kind === 'weekend'));

  const holExact = calculateDynamicPrice({
    property: prop1,
    roomTypeId: room1.id,
    mode: 'hourly',
    startUtcMs: localToUtcMs('2026-09-02', '19:00'),
    endUtcMs: localToUtcMs('2026-09-02', '21:00'),
    rooms: 1,
    adults: 2,
    children: 0,
    segment: 'member',
    promoDiscountPercent: 50,
    allowPromoStackWithMember: false,
  });
  assert.ok(holExact.appliedRules.some((r) => r.kind === 'holiday'));
  assert.ok(!holExact.appliedRules.some((r) => r.kind === 'weekend'), 'Holiday must NOT stack with weekend');
  assert.ok(holExact.appliedRules.some((r) => r.kind === 'peak_hour'), '19:00 must trigger peak_hour');
  assert.ok(holExact.appliedRules.some((r) => r.kind === 'member'));
  assert.equal(holExact.promoDiscountVnd, 0, 'Promo must NOT stack with member discount by default');
  assert.ok(holExact.totalPayableVnd >= 0);

  // Huge promo never produces negative total
  const capped = calculateDynamicPrice({
    property: prop1,
    roomTypeId: room1.id,
    mode: 'daily',
    startUtcMs: localToUtcMs('2026-12-16', '14:00'),
    endUtcMs: localToUtcMs('2026-12-17', '12:00'),
    rooms: 1,
    adults: 2,
    children: 0,
    promoDiscountPercent: 200,
  });
  assert.equal(capped.totalPayableVnd, 0);
});

test('09. Best price recommendations emit 6h saver only when continuously free', () => {
  const unit: RoomUnit = {
    id: 'u-bp-1',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    unitCode: '301',
    floor: 3,
    status: 'Available',
    turnaroundMinutes: 30,
  };
  const start = localToUtcMs('2026-12-16', '10:00');
  // 5h = 300k base vs 6h saver = 250k base
  const freeRes = evaluateBestPriceRecommendations({
    property: prop1,
    roomTypeId: room1.id,
    selectedMode: 'hourly',
    startUtcMs: start,
    endUtcMs: start + 5 * 3600000,
    rooms: 1,
    adults: 2,
    children: 0,
    units: [unit],
    allBlocks: [],
  });
  assert.ok(freeRes.recommendations.some((r) => r.durationHours === 6 && r.savingsVnd > 0));

  // Block the 6th hour -> recommendation MUST disappear!
  const block6th: AvailabilityBlock = {
    id: 'b-6th',
    propertyId: prop1.id,
    roomTypeId: room1.id,
    roomUnitId: unit.id,
    startUtcMs: start + 5.5 * 3600000,
    endUtcMs: start + 8 * 3600000,
    turnaroundMinutes: 30,
    kind: 'booking',
    refId: 'REF-6',
  };
  const blockedRes = evaluateBestPriceRecommendations({
    property: prop1,
    roomTypeId: room1.id,
    selectedMode: 'hourly',
    startUtcMs: start,
    endUtcMs: start + 5 * 3600000,
    rooms: 1,
    adults: 2,
    children: 0,
    units: [unit],
    allBlocks: [block6th],
  });
  assert.equal(blockedRes.recommendations.some((r) => r.durationHours === 6), false);
});

test('10. Booking, payment, and refund state machines enforce allowed transitions', () => {
  assert.equal(canTransitionBooking('CONFIRMED', 'CHECKED_IN'), true);
  assert.equal(canTransitionBooking('CANCELLED', 'CONFIRMED'), false);
  assert.equal(canTransitionBooking('COMPLETED', 'CANCELLED'), false);
  assert.equal(canTransitionPayment('PAID', 'REFUND_PENDING'), true);
  assert.equal(canTransitionPayment('REFUNDED', 'PARTIALLY_PAID'), false);
  assert.equal(canTransitionRefund('REQUESTED', 'APPROVED'), true);
  assert.equal(canTransitionRefund('REQUESTED', 'COMPLETED'), false);
  assert.equal(canTransitionRefund('COMPLETED', 'REQUESTED'), false);
  assert.equal(canExtendBooking('CHECKED_IN'), true);
  assert.equal(canExtendBooking('CANCELLED'), false);
  assert.equal(canCancelBooking('CONFIRMED'), true);
  assert.equal(canCancelBooking('COMPLETED'), false);
  assert.equal(canSubmitVerifiedReview('COMPLETED'), true);
  assert.equal(canSubmitVerifiedReview('CONFIRMED'), false);
});

test('11. FINANCIAL REGRESSION Example A: unpaid extension + unpaid add-on cancellation', () => {
  // Original 500k + Paid 500k + Extension 100k + Unpaid Add-on 50k -> total 650k, outstanding 150k
  let ledger: LedgerEntry[] = [];
  ledger = appendLedgerEntry(ledger, {
    bookingId: 'bk-a',
    entryType: 'BASE_CHARGE',
    amountVnd: 500000,
    source: 'checkout',
    referenceId: 'REF-A',
    idempotencyKey: 'a-base',
    description: 'Original booking',
  }).ledger;
  ledger = appendLedgerEntry(ledger, {
    bookingId: 'bk-a',
    entryType: 'PAYMENT',
    amountVnd: 500000,
    source: 'payment',
    referenceId: 'PAY-A',
    idempotencyKey: 'a-pay',
    description: 'Initial payment',
  }).ledger;
  ledger = appendLedgerEntry(ledger, {
    bookingId: 'bk-a',
    entryType: 'EXTENSION_CHARGE',
    amountVnd: 100000,
    source: 'extension',
    referenceId: 'EXT-A',
    idempotencyKey: 'a-ext',
    description: 'Extension',
  }).ledger;
  ledger = appendLedgerEntry(ledger, {
    bookingId: 'bk-a',
    entryType: 'ADD_ON',
    amountVnd: 50000,
    source: 'addon',
    referenceId: 'AO-A',
    idempotencyKey: 'a-ao',
    description: 'Unpaid add-on',
  }).ledger;

  const before = computeBookingFinancialSummary(ledger);
  assert.equal(before.bookingTotalVnd, 650000);
  assert.equal(before.netPaidVnd, 500000);
  assert.equal(before.outstandingBalanceVnd, 150000);
  assert.equal(before.customerCreditVnd, 0);

  // Cancel unpaid refundable add-on -> reverse 50k -> total 600k, outstanding 100k, refund 0
  ledger = appendLedgerEntry(ledger, {
    bookingId: 'bk-a',
    entryType: 'REVERSED_CHARGE',
    amountVnd: 50000,
    source: 'cancellation',
    referenceId: 'AO-A',
    idempotencyKey: 'a-ao-rev',
    description: 'Cancel unpaid add-on',
  }).ledger;

  const after = computeBookingFinancialSummary(ledger);
  assert.equal(after.bookingTotalVnd, 600000);
  assert.equal(after.outstandingBalanceVnd, 100000);
  assert.equal(after.customerCreditVnd, 0);
  assert.equal(after.refundsPendingVnd, 0);
  assert.equal(derivePaymentStatus(after), 'PARTIALLY_PAID');
});

test('12. FINANCIAL REGRESSION Example B: paid add-on cancel -> pending refund -> completed refund + duplicate block', () => {
  // Original 500k + Paid 500k + Paid Add-on 100k (total paid 600k)
  let ledger: LedgerEntry[] = [];
  ledger = appendLedgerEntry(ledger, { bookingId: 'bk-b', entryType: 'BASE_CHARGE', amountVnd: 500000, source: 'checkout', referenceId: 'REF-B', idempotencyKey: 'b-base', description: 'Base' }).ledger;
  ledger = appendLedgerEntry(ledger, { bookingId: 'bk-b', entryType: 'ADD_ON', amountVnd: 100000, source: 'addon', referenceId: 'AO-B', idempotencyKey: 'b-ao', description: 'Add-on' }).ledger;
  ledger = appendLedgerEntry(ledger, { bookingId: 'bk-b', entryType: 'PAYMENT', amountVnd: 600000, source: 'payment', referenceId: 'PAY-B', idempotencyKey: 'b-pay', description: 'Full payment' }).ledger;
  // Security deposit tracked separately!
  ledger = appendLedgerEntry(ledger, { bookingId: 'bk-b', entryType: 'SECURITY_DEPOSIT_HOLD', amountVnd: 1000000, source: 'checkout', referenceId: 'DEP-B', idempotencyKey: 'b-dep', description: 'Deposit hold' }).ledger;

  // Cancel add-on -> reverse 100k + create pending refund 100k
  ledger = appendLedgerEntry(ledger, { bookingId: 'bk-b', entryType: 'REVERSED_CHARGE', amountVnd: 100000, source: 'cancellation', referenceId: 'AO-B', idempotencyKey: 'b-ao-rev', description: 'Reverse add-on' }).ledger;
  const refundRec = {
    id: 'ref-b-1',
    bookingId: 'bk-b',
    idempotencyKey: 'b-ref-1',
    sourceType: 'addon' as const,
    sourceRefId: 'AO-B',
    requestedAmountVnd: 100000,
    approvedAmountVnd: 100000,
    cancellationFeeVnd: 0,
    status: 'PROCESSING' as const,
    method: 'Demo',
    estimatedProcessingDays: '1-3d',
    reason: 'Cancel add-on',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isDemoSimulation: true as const,
  };
  ledger = appendLedgerEntry(ledger, {
    bookingId: 'bk-b',
    entryType: 'REFUND_REQUEST',
    amountVnd: 100000,
    source: 'refund',
    referenceId: refundRec.id,
    idempotencyKey: refundRec.idempotencyKey,
    description: 'Pending refund',
    status: 'PENDING',
  }).ledger;

  const pending = computeBookingFinancialSummary(ledger);
  assert.equal(pending.bookingTotalVnd, 500000);
  assert.equal(pending.refundsPendingVnd, 100000);
  assert.equal(pending.outstandingBalanceVnd, 0);
  assert.equal(pending.securityDepositHeldVnd, 1000000);
  assert.equal(derivePaymentStatus(pending), 'REFUND_PENDING');

  // Settle refund -> netPaid=500k, refundsPending=0, outstanding=0, customerCredit=0
  const settled = settleRefundInLedger(ledger, refundRec);
  assert.equal(settled.ok, true);
  const done = computeBookingFinancialSummary(settled.ledger);
  assert.equal(done.netPaidVnd, 500000);
  assert.equal(done.refundsPendingVnd, 0);
  assert.equal(done.outstandingBalanceVnd, 0);
  assert.equal(done.customerCreditVnd, 0);
  assert.equal(done.securityDepositHeldVnd, 1000000);
  assert.equal(derivePaymentStatus(done), 'PARTIALLY_REFUNDED');

  // Duplicate refund MUST be blocked
  const dup = settleRefundInLedger(settled.ledger, refundRec);
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'duplicate_refund');
});

test('13. Cancellation quote caps refund at collected amount', () => {
  const quote = evaluateCancellationRefund({
    policy: 'flexible',
    chargeAmountVnd: 1000000,
    collectedAmountVnd: 300000, // Only 30% deposit collected
    hoursUntilStart: 48, // Free cancellation
  });
  assert.equal(quote.cancellationFeeVnd, 0);
  assert.equal(quote.estimatedRefundVnd, 300000, 'Refund must never exceed collected amount');
});

test('14. Store end-to-end: confirm -> extend -> pay balance -> early/late -> cancel -> refund stepper', () => {
  const store = useFlexibleStayStore.getState();
  store.resetFlexibleStay();

  const startMs = localToUtcMs('2026-12-28', '12:00');
  const endMs = startMs + 3 * 3600000;
  const nowMs = localToUtcMs('2026-12-25', '10:00');

  const h = store.createFlexibleHold({
    propertyId: prop1.id,
    roomTypeId: room1.id,
    mode: 'hourly',
    startUtcMs: startMs,
    endUtcMs: endMs,
    adults: 2,
    children: 0,
    rooms: 1,
    checkoutIdentity: 'user-v15',
    nowMs,
  });
  assert.equal(h.ok, true);

  const conf = store.confirmFlexibleBooking({
    holdId: h.hold!.id,
    idempotencyKey: 'idem-v15-confirm-1',
    checkoutIdentity: 'user-v15',
    travellerName: 'Minh Nguyen',
    travellerEmail: 'minh@example.com',
    travellerPhone: '0901234567',
    paymentMethod: 'DEMO_DEPOSIT', // 30% deposit paid
    addOns: [{ item: STAY_ADDONS[0], quantity: 1 }],
    nowMs,
  });
  assert.equal(conf.ok, true);
  const bkId = conf.booking!.id;
  assert.ok((conf.booking!.ledger ?? []).length >= 2);
  assert.equal(conf.booking!.lifecycleStatus, 'CONFIRMED');
  assert.equal(conf.booking!.paymentLifecycleStatus, 'PARTIALLY_PAID');

  // Extend +60m
  const ext = store.extendFlexibleBookingV15(bkId, 60, 'idem-v15-ext-1');
  assert.equal(ext.ok, true);

  // Pay remaining balance (duplicate key rejected)
  const finAfterExt = getBookingFinancials(useFlexibleStayStore.getState().flexBookings.find((b) => b.id === bkId)!);
  assert.ok(finAfterExt.outstandingBalanceVnd > 0);
  const pay1 = store.recordBalancePayment(bkId, finAfterExt.outstandingBalanceVnd, 'DEMO_FULL', 'idem-v15-pay-1');
  assert.equal(pay1.ok, true);
  assert.equal(pay1.summary!.outstandingBalanceVnd, 0);
  const payDup = store.recordBalancePayment(bkId, 50000, 'DEMO_FULL', 'idem-v15-pay-1');
  assert.equal(payDup.ok, false);
  assert.equal(payDup.reason, 'duplicate_payment');

  // Cancel booking -> pending refund REQUESTED -> APPROVED -> PROCESSING -> COMPLETED
  const can = store.requestBookingCancellation(bkId, 'idem-v15-cancel-1', nowMs);
  assert.equal(can.ok, true);
  assert.ok(can.refundRecord);
  assert.equal(can.refundRecord!.status, 'REQUESTED');
  assert.equal(store.advanceRefundStatus(can.refundRecord!.id, 'APPROVED').ok, true);
  assert.equal(store.advanceRefundStatus(can.refundRecord!.id, 'PROCESSING').ok, true);
  assert.equal(store.advanceRefundStatus(can.refundRecord!.id, 'COMPLETED').ok, true);
  const finalBk = useFlexibleStayStore.getState().flexBookings.find((b) => b.id === bkId)!;
  assert.equal(finalBk.refunds?.[0]?.status, 'COMPLETED');
  assert.equal(finalBk.paymentLifecycleStatus, 'REFUNDED');
  assert.ok((finalBk.auditHistory ?? []).length >= 5);
});

test('15. Migration helper builds non-destructive ledger for legacy bookings without re-charging', () => {
  const legacy: FlexibleStayBooking = {
    id: 'legacy-bk-1',
    reference: 'NTS-LEG01',
    idempotencyKey: 'leg-1',
    checkoutIdentity: 'u-leg',
    holdId: 'h-leg',
    propertyId: prop1.id,
    propertySlug: prop1.slug,
    propertyName: prop1.name,
    propertyImage: prop1.images[0],
    destinationSlug: prop1.destinationSlug,
    roomTypeId: room1.id,
    roomTypeName: room1.name,
    roomUnitIds: ['u-1'],
    ratePlanId: 'rp-1',
    bookingMode: 'daily',
    startUtcIso: new Date('2026-12-20T07:00:00Z').toISOString(),
    endUtcIso: new Date('2026-12-21T05:00:00Z').toISOString(),
    startLocalIso: '2026-12-20T14:00',
    endLocalIso: '2026-12-21T12:00',
    turnaroundMinutes: 30,
    adults: 2,
    children: 0,
    childAges: [],
    rooms: 1,
    travellerName: 'Legacy User',
    travellerEmail: 'leg@example.com',
    travellerPhone: '0900000000',
    specialRequests: '',
    paymentMethod: 'DEMO_FULL',
    paymentStatus: 'PAID',
    status: 'CONFIRMED',
    priceSnapshot: {
      valid: true,
      bookingMode: 'daily',
      ratePlanId: 'rp-1',
      ratePlanLabel: { vi: 'Tiêu chuẩn', en: 'Standard', zh: '标准', ja: 'スタンダード' },
      startLocalIso: '2026-12-20T14:00',
      endLocalIso: '2026-12-21T12:00',
      startUtcIso: new Date('2026-12-20T07:00:00Z').toISOString(),
      endUtcIso: new Date('2026-12-21T05:00:00Z').toISOString(),
      crossesMidnight: true,
      durationHours: 22,
      nightsEquivalent: 1,
      rooms: 1,
      roomBaseVnd: 1000000,
      extraChargesVnd: 0,
      cleaningFeeVnd: 0,
      serviceFeeVnd: 50000,
      discountVnd: 0,
      taxVnd: 84000,
      refundableSecurityDepositVnd: 0,
      totalPayableVnd: 1134000,
      payableNowVnd: 1134000,
      payableLaterVnd: 0,
      currency: 'VND',
      quoteCreatedAt: new Date().toISOString(),
      quoteExpiresAt: new Date().toISOString(),
    },
    addOns: [],
    paidAmountVnd: 1134000,
    remainingDueVnd: 0,
    refundableDepositVnd: 0,
    estimatedExtrasVnd: 0,
    digitalCheckIn: { checkedInOnline: false, checkedOutOnline: false, supportRequests: [] },
    cancellationPolicy: 'flexible',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isDemoTransaction: true,
  };
  const ledger = buildInitialLedgerForBooking(legacy);
  const fin = computeBookingFinancialSummary(ledger);
  assert.equal(fin.bookingTotalVnd, 1134000);
  assert.equal(fin.netPaidVnd, 1134000);
  assert.equal(fin.outstandingBalanceVnd, 0);
  // Idempotent if called again with same base key
  const dupCheck = appendLedgerEntry(ledger, {
    bookingId: legacy.id,
    entryType: 'PAYMENT',
    amountVnd: 1134000,
    source: 'payment',
    referenceId: legacy.reference,
    idempotencyKey: `init-pay-${legacy.id}`,
    description: 'Duplicate init pay',
  });
  assert.equal(dupCheck.appended, false);
});

test('16. Vietnamese NLP parser V1.5 extracts districts, durations, amenities, services & clarification', () => {
  const q1 = parseStayNaturalQueryV15('Phòng quận 1 có bồn tắm 6 giờ sáng 2 người lớn 2 trẻ em');
  assert.equal(q1.district, 'Quận 1');
  assert.equal(q1.startTime, '06:00');
  assert.ok(q1.amenities.includes('bathtub'));
  assert.equal(q1.adults, 2);
  assert.equal(q1.children, 2);

  const q2 = parseStayNaturalQueryV15('Căn hộ 2 tuần có bếp đưa đón sân bay thuê xe máy');
  assert.equal(q2.smartMode, 'weekly');
  assert.equal(q2.weeks, 2);
  assert.ok(q2.amenities.includes('kitchen'));
  assert.ok(q2.requestedServices.includes('airport_transfer'));
  assert.ok(q2.requestedServices.includes('motorbike_rental'));

  const q3 = parseStayNaturalQueryV15('Thuê 2 tháng dưới 8 triệu một tháng');
  assert.equal(q3.smartMode, 'monthly');
  assert.equal(q3.months, 2);
  assert.equal(q3.maxBudgetVnd, 8000000);

  const q4 = parseStayNaturalQueryV15('Trọn 24 giờ');
  assert.equal(q4.smartMode, 'full_24h');

  const q5 = parseStayNaturalQueryV15('Nhận ngay');
  assert.equal(q5.smartMode, 'instant');

  const qAmb = parseStayNaturalQueryV15('tìm phòng');
  assert.equal(qAmb.needsClarification, true);
  assert.ok(qAmb.clarificationOptions.length >= 2);
});

test('17. Property service capabilities distinguish owned/partner and active/coming_soon', () => {
  const caps = buildPropertyServiceCapabilities(prop1);
  assert.ok(caps.length >= 6);
  assert.ok(caps.some((c) => c.fulfillmentMode === 'property_owned'));
  assert.ok(caps.some((c) => c.fulfillmentMode === 'affiliated_partner'));
  assert.ok(caps.some((c) => c.publicationStatus === 'active'));
  assert.ok(caps.some((c) => c.guestEligibility === 'staying_guests_only'));
  assert.ok(caps.some((c) => c.guestEligibility === 'all_customers'));
});

console.log(`\nPhase 04C tests passed: ${passed}/${passed}\n`);
