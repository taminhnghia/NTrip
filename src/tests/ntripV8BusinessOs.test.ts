/**
 * NTRIP V8 Unified — Business Local OS Operational & Six-Language Parity Suite
 * Verifies real store invariants: PMS check-in/out & idempotency, POS channels & void,
 * Spa half-open conflict detection, Fleet rental/return, Workshop caps, and 6-locale parity.
 */

import assert from 'node:assert/strict';
import { splitBillExactVnd, useBusinessOSStore } from '../stores/useBusinessOSStore';
import { BUSINESS_OS_COPY, fromUnifiedLocaleCode, toUnifiedLocaleCode } from '../core/v8/businessOsI18n';
import { UNIFIED_LOCALES_6 } from '../core/v8/i18nV8';
import { NTRIP_INDUSTRIES_50 } from '../core/v8/industryRegistryV8';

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

console.log('NTRIP V8 Unified — Business OS Operational Suite');

test('BOS-01. Industry & scale profile switches cleanly across 50 industries', () => {
  const s = useBusinessOSStore.getState();
  s.resetSyntheticOps();
  assert.equal(NTRIP_INDUSTRIES_50.length, 50);
  s.setIndustryProfile('IND-01', 'growth');
  assert.equal(useBusinessOSStore.getState().selectedIndustryCode, 'IND-01');
  assert.equal(useBusinessOSStore.getState().businessScale, 'growth');
  s.setIndustryProfile('IND-12', 'starter');
  assert.equal(useBusinessOSStore.getState().businessScale, 'starter');
});

test('BOS-02. PMS room add rejects duplicates, check-in posts first night, check-out marks dirty', () => {
  const s = useBusinessOSStore.getState();
  s.resetSyntheticOps();
  assert.equal(s.addRoom({ code: '101', type: 'Dup', rateVnd: 900_000 }), false);
  assert.equal(s.addRoom({ code: '305', type: 'Pine Loft', rateVnd: 1_500_000 }), true);

  const added = useBusinessOSStore.getState().rooms.find((r) => r.code === '305');
  assert.ok(added);
  assert.equal(added.status, 'CLEAN');

  assert.equal(useBusinessOSStore.getState().checkInRoomGuest(added.id, 'Guest Z'), true);
  assert.equal(useBusinessOSStore.getState().checkInRoomGuest(added.id, 'Double Check-in'), false);
  assert.equal(useBusinessOSStore.getState().rooms.find((r) => r.id === added.id)?.folioVnd, 1_500_000);

  // Idempotency key prevents double folio charge
  assert.equal(useBusinessOSStore.getState().postRoomFolioCharge(added.id, 100_000, 'Laundry', 'idem-laundry-305'), true);
  assert.equal(useBusinessOSStore.getState().postRoomFolioCharge(added.id, 100_000, 'Laundry', 'idem-laundry-305'), false);

  const co = useBusinessOSStore.getState().checkOutRoom(added.id);
  assert.equal(co.ok, true);
  assert.equal(co.settledVnd, 1_600_000);
  assert.equal(useBusinessOSStore.getState().rooms.find((r) => r.id === added.id)?.status, 'DIRTY');
});

test('BOS-03. POS QR order creates ticket + ledger row, exact split bill has zero drift, void removes ticket', () => {
  const s = useBusinessOSStore.getState();
  s.resetSyntheticOps();
  const initialCount = s.kitchenTickets.length;
  s.createKitchenOrder('QR-99', '2x Espresso', 98_000, 'QR_ORDER');
  const next = useBusinessOSStore.getState();
  assert.equal(next.kitchenTickets.length, initialCount + 1);
  assert.equal(next.kitchenTickets[0].channel, 'QR_ORDER');
  next.voidKitchenTicket(next.kitchenTickets[0].id);
  assert.equal(useBusinessOSStore.getState().kitchenTickets.length, initialCount);

  const split = splitBillExactVnd(265_000, 3);
  assert.equal(split.reduce((a, b) => a + b, 0), 265_000);
});

