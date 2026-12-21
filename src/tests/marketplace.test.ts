import assert from 'node:assert/strict';
import { addDays, format } from 'date-fns';
import { DEMO_PARTNERS } from '../data/partnersData';
import { DEMO_TOURS } from '../data/toursData';
import { DEMO_TICKETS } from '../data/ticketsData';
import { DEMO_VEHICLES } from '../data/vehiclesData';
import { DEMO_TRANSFERS } from '../data/transfersData';
import { DEMO_VENUES, DEMO_LOCAL_PRODUCTS } from '../data/diningWellnessData';
import { DEMO_PACKAGES } from '../data/packagesData';
import { DEMO_DEALS } from '../data/contentData';
import {
  getTourDepartureSlots,
  checkTourAvailability,
  calculateTourPrice,
  computeRefundByPolicy,
} from '../services/tourAvailabilityService';
import {
  intervalsOverlap,
  checkVehicleAvailability,
  calculateVehicleRentalQuote,
} from '../services/vehicleAvailabilityService';
import {
  validateAndPriceTicket,
  calculateTransferQuote,
  buildDemoQrMatrix,
} from '../services/ticketTransferService';
import {
  calculateCartTotals,
  groupCartItems,
  detectCartTimeConflicts,
} from '../services/serviceCartService';
import {
  buildTravelOrder,
  cancelSingleChildReservation,
} from '../services/travelOrderService';
import { useMarketplaceStore } from '../stores/useMarketplaceStore';
import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';
import type { SmartCartItem, TourReservationRecord, VehicleReservationRecord } from '../types';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    throw err;
  }
}

const FUTURE_DATE = format(addDays(new Date(), 10), 'yyyy-MM-dd');
const FUTURE_DATE_2 = format(addDays(new Date(), 12), 'yyyy-MM-dd');

function makeCartItem(overrides: Partial<SmartCartItem>): SmartCartItem {
  return {
    id: `item-${Math.random().toString(36).slice(2, 7)}`,
    serviceType: 'TOUR',
    serviceId: DEMO_TOURS[0].id,
    serviceSlug: DEMO_TOURS[0].slug,
    title: DEMO_TOURS[0].title.en,
    subtitle: 'Demo item',
    image: DEMO_TOURS[0].images[0],
    destinationSlug: DEMO_TOURS[0].destinationSlug,
    supplierId: DEMO_TOURS[0].supplierId,
    supplierName: 'Demo Partner',
    date: FUTURE_DATE,
    startTime: DEMO_TOURS[0].baseSlotTimes[0],
    quantity: 1,
    travellers: 2,
    unitPriceVnd: 500000,
    baseSubtotalVnd: 1000000,
    serviceFeeVnd: 50000,
    depositRequiredVnd: 0,
    totalPriceVnd: 1050000,
    payableNowVnd: 1050000,
    payableLaterVnd: 0,
    confirmationMode: 'INSTANT',
    cancellationPolicy: 'free_24h',
    metadata: { adults: 2, children: 0, infants: 0, durationHours: 3 },
    addedAt: new Date().toISOString(),
    ...overrides,
  };
}

// 1. Seeded demo catalog integrity & honest partner flags
test('Demo catalogs exist and never claim verified real-world partnerships', () => {
  assert.ok(DEMO_PARTNERS.length >= 6);
  assert.ok(DEMO_TOURS.length >= 6);
  assert.ok(DEMO_TICKETS.length >= 5);
  assert.ok(DEMO_VEHICLES.length >= 6);
  assert.ok(DEMO_TRANSFERS.length >= 5);
  assert.ok(DEMO_VENUES.length >= 6);
  assert.ok(DEMO_LOCAL_PRODUCTS.length >= 3);
  assert.ok(DEMO_PACKAGES.length >= 3);
  for (const p of DEMO_PARTNERS) {
    assert.equal(p.isDemoPartner, true);
    assert.equal(p.verifiedPartnership, false);
  }
});

