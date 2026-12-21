import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, X } from 'lucide-react';
import type { ReelItem } from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DESTINATIONS } from '@/data/destinations';
import { DEMO_EXPERIENCES } from '@/data/contentData';
import { buildTripFromVideo } from '@/services/videoToTripService';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';

interface VideoToTripModalProps {
  reel: ReelItem;
  open: boolean;
  onClose: () => void;
}

export function VideoToTripModal({ reel, open, onClose }: VideoToTripModalProps) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const navigate = useNavigate();
  const search = useNTripStore((s) => s.search);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const recordReelAnalyticsEvent = useNTripStore((s) => s.recordReelAnalyticsEvent);
  const showToast = useNTripStore((s) => s.showToast);

  const [days, setDays] = useState(3);
  const [startDate, setStartDate] = useState(search.checkIn);
  const [travellers, setTravellers] = useState(search.adults + search.children);
  const [budgetVnd, setBudgetVnd] = useState(5000000);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const preview = buildTripFromVideo({
    reel,
    durationDays: days,
    startDate,
    travellers,
    budgetVnd,
    locale,
    properties: PROPERTIES,
    experiences: DEMO_EXPERIENCES,
    destinations: DESTINATIONS,
  });

  const handleCreateTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview.ok || !preview.itinerary) {
      setErrorMsg(preview.note);
      return;
    }
    upsertItinerary(preview.itinerary);
    recordReelAnalyticsEvent({
      reelId: reel.id,
      creatorId: reel.creatorId,
      type: 'video_to_trip',
    });
    showToast(t('videoToTrip.createdToast'));
    onClose();
    navigate(lp('/planner'));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('videoToTrip.title')}
      onClick={onClose}
    >
      <form
        onSubmit={handleCreateTrip}
        className="w-full max-w-md rounded-3xl bg-white text-[#172B4D] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-4 w-4 text-[#0066FF]" />
            <h3 className="text-base font-bold text-[#10233F]">{t('videoToTrip.title')}</h3>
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

        <p className="text-xs text-[#64748B]">{reel.localizedTitle[locale]}</p>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#64748B] mb-1.5">{t('videoToTrip.durationLabel')}</label>
            <div className="flex gap-2">
              {[1, 2, 3, 5].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`flex-1 rounded-xl border py-2 font-semibold tabular-nums ${
                    days === d ? 'border-[#0066FF] bg-[#E8EFFA] text-[#0066FF]' : 'border-[#E2E8F0]'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#64748B] mb-1">{t('hero.checkInLabel')}</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#64748B] mb-1">{t('hero.guestsLabel')}</label>
              <input
                type="number"
                min={1}
                max={20}
                value={travellers}
                onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#64748B] mb-1">{t('videoToTrip.budgetLabel')} (VND)</label>
            <input
              type="number"
              min={500000}
              step={500000}
              value={budgetVnd}
              onChange={(e) => setBudgetVnd(Math.max(500000, Number(e.target.value) || 500000))}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 tabular-nums"
            />
          </div>
        </div>

        {preview.ok && (
          <div className="rounded-2xl bg-[#F6F8FC] border border-[#E2E8F0] p-3.5 text-xs space-y-1 tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#64748B]">{t('videoToTrip.estimatedLabel')}</span>
              <span className="font-bold text-[#10233F]">{fmtPrice(preview.estimatedTotalVnd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">{t('videoToTrip.confirmedLabel')}</span>
              <span className="font-semibold text-[#64748B]">{fmtPrice(preview.confirmedTotalVnd)}</span>
            </div>
            <p className="text-[11px] text-[#64748B] pt-1">{t('videoToTrip.estimateNotice')}</p>
          </div>
        )}

        {errorMsg && <p className="text-xs font-semibold text-[#DC2626]">{errorMsg}</p>}

        <button
          type="submit"
          disabled={!preview.ok}
          className="w-full rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] text-white py-2.5 text-xs font-semibold"
        >
          {t('videoToTrip.saveCta')}
        </button>
      </form>
    </div>
  );
}
