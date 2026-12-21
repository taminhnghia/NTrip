import { CalendarRange } from 'lucide-react';
import type { SearchState } from '@/types';
import type { FlexibleDateOption } from '@/repositories/demoRepository';
import { useI18n } from '@/hooks/useI18n';
import { formatShortDate } from '@/utils/date';

interface FlexibleDateBarProps {
  flexDays: SearchState['flexDays'];
  options: FlexibleDateOption[];
  onChangeFlexDays: (flexDays: SearchState['flexDays']) => void;
  onSelectDatePair: (checkIn: string, checkOut: string) => void;
}

const FLEX_PRESETS: Array<{ value: SearchState['flexDays']; labelKey: string }> = [
  { value: 0, labelKey: 'flexDates.exact' },
  { value: 1, labelKey: 'flexDates.plusMinus1' },
  { value: 3, labelKey: 'flexDates.plusMinus3' },
  { value: 7, labelKey: 'flexDates.plusMinus7' },
];

export function FlexibleDateBar({
  flexDays,
  options,
  onChangeFlexDays,
  onSelectDatePair,
}: FlexibleDateBarProps) {
  const { locale, t, fmtPrice } = useI18n();
  const bcp47 = locale === 'vi' ? 'vi-VN' : locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en-US';

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#10233F]">
          <CalendarRange className="h-4 w-4 text-[#0066FF]" />
          {t('flexDates.label')}
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {FLEX_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => onChangeFlexDays(preset.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                flexDays === preset.value
                  ? 'bg-[#0066FF] text-white'
                  : 'bg-[#F6F8FC] text-[#172B4D] hover:bg-[#E8EFFA]'
              }`}
            >
              {t(preset.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {flexDays > 0 && options.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {options.map((opt) => (
            <button
              key={`${opt.checkIn}-${opt.checkOut}`}
              type="button"
              onClick={() => onSelectDatePair(opt.checkIn, opt.checkOut)}
              disabled={opt.availableCount === 0}
              className={`shrink-0 min-w-[140px] rounded-xl border p-2.5 text-left transition-colors tabular-nums ${
                opt.isCurrent
                  ? 'border-[#0066FF] bg-[#0066FF]/[0.05]'
                  : opt.availableCount === 0
                    ? 'border-[#E2E8F0] bg-[#F8FAFC] opacity-60 cursor-not-allowed'
                    : 'border-[#E2E8F0] bg-white hover:border-[#0066FF]'
              }`}
            >
              <div className="text-[11px] font-semibold text-[#10233F]">
                {formatShortDate(opt.checkIn, bcp47)} → {formatShortDate(opt.checkOut, bcp47)}
              </div>
              {opt.availableCount > 0 ? (
                <>
                  <div className="text-xs font-bold text-[#0066FF] mt-1">
                    {fmtPrice(opt.minTotalVnd)}
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 flex items-center justify-between gap-2">
                    <span>{t('flexDates.availableStays', { count: opt.availableCount })}</span>
                    {opt.savingsVsBaseVnd > 0 && (
                      <span className="text-[#16A34A] font-semibold">
                        {t('flexDates.saveAmount', { amount: fmtPrice(opt.savingsVsBaseVnd) })}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-[11px] text-[#DC2626] mt-1">{t('flexDates.noOption')}</div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
