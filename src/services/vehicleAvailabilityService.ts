import type { VehicleItem, VehicleReservationRecord } from '@/types';

/**
 * Independent timestamp-based vehicle rental availability & pricing engine.
 * IMPORTANT: Never uses accommodation check-in/check-out night math!
 * Every overlap check evaluates [startMs, endMs + turnaroundBufferMs) intervals.
 */

export interface VehicleAvailabilityResult {
  available: boolean;
  reason?: 'invalid_interval' | 'duration_too_short' | 'maintenance_block' | 'fleet_exhausted';
  availableUnits: number;
  fleetCount: number;
  durationMinutes: number;
  blockedByMaintenance: boolean;
  overlappingCount: number;
}

export interface VehiclePriceQuote {
  valid: boolean;
  error?: string;
  billingMode: 'hourly' | 'daily' | 'weekly';
  durationHours: number;
  billableUnits: number;
  baseRentalVnd: number;
  weeklyDiscountVnd: number;
  hotelDeliveryFeeVnd: number;
  airportPickupFeeVnd: number;
  differentReturnFeeVnd: number;
  insuranceFeeVnd: number;
  serviceFeeVnd: number;
  rentalSubtotalVnd: number;
  totalRentalFeeVnd: number;
  refundableDepositVnd: number; // Strictly separated from rental fee
  payableNowVnd: number; // Rental fee payable now (deposit held/refundable separately)
}

function toTimestamp(isoLocal: string): number {
  if (!isoLocal) return Number.NaN;
  const normalized = isoLocal.length === 10 ? `${isoLocal}T09:00` : isoLocal;
  const parsed = new Date(normalized).getTime();
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function intervalsOverlap(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  return aStartMs < bEndMs && bStartMs < aEndMs;
}

export function checkVehicleAvailability(input: {
  vehicle: VehicleItem;
  startIso: string;
  endIso: string;
  existingReservations?: VehicleReservationRecord[];
  requestedUnits?: number;
}): VehicleAvailabilityResult {
  const { vehicle, startIso, endIso, existingReservations = [], requestedUnits = 1 } = input;
  const startMs = toTimestamp(startIso);
  const endMs = toTimestamp(endIso);
  const bufferMs = Math.max(0, vehicle.turnaroundBufferMinutes) * 60000;

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return {
      available: false,
      reason: 'invalid_interval',
      availableUnits: 0,
      fleetCount: vehicle.fleetCount,
      durationMinutes: 0,
      blockedByMaintenance: false,
      overlappingCount: 0,
    };
  }

  const durationMinutes = Math.round((endMs - startMs) / 60000);
  if (durationMinutes < 60) {
    return {
      available: false,
      reason: 'duration_too_short',
      availableUnits: 0,
      fleetCount: vehicle.fleetCount,
      durationMinutes,
      blockedByMaintenance: false,
      overlappingCount: 0,
    };
  }

  // Maintenance blocks reduce available units by 1 per overlapping block
  const maintOverlaps = vehicle.maintenanceBlocks.filter((block) => {
    const bStart = toTimestamp(block.startIso);
    const bEnd = toTimestamp(block.endIso);
    return Number.isFinite(bStart) && Number.isFinite(bEnd) && intervalsOverlap(startMs, endMs + bufferMs, bStart, bEnd);
  }).length;

  // Existing confirmed/pending reservations occupy [resStart, resEnd + turnaroundBuffer)
  const resOverlaps = existingReservations.filter((r) => {
    if (r.vehicleId !== vehicle.id) return false;
    if (r.status === 'CANCELLED' || r.status === 'REFUNDED') return false;
    const rStart = toTimestamp(r.startIso);
    const rEnd = toTimestamp(r.endIso);
    const rBuf = Math.max(vehicle.turnaroundBufferMinutes, r.turnaroundBufferMinutes) * 60000;
    return Number.isFinite(rStart) && Number.isFinite(rEnd) && intervalsOverlap(startMs, endMs + bufferMs, rStart, rEnd + rBuf);
  }).length;

  const occupied = maintOverlaps + resOverlaps;
  const availableUnits = Math.max(0, vehicle.fleetCount - occupied);

  if (availableUnits < requestedUnits) {
    return {
      available: false,
      reason: maintOverlaps > 0 && resOverlaps === 0 ? 'maintenance_block' : 'fleet_exhausted',
      availableUnits,
      fleetCount: vehicle.fleetCount,
      durationMinutes,
      blockedByMaintenance: maintOverlaps > 0,
      overlappingCount: resOverlaps,
    };
  }

  return {
    available: true,
    availableUnits,
    fleetCount: vehicle.fleetCount,
    durationMinutes,
    blockedByMaintenance: maintOverlaps > 0,
    overlappingCount: resOverlaps,
  };
}

