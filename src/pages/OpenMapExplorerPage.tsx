/**
 * NTrip V9.0 — Map Commerce 360 (/map)
 * - OpenFreeMap vector + Leaflet OpenStreetMap fallback (zero Google Maps / Mapbox).
 * - Explicit submit-only Nominatim search (no continuous autocomplete / bulk scraping).
 * - Saves center, zoom, industry, radius, and max price in sessionStorage across navigation.
 * - Marker-to-list sync, clustering, price & service filters, Wishlist toggle, Add to My Trip,
 *   Enter Storefront (/store/:slug), and live OSRM road routing (driving / cycling / foot).
 */

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  ExternalLink,
  Heart,
  List,
  LocateFixed,
  Map as MapIcon,
  Navigation,
  Route,
  Search,
  Store,
  X,
} from 'lucide-react';
import type { BusinessIndustryKey } from '@/config/businessRuleRegistry';
import {
  MAP_CONFIG,
  buildExternalDirectionsUrl,
  buildExternalRouteUrl,
  computeStraightLineDistanceKm,
} from '@/config/mapConfig';
import { NTripSmartMapCanvas, type SmartMapMarker } from '@/components/maps/NTripSmartMapCanvas';
import { searchCanonicalCatalog, type ResolvedCatalogItem } from '@/services/canonicalCatalogService';
import {
  openMapProvider,
  requestBrowserGeolocation,
  type RouteResult,
  type RoutingProfile,
} from '@/services/openMapProvider';
import { useNTripStore } from '@/stores/useNTripStore';
import { useI18n } from '@/hooks/useI18n';

const MAP_STATE_KEY = 'ntrip_map_commerce_state_v9';

const INDUSTRY_FILTERS: Array<{ id: BusinessIndustryKey | 'all'; labelKey: string }> = [
  { id: 'all', labelKey: 'v732.filterAll' },
  { id: 'stay', labelKey: 'v732.filterStay' },
  { id: 'coffee', labelKey: 'v732.filterCoffee' },
  { id: 'restaurant', labelKey: 'v732.filterRestaurant' },
  { id: 'wellness', labelKey: 'v732.filterWellness' },
  { id: 'tour', labelKey: 'v732.filterTour' },
  { id: 'mobility', labelKey: 'v732.filterMobility' },
  { id: 'workshop', labelKey: 'v732.filterWorkshop' },
  { id: 'ticket', labelKey: 'v732.filterTicket' },
  { id: 'local_retail', labelKey: 'v732.filterRetail' },
  { id: 'package', labelKey: 'v732.filterPackage' },
];

interface PersistedMapState {
  industry?: BusinessIndustryKey | 'all';
  maxPriceVnd?: number | null;
  radiusKm?: number | null;
  mapCenter?: { lat: number; lng: number };
  mapZoom?: number;
}

function loadSavedMapState(): PersistedMapState {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(MAP_STATE_KEY);
    return raw ? (JSON.parse(raw) as PersistedMapState) : {};
  } catch {
    return {};
  }
}

