import type { StayTimelineSlotV50 } from '@/types/v50';

interface StayTimeline24hProps {
  slots: StayTimelineSlotV50[];
  title: string;
  legendAvailable: string;
  legendPrep: string;
  legendOccupied: string;
  legendCleanup: string;
}

const SLOT_STYLES: Record<StayTimelineSlotV50['state'], string> = {
  available: 'bg-emerald-100 border-emerald-200 text-emerald-900',
  prep: 'bg-amber-100 border-amber-300 text-amber-900',
  occupied: 'bg-[#0066FF] border-[#0052CC] text-white',
  cleanup: 'bg-indigo-100 border-indigo-300 text-indigo-900',
};

export function StayTimeline24h({
  slots,
  title,
  legendAvailable,
  legendPrep,
  legendOccupied,
  legendCleanup,
}: StayTimeline24hProps) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#10233F]">{title}</h3>
        <div className="flex flex-wrap gap-3 text-[11px] text-[#475569]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200 border border-emerald-300" />
            {legendAvailable}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-200 border border-amber-300" />
            {legendPrep}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0066FF]" />
            {legendOccupied}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-200 border border-indigo-300" />
            {legendCleanup}
          </span>
        </div>
      </div>

      <div
        className="grid grid-cols-6 sm:grid-cols-12 gap-1.5"
        role="list"
        aria-label={title}
      >
        {slots.map((slot) => (
          <div
            key={slot.hour}
            role="listitem"
            title={`${slot.label} — ${slot.state}`}
            className={`rounded-lg border px-1 py-2 text-center text-[10px] font-semibold tabular-nums transition-colors ${SLOT_STYLES[slot.state]}`}
          >
            {String(slot.hour).padStart(2, '0')}h
          </div>
        ))}
      </div>
    </div>
  );
}