// 2. Tour slot capacity & overbooking prevention
test('Tour departure slots enforce capacity and prevent overbooking', () => {
  const tour = DEMO_TOURS[0];
  const time = tour.baseSlotTimes[0];
  const slots = getTourDepartureSlots(tour, FUTURE_DATE, []);
  assert.ok(slots.length > 0);
  const firstSlot = slots[0];
  const remaining = firstSlot.capacity - firstSlot.booked;
  assert.ok(remaining > 0);

  const okCheck = checkTourAvailability({
    tour,
    date: FUTURE_DATE,
    time,
    adults: Math.min(2, remaining),
    children: 0,
    reservations: [],
  });
  assert.equal(okCheck.available, true);

  const blocker: TourReservationRecord = {
    id: 'trec-full',
    reference: 'NTR-FULL',
    tourId: tour.id,
    date: FUTURE_DATE,
    time,
    adults: remaining,
    children: 0,
    infants: 0,
    status: 'CONFIRMED',
    childReservationId: 'res-full',
  };
  const blockedCheck = checkTourAvailability({
    tour,
    date: FUTURE_DATE,
    time,
    adults: 1,
    children: 0,
    reservations: [blocker],
  });
  assert.equal(blockedCheck.available, false);
  assert.equal(blockedCheck.reason, 'insufficient_capacity');

  // Cancelled reservation frees capacity again
  const freedCheck = checkTourAvailability({
    tour,
    date: FUTURE_DATE,
    time,
    adults: 1,
    children: 0,
    reservations: [{ ...blocker, status: 'CANCELLED' }],
  });
  assert.equal(freedCheck.available, true);
});

// 3. Tour pricing & supplier confirmation honesty
test('Tour pricing flags SUPPLIER_CONFIRMATION accurately', () => {
  const instantTour = DEMO_TOURS.find((t) => t.confirmationMode === 'INSTANT')!;
  const pendingTour = DEMO_TOURS.find((t) => t.confirmationMode === 'SUPPLIER_CONFIRMATION')!;
  assert.ok(instantTour && pendingTour);

  const p1 = calculateTourPrice({ tour: instantTour, adults: 2, children: 1, infants: 1 });
  assert.equal(p1.requiresSupplierConfirmation, false);
  assert.equal(p1.participantsCount, 4);
  assert.equal(p1.totalVnd, p1.subtotalVnd + p1.serviceFeeVnd);

  const p2 = calculateTourPrice({ tour: pendingTour, adults: 2, children: 0 });
  assert.equal(p2.requiresSupplierConfirmation, true);
});

// 4. Independent vehicle timestamp overlap engine + turnaround buffer
test('Vehicle overlap engine checks [start, end + buffer) independently of nights', () => {
  assert.equal(intervalsOverlap(10, 20, 20, 30), false);
  assert.equal(intervalsOverlap(10, 21, 20, 30), true);

  const baseVehicle = DEMO_VEHICLES.find((v) => v.maintenanceBlocks.length === 0)!;
  const singleFleet = { ...baseVehicle, fleetCount: 1, turnaroundBufferMinutes: 60 };
  const startIso = `${FUTURE_DATE}T09:00`;
  const endIso = `${FUTURE_DATE}T12:00`;

  const existing: VehicleReservationRecord = {
    id: 'vr-1',
    reference: 'NTS-001',
    vehicleId: singleFleet.id,
    startIso,
    endIso,
    turnaroundBufferMinutes: 60,
    status: 'CONFIRMED',
    childReservationId: 'cr-1',
  };

  // Same-day 12:30 pickup collides with 60-min turnaround buffer (ends 13:00)!
  const bufferConflict = checkVehicleAvailability({
    vehicle: singleFleet,
    startIso: `${FUTURE_DATE}T12:30`,
    endIso: `${FUTURE_DATE}T16:00`,
    existingReservations: [existing],
  });
  assert.equal(bufferConflict.available, false);
  assert.equal(bufferConflict.reason, 'fleet_exhausted');

  // Same-day 13:00 pickup clears turnaround buffer cleanly (not blocked by midnight night math!)
  const clearSlot = checkVehicleAvailability({
    vehicle: singleFleet,
    startIso: `${FUTURE_DATE}T13:00`,
    endIso: `${FUTURE_DATE}T16:00`,
    existingReservations: [existing],
  });
  assert.equal(clearSlot.available, true);

  // Under 60 minutes rejected
  const tooShort = checkVehicleAvailability({
    vehicle: singleFleet,
    startIso: `${FUTURE_DATE}T14:00`,
    endIso: `${FUTURE_DATE}T14:30`,
    existingReservations: [],
  });
  assert.equal(tooShort.available, false);
  assert.equal(tooShort.reason, 'duration_too_short');
});

// 5. Vehicle maintenance block detection
test('Vehicle maintenance block reduces available fleet units', () => {
  const maintVeh = DEMO_VEHICLES.find((v) => v.maintenanceBlocks.length > 0)!;
  assert.ok(maintVeh);
  const block = maintVeh.maintenanceBlocks[0];
  const check = checkVehicleAvailability({
    vehicle: { ...maintVeh, fleetCount: 1 },
    startIso: block.startIso,
    endIso: block.endIso,
    existingReservations: [],
  });
  assert.equal(check.available, false);
  assert.equal(check.blockedByMaintenance, true);
  assert.equal(check.reason, 'maintenance_block');
});

