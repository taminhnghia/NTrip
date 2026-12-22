/**
 * NTrip V3.0 Multi-Service Venue Scheduler
 * Handles combining multiple services at one venue (Cafe table + drinks + cake,
 * Spa facial + hair wash + foot massage, Restaurant private room + set menu + decor,
 * Hotel + pickup + rental + laundry) with sequential/parallel guest validation,
 * resource collision detection, midnight crossing support, and nearest valid alternative lookup.
 */

import { halfOpenOverlapsMs } from './resourceAvailabilityService';
import { validateMultiResourceBooking } from './unifiedBookingEngine';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type { MultiServiceItemInput, ScheduledServiceSlot } from '@/types/v3';

export interface MultiServiceScheduleResult {
  allValid: boolean;
  slots: ScheduledServiceSlot[];
  totalPriceVnd: number;
  totalDurationMinutes: number;
  firstStartMs: number;
  lastEndMs: number;
  crossesMidnight: boolean;
  conflicts: Array<{ itemId: string; title: string; reason: string; detail: string; suggestedNextStartMs?: number }>;
}

const DEFAULT_STEP_MS = 15 * 60000;

function formatUtcOffsetHHmm(ms: number, offsetHours = 7): string {
  const d = new Date(ms + offsetHours * 3600000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

function getLocalDayIndex(ms: number, offsetHours = 7): number {
  return Math.floor((ms + offsetHours * 3600000) / 86400000);
}

/**
 * Finds the nearest conflict-free start time scanning forward in 15-minute increments up to 6 hours.
 */
function findNearestValidStart(input: {
  item: MultiServiceItemInput;
  fromMs: number;
  resourcesById: Record<string, SharedResource | undefined>;
  tempBlocks: ResourceBlock[];
  guestBusyWindows: Array<{ startMs: number; endMs: number }>;
}): number | undefined {
  const durMs = Math.max(5, input.item.durationMinutes) * 60000;
  const bufMs = Math.max(0, input.item.prepMinutes + input.item.transitionMinutes) * 60000;

  for (let step = 1; step <= 24; step += 1) {
    const candStart = input.fromMs + step * DEFAULT_STEP_MS;
    const candEnd = candStart + durMs;
    const candBlockEnd = candEnd + bufMs;

    const guestConflict = input.guestBusyWindows.some((w) => halfOpenOverlapsMs(candStart, candBlockEnd, w.startMs, w.endMs));
    if (guestConflict) continue;

    if (input.item.resources.length > 0) {
      const rc = validateMultiResourceBooking({
        requirements: input.item.resources,
        resourcesById: input.resourcesById,
        existingBlocks: input.tempBlocks,
        startMs: candStart,
        durationMinutes: input.item.durationMinutes,
        prepMinutes: input.item.prepMinutes,
        cleanupMinutes: input.item.transitionMinutes,
      });
      if (!rc.available) continue;
    }

    return candStart;
  }
  return undefined;
}

export function scheduleMultiServiceBundle(input: {
  items: MultiServiceItemInput[];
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
  const slots: ScheduledServiceSlot[] = [];
  const conflicts: MultiServiceScheduleResult['conflicts'] = [];

  // Track cursor per guest for sequential auto-chaining
  const guestCursor = new Map<number, number>();

  for (const item of input.items) {
    if (item.durationMinutes <= 0) {
      slots.push({
        ...item,
        startMs: item.preferredStartMs,
        endMs: item.preferredStartMs,
        blockEndMs: item.preferredStartMs,
        valid: false,
        conflictReason: 'invalid_duration',
        conflictDetail: 'Thời lượng dịch vụ phải lớn hơn 0 phút.',
      });
      conflicts.push({ itemId: item.itemId, title: item.title, reason: 'invalid_duration', detail: 'Thời lượng không hợp lệ.' });
      continue;
    }

    const durMs = item.durationMinutes * 60000;
    const bufMs = Math.max(0, item.prepMinutes + item.transitionMinutes) * 60000;
    const prevCursor = guestCursor.get(item.guestIndex);

    // If sequential and cursor is later, chain cleanly unless caller explicitly kept an overlapping preferredStart
    const startMs =
      item.executionMode === 'sequential' && prevCursor !== undefined && item.flexibleStart
        ? Math.max(item.preferredStartMs, prevCursor)
        : item.preferredStartMs;

    const endMs = startMs + durMs;
    const blockEndMs = endMs + bufMs;

    const gWindows = guestWindows.get(item.guestIndex) ?? [];
    const overlappingGuest = gWindows.find((w) => halfOpenOverlapsMs(startMs, endMs, w.startMs, w.endMs));

    let valid = true;
    let conflictReason: ScheduledServiceSlot['conflictReason'];
    let conflictDetail: string | undefined;
    let suggestedNextStartMs: number | undefined;

    if (overlappingGuest) {
      valid = false;
      conflictReason = 'guest_overlap';
      conflictDetail = `Khách #${item.guestIndex + 1} bị trùng giờ với "${overlappingGuest.title}".`;
      suggestedNextStartMs = findNearestValidStart({
        item,
        fromMs: Math.max(startMs, overlappingGuest.endMs),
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
        prepMinutes: item.prepMinutes,
        cleanupMinutes: item.transitionMinutes,
        nowMs: input.nowMs,
      });
      if (!resCheck.available) {
        valid = false;
        conflictReason = 'resource_unavailable';
        const firstFail = resCheck.failedRequirements[0];
        conflictDetail = `Tài nguyên "${firstFail.requirement.label ?? firstFail.requirement.resourceId}" đã kín lịch (${firstFail.reason}).`;
        suggestedNextStartMs = findNearestValidStart({
          item,
          fromMs: startMs,
          resourcesById: input.resourcesById,
          tempBlocks,
          guestBusyWindows: gWindows,
        });
      }
    }

    if (valid) {
      gWindows.push({ startMs, endMs, title: item.title });
      guestWindows.set(item.guestIndex, gWindows);
      if (item.executionMode === 'sequential') {
        guestCursor.set(item.guestIndex, Math.max(prevCursor ?? 0, blockEndMs));
      }
      for (const req of item.resources) {
        tempBlocks.push({
          id: `tmp-${item.itemId}-${req.resourceId}`,
          resourceId: req.resourceId,
          resourceKind: req.resourceKind,
          startMs,
          endMs,
          bufferMinutes: item.prepMinutes + item.transitionMinutes,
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
        detail: conflictDetail ?? 'Không khả dụng',
        suggestedNextStartMs,
      });
    }

    slots.push({
      ...item,
      startMs,
      endMs,
      blockEndMs,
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

export function formatSlotRange(startMs: number, endMs: number): string {
  return `${formatUtcOffsetHHmm(startMs)} – ${formatUtcOffsetHHmm(endMs)}`;
}

export function reorderBundleItems(items: MultiServiceItemInput[], fromIndex: number, toIndex: number): MultiServiceItemInput[] {
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length || fromIndex === toIndex) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
