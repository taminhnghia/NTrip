import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Clock, Users } from 'lucide-react';
import { formatSlotRange, type MultiServiceScheduleResult } from '@/services/multiServiceScheduler';
import { useCurrency } from '@/hooks/useCurrency';

interface MultiServiceSchedulerProps {
  result: MultiServiceScheduleResult;
  onMoveItem?: (fromIndex: number, toIndex: number) => void;
  onApplySuggestedTime?: (itemId: string, suggestedStartMs: number) => void;
}

export function MultiServiceScheduler({
  result,
  onMoveItem,
  onApplySuggestedTime,
}: MultiServiceSchedulerProps) {
  const { format: fmt } = useCurrency();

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
                ? 'Lịch kết hợp hợp lệ — không có xung đột tài nguyên hoặc khách'
                : `Phát hiện ${result.conflicts.length} xung đột cần điều chỉnh`}
            </span>
          </div>
          <p className="text-xs text-[#64748B] tabular-nums">
            Tổng thời lượng: {result.totalDurationMinutes} phút
            {result.slots.length > 0 && ` · ${formatSlotRange(result.firstStartMs, result.lastEndMs)}`}
            {result.crossesMidnight && ' · (Qua nửa đêm)'}
          </p>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-[#64748B]">Tổng tạm tính (Demo)</div>
          <div className="text-lg font-bold text-[#10233F] tabular-nums">{fmt(result.totalPriceVnd)}</div>
        </div>
      </div>

      <ol className="space-y-3" aria-label="Thứ tự lịch dịch vụ kết hợp">
        {result.slots.map((slot, idx) => (
          <li
            key={slot.itemId}
            className={`rounded-2xl border p-4 bg-white transition-colors ${
              slot.valid ? 'border-[#E2E8F0]' : 'border-[#DC2626]/50 bg-[#FEF2F2]/40'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#10233F] text-xs font-bold text-white tabular-nums">
                    {idx + 1}
                  </span>
                  <h4 className="text-sm font-bold text-[#172B4D]">{slot.title}</h4>
                  <span className="text-[11px] font-medium text-[#475569] bg-[#F1F5F9] px-2 py-0.5 rounded-md">
                    {slot.executionMode === 'sequential' ? 'Nối tiếp' : 'Song song'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#0066FF]" />
                    {formatSlotRange(slot.startMs, slot.endMs)} ({slot.durationMinutes}p)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[#00B8A9]" />
                    Khách #{slot.guestIndex + 1}
                  </span>
                  {(slot.prepMinutes > 0 || slot.transitionMinutes > 0) && (
                    <span>
                      Chuẩn bị/dọn: {slot.prepMinutes + slot.transitionMinutes}p
                    </span>
                  )}
                  {slot.resources.length > 0 && (
                    <span>
                      Tài nguyên: {slot.resources.map((r) => r.label || r.resourceId).join(', ')}
                    </span>
                  )}
                </div>

                {!slot.valid && (
                  <div className="mt-2 rounded-xl border border-[#DC2626]/30 bg-white p-3 text-xs text-[#991B1B] space-y-2">
                    <p className="font-semibold">{slot.conflictDetail}</p>
                    {slot.suggestedNextStartMs && onApplySuggestedTime && (
                      <button
                        type="button"
                        onClick={() => onApplySuggestedTime(slot.itemId, slot.suggestedNextStartMs!)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white px-3 py-1.5 text-xs font-semibold transition-colors"
                      >
                        Chuyển sang giờ trống gần nhất (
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
                {onMoveItem && result.slots.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveItem(idx, idx - 1)}
                      aria-label={`Đưa ${slot.title} lên`}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] hover:border-[#0066FF] flex items-center justify-center text-[#475569] disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === result.slots.length - 1}
                      onClick={() => onMoveItem(idx, idx + 1)}
                      aria-label={`Đưa ${slot.title} xuống`}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] hover:border-[#0066FF] flex items-center justify-center text-[#475569] disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
