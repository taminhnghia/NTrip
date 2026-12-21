/**
 * NTrip V2.0 Comprehensive Business Logic Verification Suite
 * Covers Categories A–G:
 *  A. Financial integrity & pending-refund truthfulness (04C.1)
 *  B. Mobility physical units, handover state machine, deposits, route estimate (04D)
 *  C. Local services: coffee customization, table collision, spa staff+room collision, workshop waitlist (04E)
 *  D. Dynamic combo exact integer allocation, travel-buffer conflicts, group expense split (04F)
 *  E. Shared resource sweep-line availability (04C.1)
 *  F. Affiliate attribution, open-redirect guard, commission reversal, loyalty & vouchers (06)
 *  G. NTrip Pro event bus, remote NOT_CONFIGURED adapters & Global Search V2 intent parser (05)
 */

import assert from 'node:assert/strict';
import { DEMO_VEHICLES } from '../data/vehiclesData';
import {
  DEMO_CAFE_MENU,
  DEMO_DINING_TABLES,
  DEMO_SPA_STAFF,
  DEMO_SPA_TREATMENTS,
  DEMO_WALLET_VOUCHERS,
  DEMO_WORKSHOPS,
} from '../data/localV2Data';
import {
  calculateExtendedVehicleQuote,
  canTransitionHandover,
  estimateDemoRoute,
  generateVehicleUnits,
  isPhysicalVehicleUnitFree,
} from '../services/mobilityEngine';
import {
  calculateMenuLinePrice,
  checkSpaAppointmentAvailability,
  checkWorkshopSession,
  findAvailableDiningTable,
} from '../services/localServicesEngine';
import {
  computeGroupExpenseBalances,
  detectSmartScheduleConflicts,
  evaluateDynamicCombo,
} from '../services/comboAndGroupEngine';
import {
  buildReferralUrl,
  calculateChildCommission,
  computeRewardSummary,
  evaluateWalletVoucher,
  resolveAttributionClick,
  reverseCommissionProportional,
  validateReferralDestination,
} from '../services/affiliateRewardsEngine';
import { parseGlobalSearchIntent } from '../services/globalSearchV2';
import {
  checkSharedResourceAvailability,
  halfOpenOverlapsMs,
} from '../services/resourceAvailabilityService';
import { ALL_V2_EVENT_TYPES, makeV2Event } from '../services/ntripProEventBus';
import { remoteNTripProAdapters } from '../integrations/ntripProContracts';

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function run() {
  console.log('Running NTrip V2.0 Test Suite...');

  // A. Financial & Shared Resource Half-Open Intervals
  await test('A1: half-open intervals allow back-to-back bookings without conflict', () => {
    const t1Start = Date.parse('2026-12-25T10:00:00Z');
    const t1End = Date.parse('2026-12-25T12:00:00Z');
    const t2Start = Date.parse('2026-12-25T12:00:00Z');
    const t2End = Date.parse('2026-12-25T14:00:00Z');
    assert.equal(halfOpenOverlapsMs(t1Start, t1End, t2Start, t2End), false);
    assert.equal(halfOpenOverlapsMs(t1Start, t1End, t1End - 60000, t2End), true);
  });

  await test('A2: shared resource sweep-line capacity check catches peak overlap', () => {
    const res = checkSharedResourceAvailability({
      resource: {
        id: 'res-1',
        kind: 'spa_bed',
        supplierId: 'sup-serene-spa',
        capacity: 1,
        active: true,
      },
      blocks: [
        {
          id: 'blk-1',
          resourceId: 'res-1',
          resourceKind: 'spa_bed',
          startMs: Date.parse('2026-12-25T10:00:00+07:00'),
          endMs: Date.parse('2026-12-25T11:00:00+07:00'),
          bufferMinutes: 10,
          capacityUsed: 1,
          refId: 'spa-1',
          status: 'CONFIRMED',
        },
      ],
      startMs: Date.parse('2026-12-25T10:30:00+07:00'),
      endMs: Date.parse('2026-12-25T11:30:00+07:00'),
      bufferMinutes: 10,
    });
    assert.equal(res.available, false);
  });

  // B. Mobility Engine
  await test('B1: physical VehicleUnit generation matches fleetCount without leaking private plates', () => {
    const units = generateVehicleUnits(DEMO_VEHICLES);
    const expected = DEMO_VEHICLES.reduce((s, v) => s + Math.max(1, v.fleetCount), 0);
    assert.equal(units.length, expected);
    assert.ok(units.every((u) => u.unitId.startsWith('vunit-') && !('licensePlate' in u)));
  });

  await test('B2: extended vehicle quote separates refundable deposit from rental total', () => {
    const v = DEMO_VEHICLES[0];
    const q = calculateExtendedVehicleQuote({
      vehicle: v,
      startIso: '2026-12-25T09:00',
      endIso: '2026-12-27T09:00',
      requestedMode: 'full_day',
      hotelDelivery: true,
      extraHelmets: 2,
    });
    assert.equal(q.valid, true);
    assert.equal(q.refundableDepositVnd, Math.round(v.securityDepositVnd));
    assert.ok(q.totalRentalFeeVnd > 0);
    assert.equal(q.extraHelmetFeeVnd, 40000);
  });

  await test('B3: handover state machine blocks invalid transitions', () => {
    assert.equal(canTransitionHandover('CONFIRMED', 'READY_FOR_PICKUP'), true);
    assert.equal(canTransitionHandover('CONFIRMED', 'COMPLETED'), false);
    assert.equal(canTransitionHandover('COMPLETED', 'IN_USE'), false);
  });

  await test('B4: physical unit conflict check accounts for cleaning & delivery buffers', () => {
    const unit = generateVehicleUnits([DEMO_VEHICLES[0]])[0];
    const free = isPhysicalVehicleUnitFree({
      unit,
      startIso: '2026-12-25T11:30:00+07:00',
      endIso: '2026-12-25T14:00:00+07:00',
      reservations: [
        {
          id: 'r-1',
          reference: 'NVH-1',
          vehicleId: DEMO_VEHICLES[0].id,
          startIso: '2026-12-25T08:00:00+07:00',
          endIso: '2026-12-25T11:00:00+07:00',
          turnaroundBufferMinutes: 60,
          status: 'CONFIRMED',
          childReservationId: 'cr-1',
        },
      ],
      assignedUnitMap: { 'r-1': unit.unitId },
    });
    assert.equal(free, false);
  });

  await test('B5: simulated route estimator flags isSimulatedEstimate true', () => {
    const est = estimateDemoRoute({ origin: 'DAD Airport', destination: 'Hoi An', extraStopsCount: 1 });
    assert.equal(est.isSimulatedEstimate, true);
    assert.ok(est.estimatedDistanceKm > 0 && est.estimatedDurationMinutes >= 15);
  });

  // C. Local Multi-Service Engine
  await test('C1: Vietnamese coffee menu customization computes exact total', () => {
    const suaDa = DEMO_CAFE_MENU.find((m) => m.id === 'menu-cf-suada')!;
    const line = calculateMenuLinePrice({
      item: suaDa,
      quantity: 2,
      sizeLabel: 'L',
      milkOptionLabel: 'Oat milk',
      toppingLabels: ['Sea salt cream'],
      sweetness: '50%',
      iceLevel: 'less',
      temperature: 'iced',
    });
    assert.equal(line.unitTotalVnd, 39000 + 10000 + 15000 + 12000);
    assert.equal(line.lineTotalVnd, 76000 * 2);
  });

  await test('C2: restaurant table collision guard rejects overlapping bookings on single matching table', () => {
    const first = findAvailableDiningTable({
      tables: DEMO_DINING_TABLES,
      venueId: 'ven-rest-dl',
      date: '2026-12-25',
      startTime: '19:00',
      partySize: 10,
      existingReservations: [],
    });
    assert.equal(first.available, true);
    assert.equal(first.table?.tableId, 'tbl-4');

    const second = findAvailableDiningTable({
      tables: DEMO_DINING_TABLES,
      venueId: 'ven-rest-dl',
      date: '2026-12-25',
      startTime: '19:30',
      partySize: 10,
      existingReservations: [
        {
          id: 'tr-1',
          reference: 'NTB-1',
          venueId: 'ven-rest-dl',
          venueSlug: 'pine-hearth-kitchen-da-lat-demo',
          venueName: 'Test',
          tableId: 'tbl-4',
          tableLabel: 'VIP-1',
          date: '2026-12-25',
          startTime: '19:00',
          durationMinutes: 90,
          partySize: 10,
          customerName: 'Guest',
          customerPhone: '0900000000',
          notes: '',
          status: 'CONFIRMED',
          createdAt: '2026-12-20T00:00:00Z',
          isDemo: true,
        },
      ],
    });
    assert.equal(second.available, false);
    assert.equal(second.reason, 'table_collision');
  });

  await test('C3: spa appointment blocks both staff collision and room collision', () => {
    const trt = DEMO_SPA_TREATMENTS[0];
    const staff1 = DEMO_SPA_STAFF[0];
    const staff2 = DEMO_SPA_STAFF[1];
    const existing = [
      {
        id: 'spa-1',
        reference: 'NSP-1',
        venueId: 'ven-spa-dn',
        venueSlug: 'demo-spa',
        venueName: 'Demo Spa',
        treatmentId: trt.id,
        treatmentName: trt.name.vi,
        staffId: staff1.staffId,
        staffName: staff1.name,
        roomId: 'room-zen-1',
        date: '2026-12-25',
        startTime: '14:00',
        endTime: '15:00',
        totalBlockMinutes: 85,
        priceVnd: trt.basePriceVnd,
        status: 'CONFIRMED' as const,
        customerName: 'Guest',
        customerPhone: '0900000000',
        notes: '',
        createdAt: '2026-12-20T00:00:00Z',
        isDemo: true as const,
      },
    ];
    const staffHit = checkSpaAppointmentAvailability({
      treatment: trt,
      staff: staff1,
      roomId: 'room-zen-2',
      date: '2026-12-25',
      startTime: '14:30',
      existingAppointments: existing,
    });
    assert.equal(staffHit.available, false);
    assert.equal(staffHit.reason, 'staff_collision');

    const roomHit = checkSpaAppointmentAvailability({
      treatment: trt,
      staff: staff2,
      roomId: 'room-zen-1',
      date: '2026-12-25',
      startTime: '15:00',
      existingAppointments: existing,
    });
    assert.equal(roomHit.available, false);
    assert.equal(roomHit.reason, 'room_collision');
  });

  await test('C4: workshop session switches to waitlist when sold out', () => {
    const ws = DEMO_WORKSHOPS.find((w) => w.waitlistEnabled)!;
    const res = checkWorkshopSession({
      workshop: ws,
      date: '2026-12-25',
      startTime: '09:00',
      participants: 2,
      enrollments: [
        {
          id: 'wse-1',
          reference: 'NWS-1',
          workshopId: ws.id,
          workshopSlug: ws.slug,
          workshopTitle: ws.title.vi,
          date: '2026-12-25',
          startTime: '09:00',
          participants: ws.maxParticipants,
          totalPriceVnd: 100000,
          status: 'CONFIRMED',
          customerName: 'Guest',
          createdAt: '2026-12-20T00:00:00Z',
          isDemo: true,
        },
      ],
    });
    assert.equal(res.available, false);
    assert.equal(res.canWaitlist, true);
    assert.equal(res.remainingSeats, 0);
  });

  // D. Combo Builder, Schedule Conflicts & Group Expense Split
  await test('D1: dynamic combo discount allocation sums EXACTLY to packageDiscountVnd', () => {
    const evalRes = evaluateDynamicCombo({
      lines: [
        { id: 'l1', priceVnd: 333333, category: 'stay' },
        { id: 'l2', priceVnd: 333333, category: 'vehicle' },
        { id: 'l3', priceVnd: 333334, category: 'transfer' },
      ],
      travellers: 3,
    });
    assert.equal(evalRes.eligible, true);
    assert.equal(evalRes.packageDiscountPercent, 12);
    const allocatedSum = evalRes.allocatedDiscounts.reduce((s, a) => s + a.allocatedDiscountVnd, 0);
    assert.equal(allocatedSum, evalRes.packageDiscountVnd);
  });

  await test('D2: schedule conflict detector ignores accommodation/rentals and catches timed overlap', () => {
    const conflicts = detectSmartScheduleConflicts(
      [
        {
          id: 'c1',
          serviceType: 'ACCOMMODATION',
          serviceId: 's1',
          serviceSlug: 's1',
          title: 'Hotel',
          subtitle: '',
          image: '',
          destinationSlug: 'da-lat',
          supplierId: 'sup',
          supplierName: 'Sup',
          date: '2026-12-25',
          startTime: '14:00',
          quantity: 1,
          travellers: 2,
          unitPriceVnd: 1000000,
          baseSubtotalVnd: 1000000,
          serviceFeeVnd: 0,
          depositRequiredVnd: 0,
          payableNowVnd: 1000000,
          payableLaterVnd: 0,
          totalPriceVnd: 1000000,
          confirmationMode: 'INSTANT',
          cancellationPolicy: 'free_24h',
          metadata: {},
          addedAt: '',
        },
        {
          id: 'c2',
          serviceType: 'TOUR',
          serviceId: 't1',
          serviceSlug: 't1',
          title: 'Tour A',
          subtitle: '',
          image: '',
          destinationSlug: 'da-lat',
          supplierId: 'sup',
          supplierName: 'Sup',
          date: '2026-12-25',
          startTime: '14:00',
          endTime: '16:00',
          quantity: 1,
          travellers: 2,
          unitPriceVnd: 500000,
          baseSubtotalVnd: 500000,
          serviceFeeVnd: 0,
          depositRequiredVnd: 0,
          payableNowVnd: 500000,
          payableLaterVnd: 0,
          totalPriceVnd: 500000,
          confirmationMode: 'INSTANT',
          cancellationPolicy: 'free_24h',
          metadata: {},
          addedAt: '',
        },
        {
          id: 'c3',
          serviceType: 'WELLNESS',
          serviceId: 'w1',
          serviceSlug: 'w1',
          title: 'Spa B',
          subtitle: '',
          image: '',
          destinationSlug: 'da-lat',
          supplierId: 'sup',
          supplierName: 'Sup',
          date: '2026-12-25',
          startTime: '16:10',
          endTime: '17:10',
          quantity: 1,
          travellers: 1,
          unitPriceVnd: 400000,
          baseSubtotalVnd: 400000,
          serviceFeeVnd: 0,
          depositRequiredVnd: 0,
          payableNowVnd: 400000,
          payableLaterVnd: 0,
          totalPriceVnd: 400000,
          confirmationMode: 'INSTANT',
          cancellationPolicy: 'free_24h',
          metadata: {},
          addedAt: '',
        },
      ],
      30
    );
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].itemAId, 'c2');
    assert.equal(conflicts[0].itemBId, 'c3');
  });

  await test('D3: group expense split keeps integer net balance sum equal to zero', () => {
    const members = [
      { id: 'm1', name: 'An', role: 'owner' as const },
      { id: 'm2', name: 'Binh', role: 'co_planner' as const },
      { id: 'm3', name: 'Chi', role: 'participant' as const },
    ];
    const balances = computeGroupExpenseBalances(members, [
      {
        id: 'e1',
        title: 'Dinner',
        amountVnd: 100000,
        paidByMemberId: 'm1',
        splitMemberIds: ['m1', 'm2', 'm3'],
        createdAt: '2026-12-20T00:00:00Z',
      },
    ]);
    const netSum = balances.reduce((s, b) => s + b.netBalanceVnd, 0);
    assert.equal(netSum, 0);
  });

  // F. Affiliate, Loyalty & Vouchers
  await test('F1: open redirect validation blocks external and javascript URLs', () => {
    assert.equal(validateReferralDestination('https://evil.example/phish').valid, false);
    assert.equal(validateReferralDestination('//evil.example').valid, false);
    assert.equal(validateReferralDestination('javascript:alert(1)').valid, false);
    assert.equal(validateReferralDestination('/stays/da-lat').valid, true);
    assert.equal(buildReferralUrl({ destinationPath: 'https://bad.test', referralCode: 'AFF1' }), null);
  });

  await test('F2: attribution blocks self-referral and expired clicks', () => {
    const now = Date.parse('2026-12-21T00:00:00Z');
    const resolved = resolveAttributionClick({
      clicks: [
        {
          id: 'c1',
          referralCode: 'SELF1',
          visitorId: 'v',
          destinationPath: '/stays',
          clickedAtIso: '2026-12-20T00:00:00Z',
          expiresAtIso: '2027-01-19T00:00:00Z',
        },
        {
          id: 'c2',
          referralCode: 'EXPIRED1',
          visitorId: 'v',
          destinationPath: '/stays',
          clickedAtIso: '2026-10-01T00:00:00Z',
          expiresAtIso: '2026-11-01T00:00:00Z',
        },
        {
          id: 'c3',
          referralCode: 'VALID1',
          visitorId: 'v',
          destinationPath: '/stays',
          clickedAtIso: '2026-12-19T00:00:00Z',
          expiresAtIso: '2027-01-18T00:00:00Z',
        },
      ],
      customerReferralCode: 'SELF1',
      rule: 'last_click',
      nowMs: now,
    });
    assert.equal(resolved?.referralCode, 'VALID1');
  });

  await test('F3: commission starts ESTIMATED and reverses proportionally on refund without negative values', () => {
    const com = calculateChildCommission({
      orderId: 'o1',
      childReservationId: 'ch1',
      affiliateCode: 'AFF99',
      category: 'spa',
      netEligibleBaseVnd: 1000000,
      attributionRule: 'last_click',
      isCompleted: false,
    });
    assert.equal(com.status, 'ESTIMATED');
    assert.equal(com.commissionAmountVnd, 100000);
    const half = reverseCommissionProportional(com, 500000);
    assert.equal(half.commissionAmountVnd, 50000);
    const full = reverseCommissionProportional(half, 999999);
    assert.equal(full.commissionAmountVnd, 0);
    assert.equal(full.status, 'REVERSED');
  });

  await test('F4: voucher validation rejects expired and tier-locked vouchers', () => {
    const exp = DEMO_WALLET_VOUCHERS.find((v) => v.code === 'EXPIRED50K')!;
    const gold = DEMO_WALLET_VOUCHERS.find((v) => v.code === 'GOLDVIP15')!;
    assert.equal(
      evaluateWalletVoucher({ voucher: exp, eligibleSubtotalVnd: 500000, userTier: 'Explorer' }).reason,
      'voucher_expired'
    );
    assert.equal(
      evaluateWalletVoucher({ voucher: gold, eligibleSubtotalVnd: 1000000, userTier: 'Explorer' }).reason,
      'requires_tier_Gold'
    );
    assert.equal(
      evaluateWalletVoucher({ voucher: gold, eligibleSubtotalVnd: 1000000, userTier: 'Gold' }).valid,
      true
    );
  });

  await test('F5: reward tier progression derives from ledger accurately', () => {
    const sum = computeRewardSummary([
      { id: '1', idempotencyKey: 'k1', kind: 'EARN', points: 9000, description: 'Stay', createdAt: '' },
      { id: '2', idempotencyKey: 'k2', kind: 'REDEEM', points: 1000, description: 'Voucher', createdAt: '' },
    ]);
    assert.equal(sum.availablePoints, 8000);
    assert.equal(sum.tier, 'Gold');
  });

  // G. Event Bus, Remote NOT_CONFIGURED Adapters & Global Search V2
  await test('G1: NTrip Pro remote adapters return explicit NOT_CONFIGURED (never fake remote success)', async () => {
    const venueRes = await remoteNTripProAdapters.venue.listByDestination('da-lat');
    const orderRes = await remoteNTripProAdapters.order.submitOrder('ord-1', 'idem-1');
    const affRes = await remoteNTripProAdapters.affiliate.listCommissions('aff-1');
    assert.equal(venueRes.status, 'NOT_CONFIGURED');
    assert.equal(orderRes.status, 'NOT_CONFIGURED');
    assert.equal(affRes.status, 'NOT_CONFIGURED');
  });

  await test('G2: event bus catalog defines 24 schema v2.0.0 event types', () => {
    assert.equal(ALL_V2_EVENT_TYPES.length, 24);
    const evt = makeV2Event({
      eventType: 'ORDER_CREATED',
      aggregateId: 'ord-1',
      idempotencyKey: 'k-ord-1',
      payload: { totalVnd: 500000 },
    });
    assert.equal(evt.schemaVersion, '2.0.0');
  });

  await test('G3: Vietnamese accent-insensitive Global Search V2 intent parser routes correctly', () => {
    const s1 = parseGlobalSearchIntent('cà phê sữa đá gần tôi');
    assert.equal(s1.detectedCategory, 'coffee');
    assert.equal(s1.nearMe, true);
    assert.equal(s1.targetRoute, '/coffee');

    const s2 = parseGlobalSearchIntent('spa 2 người dưới 500k');
    assert.equal(s2.detectedCategory, 'spa');
    assert.equal(s2.guests, 2);
    assert.equal(s2.maxBudgetVnd, 500000);

    const s3 = parseGlobalSearchIntent('thuê xe điện');
    assert.equal(s3.detectedCategory, 'vehicle');
    assert.equal(s3.targetRoute, '/rentals/electric');
  });

  console.log(`\nNTrip V2.0 Test Suite: ${passed} passed, 0 failed.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
