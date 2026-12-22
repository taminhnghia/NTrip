import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Clock, Compass, Search } from 'lucide-react';
import { SmartImage } from '@/components/common/SmartImage';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import type { CatalogServiceCategoryV40 } from '@/types/v40';

const CATEGORIES: Array<'all' | CatalogServiceCategoryV40> = [
  'all',
  'accommodation',
  'cafe',
  'restaurant',
  'spa',
  'salon',
  'mobility',
  'workshop',
  'event',
  'retail',
];

export function DiscoverV4Page() {
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();

  const unifiedCatalog = useNTripV35Store((s) => s.unifiedCatalog);
  const savedCatalogIds = useNTripV35Store((s) => s.savedCatalogIds);
  const toggleSaveCatalog = useNTripV35Store((s) => s.toggleSaveCatalog);
  const trackAnalyticsEvent = useNTripV35Store((s) => s.trackAnalyticsEvent);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | CatalogServiceCategoryV40>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');

  useEffect(() => {
    trackAnalyticsEvent({ type: 'discovery_view' });
  }, [trackAnalyticsEvent]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedCatalog.filter((s) => {
      if (s.publicationStatus !== 'PUBLISHED') return false;
      if (category !== 'all' && s.category !== category) return false;
      if (tagFilter === 'saved' && !savedCatalogIds.includes(s.serviceId)) return false;
      if (tagFilter !== 'all' && tagFilter !== 'saved' && !s.tags.includes(tagFilter)) return false;
      if (q) {
        const hay = `${s.name[locale]} ${s.description[locale]} ${s.providerName} ${s.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unifiedCatalog, category, tagFilter, search, savedCatalogIds, locale]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <Compass className="h-4 w-4" />
          {t('v40.discoverEyebrow')}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">{t('v40.discoverTitle')}</h1>
        <p className="text-sm text-[#64748B] max-w-2xl">{t('v40.discoverSubtitle')}</p>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('v40.discoverSearchPlaceholder')}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] pl-9 pr-3 py-2.5 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                category === c ? 'bg-[#10233F] text-white' : 'bg-[#F6F8FC] text-[#475569] hover:bg-[#E2E8F0]'
              }`}
            >
              {c === 'all' ? t('v40.discoverAll') : c.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: t('v40.discoverAll') },
            { id: 'saved', label: t('v40.discoverSaved') },
            { id: 'new_partner', label: t('v40.discoverNewPartners') },
            { id: 'rainy_day', label: t('v40.discoverRainy') },
            { id: 'romantic', label: t('v40.discoverRomantic') },
            { id: 'family', label: t('v40.discoverFamily') },
            { id: 'workation', label: t('v40.discoverWorkation') },
          ].map((tg) => (
            <button
              key={tg.id}
              type="button"
              onClick={() => setTagFilter(tg.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                tagFilter === tg.id ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              {tg.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          {t('v40.discoverEmpty')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((svc) => {
            const saved = savedCatalogIds.includes(svc.serviceId);
            const isWalkIn = svc.confirmationMode === 'WALK_IN_ONLY';
            return (
              <article key={svc.serviceId} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col">
                <div className="relative h-44 bg-[#F6F8FC]">
                  <SmartImage src={svc.images[0]} alt={svc.name[locale]} className="w-full h-full object-cover" />
                  <span className="absolute top-3 left-3 rounded-lg bg-[#10233F]/85 text-white px-2.5 py-1 text-[11px] font-semibold">
                    {svc.category.toUpperCase()}
                  </span>
                  {isWalkIn && (
                    <span className="absolute bottom-3 left-3 rounded-lg bg-[#F59E0B] text-white px-2.5 py-1 text-[11px] font-semibold">
                      {t('v40.discoverWalkInBadge')}
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="text-[11px] font-semibold text-[#0066FF]">{svc.providerName}</div>
                  <h2 className="text-sm font-bold text-[#10233F] leading-snug">{svc.name[locale]}</h2>
                  <p className="text-xs text-[#64748B] line-clamp-2">{svc.description[locale]}</p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#475569] tabular-nums pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-[#00B8A9]" />
                      {t('v40.discoverDurationLabel')}: {svc.resourceOccupancyMinutes} {t('v40.discoverMinShort')}
                    </span>
                    {!svc.blocksGuest && (
                      <span className="rounded-md bg-[#CCFBF1] text-[#0F766E] px-1.5 py-0.5 font-medium">
                        {t('v40.discoverNoBlockGuest')}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#10233F] tabular-nums">{fmt(svc.priceVnd)}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSaveCatalog(svc.serviceId)}
                        aria-label={t('v40.discoverSaved')}
                        className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors ${
                          saved ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                      {!isWalkIn && (
                        <Link
                          to={lp('/multi-service')}
                          onClick={() => trackAnalyticsEvent({ type: 'service_view', serviceId: svc.serviceId, category: svc.category })}
                          className="rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white px-3 py-1.5 text-xs font-semibold"
                        >
                          {t('v40.discoverBookBtn')}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
