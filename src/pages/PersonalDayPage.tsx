import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Calendar, Clock, Plus, Trash2 } from 'lucide-react';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { getDefaultFutureDateIso } from '@/services/multiServiceScheduler';
import type { PersonalDayBucketV45 } from '@/types/v45';

const BUCKETS: PersonalDayBucketV45[] = ['today', 'tomorrow', 'weekend', 'custom'];

export function PersonalDayPage() {
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();

  const unifiedCatalog = useNTripV35Store((s) => s.unifiedCatalog);
  const personalDayItems = useNTripV35Store((s) => s.personalDayItems);
  const addPersonalDayItem = useNTripV35Store((s) => s.addPersonalDayItem);
  const reorderPersonalDayItem = useNTripV35Store((s) => s.reorderPersonalDayItem);
  const removePersonalDayItem = useNTripV35Store((s) => s.removePersonalDayItem);

  const [bucket, setBucket] = useState<PersonalDayBucketV45>('today');
  const [selectedSvcId, setSelectedSvcId] = useState<string>(
    () => unifiedCatalog.find((c) => c.confirmationMode !== 'WALK_IN_ONLY')?.serviceId || ''
  );
  const [startTime, setStartTime] = useState('09:30');

  const bookable = unifiedCatalog.filter((c) => c.publicationStatus === 'PUBLISHED' && c.confirmationMode !== 'WALK_IN_ONLY');
  const visibleItems = personalDayItems.filter((it) => it.bucket === bucket);

  const handleAdd = () => {
    const svc = bookable.find((c) => c.serviceId === selectedSvcId);
    if (!svc) return;
    addPersonalDayItem({
      bucket,
      dateIso: getDefaultFutureDateIso(bucket === 'today' ? 0 : bucket === 'tomorrow' ? 1 : 2),
      startTime,
      durationMinutes: svc.activityDurationMinutes,
      title: svc.name[locale] || svc.name.en,
      serviceId: svc.serviceId,
      category: svc.category,
      status: 'planned',
      blocksGuest: svc.blocksGuest,
      estimatedTravelMinutes: 15,
      estimatedPriceVnd: svc.priceVnd,
    });
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <Calendar className="h-4 w-4" />
          {t('v45.personalDayEyebrow')}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">{t('v45.personalDayTitle')}</h1>
        <p className="text-sm text-[#64748B] max-w-2xl">{t('v45.personalDaySubtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {BUCKETS.map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBucket(b)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize transition-colors ${
              bucket === b ? 'bg-[#10233F] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569]'
            }`}
          >
            {b}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-wrap items-center gap-3">
        <select
          value={selectedSvcId}
          onChange={(e) => setSelectedSvcId(e.target.value)}
          className="flex-1 min-w-[220px] rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
        >
          {bookable.map((svc) => (
            <option key={svc.serviceId} value={svc.serviceId}>
              [{svc.category.toUpperCase()}] {svc.name[locale]} · {fmt(svc.priceVnd)}
            </option>
          ))}
        </select>
        <input
          type="time"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
          className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs tabular-nums"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          {t('v45.personalDayAddBtn')}
        </button>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center space-y-3">
          <p className="text-xs text-[#64748B]">{t('v45.personalDayEmpty')}</p>
          <Link to={lp('/discover')} className="inline-flex rounded-xl border border-[#0066FF] text-[#0066FF] px-4 py-2 text-xs font-semibold">
            {t('v45.footerDiscover')}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((it, idx) => {
            const globalIdx = personalDayItems.findIndex((p) => p.id === it.id);
            return (
              <div key={it.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#0066FF] tabular-nums">{it.startTime}</span>
                    <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-semibold uppercase text-[10px]">{it.status}</span>
                    <span className="text-[#64748B] inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3" /> {it.durationMinutes}m
                    </span>
                    <span className="text-[10px] text-[#0F766E]">~{it.estimatedTravelMinutes}m travel est.</span>
                  </div>
                  <div className="text-sm font-bold text-[#10233F]">{it.title}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#10233F] tabular-nums mr-2">{fmt(it.estimatedPriceVnd)}</span>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => reorderPersonalDayItem(globalIdx, Math.max(0, globalIdx - 1))}
                    aria-label="Move up"
                    className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === visibleItems.length - 1}
                    onClick={() => reorderPersonalDayItem(globalIdx, Math.min(personalDayItems.length - 1, globalIdx + 1))}
                    aria-label="Move down"
                    className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePersonalDayItem(it.id)}
                    aria-label="Remove item"
                    className="h-8 w-8 rounded-lg border border-[#FECACA] text-[#DC2626] flex items-center justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