export function calculateVehicleRentalQuote(input: {
  vehicle: VehicleItem;
  startIso: string;
  endIso: string;
  hotelDelivery?: boolean;
  airportPickup?: boolean;
  differentReturn?: boolean;
  insuranceUpgrade?: boolean;
}): VehiclePriceQuote {
  const { vehicle, startIso, endIso } = input;
  const startMs = toTimestamp(startIso);
  const endMs = toTimestamp(endIso);

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return {
      valid: false,
      error: 'invalid_interval',
      billingMode: 'daily',
      durationHours: 0,
      billableUnits: 0,
      baseRentalVnd: 0,
      weeklyDiscountVnd: 0,
      hotelDeliveryFeeVnd: 0,
      airportPickupFeeVnd: 0,
      differentReturnFeeVnd: 0,
      insuranceFeeVnd: 0,
      serviceFeeVnd: 0,
      rentalSubtotalVnd: 0,
      totalRentalFeeVnd: 0,
      refundableDepositVnd: 0,
      payableNowVnd: 0,
    };
  }

  const exactHours = (endMs - startMs) / 3600000;
  const durationHours = Math.max(1, Math.ceil(exactHours));

  // Choose honest billing model based on timestamp duration (never midnight night counts)
  let billingMode: 'hourly' | 'daily' | 'weekly' = 'daily';
  let billableUnits = 1;
  let baseRentalVnd = 0;
  let weeklyDiscountVnd = 0;

  if (durationHours <= 6 && vehicle.rentalModels.includes('hourly')) {
    billingMode = 'hourly';
    billableUnits = durationHours;
    baseRentalVnd = Math.min(durationHours * vehicle.hourlyRateVnd, vehicle.dailyRateVnd);
  } else {
    const days = Math.max(1, Math.ceil(durationHours / 24));
    billableUnits = days;
    baseRentalVnd = days * vehicle.dailyRateVnd;
    if (days >= 7 && vehicle.weeklyDiscountPercent > 0) {
      billingMode = 'weekly';
      weeklyDiscountVnd = Math.round((baseRentalVnd * vehicle.weeklyDiscountPercent) / 100);
    }
  }

  const insuranceDays = Math.max(1, Math.ceil(durationHours / 24));
  const hotelDeliveryFeeVnd = input.hotelDelivery && vehicle.hotelDeliveryAvailable ? vehicle.hotelDeliveryFeeVnd : 0;
  const airportPickupFeeVnd = input.airportPickup && vehicle.airportPickupAvailable ? vehicle.airportPickupFeeVnd : 0;
  const differentReturnFeeVnd = input.differentReturn && vehicle.differentReturnAllowed ? vehicle.differentReturnFeeVnd : 0;
  const insuranceFeeVnd = input.insuranceUpgrade ? insuranceDays * vehicle.insuranceUpgradePerDayVnd : 0;

  const rentalSubtotalVnd =
    Math.max(0, baseRentalVnd - weeklyDiscountVnd) +
    hotelDeliveryFeeVnd +
    airportPickupFeeVnd +
    differentReturnFeeVnd +
    insuranceFeeVnd;
  const serviceFeeVnd = Math.round(rentalSubtotalVnd * 0.04);
  const totalRentalFeeVnd = rentalSubtotalVnd + serviceFeeVnd;

  return {
    valid: true,
    billingMode,
    durationHours,
    billableUnits,
    baseRentalVnd,
    weeklyDiscountVnd,
    hotelDeliveryFeeVnd,
    airportPickupFeeVnd,
    differentReturnFeeVnd,
    insuranceFeeVnd,
    serviceFeeVnd,
    rentalSubtotalVnd,
    totalRentalFeeVnd,
    refundableDepositVnd: vehicle.securityDepositVnd,
    payableNowVnd: totalRentalFeeVnd,
  };
}