// 6. Vehicle hourly, daily, weekly billing & separated refundable deposit
test('Vehicle quote separates refundable deposit and supports hourly/daily/weekly modes', () => {
  const v = DEMO_VEHICLES.find((x) => x.rentalModels.includes('hourly'))!;
  assert.ok(v);

  const hourly = calculateVehicleRentalQuote({
    vehicle: v,
    startIso: `${FUTURE_DATE}T09:00`,
    endIso: `${FUTURE_DATE}T12:00`,
    hotelDelivery: true,
    insuranceUpgrade: true,
  });
  assert.equal(hourly.valid, true);
  assert.equal(hourly.billingMode, 'hourly');
  assert.equal(hourly.refundableDepositVnd, v.securityDepositVnd);
  assert.equal(hourly.payableNowVnd, hourly.totalRentalFeeVnd);

  const weeklyEnd = format(addDays(new Date(), 18), 'yyyy-MM-dd');
  const weekly = calculateVehicleRentalQuote({
    vehicle: v,
    startIso: `${FUTURE_DATE}T09:00`,
    endIso: `${weeklyEnd}T09:00`,
  });
  assert.equal(weekly.valid, true);
  assert.equal(weekly.billingMode, 'weekly');
  assert.ok(weekly.weeklyDiscountVnd > 0);
});

// 7. Ticket timed/open-date validation & deterministic demo QR matrix
test('Ticket validation enforces timed slots and produces deterministic 21x21 QR matrix', () => {
  const timed = DEMO_TICKETS.find((t) => t.validityType === 'TIMED_ENTRY')!;
  const open = DEMO_TICKETS.find((t) => t.validityType === 'OPEN_DATE')!;
  assert.ok(timed && open);

  const missingSlot = validateAndPriceTicket({
    ticket: timed,
    option: timed.options[0],
    quantity: 2,
    date: FUTURE_DATE,
    timeSlot: '',
  });
  assert.equal(missingSlot.valid, false);
  assert.equal(missingSlot.reason, 'slot_required');

  const validOpen = validateAndPriceTicket({
    ticket: open,
    option: open.options[0],
    quantity: 1,
  });
  assert.equal(validOpen.valid, true);
  assert.ok(validOpen.validUntilIso.length === 10);

  const qr1 = buildDemoQrMatrix('NTRIP-DEMO|TEST-1');
  const qr2 = buildDemoQrMatrix('NTRIP-DEMO|TEST-1');
  const qr3 = buildDemoQrMatrix('NTRIP-DEMO|TEST-2');
  assert.equal(qr1.length, 21);
  assert.deepEqual(qr1, qr2);
  assert.notDeepEqual(qr1, qr3);
});

// 8. Transfer passenger/luggage limits & night surcharge
test('Transfer quote enforces passenger/luggage capacity and applies night surcharge', () => {
  const trf = DEMO_TRANSFERS[0];
  const overPax = calculateTransferQuote({
    transfer: trf,
    pickupTime: '10:00',
    passengers: trf.maxPassengers + 1,
    luggage: 0,
  });
  assert.equal(overPax.valid, false);
  assert.equal(overPax.reason, 'exceeds_passengers');

  const overBag = calculateTransferQuote({
    transfer: trf,
    pickupTime: '10:00',
    passengers: 1,
    luggage: trf.maxLuggage + 1,
  });
  assert.equal(overBag.valid, false);
  assert.equal(overBag.reason, 'exceeds_luggage');

  const night = calculateTransferQuote({
    transfer: trf,
    pickupTime: '23:30',
    passengers: 2,
    luggage: 1,
    roundTrip: true,
  });
  assert.equal(night.valid, true);
  assert.equal(night.nightSurchargeApplied, true);
  assert.equal(night.nightSurchargeVnd, trf.nightSurchargeVnd);
});

