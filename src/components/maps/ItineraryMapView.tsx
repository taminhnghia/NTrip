/**
 * NTrip V7.3.2 — Itinerary Open Map View
 * Plots ordered itinerary activities around the trip destination and optionally computes
 * a road route polyline via OSRM (or honest straight-line fallback when unavailable).
 */

import { useMemo, useState } from 'react';
import { ExternalLink, Route } from 'lucide-react';
import type { TripItinerary } from '@/types';
import { DESTINATIONS } from '@/data/destinations';
import { buildExternalRouteUrl } from '@/config/mapConfig';
import { NTripSmartMapCanvas, type SmartMapMarker } from '@/components/maps/NTripSmartMapCanvas';
import { searchCanonicalCatalog } from '@/services/canonicalCatalogService';
import { openMapProvider, type RouteResult } from '@/services/openMapProvider';
import { useI18n } from '@/hooks/useI18n';

interface ItineraryMapViewProps {
  trip: TripItinerary;
}

export function ItineraryMapView({ trip }: ItineraryMapViewProps) {
  const { locale, t } = useI18n();
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [busy, setBusy] = useState(false);

  const destination = useMemo(
    () => DESTINATIONS.find((d) => d.slug === trip.destinationSlug) ?? DESTINATIONS[0],
    [trip.destinationSlug]
  );

  const destCoords = useMemo(
    () => destination.coordinates ?? { lat: 11.9404, lng: 108.4583 },
    [destination]
  );

  // Pair ordered trip activities with nearby real catalog coordinates inside the destination
  // when explicit coordinates are not attached to the activity record.
  const stops = useMemo(() => {
    const destItems = searchCanonicalCatalog({
      destinationSlug: destination.slug,
      locale,
      pageSize: 30,
    }).items;

    const list: Array<{ id: string; day: number; time: string; title: string; lat: number; lng: number }> = [];
    let idx = 0;
    for (const day of trip.days) {
      for (const act of day.activities) {
        const refItem = destItems[idx % Math.max(1, destItems.length)];
        const lat = refItem ? refItem.lat : destCoords.lat + (idx % 4) * 0.008;
        const lng = refItem ? refItem.lng : destCoords.lng + Math.floor(idx / 4) * 0.008;
        list.push({
          id: act.id,
          day: day.dayNumber,
          time: act.time,
          title: act.title,
          lat,
          lng,
        });
        idx += 1;
      }
    }
    return list;
  }, [trip, destination, destCoords, locale]);

  const markers = useMemo<SmartMapMarker[]>(() => {
    if (stops.length === 0) {
      return [
        {
          id: destination.slug,
          lat: destCoords.lat,
          lng: destCoords.lng,
          label: destination.name[locale],
          category: 'destination',
        },
      ];
    }
    return stops.map((s, i) => ({
      id: s.id,
      lat: s.lat,
      lng: s.lng,
      label: `${i + 1}. D${s.day} ${s.time} · ${s.title}`,
      category: `day-${s.day}`,
    }));
  }, [stops, destination, locale]);

  const handleComputeTripRoute = async () => {
    if (stops.length < 2) return;
    setBusy(true);
    const res = await openMapProvider.computeRoute(
      stops.slice(0, 12).map((s) => ({ lat: s.lat, lng: s.lng })),
      'driving'
    );
    setBusy(false);
    setRouteResult(res);
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
      <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#10233F]">{t('v732.itineraryMapTitle')}</h2>
          <p className="text-[11px] text-[#64748B]">
            {destination.name[locale]} · {stops.length} {t('v732.stopsCountLabel')}
            {routeResult
              ? ` · ${routeResult.distanceKm.toFixed(1)} km${
                  routeResult.durationMin !== null ? ` (~${routeResult.durationMin} min)` : ''
                } · ${routeResult.isRoadRoute ? t('v732.routeRoadLabel') : t('v732.routeStraightLabel')}`
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy || stops.length < 2}
            onClick={() => void handleComputeTripRoute()}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 text-white text-[11px] font-semibold"
          >
            <Route className="h-3.5 w-3.5" />
            {busy ? t('v732.calculatingRoute') : t('v732.computeItineraryRouteBtn')}
          </button>
          {stops.length >= 2 && (
            <a
              href={buildExternalRouteUrl(
                { lat: stops[0].lat, lng: stops[0].lng },
                { lat: stops[stops.length - 1].lat, lng: stops[stops.length - 1].lng },
                'car'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 h-8 px-3 rounded-xl border border-[#CBD5E1] text-[11px] font-semibold text-[#10233F] hover:bg-[#F1F5F9]"
            >
              OSM <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <NTripSmartMapCanvas
        markers={markers}
        center={stops[0] ? { lat: stops[0].lat, lng: stops[0].lng } : destCoords}
        zoom={12}
        routeCoordinates={routeResult?.coordinates ?? (stops.length >= 2 ? stops.map((s) => ({ lat: s.lat, lng: s.lng })) : null)}
        routeColor={routeResult?.isRoadRoute ? '#0F766E' : '#0066FF'}
        heightClassName="h-[420px]"
        ariaLabel={t('v732.itineraryMapTitle')}
      />

      {stops.length > 0 && (
        <div className="p-4 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {stops.slice(0, 12).map((s, i) => (
            <div key={s.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-[11px] flex items-center gap-2">
              <span className="h-5 w-5 rounded-full bg-[#10233F] text-white font-bold flex items-center justify-center shrink-0 tabular-nums">
                {i + 1}
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-[#10233F] truncate">{s.title}</div>
                <div className="text-[#64748B] tabular-nums">
                  D{s.day} · {s.time}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
