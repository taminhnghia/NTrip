import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Grid3X3, List, Map as MapIcon, SlidersHorizontal, X } from 'lucide-react';
import type { AmenityKey, PropertyCategory, SearchState } from '@/types';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { searchPropertiesLocal } from '@/repositories/demoRepository';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { SearchBar } from '@/components/search/SearchBar';
import { PropertyCard } from '@/components/property/PropertyCard';

const CATEGORY_OPTIONS: PropertyCategory[] = [
  'homestay', 'villa', 'hotel', 'resort', 'apartment',
  'bungalow', 'farmstay', 'glamping', 'camping', 'hostel',
];

const AMENITY_OPTIONS: AmenityKey[] = [
  'pool', 'private_pool', 'bbq', 'kitchen', 'beachfront',
  'pet_friendly', 'accessible', 'parking', 'self_check_in', 'ev_charging',
];

export function StaysPage({ forceMap = false }: { forceMap?: boolean }) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = useNTripStore((s) => s.search);
  const updateSearch = useNTripStore((s) => s.updateSearch);
  const resetSearchFilters = useNTripStore((s) => s.resetSearchFilters);

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(12);

  // Hydrate filters from URL on mount / navigation
  useEffect(() => {
    const patch: Partial<SearchState> = {};
    const dest = searchParams.get('dest');
    const cat = searchParams.get('cat');
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const checkIn = searchParams.get('checkIn');
    const checkOut = searchParams.get('checkOut');
    const adults = searchParams.get('adults');
    const children = searchParams.get('children');
    const rooms = searchParams.get('rooms');

    if (dest !== null) patch.destination = dest;
    if (cat) patch.categories = [cat as PropertyCategory];
    if (minPrice) patch.minPriceVnd = Number(minPrice);
    if (maxPrice) patch.maxPriceVnd = Number(maxPrice);
    if (checkIn) patch.checkIn = checkIn;
    if (checkOut) patch.checkOut = checkOut;
    if (adults) patch.adults = Number(adults);
    if (children) patch.children = Number(children);
    if (rooms) patch.rooms = Number(rooms);
    if (forceMap) patch.viewMode = 'map';

    if (Object.keys(patch).length > 0) updateSearch(patch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString(), forceMap]);

  const syncUrlFromSearch = () => {
    const next = new URLSearchParams();
    if (search.destination) next.set('dest', search.destination);
    if (search.categories.length === 1) next.set('cat', search.categories[0]);
    if (search.minPriceVnd > 0) next.set('minPrice', String(search.minPriceVnd));
    if (search.maxPriceVnd > 0) next.set('maxPrice', String(search.maxPriceVnd));
    next.set('checkIn', search.checkIn);
    next.set('checkOut', search.checkOut);
    next.set('adults', String(search.adults));
    next.set('children', String(search.children));
    next.set('rooms', String(search.rooms));
    setSearchParams(next, { replace: true });
  };

  const results = useMemo(() => searchPropertiesLocal(search), [search]);
  const visibleResults = results.slice(0, visibleCount);

  const toggleCategory = (cat: PropertyCategory) => {
    const next = search.categories.includes(cat)
      ? search.categories.filter((c) => c !== cat)
      : [...search.categories, cat];
    updateSearch({ categories: next });
  };

  const toggleAmenity = (am: AmenityKey) => {
    const next = search.amenities.includes(am)
      ? search.amenities.filter((a) => a !== am)
      : [...search.amenities, am];
    updateSearch({ amenities: next });
  };

  const activeFilterCount =
    search.categories.length +
    search.amenities.length +
    (search.maxPriceVnd > 0 ? 1 : 0) +
    (search.minRating > 0 ? 1 : 0) +
    (search.minBedrooms > 0 ? 1 : 0) +
    (search.maxDistanceKm > 0 ? 1 : 0) +
    (search.hasVideoOnly ? 1 : 0) +
    (search.freeCancellationOnly ? 1 : 0) +
    (search.instantBookingOnly ? 1 : 0);

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#10233F]">{t('search.filters')}</h2>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={() => {
              resetSearchFilters();
              setSearchParams({}, { replace: true });
            }}
            className="text-xs font-semibold text-[#0066FF] hover:underline"
          >
            {t('search.clearAll')}
          </button>
        )}
      </div>

      {/* Price Slider */}
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-[#172B4D] mb-2">
          <span>{t('search.priceRange')}</span>
          <span className="tabular-nums text-[#0066FF]">
            {search.maxPriceVnd > 0 ? fmtPrice(search.maxPriceVnd) : '∞'}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={8000000}
          step={250000}
          value={search.maxPriceVnd}
          onChange={(e) => updateSearch({ maxPriceVnd: Number(e.target.value) })}
          className="w-full accent-[#0066FF]"
        />
      </div>

      {/* Quick Booleans */}
      <div className="space-y-2.5 text-sm">
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={search.hasVideoOnly}
            onChange={(e) => updateSearch({ hasVideoOnly: e.target.checked })}
            className="rounded accent-[#0066FF]"
          />
          <span className="text-xs font-medium text-[#172B4D]">{t('search.hasVideoOnly')}</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={search.freeCancellationOnly}
            onChange={(e) => updateSearch({ freeCancellationOnly: e.target.checked })}
            className="rounded accent-[#0066FF]"
          />
          <span className="text-xs font-medium text-[#172B4D]">{t('property.freeCancellation')}</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={search.instantBookingOnly}
            onChange={(e) => updateSearch({ instantBookingOnly: e.target.checked })}
            className="rounded accent-[#0066FF]"
          />
          <span className="text-xs font-medium text-[#172B4D]">{t('property.instantBooking')}</span>
        </label>
      </div>

      {/* Rating & Bedrooms */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">{t('search.minRating')}</label>
          <select
            value={search.minRating}
            onChange={(e) => updateSearch({ minRating: Number(e.target.value) })}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs"
          >
            <option value={0}>Any</option>
            <option value={4}>4.0+</option>
            <option value={4.5}>4.5+</option>
            <option value={4.8}>4.8+</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">{t('search.minBedrooms')}</label>
          <select
            value={search.minBedrooms}
            onChange={(e) => updateSearch({ minBedrooms: Number(e.target.value) })}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs"
          >
            <option value={0}>Any</option>
            <option value={1}>1+</option>
            <option value={2}>2+</option>
            <option value={3}>3+</option>
          </select>
        </div>
      </div>

      {/* Distance */}
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-[#172B4D] mb-1.5">
          <span>{t('search.maxDistance')}</span>
          <span className="tabular-nums">{search.maxDistanceKm > 0 ? `${search.maxDistanceKm} km` : '∞'}</span>
        </div>
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={search.maxDistanceKm}
          onChange={(e) => updateSearch({ maxDistanceKm: Number(e.target.value) })}
          className="w-full accent-[#0066FF]"
        />
      </div>

      {/* Categories */}
      <div>
        <h3 className="text-xs font-semibold text-[#172B4D] mb-2.5">{t('search.category')}</h3>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_OPTIONS.map((cat) => {
            const active = search.categories.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  active ? 'bg-[#0066FF] text-white' : 'bg-[#F6F8FC] text-[#172B4D] hover:bg-[#E8EFFA]'
                }`}
              >
                {t(`categories.${cat}`)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Amenities */}
      <div>
        <h3 className="text-xs font-semibold text-[#172B4D] mb-2.5">{t('search.amenityLabel')}</h3>
        <div className="space-y-2">
          {AMENITY_OPTIONS.map((am) => (
            <label key={am} className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={search.amenities.includes(am)}
                onChange={() => toggleAmenity(am)}
                className="rounded accent-[#0066FF]"
              />
              <span className="text-xs text-[#172B4D]">{t(`amenities.${am}`)}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <SearchBar compact onSearch={syncUrlFromSearch} />
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Desktop Filters Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0">
          <div className="sticky top-20 bg-white rounded-2xl border border-[#E2E8F0] p-5 max-h-[calc(100vh-6rem)] overflow-y-auto">
            {filterPanel}
          </div>
        </aside>

        {/* Results Area */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h1 className="text-xl font-bold text-[#10233F]">
                {search.destination ? `${t('search.resultsTitle')}: ${search.destination}` : t('search.resultsTitle')}
              </h1>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {t('search.foundCount', { count: results.length })}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {t('search.filters')} {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
              </button>

              <select
                aria-label={t('search.sortBy')}
                value={search.sortBy}
                onChange={(e) => updateSearch({ sortBy: e.target.value as SearchState['sortBy'] })}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#172B4D]"
              >
                <option value="recommended">{t('search.sortRecommended')}</option>
                <option value="price_asc">{t('search.sortPriceAsc')}</option>
                <option value="price_desc">{t('search.sortPriceDesc')}</option>
                <option value="rating_desc">{t('search.sortRatingDesc')}</option>
                <option value="reviews_desc">{t('search.sortReviewsDesc')}</option>
                <option value="discount_desc">{t('search.sortDiscountDesc')}</option>
              </select>

              <div className="inline-flex items-center bg-white border border-[#E2E8F0] rounded-xl p-1 gap-0.5">
                {([
                  ['grid', Grid3X3, 'search.viewGrid'],
                  ['list', List, 'search.viewList'],
                  ['map', MapIcon, 'search.viewMap'],
                ] as const).map(([mode, Icon, labelKey]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateSearch({ viewMode: mode })}
                    aria-label={t(labelKey)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      search.viewMode === mode ? 'bg-[#0066FF] text-white' : 'text-[#64748B] hover:text-[#172B4D]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Map View (Demo interactive SVG Vietnam plot) */}
          {search.viewMode === 'map' ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <div className="mb-4">
                <h2 className="text-base font-bold text-[#10233F]">{t('search.mapDemoTitle')}</h2>
                <p className="text-xs text-[#64748B]">{t('search.mapDemoNote')}</p>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7 relative aspect-[4/5] max-h-[560px] w-full rounded-2xl bg-[#EAF2FC] overflow-hidden border border-[#E2E8F0]">
                  <svg viewBox="0 0 400 520" className="h-full w-full" aria-label={t('search.mapDemoTitle')}>
                    <path
                      d="M170 40 C220 55, 255 95, 240 135 C225 170, 200 185, 215 225 C235 270, 280 310, 265 365 C250 420, 200 450, 165 480 C140 465, 130 430, 155 390 C180 350, 195 305, 170 250 C145 195, 120 140, 135 90 Z"
                      fill="#FFFFFF"
                      stroke="#CBD5E1"
                      strokeWidth="2"
                    />
                  </svg>
                  {results.slice(0, 30).map((prop) => {
                    const xPct = Math.min(88, Math.max(12, ((prop.coordinates.lng - 102.5) / 8.0) * 76 + 12));
                    const yPct = Math.min(90, Math.max(8, ((23.4 - prop.coordinates.lat) / 15.0) * 82 + 8));
                    return (
                      <Link
                        key={prop.id}
                        to={lp(`/stays/${prop.slug}`)}
                        title={prop.name[locale]}
                        style={{ left: `${xPct}%`, top: `${yPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white px-2 py-1 text-[10px] font-bold shadow-md tabular-nums whitespace-nowrap transition-colors"
                      >
                        {fmtPrice(getDiscountedNightlyPrice(prop.basePriceVnd, prop.discountPercent))}
                      </Link>
                    );
                  })}
                </div>
                <div className="xl:col-span-5 space-y-3 max-h-[560px] overflow-y-auto pr-1">
                  {results.slice(0, 10).map((p) => (
                    <PropertyCard key={p.id} property={p} layout="list" />
                  ))}
                </div>
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
              <h2 className="text-lg font-bold text-[#10233F] mb-2">{t('search.emptyTitle')}</h2>
              <p className="text-sm text-[#64748B] mb-6">{t('search.emptyDesc')}</p>
              <button
                type="button"
                onClick={() => {
                  resetSearchFilters();
                  updateSearch({ destination: '' });
                  setSearchParams({}, { replace: true });
                }}
                className="rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white"
              >
                {t('search.clearAll')}
              </button>
            </div>
          ) : (
            <>
              <div
                className={
                  search.viewMode === 'list'
                    ? 'space-y-4'
                    : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5'
                }
              >
                {visibleResults.map((p) => (
                  <PropertyCard key={p.id} property={p} layout={search.viewMode === 'list' ? 'list' : 'grid'} />
                ))}
              </div>

              {visibleCount < results.length && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((n) => n + 12)}
                    className="rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F6F8FC] px-6 py-2.5 text-sm font-semibold text-[#172B4D]"
                  >
                    {t('search.loadMore')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end lg:hidden">
          <div className="w-full max-w-sm bg-white h-full overflow-y-auto p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E2E8F0]">
              <span className="font-bold text-[#10233F]">{t('search.filters')}</span>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label={t('common.close')}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1">{filterPanel}</div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 w-full rounded-xl bg-[#0066FF] py-3 text-sm font-semibold text-white"
            >
              {t('common.apply')} ({results.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
