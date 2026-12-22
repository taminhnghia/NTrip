/**
 * NTrip V3.5.0 Multi-Service Venue & Itinerary Scheduler
 * Repairs ALL V3.0 defects:
 * - True pre-service preparation interval [start - prep, end + transition)
 * - Distinguishes guest-blocking services from passive fulfillment (e.g., food prep)
 * - Respects venue opening hours when suggesting alternative slots
 * - Uses earliest valid candidate without skipping (15-min scan increments)
 * - Provides dynamic default future date helper (zero hardcoded historical dates)
 */

import { halfOpenOverlapsMs } from './resourceAvailabilityService';
import { validateMultiResourceBooking } from './unifiedBookingEngine';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type { MultiServiceItemInput, ScheduledServiceSlot } from '@/types/v3';

export interface MultiServiceItemInputV35 extends MultiServiceItemInput {
  blocksGuest?: boolean; // default true; set false for passive food/drink preparation
  openingHourStart?: number; // default 0 (24h)
  openingHourEnd?: number; // default 24
  timezoneOffsetHours?: number; // default +7 (Asia/Ho_Chi_Minh)
}

export interface MultiServiceScheduleResult {
  allValid: boolean;
  slots: Array<ScheduledServiceSlot & { prepStartMs: number; blocksGuest: boolean }>;
  totalPriceVnd: number;
  totalDurationMinutes: number;
  firstStartMs: number;
  lastEndMs: number;
  crossesMidnight: boolean;
  conflicts: Array<{
    itemId: string;
    title: string;
    reason: string;
    detail: string;
    suggestedNextStartMs?: number;
  }>;
}

const DEFAULT_STEP_MS = 15 * 60000;

export function getDefaultFutureDateIso(daysAhead = 1): string {
  const d = new Date(Date.now() + Math.max(0, daysAhead) * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dateTimeToUtcMs(dateIso: string, hhmm: string, offsetHours = 7): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d) || !Number.isFinite(hh) || !Number.isFinite(mm)) {
    return NaN;
  }
  return Date.UTC(y, m - 1, d, hh - offsetHours, mm, 0);
}

