import { useMemo, useState } from 'react';
import { addMonths, getDaysInMonth, startOfMonth, getDay } from 'date-fns';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { DemoBooking, InventoryHold, Property, RoomInventory } from '@/types';
import { useI18n } from '@/hooks/useI18n';
import { getCalendarDaySummaries } from '@/services/availabilityService';
import { formatIsoDate } from '@/utils/date';

interface PriceCalendarProps {
  property: Property;
  checkIn: string;
  checkOut: string;
  inventoryMap: Record<string, RoomInventory>;
  holds: InventoryHold[];
  bookings: DemoBooking[];
  onSelectRange: (checkIn: string, checkOut: string) => void;
  onClose?: () => void;
  isModal?: boolean;
}

const WEEKDAYS: Record<string, string[]> = {
  vi: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
  en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
  zh: ['日', '一', '二', '三', '四', '五', '六'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
};

function formatCompactPrice(vnd: number): string {
  if (vnd >= 1_000_000) return `${(vnd / 1_000_000).toFixed(1)}M`;
  return `${Math.round(vnd / 1000)}k`;
}

export function PriceCalendar({
  property,
  checkIn,
  checkOut,
  inventoryMap,
  holds,
  bookings,
  onSelectRange,
  onClose,
  isModal = false,
}: PriceCalendarProps) {
  const { locale, t } = useI18n();
  const [monthOffset, setMonthOffset] = useState(0);
  const [draftCheckIn, setDraftCheckIn] = useState<string>(checkIn);
  const [pickingEnd, setPickingEnd] = useState(false);

  const todayIso = formatIsoDate(new Date());

  const months = useMemo(() => {
    const base = startOfMonth(new Date());
    return [0, 1].map((idx) => {
      const monthDate = addMonths(base, monthOffset + idx);
      const daysCount = getDaysInMonth(monthDate);
      const leadingBlanks = getDay(monthDate);
      const summaries = getCalendarDaySummaries(
        property,
        monthDate,
        daysCount,
        inventoryMap,
        holds,
        bookings
      );
      const title = new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en-US', {
        month: 'long',
        year: 'numeric',
      }).format(monthDate);
      return { key: `${monthOffset}-${idx}`, title, leadingBlanks, summaries };
    });
  }, [property, monthOffset, inventoryMap, holds, bookings, locale]);

  const handleDayClick = (iso: string, available: boolean, closed: boolean) => {
    if (iso < todayIso || closed) return;
    if (!pickingEnd || !draftCheckIn || iso <= draftCheckIn) {
      if (!available) return;
      setDraftCheckIn(iso);
      setPickingEnd(true);
    } else {
      onSelectRange(draftCheckIn, iso);
      setPickingEnd(false);
      onClose?.();
    }
  };

  const body = (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-bold text-[#10233F]">{t('calendar.title')}</h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            {pickingEnd ? t('calendar.selectCheckOut') : t('calendar.selectCheckIn')}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={monthOffset <= 0}
            onClick={() => setMonthOffset((m) => Math.max(0, m - 1))}
            aria-label={t('calendar.prevMonth')}
            className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#172B4D] disabled:opacity-40 hover:bg-[#F6F8FC]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={monthOffset >= 2}
            onClick={() => setMonthOffset((m) => Math.min(2, m + 1))}
            aria-label={t('calendar.nextMonth')}
            className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#172B4D] disabled:opacity-40 hover:bg-[#F6F8FC]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#172B4D] hover:bg-[#F6F8FC] ml-1"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {months.map((m, mIdx) => (
          <div key={m.key} className={mIdx === 1 ? 'hidden md:block' : ''}>
            <div className="text-center text-xs font-bold text-[#10233F] capitalize mb-2.5">
              {m.title}
            </div>
            <div className="grid grid-cols-7 gap-1 mb-1">
              {(WEEKDAYS[locale] ?? WEEKDAYS.en).map((wd) => (
                <div key={wd} className="text-center text-[10px] font-semibold text-[#94A3B8] py-1">
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: m.leadingBlanks }).map((_, i) => (
                <div key={`blank-${i}`} />
              ))}
              {m.summaries.map((day) => {
                const isPast = day.date < todayIso;
                const isStart = day.date === (pickingEnd ? draftCheckIn : checkIn);
                const isEnd = !pickingEnd && day.date === checkOut;
                const inRange =
                  !pickingEnd && checkIn && checkOut && day.date > checkIn && day.date < checkOut;
                const disabled = isPast || day.closed || (!pickingEnd && !day.available);

                return (
                  <button
                    key={day.date}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleDayClick(day.date, day.available, day.closed)}
                    aria-label={`${day.date} ${day.closed ? t('calendar.legendClosed') : !day.available ? t('calendar.legendSoldOut') : formatCompactPrice(day.minNightlyVnd)}`}
                    className={`rounded-lg py-1.5 px-0.5 text-center transition-colors border tabular-nums ${
                      isStart || isEnd
                        ? 'bg-[#0066FF] text-white border-[#0066FF]'
                        : inRange
                          ? 'bg-[#0066FF]/10 text-[#10233F] border-transparent'
                          : day.closed || isPast
                            ? 'bg-[#F8FAFC] text-[#CBD5E1] border-transparent cursor-not-allowed line-through'
                            : !day.available
                              ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FEE2E2] cursor-not-allowed'
                              : day.weekend
                                ? 'bg-[#FFF7ED] text-[#172B4D] border-[#FFEDD5] hover:border-[#0066FF]'
                                : 'bg-white text-[#172B4D] border-[#F1F5F9] hover:border-[#0066FF]'
                    }`}
                  >
                    <div className="text-[11px] font-semibold leading-tight">
                      {Number(day.date.slice(8, 10))}
                    </div>
                    <div
                      className={`text-[9px] leading-tight mt-0.5 truncate ${
                        isStart || isEnd
                          ? 'text-white/90'
                          : day.closed || isPast
                            ? 'text-[#CBD5E1]'
                            : !day.available
                              ? 'text-[#DC2626]'
                              : 'text-[#64748B]'
                      }`}
                    >
                      {day.closed
                        ? '×'
                        : !day.available
                          ? '—'
                          : formatCompactPrice(day.minNightlyVnd)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[#64748B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-white border border-[#CBD5E1]" />
          {t('calendar.legendAvailable')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#FFF7ED] border border-[#FDBA74]" />
          {t('calendar.legendWeekend')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#FEF2F2] border border-[#FCA5A5]" />
          {t('calendar.legendSoldOut')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#F1F5F9]" />
          {t('calendar.legendClosed')}
        </span>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-black/50 flex items-end md:items-center justify-center p-0 md:p-4">
        <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-t-2xl md:rounded-2xl bg-white">
          {body}
        </div>
      </div>
    );
  }

  return body;
}