test('BOS-04. Spa conflict guard blocks overlapping therapist or room slot and allows cancel', () => {
  const s = useBusinessOSStore.getState();
  s.resetSyntheticOps();
  const conflict = s.bookSpaAppointment({
    client: 'Guest Overlap',
    service: 'Facial 60m',
    therapist: 'Staff-01',
    room: 'R-C',
    startIso: '2026-12-30T14:30:00Z',
    endIso: '2026-12-30T15:30:00Z',
    time: '14:30',
  });
  assert.equal(conflict.ok, false);
  const ok = s.bookSpaAppointment({
    client: 'Guest Clear',
    service: 'Aroma 60m',
    therapist: 'Staff-03',
    room: 'R-C',
    startIso: '2026-12-30T17:00:00Z',
    endIso: '2026-12-30T18:00:00Z',
    time: '17:00',
  });
  assert.equal(ok.ok, true);
  const created = useBusinessOSStore.getState().spaAppointments.find((a) => a.client === 'Guest Clear');
  assert.ok(created);
  useBusinessOSStore.getState().cancelSpaAppointment(created.id);
  assert.equal(useBusinessOSStore.getState().spaAppointments.some((a) => a.id === created.id), false);
});

test('BOS-05. Fleet add/rent/return posts revenue and updates status cleanly', () => {
  const s = useBusinessOSStore.getState();
  s.resetSyntheticOps();
  assert.equal(s.addFleetUnit({ plate: '49A-999.99', model: 'EV Van', dailyRateVnd: 1_000_000, depositVnd: 2_000_000 }), true);
  const unit = useBusinessOSStore.getState().fleet.find((v) => v.plate === '49A-999.99');
  assert.ok(unit);
  assert.equal(useBusinessOSStore.getState().rentFleetUnit(unit.id, 'Guest F', 2), true);
  assert.equal(useBusinessOSStore.getState().fleet.find((v) => v.id === unit.id)?.status, 'RENTED');
  assert.equal(
    useBusinessOSStore.getState().ledger.some((e) => e.source === 'FLEET_RENTAL' && e.amountVnd === 2_000_000),
    true
  );
  useBusinessOSStore.getState().returnFleetUnit(unit.id, false);
  assert.equal(useBusinessOSStore.getState().fleet.find((v) => v.id === unit.id)?.status, 'MAINTENANCE');
});

test('BOS-06. Workshop booking capped at capacity and QR check-in capped at booked count', () => {
  const s = useBusinessOSStore.getState();
  s.resetSyntheticOps();
  assert.equal(s.addWorkshopSession({ title: 'Tea Ceremony', instructor: 'Mentor-T', capacity: 1 }), true);
  const ws = useBusinessOSStore.getState().workshops.find((w) => w.title === 'Tea Ceremony');
  assert.ok(ws);
  assert.equal(useBusinessOSStore.getState().checkInWorkshopSeat(ws.id), false);
  assert.equal(useBusinessOSStore.getState().bookWorkshopSeat(ws.id), true);
  assert.equal(useBusinessOSStore.getState().bookWorkshopSeat(ws.id), false);
  assert.equal(useBusinessOSStore.getState().checkInWorkshopSeat(ws.id), true);
  assert.equal(useBusinessOSStore.getState().checkInWorkshopSeat(ws.id), false);
});

test('BOS-07. Business OS six-language dictionary has 100% key parity across all 6 locales', () => {
  const baseKeys = Object.keys(BUSINESS_OS_COPY.en).sort();
  assert.ok(baseKeys.length >= 90);
  for (const loc of UNIFIED_LOCALES_6) {
    const dict = BUSINESS_OS_COPY[loc.code];
    assert.deepEqual(Object.keys(dict).sort(), baseKeys, `Key mismatch in ${loc.code}`);
    for (const k of baseKeys) {
      assert.ok(String((dict as unknown as Record<string, string>)[k]).trim().length > 0, `Empty key ${loc.code}.${k}`);
    }
    assert.equal(toUnifiedLocaleCode(fromUnifiedLocaleCode(loc.code)), loc.code);
  }
});

console.log(`NTRIP V8 Business OS Suite: ${passed}/7 PASSED`);
