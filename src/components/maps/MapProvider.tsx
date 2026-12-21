import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LocateFixed, Minus, Plus, RotateCcw, Search, Star } from 'lucide-react';
import type { SearchResultItem } from '@/repositories/demoRepository';
import { useI18n } from '@/hooks/useI18n';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { SmartImage } from '@/components/common/SmartImage';

export interface MapProviderProps {
  items: SearchResultItem[];
  onSearchThisArea?: (bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number }) => void;
}

interface MarkerCluster {
  key: string;
  lat: number;
  lng: number;
  xPct: number;
  yPct: number;
  items: SearchResultItem[];
  minPriceVnd: number;
}

/**
 * Provider-agnostic Demo Map using relative Vietnam coordinate projection,
 * lightweight clustering, zoom controls, search-this-area, and user-initiated geolocation.
 * Production swaps this implementation for a live map SDK without changing StaysPage.
 */
export function DemoMapProvider({ items, onSearchThisArea }: MapProviderProps) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.property.id ?? null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [areaDirty, setAreaDirty] = useState(false);

  const clusters = useMemo<MarkerCluster[]>(() => {
    const bucketSize = zoom >= 1.8 ? 0.25 : zoom >= 1.3 ? 0.6 : 1.1;
    const buckets = new Map<string, SearchResultItem[]>();

    for (const item of items) {
      const { lat, lng } = item.property.coordinates;
      const bKey = `${Math.round(lat / bucketSize)}:${Math.round(lng / bucketSize)}`;
      const list = buckets.get(bKey) ?? [];
      list.push(item);
      buckets.set(bKey, list);
    }

    const out: MarkerCluster[] = [];
    for (const [key, list] of buckets.entries()) {
      const avgLat = list.reduce((s, i) => s + i.property.coordinates.lat, 0) / list.length;
      const avgLng = list.reduce((s, i) => s + i.property.coordinates.lng, 0) / list.length;
      const minPriceVnd = Math.min(
        ...list.map(
          (i) =>
            i.quote?.averageNightlyPriceVnd ??
            getDiscountedNightlyPrice(i.property.basePriceVnd, i.property.discountPercent)
        )
      );
      const rawX = ((avgLng - 102.5) / 8.0) * 76 + 12;
      const rawY = ((23.4 - avgLat) / 15.0) * 82 + 8;
      // Scale smoothly around center (50, 50)
      const xPct = Math.min(92, Math.max(8, 50 + (rawX - 50) * zoom));
      const yPct = Math.min(92, Math.max(8, 50 + (rawY - 50) * zoom));

      out.push({ key, lat: avgLat, lng: avgLng, xPct, yPct, items: list, minPriceVnd });
    }
    return out;
  }, [items, zoom]);

  const selectedItem = items.find((i) => i.property.id === selectedId) ?? items[0] ?? null;

  const handleUseLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage(t('map.locationDenied'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMessage(`${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`);
        setZoom(1.6);
        setAreaDirty(true);
      },
      () => {
        setGeoMessage(t('map.locationDenied'));
      }
    );
  };

  const handleZoomChange = (next: number) => {
    const clamped = Math.max(1, Math.min(2.4, Number(next.toFixed(2))));
    setZoom(clamped);
    setAreaDirty(true);
  };

  const handleSearchArea = () => {
    if (!onSearchThisArea) return;
    const latSpan = 7.5 / zoom;
    const lngSpan = 4.0 / zoom;
    onSearchThisArea({
      minLat: 16 - latSpan,
      maxLat: 16 + latSpan,
      minLng: 106.5 - lngSpan,
      maxLng: 106.5 + lngSpan,
    });
    setAreaDirty(false);
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#10233F]">{t('search.mapDemoTitle')}</h2>
          <p className="text-[11px] text-[#64748B]">{t('search.mapDemoNote')}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {areaDirty && onSearchThisArea && (
            <button
              type="button"
              onClick={handleSearchArea}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0066FF] text-white px-2.5 py-1.5 text-[11px] font-semibold"
            >
              <Search className="h-3.5 w-3.5" />
              {t('map.searchArea')}
            </button>
          )}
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

      <div className="relative h-[460px] sm:h-[540px] w-full bg-[#EAF2FC] overflow-hidden">
        <svg viewBox="0 0 400 520" className="h-full w-full" aria-label={t('search.mapDemoTitle')}>
          <g transform={`translate(200 260) scale(${zoom}) translate(-200 -260)`}>
            <path
              d="M170 40 C220 55, 255 95, 240 135 C225 170, 200 185, 215 225 C235 270, 280 310, 265 365 C250 420, 200 450, 165 480 C140 465, 130 430, 155 390 C180 350, 195 305, 170 250 C145 195, 120 140, 135 90 Z"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth={2 / zoom}
            />
          </g>
        </svg>

        {clusters.map((cluster) => {
          const isSingle = cluster.items.length === 1;
          const isSelected = cluster.items.some((i) => i.property.id === selectedItem?.property.id);
          return (
            <button
              key={cluster.key}
              type="button"
              onClick={() => setSelectedId(cluster.items[0].property.id)}
              style={{ left: `${cluster.xPct}%`, top: `${cluster.yPct}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[10px] font-bold shadow-md tabular-nums whitespace-nowrap transition-transform hover:scale-105 ${
                isSelected
                  ? 'bg-[#0066FF] text-white z-20 scale-105'
                  : 'bg-[#10233F] text-white z-10'
              }`}
              title={
                isSingle
                  ? cluster.items[0].property.name[locale]
                  : t('map.clusterCount', { count: cluster.items.length })
              }
            >
              {isSingle
                ? fmtPrice(cluster.minPriceVnd)
                : `${cluster.items.length} · ${fmtPrice(cluster.minPriceVnd)}`}
            </button>
          );
        })}

        {/* Zoom Controls */}
        <div className="absolute top-3 right-3 flex flex-col gap-1 z-30">
          <button
            type="button"
            onClick={() => handleZoomChange(zoom + 0.3)}
            aria-label={t('map.zoomIn')}
            className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#10233F] hover:bg-[#F6F8FC]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomChange(zoom - 0.3)}
            aria-label={t('map.zoomOut')}
            className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#10233F] hover:bg-[#F6F8FC]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setAreaDirty(false);
            }}
            aria-label={t('map.resetView')}
            className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#10233F] hover:bg-[#F6F8FC]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Selected Stay Preview Card */}
        {selectedItem && (
          <Link
            to={lp(`/stays/${selectedItem.property.slug}`)}
            className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 bg-white rounded-xl border border-[#E2E8F0] shadow-lg p-2.5 flex items-center gap-3 z-30 hover:border-[#0066FF] transition-colors"
          >
            <div className="w-20 h-16 rounded-lg overflow-hidden shrink-0 bg-[#E8EFFA]">
              <SmartImage
                src={selectedItem.property.images[0]}
                alt={selectedItem.property.name[locale]}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[#10233F] truncate">
                {selectedItem.property.name[locale]}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                {selectedItem.property.rating.toFixed(1)}
                <span>·</span>
                <span>{selectedItem.property.distanceToCenterKm.toFixed(1)} km</span>
              </div>
              <div className="text-xs font-bold text-[#0066FF] mt-1 tabular-nums">
                {fmtPrice(
                  selectedItem.quote?.averageNightlyPriceVnd ??
                    getDiscountedNightlyPrice(selectedItem.property.basePriceVnd, selectedItem.property.discountPercent)
                )}
                <span className="font-normal text-[#64748B]"> {t('property.perNight')}</span>
              </div>
            </div>
          </Link>
        )}
      </div>
    </div>
  );
}
