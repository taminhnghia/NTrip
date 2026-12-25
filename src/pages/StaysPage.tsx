import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Grid3X3, List, Map as MapIcon, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import type { AmenityKey, BudgetMode, PropertyCategory, SearchState, TravelStyle } from '@/types';
import { useI18n } from '@/hooks/useI18n';
import { DEFAULT_SEARCH, useNTripStore } from '@/stores/useNTripStore';
import {
  findFlexibleDateOptions,
  findSmartAlternatives,
  searchPropertiesWithQuotes,
} from '@/repositories/demoRepository';
import { deserializeParamsToSearch, serializeSearchToParams } from '@/utils/searchParams';
import { SearchBar } from '@/components/search/SearchBar';
import { FlexibleDateBar } from '@/components/search/FlexibleDateBar';
import { PropertyCard } from '@/components/property/PropertyCard';
import { DemoMapProvider } from '@/components/maps/MapProvider';

const CATEGORY_OPTIONS: PropertyCategory[] = [
  'homestay', 'villa', 'hotel', 'resort', 'apartment',
  'bungalow', 'farmstay', 'glamping', 'camping', 'hostel',
];

const AMENITY_OPTIONS: AmenityKey[] = [
  'pool', 'private_pool', 'bbq', 'kitchen', 'beachfront',
  'pet_friendly', 'accessible', 'parking', 'self_check_in', 'ev_charging',
  'breakfast', 'workspace',
];

const STYLE_OPTIONS: TravelStyle[] = [
  'couples', 'family', 'friends', 'solo', 'workation', 'luxury', 'healing', 'nature', 'beach', 'mountain',
];

const BUDGET_MODES: BudgetMode[] = ['PER_NIGHT', 'TOTAL_STAY', 'PER_PERSON'];
const PAGE_SIZE = 12;