function formatUtcOffsetHHmm(ms: number, offsetHours = 7): string {
  const d = new Date(ms + offsetHours * 3600000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

function getLocalHourDecimal(ms: number, offsetHours = 7): number {
  const d = new Date(ms + offsetHours * 3600000);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

function getLocalDayIndex(ms: number, offsetHours = 7): number {
  return Math.floor((ms + offsetHours * 3600000) / 86400000);
}

function isWithinHours(startMs: number, endMs: number, openH = 0, closeH = 24, offsetHours = 7): boolean {
  if (openH === 0 && closeH === 24) return true;
  const s = getLocalHourDecimal(startMs, offsetHours);
  const e = getLocalHourDecimal(endMs, offsetHours);
  if (closeH > openH) {
    return s >= openH && e <= closeH && getLocalDayIndex(startMs, offsetHours) === getLocalDayIndex(endMs - 1, offsetHours);
  }
  // Overnight opening window
  return s >= openH || e <= closeH;
}

/**
 * Finds the earliest conflict-free start time scanning forward in 15-minute increments up to 8 hours.
 * Never skips the earliest valid candidate and respects venue opening hours.
 */
function findNearestValidStart(input: {
  item: MultiServiceItemInputV35;
  fromMs: number;
  resourcesById: Record<string, SharedResource | undefined>;
  tempBlocks: ResourceBlock[];
  guestBusyWindows: Array<{ startMs: number; endMs: number }>;
}): number | undefined {
  const durMs = Math.max(5, input.item.durationMinutes) * 60000;
  const prepMin = Math.max(0, input.item.prepMinutes);
  const cleanupMin = Math.max(0, input.item.transitionMinutes);
  const blocksGuest = input.item.blocksGuest !== false;
  const openH = input.item.openingHourStart ?? 0;
  const closeH = input.item.openingHourEnd ?? 24;
  const offset = input.item.timezoneOffsetHours ?? 7;

  // Align start up to nearest 15-min boundary if needed, checking step = 0 first (don't skip!)
  const alignedBase = Math.ceil(input.fromMs / DEFAULT_STEP_MS) * DEFAULT_STEP_MS;

  for (let step = 0; step <= 32; step += 1) {
    const candStart = alignedBase + step * DEFAULT_STEP_MS;
    if (candStart < input.fromMs) continue;
    const candEnd = candStart + durMs;

    if (!isWithinHours(candStart, candEnd, openH, closeH, offset)) continue;

    if (blocksGuest) {
      const guestConflict = input.guestBusyWindows.some((w) =>
        halfOpenOverlapsMs(candStart, candEnd, w.startMs, w.endMs)
      );
      if (guestConflict) continue;
    }

    if (input.item.resources.length > 0) {
      const rc = validateMultiResourceBooking({
        requirements: input.item.resources,
        resourcesById: input.resourcesById,
        existingBlocks: input.tempBlocks,
        startMs: candStart,
        durationMinutes: input.item.durationMinutes,
        prepMinutes: prepMin,
        cleanupMinutes: cleanupMin,
      });
      if (!rc.available) continue;
    }

    return candStart;
  }
  return undefined;
}

export function scheduleMultiServiceBundle(input: {
  items: MultiServiceItemInputV35[];
  resourcesById: Record<string, SharedResource | undefined>;
  existingBlocks: ResourceBlock[];
  nowMs?: number;
}): MultiServiceScheduleResult {
  if (input.items.length === 0) {
    return {
      allValid: true,
      slots: [],
      totalPriceVnd: 0,
      totalDurationMinutes: 0,
      firstStartMs: 0,
      lastEndMs: 0,
      crossesMidnight: false,
      conflicts: [],
    };
  }

  const tempBlocks: ResourceBlock[] = [...input.existingBlocks];
  const guestWindows = new Map<number, Array<{ startMs: number; endMs: number; title: string }>>();
  const slots: MultiServiceScheduleResult['slots'] = [];
  const conflicts: MultiServiceScheduleResult['conflicts'] = [];
  const guestCursor = new Map<number, number>();

  for (const item of input.items) {
    const blocksGuest = item.blocksGuest !== false;
    const offset = item.timezoneOffsetHours ?? 7;

    if (!Number.isFinite(item.durationMinutes) || item.durationMinutes <= 0 || !Number.isFinite(item.preferredStartMs)) {
      slots.push({
        ...item,
        prepStartMs: item.preferredStartMs,
        startMs: item.preferredStartMs,
        endMs: item.preferredStartMs,
        blockEndMs: item.preferredStartMs,
        blocksGuest,
        valid: false,
        conflictReason: 'invalid_duration',
        conflictDetail: 'INVALID_DURATION',
      });
      conflicts.push({ itemId: item.itemId, title: item.title, reason: 'invalid_duration', detail: 'INVALID_DURATION' });
      continue;
    }

    const durMs = Math.round(item.durationMinutes) * 60000;
    const prepMin = Math.max(0, Math.round(item.prepMinutes));
    const cleanupMin = Math.max(0, Math.round(item.transitionMinutes));
    const prevCursor = guestCursor.get(item.guestIndex);

    const startMs =
      item.executionMode === 'sequential' && prevCursor !== undefined && item.flexibleStart && blocksGuest
        ? Math.max(item.preferredStartMs, prevCursor)
        : item.preferredStartMs;

    const prepStartMs = startMs - prepMin * 60000;
    const endMs = startMs + durMs;
    const blockEndMs = endMs + cleanupMin * 60000;

    const gWindows = guestWindows.get(item.guestIndex) ?? [];
    const overlappingGuest = blocksGuest
      ? gWindows.find((w) => halfOpenOverlapsMs(startMs, endMs, w.startMs, w.endMs))
      : undefined;

    const openH = item.openingHourStart ?? 0;
    const closeH = item.openingHourEnd ?? 24;
    const withinHours = isWithinHours(startMs, endMs, openH, closeH, offset);

    let valid = true;
    let conflictReason: ScheduledServiceSlot['conflictReason'];
    let conflictDetail: string | undefined;
    let suggestedNextStartMs: number | undefined;

    if (!withinHours) {
      valid = false;
      conflictReason = 'outside_hours';
      conflictDetail = 'OUTSIDE_OPENING_HOURS';
      suggestedNextStartMs = findNearestValidStart({
        item,
        fromMs: startMs,
        resourcesById: input.resourcesById,
        tempBlocks,
        guestBusyWindows: gWindows,
      });
    } else if (overlappingGuest) {
      valid = false;
      conflictReason = 'guest_overlap';
      conflictDetail = `GUEST_OVERLAP:${overlappingGuest.title}`;
      suggestedNextStartMs = findNearestValidStart({
        item,
        fromMs: overlappingGuest.endMs,
        resourcesById: input.resourcesById,
        tempBlocks,
        guestBusyWindows: gWindows,
      });
    } else if (item.resources.length > 0) {
      const resCheck = validateMultiResourceBooking({
        requirements: item.resources,
        resourcesById: input.resourcesById,
        existingBlocks: tempBlocks,
        startMs,
        durationMinutes: item.durationMinutes,
        prepMinutes: prepMin,
        cleanupMinutes: cleanupMin,
        nowMs: input.nowMs,
      });
      if (!resCheck.available) {
        valid = false;
        conflictReason = 'resource_unavailable';
        const firstFail = resCheck.failedRequirements[0];
        conflictDetail = `RESOURCE_UNAVAILABLE:${firstFail.requirement.label ?? firstFail.requirement.resourceId}:${firstFail.reason}`;
        suggestedNextStartMs = findNearestValidStart({
          item,
          fromMs: startMs + DEFAULT_STEP_MS,
          resourcesById: input.resourcesById,
          tempBlocks,
          guestBusyWindows: gWindows,
        });
      }
    }

    if (valid) {
      if (blocksGuest) {
        gWindows.push({ startMs, endMs, title: item.title });
        guestWindows.set(item.guestIndex, gWindows);
        if (item.executionMode === 'sequential') {
          guestCursor.set(item.guestIndex, Math.max(prevCursor ?? 0, endMs));
        }
      }
      for (const req of item.resources) {
        tempBlocks.push({
          id: `tmp-${item.itemId}-${req.resourceId}`,
          resourceId: req.resourceId,
          resourceKind: req.resourceKind,
          startMs: prepStartMs, // True pre-service preparation interval!
          endMs,
          bufferMinutes: cleanupMin, // True post-service cleanup interval!
          capacityUsed: req.quantity,
          refId: item.itemId,
          status: 'HOLD',
        });
      }
    } else {
      conflicts.push({
        itemId: item.itemId,
        title: item.title,
        reason: conflictReason ?? 'resource_unavailable',
        detail: conflictDetail ?? 'CONFLICT',
        suggestedNextStartMs,
      });
    }

    slots.push({
      ...item,
      prepStartMs,
      startMs,
      endMs,
      blockEndMs,
      blocksGuest,
      valid,
      conflictReason,
      conflictDetail,
      suggestedNextStartMs,
    });
  }

  const firstStartMs = Math.min(...slots.map((s) => s.startMs));
  const lastEndMs = Math.max(...slots.map((s) => s.endMs));
  const totalPriceVnd = slots.reduce((sum, s) => sum + Math.max(0, Math.round(s.priceVnd)), 0);
  const totalDurationMinutes = Math.round((lastEndMs - firstStartMs) / 60000);
  const crossesMidnight = getLocalDayIndex(firstStartMs) !== getLocalDayIndex(lastEndMs);

  return {
    allValid: conflicts.length === 0,
    slots,
    totalPriceVnd,
    totalDurationMinutes,
    firstStartMs,
    lastEndMs,
    crossesMidnight,
    conflicts,
  };
}

export function formatSlotRange(startMs: number, endMs: number, offsetHours = 7): string {
  return `${formatUtcOffsetHHmm(startMs, offsetHours)} – ${formatUtcOffsetHHmm(endMs, offsetHours)}`;
}

export function reorderBundleItems<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length || fromIndex === toIndex) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
