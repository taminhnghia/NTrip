import { useMemo, useState } from 'react';
import { addDays, format } from 'date-fns';
import { useI18n } from '@/hooks/useI18n';
import { halfOpenOverlaps, localToUtcMs, utcMsToLocalParts } from '@/services/flexibleStayEngine';
import type { AvailabilityBlock, RoomUnitStatus, TimelineSlot, TimelineViewOption } from '@/types';

const STATUS_STYLE: Record<RoomUnitStatus, string> = {
  Available: 'bg-[#16A34A]/20 border-[#16A34A]/45 text-[#14532D] hover:bg-[#16A34A]/35',
  Reserved: 'bg-[#0066FF]/20 border-[#0066FF]/45 text-[#1E3A8A]',
  Held: 'bg-[#F59E0B]/25 border-[#F59E0B]/55 text-[#78350F]',
  Occupied: 'bg-[#7C3AED]/20 border-[#7C3AED]/45 text-[#4C1D95]',
  Cleaning: 'bg-[#94A3B8]/25 border-[#94A3B8]/50 text-[#334155]',
  Blocked: 'bg-[#DC2626]/20 border-[#DC2626]/45 text-[#7F1D1D]',
  Maintenance: 'bg-[#334155]/30 border-[#334155]/60 text-[#0F172A]',
  'Out of Service': 'bg-[#1E293B]/35 border-[#1E293B]/70 text-[#0F172A]',
};

const VIEW_OPTIONS: TimelineViewOption[] = [
  { id: '12h', hours: 12, stepMinutes: 30 },
  { id: '24h', hours: 24, stepMinutes: 30 },
  { id: '48h', hours: 48, stepMinutes: 60 },
  { id: '7d', hours: 168, stepMinutes: 1440 },
  { id: 'month', hours: 720, stepMinutes: 1440 },
];

export function RoomTimeline24h({
  unitCode,
  unitId,
  dateIso,
  slots,
  allBlocks,
  onSelectFreeSlot,
}: {
  unitCode: string;
  unitId?: string;
  dateIso: string;
  slots: TimelineSlot[];
  allBlocks?: AvailabilityBlock[];
  onSelectFreeSlot?: (startDateIso: string, startTime: string) => void;
}) {
  const { t } = useI18n();
  const [viewId, setViewId] = useState<TimelineViewOption['id']>('24h');
  const nowMs = useMemo(() => Date.now(), []);

  const displayedSlots = useMemo<TimelineSlot[]>(() => {
    if (viewId === '24h') return slots.slice(0, 48);
    if (viewId === '12h') return slots.slice(16, 40); // 08:00 -> 20:00 prime window

    const unitBlocks = unitId && allBlocks ? allBlocks.filter((b) => b.roomUnitId === unitId) : [];

    if (viewId === '48h') {
      const startMs = localToUtcMs(dateIso, '00:00');
      const out: TimelineSlot[] = [];
      for (let i = 0; i < 48; i++) {
        const s = startMs + i * 3600000;
        const e = s + 3600000;
        const hit = unitBlocks.find((b) => halfOpenOverlaps(s, e, b.startUtcMs, b.endUtcMs));
        const parts = utcMsToLocalParts(s);
        out.push({
          startUtcMs: s,
          endUtcMs: e,
          label: `${parts.date.slice(8)} ${parts.time.slice(0, 2)}h`,
          status: hit ? (hit.kind === 'booking' ? 'Reserved' : hit.kind === 'hold' ? 'Held' : hit.kind === 'cleaning' ? 'Cleaning' : hit.kind === 'maintenance' ? 'Maintenance' : 'Blocked') : 'Available',
          refId: hit?.refId,
        });
      }
      return out;
    }

    const totalDays = viewId === '7d' ? 7 : 30;
    const baseDate = new Date(`${dateIso}T12:00:00Z`);
    const out: TimelineSlot[] = [];
    for (let d = 0; d < totalDays; d++) {
      const dIso = format(addDays(baseDate, d), 'yyyy-MM-dd');
      const s = localToUtcMs(dIso, '00:00');
      const e = s + 24 * 3600000;
      const hit = unitBlocks.find((b) => halfOpenOverlaps(s, e, b.startUtcMs, b.endUtcMs));
      out.push({
        startUtcMs: s,
        endUtcMs: e,
        label: dIso.slice(5),
        status: hit ? (hit.kind === 'booking' ? 'Reserved' : hit.kind === 'hold' ? 'Held' : hit.kind === 'cleaning' ? 'Cleaning' : hit.kind === 'maintenance' ? 'Maintenance' : 'Blocked') : 'Available',
        refId: hit?.refId,
      });
    }
    return out;
  }, [viewId, slots, dateIso, unitId, allBlocks]);

  const colCount = Math.min(displayedSlots.length, 48);

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#10233F] tabular-nums">
          {t('stay.unitLabel')} {unitCode} · {dateIso}
        </span>

        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label={t('v15.timelineRangeLabel')}>
          {VIEW_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={viewId === opt.id}
              onClick={() => setViewId(opt.id)}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                viewId === opt.id
                  ? 'bg-[#0066FF] text-white border-[#0066FF]'
                  : 'bg-[#F6F8FC] text-[#475569] border-[#E2E8F0] hover:border-[#0066FF]'
              }`}
            >
              {opt.id === 'month' ? t('v15.timelineMonthly') : opt.id.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* 7 accessible status color legends */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#16A34A]/50" />{t('stay.statusAvailable')}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#0066FF]/50" />{t('stay.statusReserved')}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B]/60" />{t('stay.statusHeld')}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#7C3AED]/50" />{t('v15.statusOccupied')}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#94A3B8]/60" />{t('stay.statusCleaning')}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#DC2626]/50" />{t('v15.statusBlocked')}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#334155]/70" />{t('stay.statusMaintenance')}</span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div
          className={`grid gap-1 ${viewId === '7d' ? 'min-w-[420px]' : viewId === 'month' ? 'min-w-[780px]' : 'min-w-[680px]'}`}
          style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
        >
          {displayedSlots.map((slot) => {
            const isCurrent = nowMs >= slot.startUtcMs && nowMs < slot.endUtcMs;
            const isFree = slot.status === 'Available';
            const parts = utcMsToLocalParts(slot.startUtcMs);
            const displayLabel =
              viewId === '7d' || viewId === 'month'
                ? slot.label
                : viewId === '48h'
                  ? (slot.startUtcMs % (4 * 3600000) === 0 ? slot.label : '')
                  : slot.label.endsWith(':00')
                    ? slot.label.slice(0, 2)
                    : '';

            return (
              <button
                key={slot.startUtcMs}
                type="button"
                disabled={!isFree || !onSelectFreeSlot}
                onClick={() => isFree && onSelectFreeSlot?.(parts.date, parts.time)}
                title={`${parts.date} ${parts.time} · ${slot.status}${slot.refId ? ` (${slot.refId})` : ''}${isFree && onSelectFreeSlot ? ` · ${t('v15.clickSlotTip')}` : ''}`}
                className={`relative h-9 rounded border flex items-center justify-center text-[9px] font-semibold tabular-nums select-none transition-colors ${STATUS_STYLE[slot.status]} ${
                  isFree && onSelectFreeSlot ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {isCurrent && (
                  <span
                    className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 bg-[#EF4444]"
                    aria-label={t('v15.currentTimeLabel')}
                  />
                )}
                <span className="truncate px-0.5">{displayLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {onSelectFreeSlot && (
        <p className="text-[11px] text-[#64748B]">{t('v15.clickSlotTip')}</p>
      )}
    </div>
  );
}