export function StaysPage({ forceMap = false }: { forceMap?: boolean }) {
  const { t, fmtPrice } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = useNTripStore((s) => s.search);
  const inventoryMap = useNTripStore((s) => s.inventoryMap);
  const holds = useNTripStore((s) => s.holds);
  const bookings = useNTripStore((s) => s.bookings);
  const updateSearch = useNTripStore((s) => s.updateSearch);
  const resetSearchFilters = useNTripStore((s) => s.resetSearchFilters);
  const ensureInventory = useNTripStore((s) => s.ensureInventory);

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mapBounds, setMapBounds] = useState<{ minLat: number; maxLat: number; minLng: number; maxLng: number } | null>(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    ensureInventory();
  }, [ensureInventory]);

  // One-shot URL -> store hydration on mount or direct browser navigation
  useEffect(() => {
    const queryStr = searchParams.toString();
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      if (queryStr.length > 0) {
        const parsed = deserializeParamsToSearch(searchParams, DEFAULT_SEARCH);
        if (forceMap) parsed.viewMode = 'map';
        updateSearch(parsed);
      } else if (forceMap) {
        updateSearch({ viewMode: 'map' });
      }
    } else if (forceMap && search.viewMode !== 'map') {
      updateSearch({ viewMode: 'map' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceMap]);

  // Store -> URL sync (loop-free: only updates when serialized string differs)
  const serializedCurrent = useMemo(() => serializeSearchToParams(search).toString(), [search]);
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (serializedCurrent !== searchParams.toString()) {
      setSearchParams(new URLSearchParams(serializedCurrent), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serializedCurrent]);

  const rawResults = useMemo(
    () => searchPropertiesWithQuotes(search, inventoryMap, holds, bookings),
    [search, inventoryMap, holds, bookings]
  );

  const results = useMemo(() => {
    if (!mapBounds) return rawResults;
    return rawResults.filter(({ property }) => {
      const { lat, lng } = property.coordinates;
      return lat >= mapBounds.minLat && lat <= mapBounds.maxLat && lng >= mapBounds.minLng && lng <= mapBounds.maxLng;
    });
  }, [rawResults, mapBounds]);

  const flexOptions = useMemo(
    () => (search.flexDays > 0 ? findFlexibleDateOptions(search, inventoryMap, holds, bookings) : []),
    [search, inventoryMap, holds, bookings]
  );

  const alternatives = useMemo(
    () => (results.length === 0 ? findSmartAlternatives(search, inventoryMap, holds, bookings) : []),
    [results.length, search, inventoryMap, holds, bookings]
  );

  const visibleCount = Math.max(PAGE_SIZE, search.page * PAGE_SIZE);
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

  const toggleStyle = (style: TravelStyle) => {
    const next = search.travelStyles.includes(style)
      ? search.travelStyles.filter((s) => s !== style)
      : [...search.travelStyles, style];
    updateSearch({ travelStyles: next });
  };

  const activeFilterCount =
    search.categories.length +
    search.amenities.length +
    search.travelStyles.length +
    (search.maxPriceVnd > 0 ? 1 : 0) +
    (search.minRating > 0 ? 1 : 0) +
    (search.minBedrooms > 0 ? 1 : 0) +
    (search.minBathrooms > 0 ? 1 : 0) +
    (search.maxDistanceKm > 0 ? 1 : 0) +
    (search.hasVideoOnly ? 1 : 0) +
    (search.freeCancellationOnly ? 1 : 0) +
    (search.instantBookingOnly ? 1 : 0) +
    (search.includeUnavailable ? 1 : 0);

  const maxSlider = search.budgetMode === 'TOTAL_STAY' ? 25_000_000 : 8_000_000;
  const sliderStep = search.budgetMode === 'TOTAL_STAY' ? 500_000 : 250_000;

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#10233F]">{t('search.filters')}</h2>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={() => {
              resetSearchFilters();
              setMapBounds(null);
            }}
            className="text-xs font-semibold text-[#0066FF] hover:underline"
          >
            {t('search.clearAll')}
          </button>
        )}
      </div>

      {/* Budget Mode + Price Slider */}
      <div className="space-y-2.5">
        <label className="block text-xs font-semibold text-[#172B4D]">{t('search.budgetModeLabel')}</label>
        <div className="grid grid-cols-3 gap-1 bg-[#F6F8FC] p-1 rounded-xl border border-[#E2E8F0]">
          {BUDGET_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateSearch({ budgetMode: mode, maxPriceVnd: 0 })}
              className={`rounded-lg py-1.5 px-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                search.budgetMode === mode
                  ? 'bg-white text-[#0066FF] shadow-sm'
                  : 'text-[#64748B] hover:text-[#172B4D]'
              }`}
            >
              {t(`budgetModes.${mode}`)}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-[#172B4D] pt-1">
          <span>{t('search.priceRange')}</span>
          <span className="tabular-nums text-[#0066FF]">
            {search.maxPriceVnd > 0 ? fmtPrice(search.maxPriceVnd) : '∞'}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={maxSlider}
          step={sliderStep}
          value={Math.min(maxSlider, search.maxPriceVnd)}
          onChange={(e) => updateSearch({ maxPriceVnd: Number(e.target.value) })}
          className="w-full accent-[#0066FF]"
        />
      </div>

      {/* Quick Booleans */}
      <div className="space-y-2.5 text-sm">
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
            checked={search.includeUnavailable}
            onChange={(e) => updateSearch({ includeUnavailable: e.target.checked })}
            className="rounded accent-[#0066FF]"
          />
          <span className="text-xs font-medium text-[#172B4D]">{t('search.includeUnavailable')}</span>
        </label>
      </div>

      {/* Rating, Bedrooms & Bathrooms */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="block text-[11px] font-semibold text-[#172B4D] mb-1">{t('search.minRating')}</label>
          <select
            value={search.minRating}
            onChange={(e) => updateSearch({ minRating: Number(e.target.value) })}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2 py-2 text-xs"
          >
            <option value={0}>Any</option>
            <option value={4}>4.0+</option>
            <option value={4.5}>4.5+</option>
            <option value={4.8}>4.8+</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#172B4D] mb-1">{t('search.minBedrooms')}</label>
          <select
            value={search.minBedrooms}
            onChange={(e) => updateSearch({ minBedrooms: Number(e.target.value) })}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2 py-2 text-xs"
          >
            <option value={0}>Any</option>
            <option value={1}>1+</option>
            <option value={2}>2+</option>
            <option value={3}>3+</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#172B4D] mb-1">{t('search.minBathrooms')}</label>
          <select
            value={search.minBathrooms}
            onChange={(e) => updateSearch({ minBathrooms: Number(e.target.value) })}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2 py-2 text-xs"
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

      {/* Travel Styles */}
      <div>
        <h3 className="text-xs font-semibold text-[#172B4D] mb-2.5">{t('search.travelStyleLabel')}</h3>
        <div className="flex flex-wrap gap-1.5">
          {STYLE_OPTIONS.map((st) => {
            const active = search.travelStyles.includes(st);
            return (
              <button
                key={st}
                type="button"
                onClick={() => toggleStyle(st)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  active ? 'bg-[#10233F] text-white' : 'bg-[#F6F8FC] text-[#172B4D] hover:bg-[#E8EFFA]'
                }`}
              >
                {t(`styles.${st}`)}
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
      <div className="mb-4">
        <SearchBar compact onSearch={() => setMapBounds(null)} />
      </div>

      <div className="mb-6">
        <FlexibleDateBar
          flexDays={search.flexDays}
          options={flexOptions}
          onChangeFlexDays={(flexDays) => updateSearch({ flexDays })}
          onSelectDatePair={(checkIn, checkOut) => updateSearch({ checkIn, checkOut })}
        />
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
                {t('search.foundCount', { count: results.length })} · {t(`budgetModes.${search.budgetMode}`)}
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
                <option value="suitability_desc">{t('search.sortSuitabilityDesc')}</option>
                <option value="price_asc">{t('search.sortPriceAsc')}</option>
                <option value="price_desc">{t('search.sortPriceDesc')}</option>
                <option value="nightly_asc">{t('search.sortNightlyAsc')}</option>
                <option value="rating_desc">{t('search.sortRatingDesc')}</option>
                <option value="reviews_desc">{t('search.sortReviewsDesc')}</option>
                <option value="discount_desc">{t('search.sortDiscountDesc')}</option>
                <option value="distance_asc">{t('search.sortDistanceAsc')}</option>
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
                    data-testid={`stays-view-${mode}-btn`}
                    aria-pressed={search.viewMode === mode}
                    onClick={() => updateSearch({ viewMode: mode })}
                    aria-label={t(labelKey)}
                    className={`inline-flex items-center gap-1 rounded-lg transition-colors text-xs font-semibold ${
                      mode === 'map' ? 'px-2.5 py-1.5' : 'p-1.5'
                    } ${
                      search.viewMode === mode ? 'bg-[#0066FF] text-white' : 'text-[#64748B] hover:text-[#172B4D]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {mode === 'map' && <span className="whitespace-nowrap">{t(labelKey)}</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {search.viewMode === 'map' ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-7">
                <DemoMapProvider items={results} onSearchThisArea={setMapBounds} />
              </div>
              <div className="xl:col-span-5 space-y-3 max-h-[600px] overflow-y-auto pr-1">
                {visibleResults.map((item) => (
                  <PropertyCard
                    key={item.property.id}
                    property={item.property}
                    quote={item.quote}
                    bestCombination={item.bestCombination}
                    available={item.available}
                    budgetMode={search.budgetMode}
                    layout="list"
                  />
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center">
                <h2 className="text-lg font-bold text-[#10233F] mb-2">{t('search.emptyTitle')}</h2>
                <p className="text-sm text-[#64748B] mb-6">{t('search.emptyDesc')}</p>
                <button
                  type="button"
                  onClick={() => {
                    resetSearchFilters();
                    updateSearch({ destination: '' });
                    setMapBounds(null);
                  }}
                  className="rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  {t('search.clearAll')}
                </button>
              </div>

              {alternatives.length > 0 && (
                <div className="space-y-5">
                  <h2 className="text-base font-bold text-[#10233F] inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#0066FF]" />
                    {t('alternatives.title')}
                  </h2>
                  {alternatives.map((group) => (
                    <div key={group.reason} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#172B4D]">
                          {t(`alternatives.${group.reason}`, {
                            detail:
                              group.reason === 'relaxed_budget'
                                ? fmtPrice(Number(group.summaryDetail))
                                : group.summaryDetail,
                          })}
                        </p>
                        <button
                          type="button"
                          onClick={() => updateSearch(group.patch)}
                          className="rounded-lg bg-[#0066FF]/10 text-[#0066FF] px-3 py-1.5 text-xs font-semibold hover:bg-[#0066FF]/20"
                        >
                          {t('alternatives.applyBtn')}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {group.items.map((item) => (
                          <PropertyCard
                            key={item.property.id}
                            property={item.property}
                            quote={item.quote}
                            bestCombination={item.bestCombination}
                            available={item.available}
                            budgetMode={search.budgetMode}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
                {visibleResults.map((item) => (
                  <PropertyCard
                    key={item.property.id}
                    property={item.property}
                    quote={item.quote}
                    bestCombination={item.bestCombination}
                    available={item.available}
                    budgetMode={search.budgetMode}
                    layout={search.viewMode === 'list' ? 'list' : 'grid'}
                  />
                ))}
              </div>

              {visibleCount < results.length && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={() => updateSearch({ page: search.page + 1 })}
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
