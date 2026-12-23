import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Trash2,
  Users,
} from 'lucide-react';
import { formatSlotRange, type MultiServiceScheduleResult } from '@/services/multiServiceScheduler';
import { useCurrency } from '@/hooks/useCurrency';
import { useI18n } from '@/hooks/useI18n';

interface MultiServiceSchedulerProps {
  result: MultiServiceScheduleResult;
  onMoveItem?: (fromIndex: number, toIndex: number) => void;
  onRemoveItem?: (itemId: string) => void;
  onToggleMode?: (itemId: string) => void;
  onToggleFlexible?: (itemId: string) => void;
  onChangeGuest?: (itemId: string, guestIndex: number) => void;
  maxGuests?: number;
  onApplySuggestedTime?: (itemId: string, suggestedStartMs: number) => void;
}

export function MultiServiceScheduler({
  result,
  onMoveItem,
  onRemoveItem,
  onToggleMode,
  onToggleFlexible,
  onChangeGuest,
  maxGuests = 4,
  onApplySuggestedTime,
}: MultiServiceSchedulerProps) {
  const { format: fmt } = useCurrency();
  const { t } = useI18n();

  const renderConflictMessage = (reason?: string, detail?: string) => {
    if (reason === 'guest_overlap') {
      const target = detail?.startsWith('GUEST_OVERLAP:') ? detail.slice('GUEST_OVERLAP:'.length) : '';
      return target ? `${t('v35.msConflictGuest')} (${target})` : t('v35.msConflictGuest');
    }
    if (reason === 'outside_hours') return t('v35.msConflictHours');
    if (reason === 'invalid_duration') return t('v35.msConflictDuration');
    return detail
      ? `${t('v35.msConflictResource')} (${detail.replace(/^RESOURCE_UNAVAILABLE:/, '')})`
      : t('v35.msConflictResource');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#10233F]">
            {result.allValid ? (
              <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
            )}
            <span>
              {result.allValid
                ? t('v35.msValidBanner')
                : `${t('v35.msConflictBanner')} (${result.conflicts.length})`}
            </span>
          </div>
          <p className="text-xs text-[#64748B] tabular-nums">
            {t('v35.msTotalDuration')}: {result.totalDurationMinutes} {t('v35.msMinutesShort')}
            {result.slots.length > 0 && ` · ${formatSlotRange(result.firstStartMs, result.lastEndMs)}`}
            {result.crossesMidnight && ` ${t('v35.msCrossesMidnight')}`}
          </p>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-[#64748B]">{t('v35.msSubtotalDemo')}</div>
          <div className="text-lg font-bold text-[#10233F] tabular-nums">{fmt(result.totalPriceVnd)}</div>
        </div>
      </div>

      <ol className="space-y-3" aria-label={t('v35.msOrderAria')}>
        {result.slots.map((slot, idx) => (
          <li
            key={slot.itemId}
            data-testid="ms-slot-item"
            className={`rounded-2xl border p-4 bg-white transition-colors ${
              slot.valid ? 'border-[#E2E8F0]' : 'border-[#DC2626]/50 bg-[#FEF2F2]/40'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#10233F] text-xs font-bold text-white tabular-nums">
                    {idx + 1}
                  </span>
                  <h4 className="text-sm font-bold text-[#172B4D]">{slot.title}</h4>
                  {onToggleMode ? (
                    <button
                      type="button"
                      onClick={() => onToggleMode(slot.itemId)}
                      className="text-[11px] font-medium text-[#475569] bg-[#F1F5F9] hover:bg-[#E2E8F0] px-2 py-0.5 rounded-md transition-colors"
                    >
                      {slot.executionMode === 'sequential' ? t('v35.msModeSeq') : t('v35.msModePar')}
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-[#475569] bg-[#F1F5F9] px-2 py-0.5 rounded-md">
                      {slot.executionMode === 'sequential' ? t('v35.msModeSeq') : t('v35.msModePar')}
                    </span>
                  )}
                  {onToggleFlexible && (
                    <button
                      type="button"
                      onClick={() => onToggleFlexible(slot.itemId)}
                      className="text-[11px] font-medium text-[#0066FF] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-2 py-0.5 rounded-md transition-colors"
                    >
                      {slot.flexibleStart ? t('v35.msFlexible') : t('v35.msFixed')}
                    </button>
                  )}
                  {!slot.blocksGuest && (
                    <span className="text-[11px] font-medium text-[#0F766E] bg-[#CCFBF1] px-2 py-0.5 rounded-md">
                      {t('v35.msPassivePrep')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#64748B] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#0066FF]" />
                    {formatSlotRange(slot.startMs, slot.endMs)} ({slot.durationMinutes} {t('v35.msMinutesShort')})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[#00B8A9]" />
                    {onChangeGuest ? (
                      <select
                        data-testid="ms-guest-select"
                        value={slot.guestIndex}
                        onChange={(e) => onChangeGuest(slot.itemId, Number(e.target.value))}
                        aria-label={t('v35.msGuestLabel')}
                        className="bg-transparent text-xs font-medium text-[#475569] focus:outline-none cursor-pointer"
                      >
                        {Array.from({ length: Math.max(1, maxGuests) }).map((_, gi) => (
                          <option key={gi} value={gi}>
                            {t('v35.msGuestLabel')} #{gi + 1}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span>
                        {t('v35.msGuestLabel')} #{slot.guestIndex + 1}
                      </span>
                    )}
                  </span>
                  {(slot.prepMinutes > 0 || slot.transitionMinutes > 0) && (
                    <span>
                      {t('v35.msPrepCleanup')}: {slot.prepMinutes} / {slot.transitionMinutes} {t('v35.msMinutesShort')}
                    </span>
                  )}
                  {slot.resources.length > 0 && (
                    <span>
                      {t('v35.msResourcesLabel')}: {slot.resources.map((r) => r.label || r.resourceId).join(', ')}
                    </span>
                  )}
                </div>

                {!slot.valid && (
                  <div className="mt-2 rounded-xl border border-[#DC2626]/30 bg-white p-3 text-xs text-[#991B1B] space-y-2">
                    <p className="font-semibold">{renderConflictMessage(slot.conflictReason, slot.conflictDetail)}</p>
                    {slot.suggestedNextStartMs && onApplySuggestedTime && (
                      <button
                        type="button"
                        onClick={() => onApplySuggestedTime(slot.itemId, slot.suggestedNextStartMs!)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white px-3 py-1.5 text-xs font-semibold transition-colors"
                      >
                        {t('v35.msApplySuggested')} (
                        {formatSlotRange(
                          slot.suggestedNextStartMs,
                          slot.suggestedNextStartMs + slot.durationMinutes * 60000
                        )}
                        )
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <span className="text-sm font-bold text-[#10233F] tabular-nums">{fmt(slot.priceVnd)}</span>
                <div className="flex items-center gap-1">
                  {onMoveItem && result.slots.length > 1 && (
                    <>
                      <button
                        data-testid="ms-move-up-btn"
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveItem(idx, idx - 1)}
                        aria-label={`${t('v35.msMoveUp')}: ${slot.title}`}
                        className="h-8 w-8 rounded-lg border border-[#E2E8F0] hover:border-[#0066FF] flex items-center justify-center text-[#475569] disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        data-testid="ms-move-down-btn"
                        type="button"
                        disabled={idx === result.slots.length - 1}
                        onClick={() => onMoveItem(idx, idx + 1)}
                        aria-label={`${t('v35.msMoveDown')}: ${slot.title}`}
                        className="h-8 w-8 rounded-lg border border-[#E2E8F0] hover:border-[#0066FF] flex items-center justify-center text-[#475569] disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  {onRemoveItem && result.slots.length > 1 && (
                    <button
                      data-testid="ms-remove-item-btn"
                      type="button"
                      onClick={() => onRemoveItem(slot.itemId)}
                      aria-label={`${t('v35.msRemoveItem')}: ${slot.title}`}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] hover:border-[#DC2626] hover:text-[#DC2626] flex items-center justify-center text-[#64748B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
