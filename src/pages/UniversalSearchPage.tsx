import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, Map as MapIcon, RotateCcw, Search, Star } from 'lucide-react';
import { DESTINATIONS } from '@/data/destinations';
import {
  searchAllServices,
  type UniversalSearchCategory,
} from '@/services/universalSearchService';
import {
  getCanonicalCatalogSummary,
  searchCanonicalCatalog,
} from '@/services/canonicalCatalogService';
import type { BusinessIndustryKey } from '@/config/businessRuleRegistry';
import type { ListingEligibilityState } from '@/services/listingCompletenessEngine';
import { NTripSmartMapCanvas } from '@/components/maps/NTripSmartMapCanvas';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { SmartImage } from '@/components/common/SmartImage';

const TABS: Array<{ id: UniversalSearchCategory; labelKey: string }> = [
  { id: 'all', labelKey: 'searchUi.tabAll' },
  { id: 'stay', labelKey: 'searchUi.tabStay' },
  { id: 'mobility', labelKey: 'searchUi.tabMobility' },
  { id: 'restaurant', labelKey: 'searchUi.tabRestaurant' },
  { id: 'coffee', labelKey: 'searchUi.tabCoffee' },
  { id: 'spa', labelKey: 'searchUi.tabSpa' },
  { id: 'workshop', labelKey: 'searchUi.tabWorkshop' },
  { id: 'tour', labelKey: 'searchUi.tabTour' },
  { id: 'ticket', labelKey: 'searchUi.tabTicket' },
  { id: 'combo', labelKey: 'searchUi.tabCombo' },
  { id: 'partner', labelKey: 'searchUi.tabPartner' },
  { id: 'video', labelKey: 'searchUi.tabVideo' },
];

const SUGGESTED_KEYWORDS: Array<{ kind: 'dest'; slug: string } | { kind: 'key'; key: string } | { kind: 'raw'; value: string }> = [
  { kind: 'dest', slug: 'da-lat' },
  { kind: 'key', key: 'searchV2Ui.kwCoffee' },
  { kind: 'raw', value: 'spa' },
  { kind: 'key', key: 'searchV2Ui.kwRental' },
  { kind: 'raw', value: 'workshop' },
  { kind: 'dest', slug: 'phu-quoc' },
  { kind: 'dest', slug: 'ho-chi-minh-city' },
  { kind: 'raw', value: 'combo' },
];

