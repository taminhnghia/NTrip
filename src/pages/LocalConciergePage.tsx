import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Check, Compass, Copy, MapPin, QrCode } from 'lucide-react';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { DESTINATIONS } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { SmartImage } from '@/components/common/SmartImage';
import { DemoQrCode } from '@/components/marketplace/DemoQrCode';

type VenueKindFilter = 'all' | 'restaurant' | 'coffee' | 'wellness';

export function LocalConciergePage() {
  const { locale, t, lp } = useI18n();
  const showToast = useNTripStore((s) => s.showToast);
  const conciergeCuratedVenueIds = useNTripV35Store((s) => s.conciergeCuratedVenueIds);
  const toggleConciergeVenue = useNTripV35Store((s) => s.toggleConciergeVenue);

  const hostProperty = PROPERTIES[0];
  const curatedIds = conciergeCuratedVenueIds[hostProperty.id] ?? [];

  const [destinationSlug, setDestinationSlug] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<VenueKindFilter>('all');
  const [qrVenueId, setQrVenueId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredVenues = useMemo(() => {
    return DEMO_VENUES.filter((v) => {
      if (destinationSlug !== 'all' && v.destinationSlug !== destinationSlug) return false;
      if (kindFilter !== 'all' && v.kind !== kindFilter) return false;
      return true;
    });
  }, [destinationSlug, kindFilter]);

  const getVenueRoute = (kind: string, slug: string) => {
    if (kind === 'coffee') return `/coffee/${slug}`;
    if (kind === 'wellness') return `/wellness/${slug}`;
    return `/restaurants/${slug}`;
  };

  const handleCopyLink = (venueId: string, kind: string, slug: string) => {
    const url = `${APP_CONFIG.siteUrl}${lp(getVenueRoute(kind, slug))}?ref=concierge`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedId(venueId);
    showToast(t('v35.conciergeCopiedToast'));
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <Compass className="h-4 w-4" />
          {t('v35.conciergeNoStayNote')}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
          {t('v35.conciergeTitle')}
        </h1>
        <p className="text-sm text-[#64748B] max-w-2xl">{t('v35.conciergeSubtitle')}</p>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569]">
        <span className="inline-flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#00B8A9]" />
          {t('v35.conciergeLocationFallback')}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={destinationSlug}
            onChange={(e) => setDestinationSlug(e.target.value)}
            aria-label={t('v35.msDestinationLabel')}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">{t('v35.conciergeAllCategories')}</option>
            {DESTINATIONS.filter((d) => ['da-lat', 'hoi-an', 'phu-quoc', 'da-nang'].includes(d.slug)).map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name[locale]}
              </option>
            ))}
          </select>
          {(['all', 'restaurant', 'coffee', 'wellness'] as VenueKindFilter[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                kindFilter === k
                  ? 'bg-[#10233F] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#0066FF]'
              }`}
            >
              {k === 'all' ? t('v35.conciergeAllCategories') : k.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredVenues.map((v) => {
          const isCurated = curatedIds.includes(v.id);
          const routePath = getVenueRoute(v.kind, v.slug);
          const fullQrUrl = `${APP_CONFIG.siteUrl}${lp(routePath)}?src=local_concierge`;
          return (
            <article key={v.id} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col">
              <div className="relative h-44 bg-[#F6F8FC]">
                <SmartImage src={v.images[0]} alt={v.title[locale]} className="w-full h-full object-cover" />
                {isCurated && (
                  <span className="absolute top-3 left-3 rounded-lg bg-[#0066FF] text-white px-2.5 py-1 text-[11px] font-semibold shadow-sm">
                    {t('v35.conciergeCuratedBadge')}
                  </span>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-[#0066FF] uppercase">
                    {v.subCategory[locale]} · {v.openingHours}
                  </div>
                  <h2 className="text-sm font-bold text-[#10233F] leading-snug">{v.title[locale]}</h2>
                  <p className="text-xs text-[#64748B] line-clamp-2">{v.subtitle[locale]}</p>
                </div>

                <div className="text-xs text-[#475569] tabular-nums">{v.priceRangeLabel}</div>

                {qrVenueId === v.id && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-col items-center gap-2">
                    <DemoQrCode payload={fullQrUrl} code={v.id.toUpperCase()} size={128} label={t('v35.conciergeQrLabel')} />
                  </div>
                )}

                <div className="mt-auto pt-2 flex flex-wrap items-center gap-2">
                  <Link
                    to={lp(routePath)}
                    className="flex-1 text-center rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-3 py-2 text-xs font-semibold"
                  >
                    {t('v35.conciergeOpenVenue')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(v.id, v.kind, v.slug)}
                    aria-label={t('v35.conciergeShareBtn')}
                    className="h-8 w-8 rounded-lg border border-[#E2E8F0] hover:border-[#0066FF] flex items-center justify-center text-[#475569]"
                  >
                    {copiedId === v.id ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrVenueId((prev) => (prev === v.id ? null : v.id))}
                    aria-label="QR"
                    className="h-8 w-8 rounded-lg border border-[#E2E8F0] hover:border-[#0066FF] flex items-center justify-center text-[#475569]"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleConciergeVenue(hostProperty.id, v.id)}
                    aria-label={t('v35.conciergeCuratedToggle')}
                    className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors ${
                      isCurated ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] text-[#475569] hover:border-[#0066FF]'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
