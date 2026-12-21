import { useI18n } from '@/hooks/useI18n';
import type { RoomUnitStatus, TimelineSlot } from '@/types';

const STATUS_STYLE: Record<RoomUnitStatus, string> = {
  Available: 'bg-[#16A34A]/20 border-[#16A34A]/40 text-[#14532D]',
  Held: 'bg-[#F59E0B]/25 border-[#F59E0B]/50 text-[#78350F]',
  Reserved: 'bg-[#0066FF]/20 border-[#0066FF]/40 text-[#1E3A8A]',
  Occupied: 'bg-[#DC2626]/20 border-[#DC2626]/40 text-[#7F1D1D]',
  Cleaning: 'bg-[#06B6D4]/20 border-[#06B6D4]/40 text-[#164E63]',
  Maintenance: 'bg-[#64748B]/25 border-[#64748B]/40 text-[#1E293B]',
  Blocked: 'bg-[#334155]/25 border-[#334155]/40 text-[#0F172A]',
  'Out of Service': 'bg-[#991B1B]/25 border-[#991B1B]/40 text-[#450A0A]',
};

export function RoomTimeline24h({
  unitCode,
  dateIso,
  slots,
}: {
  unitCode: string;
  dateIso: string;
  slots: TimelineSlot[];
}) {
  const { t } = useI18n();

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#10233F] tabular-nums">
          {t('stay.unitLabel')} {unitCode} · {dateIso}
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#16A34A]/40" />{t('stay.statusAvailable')}</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#0066FF]/40" />{t('stay.statusReserved')}</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B]/50" />{t('stay.statusHeld')}</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#06B6D4]/40" />{t('stay.statusCleaning')}</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#64748B]/40" />{t('stay.statusMaintenance')}</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="grid gap-1 min-w-[680px]" style={{ gridTemplateColumns: `repeat(${Math.min(slots.length, 48)}, minmax(0, 1fr))` }}>
          {slots.slice(0, 48).map((slot) => (
            <div
              key={slot.startUtcMs}
              title={`${slot.label} · ${slot.status}${slot.refId ? ` (${slot.refId})` : ''}`}
              className={`h-8 rounded border flex items-center justify-center text-[9px] font-medium tabular-nums select-none ${STATUS_STYLE[slot.status]}`}
            >
              {slot.label.endsWith(':00') ? slot.label.slice(0, 2) : ''}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
