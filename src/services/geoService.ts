/**
 * NTrip V5.5 — Maps & Geo Engine
 * Pure distance calculations, nearby filtering, route planning & provider fallback helpers.
 * Zero private API credentials required.
 */

export interface GeoPoint {
  id: string;
  label: string;
  category: 'stay' | 'restaurant' | 'experience' | 'landmark' | 'transport';
  lat: number;
  lng: number;
}

export interface PlannedRouteLeg {
  from: GeoPoint;
  to: GeoPoint;
  distanceKm: number;
  estimatedMinutes: number;
}

export interface PlannedRouteSummary {
  orderedPoints: GeoPoint[];
  legs: PlannedRouteLeg[];
  totalDistanceKm: number;
  totalEstimatedMinutes: number;
  mode: 'walk' | 'motorbike' | 'car';
  attribution: string;
}

const EARTH_RADIUS_KM = 6371;

const SPEED_KMH: Record<'walk' | 'motorbike' | 'car', number> = {
  walk: 4.5,
  motorbike: 28,
  car: 36,
};

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

export function findNearbyPoints(origin: { lat: number; lng: number }, points: readonly GeoPoint[], maxKm: number) {
  return points
    .map((point) => ({ point, distanceKm: haversineDistanceKm(origin.lat, origin.lng, point.lat, point.lng) }))
    .filter((entry) => entry.distanceKm <= maxKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Deterministic nearest-neighbor route estimator (offline fallback with zero paid API dependency). */
export function estimateRoutePlan(
  points: readonly GeoPoint[],
  mode: 'walk' | 'motorbike' | 'car' = 'motorbike'
): PlannedRouteSummary {
  if (points.length <= 1) {
    return {
      orderedPoints: [...points],
      legs: [],
      totalDistanceKm: 0,
      totalEstimatedMinutes: 0,
      mode,
      attribution: 'Straight-line estimate · NTrip Offline Geo Engine',
    };
  }
  const remaining = [...points.slice(1)];
  const ordered: GeoPoint[] = [points[0]];
  const legs: PlannedRouteLeg[] = [];
  let totalDist = 0;
  let totalMin = 0;

  while (remaining.length > 0) {
    const current = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i += 1) {
      const d = haversineDistanceKm(current.lat, current.lng, remaining[i].lat, remaining[i].lng);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    // Approximate road winding factor 1.25x for realistic travel duration estimate
    const roadDist = Number((bestDist * 1.25).toFixed(2));
    const minutes = Math.max(3, Math.round((roadDist / SPEED_KMH[mode]) * 60));
    legs.push({ from: current, to: next, distanceKm: roadDist, estimatedMinutes: minutes });
    totalDist += roadDist;
    totalMin += minutes;
    ordered.push(next);
  }

  return {
    orderedPoints: ordered,
    legs,
    totalDistanceKm: Number(totalDist.toFixed(2)),
    totalEstimatedMinutes: totalMin,
    mode,
    attribution: 'Estimated route (1.25× road factor) · NTrip Offline Geo Engine',
  };
}
