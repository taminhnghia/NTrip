import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, LocateFixed, Star } from 'lucide-react';
import type { SearchResultItem } from '@/repositories/demoRepository';
import { useI18n } from '@/hooks/useI18n';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { SmartImage } from '@/components/common/SmartImage';
import {
  MAP_CONFIG,
  buildExternalDirectionsUrl,
  computeStraightLineDistanceKm,
} from '@/config/mapConfig';
import { NTripSmartMapCanvas, type SmartMapMarker } from './NTripSmartMapCanvas';

export interface MapProviderProps {
  items: SearchResultItem[];
  onSearchThisArea?: (bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number }) => void;
}

/**
 * NTrip Smart Geo Engine 3.0 Map Provider
 * Preserves the DemoMapProvider export for backwards compatibility while upgrading
 * from the legacy SVG schematic to MapLibre GL JS + OpenFreeMap (with Leaflet + OSM raster fallback),
 * straight-line radius filtering, geolocation permission states, and external directions links.
 */
export function DemoMapProvider({ items, onSearchThisArea }: MapProviderProps) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.property.id ?? null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [userCenter, setUserCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);

  const visibleItems = useMemo(() => {
    if (!userCenter || !radiusKm) return items;
    return items.filter(
      (i) => computeStraightLineDistanceKm(userCenter, i.property.coordinates) <= radiusKm
    );
  }, [items, userCenter, radiusKm]);

  const markers = useMemo<SmartMapMarker[]>(
    () =>
      visibleItems.map((i) => ({
        id: i.property.id,
        lat: i.property.coordinates.lat,
        lng: i.property.coordinates.lng,
        label: i.property.name[locale],
        priceLabel: fmtPrice(
          i.quote?.averageNightlyPriceVnd ??
            getDiscountedNightlyPrice(i.property.basePriceVnd, i.property.discountPercent)
        ),
        category: i.property.category,
      })),
    [visibleItems, locale, fmtPrice]
  );

  const selectedItem =
    visibleItems.find((i) => i.property.id === selectedId) ?? visibleItems[0] ?? null;

  const selectedStraightLineKm =
    selectedItem && userCenter
      ? computeStraightLineDistanceKm(userCenter, selectedItem.property.coordinates)
      : null;

  const handleUseLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage(t('map.locationDenied'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCenter(coords);
        if (!radiusKm) setRadiusKm(5);
        setGeoMessage(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)} (straight-line filter active)`);
      },
      () => {
        setGeoMessage(t('map.locationDenied'));
      },
      { timeout: 8000, maximumAge: 60000 }
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#10233F]">{t('search.mapDemoTitle')}</h2>
          <p className="text-[11px] text-[#64748B]">
            {t('search.mapDemoNote')} · {visibleItems.length}/{items.length} shown
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Straight-line radius filter"
            value={radiusKm ?? ''}
            onChange={(e) => {
              const v = e.target.value;
              setRadiusKm(v ? Number(v) : null);
              if (v && !userCenter && items[0]) {
                setUserCenter(items[0].property.coordinates);
              }
            }}
            className="h-8 rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] px-2 text-[11px] font-medium text-[#172B4D]"
          >
            <option value="">All distance</option>
            {MAP_CONFIG.radiusOptionsKm.map((km) => (
              <option key={km} value={km}>
                ≤ {km} km (straight-line)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleUseLocation}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-1.5 text-[11px] font-medium text-[#172B4D] hover:bg-[#E8EFFA]"
          >
            <LocateFixed className="h-3.5 w-3.5 text-[#0066FF]" />
            {t('map.useMyLocation')}
          </button>
        </div>
      </div>

      {geoMessage && (
        <div className="px-4 py-1.5 bg-[#F6F8FC] border-b border-[#E2E8F0] text-[11px] text-[#64748B]">
          {geoMessage}
        </div>
      )}

      <div className="relative">
        <NTripSmartMapCanvas
          markers={markers}
          selectedId={selectedItem?.property.id ?? null}
          onSelectMarker={setSelectedId}
          onSearchThisArea={onSearchThisArea}
          onUserLocation={(coords) => {
            setUserCenter(coords);
            if (!radiusKm) setRadiusKm(5);
            setGeoMessage(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)} (straight-line filter active)`);
          }}
          onGeolocationError={(msg) => setGeoMessage(msg)}
          userCenter={userCenter}
          radiusKm={radiusKm}
          ariaLabel={t('search.mapDemoTitle')}
        />

        {selectedItem && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 bg-white rounded-xl border border-[#E2E8F0] shadow-lg p-2.5 flex items-center gap-3 z-30">
            <Link
              to={lp(`/stays/${selectedItem.property.slug}`)}
              className="w-20 h-16 rounded-lg overflow-hidden shrink-0 bg-[#E8EFFA]"
            >
              <SmartImage
                src={selectedItem.property.images[0]}
                alt={selectedItem.property.name[locale]}
                className="h-full w-full object-cover"
              />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                to={lp(`/stays/${selectedItem.property.slug}`)}
                className="text-xs font-bold text-[#10233F] truncate block hover:text-[#0066FF]"
              >
                {selectedItem.property.name[locale]}
              </Link>
              <div className="flex items-center gap-1 text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                {selectedItem.property.rating.toFixed(1)}
                <span>·</span>
                <span>
                  {selectedStraightLineKm !== null
                    ? `~${selectedStraightLineKm.toFixed(1)} km straight-line`
                    : `${selectedItem.property.distanceToCenterKm.toFixed(1)} km`}
                </span>
              </div>
              <div className="flex items-center justify-between mt-1 gap-2">
                <div className="text-xs font-bold text-[#0066FF] tabular-nums">
                  {fmtPrice(
                    selectedItem.quote?.averageNightlyPriceVnd ??
                      getDiscountedNightlyPrice(
                        selectedItem.property.basePriceVnd,
                        selectedItem.property.discountPercent
                      )
                  )}
                  <span className="font-normal text-[#64748B]"> {t('property.perNight')}</span>
                </div>
                <a
                  href={buildExternalDirectionsUrl(
                    selectedItem.property.coordinates.lat,
                    selectedItem.property.coordinates.lng,
                    selectedItem.property.name[locale]
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#0F766E] hover:underline shrink-0"
                >
                  Directions <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