// 9. Smart cart grouping, deposit separation & time conflict detection
test('Smart cart groups items, separates deposits, and detects overlapping activities', () => {
  const a = makeCartItem({
    id: 'c1',
    destinationSlug: 'da-lat',
    date: FUTURE_DATE,
    startTime: '09:00',
    supplierName: 'Alpha Demo',
    depositRequiredVnd: 500000,
    metadata: { durationHours: 3 },
  });
  const b = makeCartItem({
    id: 'c2',
    serviceType: 'WELLNESS',
    destinationSlug: 'da-lat',
    date: FUTURE_DATE,
    startTime: '10:30',
    supplierName: 'Beta Demo',
    depositRequiredVnd: 0,
    metadata: { durationHours: 2 },
  });
  const c = makeCartItem({
    id: 'c3',
    serviceType: 'MOTORBIKE_RENTAL',
    destinationSlug: 'phu-quoc',
    date: FUTURE_DATE,
    startTime: '09:00',
    supplierName: 'Beta Demo',
    depositRequiredVnd: 1000000,
  });

  const totals = calculateCartTotals([a, b, c], { deals: DEMO_DEALS, paymentMode: 'DEMO_FULL' });
  assert.equal(totals.refundableDepositsVnd, 1500000);
  assert.equal(totals.totalPayableVnd, totals.subtotalVnd + totals.serviceFeesVnd);

  assert.equal(groupCartItems([a, b, c], 'destination').length, 2);
  assert.equal(groupCartItems([a, b, c], 'supplier').length, 2);

  const conflicts = detectCartTimeConflicts([a, b, c]);
  // Only timed activities a & b overlap; rental c is excluded from activity conflict false positives
  assert.equal(conflicts.length, 1);
  assert.ok(conflicts[0].overlapMinutes === 90);
});

// 10. Multi-service TravelOrder refuses partial failure instead of silently dropping items
test('buildTravelOrder refuses unavailable cart items without silently dropping them', () => {
  const validItem = makeCartItem({
    id: 'ok-1',
    serviceType: 'ATTRACTION_TICKET',
    serviceId: DEMO_TICKETS[0].id,
    serviceSlug: DEMO_TICKETS[0].slug,
    confirmationMode: 'INSTANT',
    metadata: { validityType: DEMO_TICKETS[0].validityType },
  });
  const brokenItem = makeCartItem({
    id: 'bad-1',
    serviceType: 'TOUR',
    serviceId: 'non-existent-tour-id',
  });

  const res = buildTravelOrder({
    items: [validItem, brokenItem],
    customerName: 'Demo User',
    customerEmail: 'demo@example.com',
    customerPhone: '0901234567',
    paymentMethod: 'DEMO_FULL',
    deals: DEMO_DEALS,
    existingTourReservations: [],
    existingVehicleReservations: [],
  });

  assert.equal(res.ok, false);
  assert.equal(res.order, undefined);
  assert.equal(res.report.availableItems.length, 1);
  assert.equal(res.report.failedItems.length, 1);
  assert.equal(res.report.failedItems[0].item.id, 'bad-1');
});

// 11. Pending supplier confirmation never shown as confirmed & demo voucher stamped invalid
test('Pending tour stays PENDING_CONFIRMATION and instant voucher is stamped invalid for real entry', () => {
  const instantTicket = DEMO_TICKETS[0];
  const pendingTour = DEMO_TOURS.find((t) => t.confirmationMode === 'SUPPLIER_CONFIRMATION')!;
  const res = buildTravelOrder({
    items: [
      makeCartItem({
        serviceType: 'ATTRACTION_TICKET',
        serviceId: instantTicket.id,
        serviceSlug: instantTicket.slug,
        confirmationMode: 'INSTANT',
        metadata: { validityType: instantTicket.validityType },
      }),
      makeCartItem({
        serviceType: 'TOUR',
        serviceId: pendingTour.id,
        serviceSlug: pendingTour.slug,
        startTime: pendingTour.baseSlotTimes[0],
        confirmationMode: 'SUPPLIER_CONFIRMATION',
        metadata: { adults: 2, children: 0, infants: 0 },
      }),
    ],
    customerName: 'Traveller Test',
    customerEmail: 'test@example.com',
    customerPhone: '0909998888',
    paymentMethod: 'DEMO_FULL',
    deals: DEMO_DEALS,
    existingTourReservations: [],
    existingVehicleReservations: [],
  });

  assert.equal(res.ok, true);
  assert.equal(res.order!.overallStatus, 'PARTIALLY_PENDING');
  const pendingChild = res.childReservations!.find((c) => c.serviceId === pendingTour.id)!;
  assert.equal(pendingChild.bookingStatus, 'PENDING_CONFIRMATION');
  assert.equal(pendingChild.voucherId, undefined);
  assert.ok(res.vouchers!.length === 1);
  assert.equal(res.vouchers![0].isDemoInvalidForRealEntry, true);

  // Independent child cancellation & refund calc
  const refundCheck = computeRefundByPolicy('free_24h', 1000000, FUTURE_DATE_2);
  assert.equal(refundCheck.refundableAmountVnd, 1000000);
  const cancelled = cancelSingleChildReservation(pendingChild);
  assert.equal(cancelled.bookingStatus, 'CANCELLED');
  assert.equal(cancelled.paymentStatus, 'REFUND_PENDING');
  assert.equal(cancelled.refundStatus, 'REQUESTED');
  assert.ok(cancelled.refundableAmountVnd > 0);
});

