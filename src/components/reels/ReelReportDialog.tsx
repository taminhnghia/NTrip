import { useState } from 'react';
import { Flag, X } from 'lucide-react';
import type { ReelItem, ReportReason } from '@/types';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';

const REPORT_REASONS: ReportReason[] = [
  'misleading_price',
  'wrong_property',
  'copyright',
  'spam',
  'inappropriate',
  'undisclosed_ad',
  'low_quality',
  'fake_review',
];

interface ReelReportDialogProps {
  reel: ReelItem;
  open: boolean;
  onClose: () => void;
}

export function ReelReportDialog({ reel, open, onClose }: ReelReportDialogProps) {
  const { locale, t } = useI18n();
  const reportReel = useNTripStore((s) => s.reportReel);
  const showToast = useNTripStore((s) => s.showToast);

  const [reason, setReason] = useState<ReportReason>('misleading_price');
  const [note, setNote] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    reportReel(reel.id, reason, note);
    showToast(t('moderation.reportSubmitted'));
    setNote('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('reels.report')}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl bg-white text-[#172B4D] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-[#DC2626]" />
            <h3 className="text-base font-bold text-[#10233F]">{t('reels.reportTitle')}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="h-8 w-8 rounded-full hover:bg-[#F1F5F9] flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#64748B] truncate">{reel.localizedTitle[locale]}</p>

        <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
          {REPORT_REASONS.map((r) => (
            <label
              key={r}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs cursor-pointer ${
                reason === r ? 'border-[#0066FF] bg-[#E8EFFA] text-[#10233F] font-semibold' : 'border-[#E2E8F0]'
              }`}
            >
              <input
                type="radio"
                name="reportReason"
                checked={reason === r}
                onChange={() => setReason(r)}
                className="accent-[#0066FF]"
              />
              <span>{t(`moderation.reason_${r}`)}</span>
            </label>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('moderation.noteLabel')}</label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('moderation.notePlaceholder')}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#64748B]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#DC2626] hover:bg-[#b91c1c] px-4 py-2 text-xs font-semibold text-white"
          >
            {t('moderation.submitReport')}
          </button>
        </div>
      </form>
    </div>
  );
}