export function UniversalSearchPage() {
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const [params, setParams] = useSearchParams();
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const searchHistory = useNTripV2Store((s) => s.searchHistory);
  const addSearchHistory = useNTripV2Store((s) => s.addSearchHistory);

  const qParam = params.get('q') ?? '';
  const catParam = (params.get('cat') as UniversalSearchCategory) || 'all';
  const cityParam = params.get('city') ?? params.get('dest') ?? '';
  const sortParam = (params.get('sort') as 'recommended' | 'price_asc' | 'rating_desc') || 'recommended';
  const maxPriceParam = Number(params.get('maxPrice') || '0') || undefined;

  const [draftQuery, setDraftQuery] = useState(qParam);
  const [ecoPage, setEcoPage] = useState(1);
  const [showEcoMap, setShowEcoMap] = useState(false);
  const [ecoStateFilter, setEcoStateFilter] = useState<ListingEligibilityState | ''>('');

  const ecoIndustryMap: Partial<Record<UniversalSearchCategory, BusinessIndustryKey>> = {
    stay: 'stay',
    mobility: 'mobility',
    restaurant: 'restaurant',
    coffee: 'coffee',
    spa: 'wellness',
    workshop: 'workshop',
    tour: 'tour',
    ticket: 'ticket',
    combo: 'package',
  };
  const ecoIndustry = ecoIndustryMap[catParam];
  const ecoSummary = useMemo(() => getCanonicalCatalogSummary(), []);
  const ecoResults = useMemo(
    () =>
      searchCanonicalCatalog({
        query: qParam,
        industry: ecoIndustry,
        destinationSlug: cityParam || undefined,
        listingState: ecoStateFilter || undefined,
        maxPriceVnd: maxPriceParam,
        sort: sortParam === 'price_asc' ? 'price_asc' : 'recommended',
        locale,
        page: ecoPage,
        pageSize: 12,
      }),
    [qParam, ecoIndustry, cityParam, ecoStateFilter, maxPriceParam, sortParam, locale, ecoPage]
  );

  const updateParams = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setEcoPage(1);
    setParams(next, { replace: true });
  };

  const result = useMemo(
    () =>
      searchAllServices({
        query: qParam,
        category: catParam,
        destinationSlug: cityParam || undefined,
        maxPriceVnd: maxPriceParam,
        sort: sortParam,
        locale,
        wishlistIds,
      }),
    [qParam, catParam, cityParam, maxPriceParam, sortParam, locale, wishlistIds]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftQuery.trim();
    if (cleaned) addSearchHistory(cleaned);
    updateParams({ q: cleaned || undefined });
  };

  const clearFilters = () => {
    setDraftQuery('');
    setEcoPage(1);
    setParams(new URLSearchParams(), { replace: true });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('searchV2Ui.title')}</h1>
        <p className="text-sm text-[#64748B]">
          {t('searchV2Ui.subtitle')}
        </p>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder={t('searchUi.placeholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>
          <select
            value={cityParam}
            onChange={(e) => updateParams({ city: e.target.value || undefined })}
            aria-label={t('searchUi.destAria')}
            className="h-11 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
          >
            <option value="">{t('searchUi.allDestinations')}</option>
            {DESTINATIONS.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name[locale]}
              </option>
            ))}
          </select>
          <select
            value={sortParam}
            onChange={(e) => updateParams({ sort: e.target.value })}
            aria-label={t('searchUi.sortAria')}
            className="h-11 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
          >
            <option value="recommended">{t('searchUi.sortRecommended')}</option>
            <option value="price_asc">{t('searchUi.sortPriceAsc')}</option>
            <option value="rating_desc">{t('searchUi.sortRatingDesc')}</option>
          </select>
          <button
            type="submit"
            className="h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-6 text-sm font-semibold text-white whitespace-nowrap"
          >
            {t('searchUi.submitBtn')}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#64748B] font-medium">{t('searchUi.suggestedLabel')}</span>
          {SUGGESTED_KEYWORDS.map((entry) => {
            const kw =
              entry.kind === 'dest'
                ? (DESTINATIONS.find((d) => d.slug === entry.slug)?.name[locale] ?? entry.slug)
                : entry.kind === 'key'
                  ? t(entry.key)
                  : entry.value;
            return (
              <button
                key={`${entry.kind}-${kw}`}
                type="button"
                onClick={() => {
                  setDraftQuery(kw);
                  addSearchHistory(kw);
                  updateParams({ q: kw });
                }}
                className="rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] px-2.5 py-1 font-medium text-[#334155]"
              >
                {kw}
              </button>
            );
          })}
          {searchHistory.slice(0, 4).map((kw) => (
            <button
              key={`hist-${kw}`}
              type="button"
              onClick={() => {
                setDraftQuery(kw);
                updateParams({ q: kw });
              }}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-[#475569] hover:border-[#0066FF]"
            >
              ↺ {kw}
            </button>
          ))}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={t('searchUi.tabsAria')}>
        {TABS.map((tab) => {
          const active = catParam === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => updateParams({ cat: tab.id === 'all' ? undefined : tab.id })}
              className={`shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#0066FF] bg-[#0066FF] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0066FF]'
              }`}
            >
              {t(tab.labelKey)} ({result.countsByCategory[tab.id]})
            </button>
          );
        })}
      </div>

      {/* Results */}
      {result.items.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-3">
          <Compass className="h-8 w-8 text-[#0066FF] mx-auto" />
          <h2 className="text-lg font-bold text-[#10233F]">{t('searchV2Ui.emptyTitle')}</h2>
          <p className="text-sm text-[#64748B]">
            {t('searchV2Ui.emptyDesc')}
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0066FF] px-5 text-sm font-semibold text-white"
          >
            <RotateCcw className="h-4 w-4" />
            {t('searchV2Ui.clearBtn')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {result.items.map((item) => (
            <Link
              key={item.id}
              to={lp(item.to)}
              className="group rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#0066FF] transition-colors flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#F1F5F9]">
                <SmartImage
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="font-semibold text-[#0066FF]">{t(TABS.find((tab) => tab.id === item.category)?.labelKey ?? 'searchUi.tabAll')}</span>
                    <span className="inline-flex items-center gap-0.5 tabular-nums font-semibold text-[#172B4D]">
                      <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                      {item.rating.toFixed(1)}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-[#172B4D] line-clamp-2">{item.title}</h2>
                  <p className="text-xs text-[#64748B] line-clamp-1">{item.subtitle}</p>
                  <p className="text-[11px] text-[#0F766E]">{item.organicReason}</p>
                </div>
                {item.priceVnd > 0 && (
                  <div className="text-sm font-bold text-[#10233F] tabular-nums pt-2 border-t border-[#F1F5F9]">
                    {fmt(item.priceVnd)}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Canonical Ecosystem Catalog (50 destinations + 2,400 catalog listings = 2,450 total demo records) */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#10233F]">
              {t('searchV2Ui.ecoTitle', { count: ecoResults.total.toLocaleString(), total: ecoSummary.catalogListings.toLocaleString() })}
            </h2>
            <p className="text-xs text-[#64748B]">
              {t('searchV2Ui.ecoDesc', { dests: ecoSummary.destinations, listings: ecoSummary.catalogListings.toLocaleString(), records: ecoSummary.totalRecords.toLocaleString() })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={ecoStateFilter}
              onChange={(e) => {
                setEcoStateFilter(e.target.value as ListingEligibilityState | '');
                setEcoPage(1);
              }}
              aria-label={t('searchV2Ui.filterStateAria')}
              className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              <option value="">{t('searchV2Ui.stateAll')}</option>
              <option value="TRANSACTION_READY">{t('searchV2Ui.stateReady')}</option>
              <option value="DISCOVERY_ONLY">{t('searchV2Ui.stateDiscovery')}</option>
              <option value="PROFILE_INCOMPLETE">{t('searchV2Ui.stateIncomplete')}</option>
              <option value="TEMPORARILY_UNAVAILABLE">{t('searchV2Ui.stateUnavailable')}</option>
              <option value="SUSPENDED">{t('searchV2Ui.stateSuspended')}</option>
            </select>
            <button
              type="button"
              onClick={() => setShowEcoMap((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#10233F] hover:border-[#0066FF]"
            >
              <MapIcon className="h-3.5 w-3.5 text-[#0066FF]" />
              {showEcoMap ? t('searchV2Ui.hideMap') : t('searchV2Ui.showMap')}
            </button>
          </div>
        </div>

        {showEcoMap && (
          <div className="rounded-xl overflow-hidden border border-[#E2E8F0]">
            <NTripSmartMapCanvas
              markers={ecoResults.items.map((it) => ({
                id: it.id,
                lat: it.lat,
                lng: it.lng,
                label: it.title[locale],
                priceLabel: fmt(it.priceVnd),
                category: it.industry,
              }))}
              heightClassName="h-[360px]"
              ariaLabel={t('searchV2Ui.ecoMapAria')}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ecoResults.items.map((it) => (
            <Link
              key={it.id}
              to={lp(it.detailRoute)}
              className="rounded-xl border border-[#E2E8F0] overflow-hidden hover:border-[#0066FF] transition-colors flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#F1F5F9]">
                <SmartImage src={it.image} alt={it.title[locale]} className="w-full h-full object-cover" />
              </div>
              <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                <div className="space-y-0.5">
                  <div className="text-[10px] font-semibold text-[#0F766E] uppercase">{it.industry} · {it.destinationSlug}</div>
                  <div className="text-xs font-bold text-[#172B4D] line-clamp-2">{it.title[locale]}</div>
                </div>
                <div className="text-xs font-bold text-[#10233F] tabular-nums pt-1">
                  {fmt(it.priceVnd)} <span className="font-normal text-[#64748B]">/ {it.pricingUnit.replace('per_', '')}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F1F5F9]">
          <span className="text-[#64748B] tabular-nums">
            {t('searchV2Ui.pageLabel', { page: ecoResults.page, total: ecoResults.totalPages })}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={ecoResults.page <= 1}
              onClick={() => setEcoPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] disabled:opacity-40 font-semibold"
            >
              {t('searchV2Ui.prevBtn')}
            </button>
            <button
              type="button"
              disabled={ecoResults.page >= ecoResults.totalPages}
              onClick={() => setEcoPage((p) => Math.min(ecoResults.totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] disabled:opacity-40 font-semibold"
            >
              {t('searchV2Ui.nextBtn')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
