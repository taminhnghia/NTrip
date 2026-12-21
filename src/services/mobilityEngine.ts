/**
 * NTrip Mobility Engine (Phase 04D — V2.0)
 * Separates VehicleListing from physical VehicleUnit, supports extended rental modes,
 * lowest-package recommendation, digital handover state machine, and simulated route estimator.
 */

import type { VehicleItem, VehicleReservationRecord } from '@/types';
import type { MobilityRentalMode, VehicleHandoverStatus, VehicleUnit } from '@/types/v2';
import { intervalsOverlap } from './vehicleAvailabilityService';

export const ALLOWED_HANDOVER_TRANSITIONS: Record<VehicleHandoverStatus, VehicleHandoverStatus[]> = {
  REQUESTED: ['AWAITING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  AWAITING_CONFIRMATION: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['READY_FOR_PICKUP', 'DELIVERED', 'CANCELLED'],
  READY_FOR_PICKUP: ['DELIVERED', 'IN_USE', 'CANCELLED'],
  DELIVERED: ['IN_USE', 'RETURN_PENDING', 'CANCELLED'],
  IN_USE: ['RETURN_PENDING', 'RETURNED'],
  RETURN_PENDING: ['RETURNED'],
  RETURNED: ['INSPECTION'],
  INSPECTION: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransitionHandover(from: VehicleHandoverStatus, to: VehicleHandoverStatus): boolean {
  return ALLOWED_HANDOVER_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Deterministically generates physical VehicleUnit records per listing without exposing private docs */
export function generateVehicleUnits(vehicles: VehicleItem[]): VehicleUnit[] {
  const units: VehicleUnit[] = [];
  for (const v of vehicles) {
    const count = Math.max(1, v.fleetCount);
    for (let i = 0; i < count; i += 1) {
      units.push({
        unitId: `vunit-${v.id}-${i + 1}`,
        listingId: v.id,
        internalFleetCode: `${v.brand.slice(0, 2).toUpperCase()}-${String(i + 1).padStart(2, '0')}`,
        availabilityStatus: 'AVAILABLE',
        currentBranchId: `br-${v.supplierId}-${v.destinationSlug}`,
        maintenanceStatus: i === 0 && v.maintenanceBlocks.length > 0 ? 'SCHEDULED' : 'OK',
        cleaningBufferMinutes: v.turnaroundBufferMinutes,
        deliveryBufferMinutes: 30,
        mileageKm: 1200 + i * 450,
        energyLevelPercent: 90 - (i % 3) * 10,
        handoverStatus: 'CONFIRMED',
      });
    }
  }
  return units;
}

export interface ExtendedVehicleQuote {
  valid: boolean;
  error?: string;
  selectedMode: MobilityRentalMode;
  recommendedMode: MobilityRentalMode;
  recommendedTotalVnd: number;
  savingsVsSelectedVnd: number;
  durationHours: number;
  baseRentalVnd: number;
  extraHelmetFeeVnd: number;
  childSeatFeeVnd: number;
  extraDriverFeeVnd: number;
  deliveryFeeVnd: number;
  airportPickupFeeVnd: number;
  differentReturnFeeVnd: number;
  insuranceFeeVnd: number;
  holidaySurchargeVnd: number;
  cleaningFeeVnd: number;
  chargingFeeVnd: number;
  serviceFeeVnd: number;
  totalRentalFeeVnd: number;
  refundableDepositVnd: number; // Strictly separated from rental fee!
}

export function calculateExtendedVehicleQuote(input: {
  vehicle: VehicleItem;
  startIso: string;
  endIso: string;
  requestedMode?: MobilityRentalMode;
  hotelDelivery?: boolean;
  airportPickup?: boolean;
  differentReturn?: boolean;
  extraHelmets?: number;
  childSeats?: number;
  extraDriver?: boolean;
  insuranceUpgrade?: boolean;
  isHoliday?: boolean;
  includeCharging?: boolean;
  lateReturnHours?: number;
}): ExtendedVehicleQuote {
  const { vehicle, startIso, endIso } = input;
  const s = new Date(startIso.length === 10 ? `${startIso}T09:00` : startIso).getTime();
  const e = new Date(endIso.length === 10 ? `${endIso}T09:00` : endIso).getTime();
  const empty = (error: string): ExtendedVehicleQuote => ({
    valid: false,
    error,
    selectedMode: input.requestedMode ?? 'full_day',
    recommendedMode: 'full_day',
    recommendedTotalVnd: 0,
    savingsVsSelectedVnd: 0,
    durationHours: 0,
    baseRentalVnd: 0,
    extraHelmetFeeVnd: 0,
    childSeatFeeVnd: 0,
    extraDriverFeeVnd: 0,
    deliveryFeeVnd: 0,
    airportPickupFeeVnd: 0,
    differentReturnFeeVnd: 0,
    insuranceFeeVnd: 0,
    holidaySurchargeVnd: 0,
    cleaningFeeVnd: 0,
    chargingFeeVnd: 0,
    serviceFeeVnd: 0,
    totalRentalFeeVnd: 0,
    refundableDepositVnd: 0,
  });
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return empty('invalid_interval');

  const durationHours = Math.max(1, Math.ceil((e - s) / 3600000));
  const days = Math.max(1, Math.ceil(durationHours / 24));
  const lateHours = Math.max(0, Math.round(input.lateReturnHours ?? 0));

  const modePrice = (m: MobilityRentalMode): number => {
    switch (m) {
      case 'hourly':
        return Math.round(durationHours * vehicle.hourlyRateVnd);
      case 'half_day':
        return Math.round(vehicle.dailyRateVnd * 0.65 * Math.max(1, Math.ceil(durationHours / 6)));
      case 'overnight':
        return Math.round(vehicle.dailyRateVnd * 0.78 * Math.max(1, Math.ceil(durationHours / 12)));
      case 'weekly': {
        const w = Math.max(1, Math.ceil(days / 7));
        const disc = Math.max(12, vehicle.weeklyDiscountPercent);
        return Math.round(vehicle.dailyRateVnd * 7 * w * ((100 - disc) / 100));
      }
      case 'monthly': {
        const mo = Math.max(1, Math.ceil(days / 30));
        return Math.round(vehicle.dailyRateVnd * 30 * mo * 0.62);
      }
      case 'rolling_24h':
      case 'calendar_day':
      case 'full_day':
      default:
        return Math.round(days * vehicle.dailyRateVnd);
    }
  };

  const candidates: MobilityRentalMode[] = ['hourly', 'half_day', 'full_day', 'rolling_24h', 'weekly', 'monthly'];
  let bestMode: MobilityRentalMode = 'full_day';
  let bestBase = Number.POSITIVE_INFINITY;
  for (const m of candidates) {
    if (m === 'hourly' && durationHours > 12) continue;
    if (m === 'half_day' && durationHours > 6) continue;
    if (m === 'weekly' && days < 5) continue;
    if (m === 'monthly' && days < 20) continue;
    const p = modePrice(m);
    if (p < bestBase) {
      bestBase = p;
      bestMode = m;
    }
  }

  const selectedMode = input.requestedMode ?? bestMode;
  const baseRentalVnd = modePrice(selectedMode) + lateHours * Math.round(vehicle.hourlyRateVnd * 1.25);

  const extraHelmetFeeVnd = Math.max(0, Math.trunc(input.extraHelmets ?? 0)) * 20000;
  const childSeatFeeVnd = Math.max(0, Math.trunc(input.childSeats ?? 0)) * 50000 * days;
  const extraDriverFeeVnd = input.extraDriver ? 100000 * days : 0;
  const deliveryFeeVnd = input.hotelDelivery && vehicle.hotelDeliveryAvailable ? Math.round(vehicle.hotelDeliveryFeeVnd) : 0;
  const airportPickupFeeVnd = input.airportPickup && vehicle.airportPickupAvailable ? Math.round(vehicle.airportPickupFeeVnd) : 0;
  const differentReturnFeeVnd = input.differentReturn && vehicle.differentReturnAllowed ? Math.round(vehicle.differentReturnFeeVnd) : 0;
  const insuranceFeeVnd = input.insuranceUpgrade ? Math.round(days * vehicle.insuranceUpgradePerDayVnd) : 0;
  const holidaySurchargeVnd = input.isHoliday ? Math.round(baseRentalVnd * 0.2) : 0;
  const cleaningFeeVnd = vehicle.kind === 'car' ? 50000 : 0;
  const chargingFeeVnd = vehicle.fuel === 'electric' && input.includeCharging ? 30000 * days : 0;

  const subtotal =
    baseRentalVnd +
    extraHelmetFeeVnd +
    childSeatFeeVnd +
    extraDriverFeeVnd +
    deliveryFeeVnd +
    airportPickupFeeVnd +
    differentReturnFeeVnd +
    insuranceFeeVnd +
    holidaySurchargeVnd +
    cleaningFeeVnd +
    chargingFeeVnd;
  const serviceFeeVnd = Math.round(subtotal * 0.04);
  const totalRentalFeeVnd = subtotal + serviceFeeVnd;

  const recTotal = Math.round((bestBase + (subtotal - baseRentalVnd)) * 1.04);

  return {
    valid: true,
    selectedMode,
    recommendedMode: bestMode,
    recommendedTotalVnd: recTotal,
    savingsVsSelectedVnd: Math.max(0, totalRentalFeeVnd - recTotal),
    durationHours,
    baseRentalVnd,
    extraHelmetFeeVnd,
    childSeatFeeVnd,
    extraDriverFeeVnd,
    deliveryFeeVnd,
    airportPickupFeeVnd,
    differentReturnFeeVnd,
    insuranceFeeVnd,
    holidaySurchargeVnd,
    cleaningFeeVnd,
    chargingFeeVnd,
    serviceFeeVnd,
    totalRentalFeeVnd,
    refundableDepositVnd: Math.round(vehicle.securityDepositVnd),
  };
}

/** Checks whether a specific physical VehicleUnit can be assigned without overlapping existing rentals */
export function isPhysicalVehicleUnitFree(input: {
  unit: VehicleUnit;
  startIso: string;
  endIso: string;
  reservations: VehicleReservationRecord[];
  assignedUnitMap: Record<string, string>;
}): boolean {
  if (input.unit.availabilityStatus === 'OUT_OF_SERVICE' || input.unit.maintenanceStatus === 'IN_SERVICE') {
    return false;
  }
  const s = new Date(input.startIso).getTime();
  const e = new Date(input.endIso).getTime() + (input.unit.cleaningBufferMinutes + input.unit.deliveryBufferMinutes) * 60000;
  for (const r of input.reservations) {
    if (r.status === 'CANCELLED' || r.status === 'REFUNDED') continue;
    if (input.assignedUnitMap[r.id] !== input.unit.unitId) continue;
    const rs = new Date(r.startIso).getTime();
    const re = new Date(r.endIso).getTime() + r.turnaroundBufferMinutes * 60000;
    if (intervalsOverlap(s, e, rs, re)) return false;
  }
  return true;
}

/**
 * Simulated Demo Route Estimator (NO fake live GPS, traffic, or flight tracking!).
 */
export function estimateDemoRoute(input: {
  origin: string;
  destination: string;
  extraStopsCount?: number;
}): { estimatedDistanceKm: number; estimatedDurationMinutes: number; isSimulatedEstimate: true } {
  const seedStr = `${input.origin.trim().toLowerCase()}|${input.destination.trim().toLowerCase()}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 10000;
  }
  const baseKm = 8 + (hash % 28) + (input.extraStopsCount ?? 0) * 6;
  const durationMin = Math.round(baseKm * 2.4) + (input.extraStopsCount ?? 0) * 15;
  return {
    estimatedDistanceKm: baseKm,
    estimatedDurationMinutes: Math.max(15, durationMin),
    isSimulatedEstimate: true,
  };
}