// 12. Zustand marketplace store lifecycle
test('useMarketplaceStore handles add, save-for-later, submit, supplier confirm, and cancel', () => {
  const store = useMarketplaceStore.getState();
  store.resetMarketplace();

  const pendingTour = DEMO_TOURS.find((t) => t.confirmationMode === 'SUPPLIER_CONFIRMATION')!;
  const added = store.addToCart({
    serviceType: 'TOUR',
    serviceId: pendingTour.id,
    serviceSlug: pendingTour.slug,
    title: pendingTour.title.en,
    subtitle: 'Store test',
    image: pendingTour.images[0],
    destinationSlug: pendingTour.destinationSlug,
    supplierId: pendingTour.supplierId,
    supplierName: 'Demo Partner',
    date: FUTURE_DATE,
    startTime: pendingTour.baseSlotTimes[0],
    quantity: 1,
    travellers: 2,
    unitPriceVnd: pendingTour.adultPriceVnd,
    baseSubtotalVnd: pendingTour.adultPriceVnd * 2,
    serviceFeeVnd: Math.round(pendingTour.adultPriceVnd * 2 * 0.05),
    depositRequiredVnd: 0,
    totalPriceVnd: Math.round(pendingTour.adultPriceVnd * 2 * 1.05),
    payableNowVnd: Math.round(pendingTour.adultPriceVnd * 2 * 1.05),
    payableLaterVnd: 0,
    confirmationMode: 'SUPPLIER_CONFIRMATION',
    cancellationPolicy: 'free_24h',
    metadata: { adults: 2, children: 0, infants: 0 },
  });

  store.saveCartItemForLater(added.id);
  assert.equal(useMarketplaceStore.getState().smartCart.length, 0);
  assert.equal(useMarketplaceStore.getState().savedForLaterCart.length, 1);

  store.moveSavedToCart(added.id);
  assert.equal(useMarketplaceStore.getState().smartCart.length, 1);

  const submitted = useMarketplaceStore.getState().submitTravelOrder({
    customerName: 'Store Tester',
    customerEmail: 'store@example.com',
    customerPhone: '0911222333',
    paymentMethod: 'DEMO_FULL',
  });
  assert.equal(submitted.ok, true);
  assert.equal(useMarketplaceStore.getState().smartCart.length, 0);
  const childId = useMarketplaceStore.getState().childReservations[0].id;
  assert.equal(useMarketplaceStore.getState().childReservations[0].bookingStatus, 'PENDING_CONFIRMATION');

  useMarketplaceStore.getState().simulateSupplierConfirm(childId);
  assert.equal(useMarketplaceStore.getState().childReservations[0].bookingStatus, 'CONFIRMED');
  assert.equal(useMarketplaceStore.getState().travelOrders[0].overallStatus, 'CONFIRMED');

  useMarketplaceStore.getState().cancelChildReservation(childId);
  assert.equal(useMarketplaceStore.getState().travelOrders[0].overallStatus, 'CANCELLED');

  useMarketplaceStore.getState().resetMarketplace();
  assert.equal(useMarketplaceStore.getState().travelOrders.length, 0);
});

// 13. 4-language mkt.* parity
test('All 4 locales contain identical non-empty mkt.* translation keys', () => {
  const viKeys = Object.keys(vi.mkt).sort();
  const enKeys = Object.keys(en.mkt).sort();
  const zhKeys = Object.keys(zh.mkt).sort();
  const jaKeys = Object.keys(ja.mkt).sort();
  assert.ok(viKeys.length >= 170);
  assert.deepEqual(enKeys, viKeys);
  assert.deepEqual(zhKeys, viKeys);
  assert.deepEqual(jaKeys, viKeys);
  for (const k of viKeys) {
    assert.ok((vi.mkt as Record<string, string>)[k]?.trim().length > 0, `Empty vi.mkt.${k}`);
    assert.ok((en.mkt as Record<string, string>)[k]?.trim().length > 0, `Empty en.mkt.${k}`);
    assert.ok((zh.mkt as Record<string, string>)[k]?.trim().length > 0, `Empty zh.mkt.${k}`);
    assert.ok((ja.mkt as Record<string, string>)[k]?.trim().length > 0, `Empty ja.mkt.${k}`);
  }
});

console.log(`\nALL ${passed}/${passed} MARKETPLACE TESTS PASSED`);
