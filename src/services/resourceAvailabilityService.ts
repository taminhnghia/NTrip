/**
 * Shared half-open interval availability engine (Phase 04C.1).
 * Works across ALL resource types: rooms, vehicles, tables, spa beds,
 * staff, workshop seats, tour seats, ticket quotas, transfers, and equipment.
 */

import type { ResourceBlock, SharedResource } from '@/types/v2';

export function halfOpenOverlapsMs(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function getActiveResourceBlocks(blocks: ResourceBlock[], nowMs: number = Date.now()): ResourceBlock[] {
  return blocks.filter((b) => {
    if (b.status === 'CANCELLED' || b.status === 'EXPIRED') return false;
    if (b.status === 'HOLD' && b.expiresAtMs !== undefined && b.expiresAtMs <= nowMs) return false;
    return true;
  });
}

export interface ResourceAvailabilityCheck {
  available: boolean;
  remainingCapacity: number;
  maxCapacity: number;
  usedCapacity: number;
  reason?:
    | 'resource_not_found'
    | 'inactive'
    | 'invalid_interval'
    | 'invalid_capacity'
    | 'kind_mismatch'
    | 'provider_mismatch'
    | 'capacity_exceeded';
}

export function aggregateResourceRequirements<T extends { resourceId: string; resourceKind: string; quantity: number }>(
  requirements: T[]
): Array<T> {
  const map = new Map<string, T>();
  for (const req of requirements) {
    const qty = Number.isFinite(req.quantity) ? Math.trunc(req.quantity) : 0;
    const existing = map.get(req.resourceId);
    if (existing) {
      map.set(req.resourceId, { ...existing, quantity: existing.quantity + qty });
    } else {
      map.set(req.resourceId, { ...req, quantity: qty });
    }
  }
  return Array.from(map.values());
}

/**
 * Evaluates peak overlapping capacity consumption on
 * [startMs - prepMinutes, endMs + bufferMinutes)
 * across all active confirmed, maintenance, and unexpired hold blocks.
 */
export function checkSharedResourceAvailability(input: {
  resource: SharedResource | undefined;
  startMs: number;
  endMs: number;
  prepMinutes?: number;
  bufferMinutes?: number;
  requestedCapacity?: number;
  expectedSupplierId?: string;
  expectedKind?: SharedResource['kind'];
  blocks: ResourceBlock[];
  excludeRefId?: string;
  nowMs?: number;
}): ResourceAvailabilityCheck {
  const { resource, startMs, endMs } = input;
  const rawReq = input.requestedCapacity ?? 1;
  if (!Number.isFinite(rawReq) || Math.trunc(rawReq) <= 0) {
    return {
      available: false,
      remainingCapacity: 0,
      maxCapacity: resource?.capacity ?? 0,
      usedCapacity: 0,
      reason: 'invalid_capacity',
    };
  }
  const req = Math.trunc(rawReq);

  if (!resource) {
    return { available: false, remainingCapacity: 0, maxCapacity: 0, usedCapacity: 0, reason: 'resource_not_found' };
  }
  if (!resource.active) {
    return { available: false, remainingCapacity: 0, maxCapacity: resource.capacity, usedCapacity: 0, reason: 'inactive' };
  }
  if (input.expectedKind && resource.kind !== input.expectedKind) {
    return { available: false, remainingCapacity: 0, maxCapacity: resource.capacity, usedCapacity: 0, reason: 'kind_mismatch' };
  }
  if (input.expectedSupplierId && resource.supplierId !== input.expectedSupplierId) {
    return { available: false, remainingCapacity: 0, maxCapacity: resource.capacity, usedCapacity: 0, reason: 'provider_mismatch' };
  }
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return { available: false, remainingCapacity: 0, maxCapacity: resource.capacity, usedCapacity: 0, reason: 'invalid_interval' };
  }

  const prepMs = Math.max(0, Number.isFinite(input.prepMinutes ?? 0) ? input.prepMinutes ?? 0 : 0) * 60000;
  const cleanupMs = Math.max(0, Number.isFinite(input.bufferMinutes ?? 0) ? input.bufferMinutes ?? 0 : 0) * 60000;
  const reqStart = startMs - prepMs;
  const reqEnd = endMs + cleanupMs;

  const active = getActiveResourceBlocks(input.blocks, input.nowMs).filter(
    (b) => b.resourceId === resource.id && (!input.excludeRefId || b.refId !== input.excludeRefId)
  );

  // Peak simultaneous capacity inside half-open overlap window
  const overlapping = active.filter((b) => {
    const bEnd = b.endMs + Math.max(0, b.bufferMinutes) * 60000;
    return halfOpenOverlapsMs(reqStart, reqEnd, b.startMs, bEnd);
  });

  // Sweep-line peak usage for exact multi-unit capacity checks
  const events: Array<{ t: number; delta: number }> = [];
  for (const b of overlapping) {
    const bEnd = b.endMs + Math.max(0, b.bufferMinutes) * 60000;
    events.push({ t: Math.max(reqStart, b.startMs), delta: b.capacityUsed });
    events.push({ t: Math.min(reqEnd, bEnd), delta: -b.capacityUsed });
  }
  events.sort((a, b) => (a.t !== b.t ? a.t - b.t : a.delta - b.delta));

  let cur = 0;
  let peak = 0;
  for (const ev of events) {
    cur += ev.delta;
    if (cur > peak) peak = cur;
  }

  const remaining = Math.max(0, resource.capacity - peak);
  if (remaining < req) {
    return {
      available: false,
      remainingCapacity: remaining,
      maxCapacity: resource.capacity,
      usedCapacity: peak,
      reason: 'capacity_exceeded',
    };
  }
  return {
    available: true,
    remainingCapacity: remaining,
    maxCapacity: resource.capacity,
    usedCapacity: peak,
  };
}