export function OpenMapExplorerPage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const saved = useMemo(() => loadSavedMapState(), []);

  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const toggleWishlist = useNTripStore((s) => s.toggleWishlist);
  const itineraries = useNTripStore((s) => s.itineraries);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const showToast = useNTripStore((s) => s.showToast);

  const [industry, setIndustry] = useState<BusinessIndustryKey | 'all'>(saved.industry ?? 'all');
  const [maxPriceVnd, setMaxPriceVnd] = useState<number | null>(saved.maxPriceVnd ?? null);
  const [viewMode, setViewMode] = useState<'split' | 'map' | 'list'>('split');
  const [searchText, setSearchText] = useState('');
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>(
    saved.mapCenter ?? { lat: 11.9404, lng: 108.4583 }
  );
  const [mapZoom, setMapZoom] = useState<number>(saved.mapZoom ?? 12);
  const [userCenter, setUserCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState<number | null>(saved.radiusKm ?? null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [routeProfile, setRouteProfile] = useState<RoutingProfile>('driving');
  const [activeRoute, setActiveRoute] = useState<RouteResult | null>(null);
  const [routingBusy, setRoutingBusy] = useState(false);

  // Persist user's Open Map filters and viewport across route transitions
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const payload: PersistedMapState = { industry, maxPriceVnd, radiusKm, mapCenter, mapZoom };
      window.sessionStorage.setItem(MAP_STATE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [industry, maxPriceVnd, radiusKm, mapCenter, mapZoom]);

  const baseCatalog = useMemo(() => {
    const res = searchCanonicalCatalog({
      industry: industry === 'all' ? undefined : industry,
      maxPriceVnd: maxPriceVnd ?? undefined,
      locale,
      pageSize: 120,
      sort: 'recommended',
    });
    return res.items;
  }, [industry, maxPriceVnd, locale]);

  const visibleItems = useMemo(() => {
    const withDist = baseCatalog.map((item) => ({
      item,
      distKm: userCenter
        ? computeStraightLineDistanceKm(userCenter, { lat: item.lat, lng: item.lng })
        : computeStraightLineDistanceKm(mapCenter, { lat: item.lat, lng: item.lng }),
    }));
    const filtered =
      userCenter && radiusKm ? withDist.filter((entry) => entry.distKm <= radiusKm) : withDist;
    return filtered.sort((a, b) => a.distKm - b.distKm).slice(0, 80);
  }, [baseCatalog, userCenter, radiusKm, mapCenter]);

  const selectedEntry = useMemo(
    () => visibleItems.find((e) => e.item.id === selectedId) ?? visibleItems[0] ?? null,
    [visibleItems, selectedId]
  );

  const markers = useMemo<SmartMapMarker[]>(
    () =>
      visibleItems.map(({ item }) => ({
        id: item.id,
        lat: item.lat,
        lng: item.lng,
        label: item.title[locale],
        priceLabel: item.priceVnd > 0 ? fmtPrice(item.priceVnd) : undefined,
        category: item.industry,
      })),
    [visibleItems, locale, fmtPrice]
  );

  const handleLocationSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!searchText.trim()) return;
    setGeoLoading(true);
    setGeoNotice(null);
    const res = await openMapProvider.geocodeOnSubmit(searchText);
    setGeoLoading(false);
    if (res.ok && res.results[0]) {
      const top = res.results[0];
      setMapCenter(top.coordinates);
      setUserCenter(top.coordinates);
      setMapZoom(12);
      if (!radiusKm) setRadiusKm(10);
      setActiveRoute(null);
      setGeoNotice(top.displayName);
    } else if (!res.ok) {
      setGeoNotice(
        res.reason === 'rate_limited'
          ? t('v732.geoRateLimited')
          : res.reason === 'not_found'
          ? t('v732.geoNotFound')
          : t('v732.geoUnavailable')
      );
    }
  };

  const handleUseMyLocation = async () => {
    setGeoLoading(true);
    const outcome = await requestBrowserGeolocation();
    setGeoLoading(false);
    if (outcome.status === 'granted') {
      setUserCenter(outcome.coords);
      setMapCenter(outcome.coords);
      setMapZoom(13);
      if (!radiusKm) setRadiusKm(5);
      setActiveRoute(null);
      setGeoNotice(`${outcome.coords.lat.toFixed(4)}, ${outcome.coords.lng.toFixed(4)}`);
    } else {
      setGeoNotice(t('map.locationDenied'));
    }
  };

  const handleComputeDirections = async (target: ResolvedCatalogItem, profile: RoutingProfile = routeProfile) => {
    const origin = userCenter ?? mapCenter;
    setRoutingBusy(true);
    const route = await openMapProvider.computeRoute(
      [origin, { lat: target.lat, lng: target.lng }],
      profile
    );
    setRoutingBusy(false);
    setSelectedId(target.id);
    setActiveRoute(route);
  };

  const handleAddToTrip = (item: ResolvedCatalogItem) => {
    const existing = itineraries[0];
    const today = new Date().toISOString().slice(0, 10);
    const activityType =
      item.industry === 'restaurant'
        ? ('food' as const)
        : item.industry === 'coffee'
          ? ('coffee' as const)
          : item.industry === 'mobility'
            ? ('transport' as const)
            : ('attraction' as const);
    const activity = {
      id: `act-map-${Date.now()}`,
      time: '10:00',
      slot: 'morning' as const,
      type: activityType,
      title: item.title[locale],
      estimatedCostVnd: item.priceVnd,
      note: item.address[locale],
    };
    if (existing) {
      const updatedDays = existing.days.length
        ? existing.days.map((d, idx) => (idx === 0 ? { ...d, activities: [...d.activities, activity] } : d))
        : [{ dayNumber: 1, date: today, activities: [activity] }];
      upsertItinerary({ ...existing, days: updatedDays, updatedAt: new Date().toISOString() });
    } else {
      upsertItinerary({
        id: `trip-map-${Date.now()}`,
        title: t('v90.defaultTripTitle'),
        destinationSlug: item.destinationSlug,
        startDate: today,
        endDate: today,
        travellers: 2,
        budgetVnd: Math.max(2_000_000, item.priceVnd * 2),
        days: [{ dayNumber: 1, date: today, activities: [activity] }],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isSharedDemo: false,
      });
    }
    showToast(t('v90.addedToTripToast'));
  };

  const originForLinks = userCenter ?? mapCenter;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-4">
      <div className="bg-white rounded-3xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#10233F]">{t('v732.mapExplorerTitle')}</h1>
            <p className="text-xs text-[#64748B] mt-1">{t('v732.mapExplorerSubtitle')}</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-[#F1F5F9] p-1">
            {([
              { id: 'split', icon: MapIcon, label: t('v732.viewSplit') },
              { id: 'map', icon: Navigation, label: t('v732.viewMap') },
              { id: 'list', icon: List, label: t('v732.viewList') },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  viewMode === m.id ? 'bg-white text-[#0066FF] shadow-sm' : 'text-[#475569]'
                }`}
              >
                <m.icon className="h-3.5 w-3.5" />
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Submit-only Nominatim location search + Price + Radius + Geolocation */}
        <form onSubmit={handleLocationSearch} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-5 flex gap-2">
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('v732.searchPlaceholder')}
              className="flex-1 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs"
            />
            <button
              type="submit"
              disabled={geoLoading || searchText.trim().length < 2}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white text-xs font-semibold shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              {t('v732.searchBtn')}
            </button>
          </div>
          <div className="md:col-span-2">
            <select
              aria-label={t('v90.priceFilterLabel')}
              value={maxPriceVnd ?? ''}
              onChange={(e) => setMaxPriceVnd(e.target.value ? Number(e.target.value) : null)}
              className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#10233F]"
            >
              <option value="">{t('v90.priceAll')}</option>
              <option value="300000">≤ 300.000₫</option>
              <option value="1000000">≤ 1.000.000₫</option>
              <option value="3000000">≤ 3.000.000₫</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              aria-label={t('v732.radiusLabel')}
              value={radiusKm ?? ''}
              onChange={(e) => setRadiusKm(e.target.value ? Number(e.target.value) : null)}
              className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#10233F]"
            >
              <option value="">{t('v732.radiusAll')}</option>
              {MAP_CONFIG.radiusOptionsKm.map((km) => (
                <option key={km} value={km}>
                  ≤ {km} km
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="button"
              disabled={geoLoading}
              onClick={() => void handleUseMyLocation()}
              className="w-full inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-[#CBD5E1] hover:bg-[#F1F5F9] text-xs font-semibold text-[#10233F]"
            >
              <LocateFixed className="h-3.5 w-3.5 text-[#0066FF]" />
              {t('map.useMyLocation')}
            </button>
          </div>
        </form>

        {/* Industry filters */}
        <div className="flex flex-wrap gap-1.5">
          {INDUSTRY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setIndustry(f.id);
                setActiveRoute(null);
              }}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold border transition-colors ${
                industry === f.id
                  ? 'bg-[#10233F] text-white border-[#10233F]'
                  : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:bg-[#E8EFFA]'
              }`}
            >
              {t(f.labelKey)}
            </button>
          ))}
        </div>

        {geoNotice && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F8FC] border border-[#E2E8F0] px-3 py-2 text-[11px] text-[#334155]">
            <span className="truncate">{geoNotice}</span>
            <button type="button" onClick={() => setGeoNotice(null)} aria-label={t('common.close')}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Map / List split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {viewMode !== 'map' && (
          <div className={`${viewMode === 'list' ? 'lg:col-span-12' : 'lg:col-span-4'} space-y-2.5 max-h-[600px] overflow-y-auto pr-1`}>
            {visibleItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-center text-xs text-[#64748B]">
                {t('v732.emptyMapResults')}
              </div>
            ) : (
              visibleItems.map(({ item, distKm }) => {
                const isSelected = selectedEntry?.item.id === item.id;
                const savedFav = wishlistIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedId(item.id);
                      setMapCenter({ lat: item.lat, lng: item.lng });
                    }}
                    className={`cursor-pointer rounded-2xl border bg-white p-3.5 space-y-2 transition-colors ${
                      isSelected ? 'border-[#0066FF] ring-2 ring-[#0066FF]/15' : 'border-[#E2E8F0] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-[#0F766E]">
                          {item.supplierId ? t('v90.partnerStoreBadge') : t('v90.referencePlaceBadge')}
                        </div>
                        <div className="text-xs font-bold text-[#10233F] truncate">{item.title[locale]}</div>
                        <div className="text-[11px] text-[#64748B] truncate">{item.address[locale]}</div>
                      </div>
                      <button
                        type="button"
                        aria-label={t('nav.wishlist')}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(item.id);
                        }}
                        className="p-1 rounded-lg hover:bg-[#F1F5F9] shrink-0"
                      >
                        <Heart className={`h-3.5 w-3.5 ${savedFav ? 'fill-rose-500 text-rose-500' : 'text-[#94A3B8]'}`} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0066FF] tabular-nums">
                          {item.priceVnd > 0 ? fmtPrice(item.priceVnd) : t('v732.freeEntry')}
                        </span>
                        <span className="text-[10px] font-semibold text-[#64748B] tabular-nums">
                          ~{distKm.toFixed(1)} km
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddToTrip(item);
                          }}
                          title={t('v90.addToTripBtn')}
                          className="inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] p-1.5 text-[#10233F] hover:bg-[#F1F5F9]"
                        >
                          <CalendarPlus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleComputeDirections(item);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] px-2 py-1 text-[10px] font-semibold text-[#0F766E] hover:bg-[#CCFBF1]"
                        >
                          <Route className="h-3 w-3" />
                          {t('v732.directionsBtn')}
                        </button>
                        <Link
                          to={lp(item.detailRoute)}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[10px] font-semibold text-[#0066FF] hover:underline"
                        >
                          {t('v732.detailsBtn')}
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {viewMode !== 'list' && (
          <div className={`${viewMode === 'map' ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-3`}>
            <div className="rounded-3xl border border-[#E2E8F0] overflow-hidden bg-white">
              <NTripSmartMapCanvas
                markers={markers}
                selectedId={selectedEntry?.item.id ?? null}
                onSelectMarker={(id) => {
                  setSelectedId(id);
                  const found = visibleItems.find((e) => e.item.id === id);
                  if (found) setMapCenter({ lat: found.item.lat, lng: found.item.lng });
                }}
                onUserLocation={(coords) => {
                  setUserCenter(coords);
                  if (!radiusKm) setRadiusKm(5);
                }}
                center={mapCenter}
                zoom={mapZoom}
                userCenter={userCenter}
                radiusKm={radiusKm}
                routeCoordinates={activeRoute?.coordinates ?? null}
                routeColor={activeRoute?.isRoadRoute ? '#0F766E' : '#F59E0B'}
                heightClassName="h-[520px]"
                ariaLabel={t('v732.mapExplorerTitle')}
              />
            </div>

            {/* Active Marker Commerce & OSRM route bar */}
            {selectedEntry && (
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[10px] font-semibold text-[#0F766E]">
                    {selectedEntry.item.supplierId ? t('v90.partnerStoreBadge') : t('v90.referencePlaceBadge')}
                  </div>
                  <div className="text-xs font-bold text-[#10233F] truncate">{selectedEntry.item.title[locale]}</div>
                  <div className="text-[11px] text-[#64748B]">
                    {routingBusy
                      ? t('v732.calculatingRoute')
                      : activeRoute
                      ? `${activeRoute.distanceKm.toFixed(1)} km${
                          activeRoute.durationMin !== null ? ` · ~${activeRoute.durationMin} min` : ''
                        } · ${activeRoute.isRoadRoute ? t('v732.routeRoadLabel') : t('v732.routeStraightLabel')}`
                      : `${t('v732.straightLinePrefix')} ~${selectedEntry.distKm.toFixed(1)} km`}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={lp(selectedEntry.item.storefrontRoute || selectedEntry.item.detailRoute)}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#10233F] text-white text-[11px] font-semibold hover:bg-[#172B4D]"
                  >
                    <Store className="h-3.5 w-3.5" />
                    {t('v90.enterStorefront')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleAddToTrip(selectedEntry.item)}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-[#CBD5E1] text-[11px] font-semibold text-[#10233F] hover:bg-[#F1F5F9]"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    {t('v90.addToTripBtn')}
                  </button>
                  <select
                    aria-label={t('v732.routeModeLabel')}
                    value={routeProfile}
                    onChange={(e) => {
                      const next = e.target.value as RoutingProfile;
                      setRouteProfile(next);
                      if (selectedEntry) void handleComputeDirections(selectedEntry.item, next);
                    }}
                    className="h-8 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-[11px] font-medium"
                  >
                    <option value="driving">{t('v732.modeDriving')}</option>
                    <option value="cycling">{t('v732.modeCycling')}</option>
                    <option value="foot">{t('v732.modeFoot')}</option>
                  </select>
                  <button
                    type="button"
                    disabled={routingBusy}
                    onClick={() => void handleComputeDirections(selectedEntry.item)}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#0F766E] text-white text-[11px] font-semibold hover:bg-[#0D655E]"
                  >
                    <Route className="h-3.5 w-3.5" />
                    {t('v732.routeBtn')}
                  </button>
                  <a
                    href={
                      userCenter
                        ? buildExternalRouteUrl(
                            originForLinks,
                            { lat: selectedEntry.item.lat, lng: selectedEntry.item.lng },
                            routeProfile === 'cycling' ? 'bike' : routeProfile === 'foot' ? 'foot' : 'car'
                          )
                        : buildExternalDirectionsUrl(
                            selectedEntry.item.lat,
                            selectedEntry.item.lng,
                            selectedEntry.item.title[locale]
                          )
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-[#CBD5E1] text-[11px] font-semibold text-[#10233F] hover:bg-[#F1F5F9]"
                  >
                    OSM <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#64748B] px-1">{t('v732.attributionFooter')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
