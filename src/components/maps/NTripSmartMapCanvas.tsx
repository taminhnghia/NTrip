import { useEffect, useRef, useState } from 'react';
import { Layers, LocateFixed, Maximize2, Minimize2, Minus, Plus, RefreshCw, RotateCcw, Search, Box } from 'lucide-react';
import {
  MAP_CONFIG,
  getMapStylePreset,
  isWebGLAvailable,
  type MapStylePresetId,
} from '@/config/mapConfig';
import { validateLatLng } from '@/services/geocodingAdapter';

export interface SmartMapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  priceLabel?: string;
  category?: string;
}

export interface SmartMapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface NTripSmartMapCanvasProps {
  markers: SmartMapMarker[];
  selectedId?: string | null;
  onSelectMarker?: (id: string) => void;
  onBoundsChange?: (bounds: SmartMapBounds) => void;
  onSearchThisArea?: (bounds: SmartMapBounds) => void;
  onPickCoordinates?: (lat: number, lng: number) => void;
  center?: { lat: number; lng: number };
  zoom?: number;
  heightClassName?: string;
  showStyleSwitcher?: boolean;
  showGeolocationButton?: boolean;
  onUserLocation?: (coords: { lat: number; lng: number }) => void;
  onGeolocationError?: (msg: string) => void;
  radiusKm?: number | null;
  userCenter?: { lat: number; lng: number } | null;
  ariaLabel?: string;
}

type ActiveEngine = 'initializing' | 'maplibre' | 'leaflet' | 'unavailable';

function toGeoJson(markers: SmartMapMarker[]) {
  return {
    type: 'FeatureCollection' as const,
    features: markers
      .filter((m) => validateLatLng(m.lat, m.lng).valid)
      .map((m) => ({
        type: 'Feature' as const,
        properties: {
          id: m.id,
          label: m.label,
          priceLabel: m.priceLabel ?? '',
          category: m.category ?? 'place',
        },
        geometry: {
          type: 'Point' as const,
          coordinates: [m.lng, m.lat],
        },
      })),
  };
}

/**
 * NTrip Smart Geo Engine 3.0 Canvas
 * - Primary: lazy-loaded MapLibre GL JS + OpenFreeMap vector styles with GeoJSON clustering.
 * - Fallback: lazy-loaded Leaflet + OpenStreetMap raster tiles (no WebGL required).
 * - Explicit unavailable state if both providers fail or are offline.
 */
export function NTripSmartMapCanvas({
  markers,
  selectedId,
  onSelectMarker,
  onBoundsChange,
  onSearchThisArea,
  onPickCoordinates,
  center = MAP_CONFIG.defaultCenter,
  zoom = MAP_CONFIG.defaultZoom,
  heightClassName = 'h-[460px] sm:h-[540px]',
  showStyleSwitcher = true,
  showGeolocationButton = true,
  onUserLocation,
  onGeolocationError,
  radiusKm = null,
  userCenter = null,
  ariaLabel = 'NTrip Interactive Map',
}: NTripSmartMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapLibreRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const leafletLayerRef = useRef<any>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const [engine, setEngine] = useState<ActiveEngine>('initializing');
  const [stylePreset, setStylePreset] = useState<MapStylePresetId>('standard');
  const [enable3D, setEnable3D] = useState(false);
  const [areaDirty, setAreaDirty] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [lastBounds, setLastBounds] = useState<SmartMapBounds | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const markersRef = useRef(markers);
  markersRef.current = markers;
  const onSelectRef = useRef(onSelectMarker);
  onSelectRef.current = onSelectMarker;
  const onPickRef = useRef(onPickCoordinates);
  onPickRef.current = onPickCoordinates;
  const onBoundsRef = useRef(onBoundsChange);
  onBoundsRef.current = onBoundsChange;

  useEffect(() => {
    let cancelled = false;
    let loadTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (loadTimer) clearTimeout(loadTimer);
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      if (mapLibreRef.current) {
        try {
          mapLibreRef.current.remove();
        } catch {
          // ignore cleanup errors
        }
        mapLibreRef.current = null;
      }
      if (leafletRef.current) {
        try {
          leafletRef.current.remove();
        } catch {
          // ignore cleanup errors
        }
        leafletRef.current = null;
        leafletLayerRef.current = null;
      }
    };

    const initLeafletFallback = async (reason: string) => {
      if (cancelled || !containerRef.current) return;
      cleanup();
      setStatusNote(reason);
      try {
        const Lmod = await import('leaflet');
        await import('leaflet/dist/leaflet.css');
        if (cancelled || !containerRef.current) return;
        const L = (Lmod as any).default ?? Lmod;
        const map = L.map(containerRef.current, {
          center: [center.lat, center.lng],
          zoom,
          zoomControl: false,
          attributionControl: true,
        });
        L.tileLayer(MAP_CONFIG.osmRasterTileUrl, {
          maxZoom: MAP_CONFIG.maxZoom,
          attribution: '© OpenStreetMap contributors',
        }).addTo(map);

        const group = L.layerGroup().addTo(map);
        leafletRef.current = map;
        leafletLayerRef.current = group;

        const updateBounds = () => {
          const b = map.getBounds();
          const nb: SmartMapBounds = {
            minLat: b.getSouth(),
            maxLat: b.getNorth(),
            minLng: b.getWest(),
            maxLng: b.getEast(),
          };
          setLastBounds(nb);
          setAreaDirty(true);
          onBoundsRef.current?.(nb);
        };
        map.on('moveend', updateBounds);
        map.on('click', (ev: any) => {
          if (onPickRef.current && ev?.latlng) {
            onPickRef.current(Number(ev.latlng.lat.toFixed(6)), Number(ev.latlng.lng.toFixed(6)));
          }
        });

        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
          const ro = new ResizeObserver(() => map.invalidateSize());
          ro.observe(containerRef.current);
          resizeObserverRef.current = ro;
        }
        setEngine('leaflet');
      } catch {
        if (!cancelled) {
          setEngine('unavailable');
          setStatusNote('Map tiles are unavailable in this environment. List view remains active.');
        }
      }
    };

    const initMapLibre = async () => {
      if (!containerRef.current) return;
      if (!isWebGLAvailable()) {
        await initLeafletFallback('WebGL unavailable — switched to OpenStreetMap raster fallback.');
        return;
      }

      try {
        const mlMod = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        if (cancelled || !containerRef.current) return;
        const maplibregl = (mlMod as any).default ?? mlMod;
        const preset = getMapStylePreset(stylePreset);

        let loaded = false;
        const map = new maplibregl.Map({
          container: containerRef.current,
          style: preset.styleUrl,
          center: [center.lng, center.lat],
          zoom,
          minZoom: MAP_CONFIG.minZoom,
          maxZoom: MAP_CONFIG.maxZoom,
          pitch: enable3D && preset.supports3DBuildings ? 45 : 0,
          attributionControl: true,
        });
        mapLibreRef.current = map;

        loadTimer = setTimeout(() => {
          if (!loaded && !cancelled) {
            void initLeafletFallback('Vector map timed out — switched to OpenStreetMap raster fallback.');
          }
        }, MAP_CONFIG.providerLoadTimeoutMs);

        map.on('error', () => {
          if (!loaded && !cancelled) {
            void initLeafletFallback('Vector map provider unreachable — switched to OpenStreetMap raster fallback.');
          }
        });

        map.on('load', () => {
          if (cancelled) return;
          loaded = true;
          if (loadTimer) clearTimeout(loadTimer);
          setStatusNote(null);

          map.addSource('ntrip-places', {
            type: 'geojson',
            data: toGeoJson(markersRef.current),
            cluster: true,
            clusterMaxZoom: MAP_CONFIG.clusterMaxZoom,
            clusterRadius: MAP_CONFIG.clusterRadiusPx,
          });

          map.addLayer({
            id: 'ntrip-clusters',
            type: 'circle',
            source: 'ntrip-places',
            filter: ['has', 'point_count'],
            paint: {
              'circle-color': '#10233F',
              'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 50, 26],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#FFFFFF',
            },
          });

          map.addLayer({
            id: 'ntrip-cluster-count',
            type: 'symbol',
            source: 'ntrip-places',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['get', 'point_count_abbreviated'],
              'text-size': 12,
            },
            paint: { 'text-color': '#FFFFFF' },
          });

          map.addLayer({
            id: 'ntrip-points',
            type: 'circle',
            source: 'ntrip-places',
            filter: ['!', ['has', 'point_count']],
            paint: {
              'circle-color': '#0066FF',
              'circle-radius': 8,
              'circle-stroke-width': 2,
              'circle-stroke-color': '#FFFFFF',
            },
          });

          map.on('click', 'ntrip-clusters', (e: any) => {
            const features = map.queryRenderedFeatures(e.point, { layers: ['ntrip-clusters'] });
            const clusterId = features?.[0]?.properties?.cluster_id;
            const src = map.getSource('ntrip-places');
            if (clusterId != null && src?.getClusterExpansionZoom) {
              src.getClusterExpansionZoom(clusterId, (err: any, nextZoom: number) => {
                if (err) return;
                map.easeTo({ center: features[0].geometry.coordinates, zoom: nextZoom });
              });
            }
          });

          map.on('click', 'ntrip-points', (e: any) => {
            const id = e.features?.[0]?.properties?.id;
            if (id && onSelectRef.current) onSelectRef.current(String(id));
          });

          map.on('click', (e: any) => {
            if (onPickRef.current && e?.lngLat) {
              onPickRef.current(Number(e.lngLat.lat.toFixed(6)), Number(e.lngLat.lng.toFixed(6)));
            }
          });

          map.on('moveend', () => {
            const b = map.getBounds();
            const nb: SmartMapBounds = {
              minLat: b.getSouth(),
              maxLat: b.getNorth(),
              minLng: b.getWest(),
              maxLng: b.getEast(),
            };
            setLastBounds(nb);
            setAreaDirty(true);
            onBoundsRef.current?.(nb);
          });

          if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
            const ro = new ResizeObserver(() => map.resize());
            ro.observe(containerRef.current);
            resizeObserverRef.current = ro;
          }

          setEngine('maplibre');
        });
      } catch {
        await initLeafletFallback('Vector map engine unavailable — using OpenStreetMap raster fallback.');
      }
    };

    void initMapLibre();
    return () => {
      cancelled = true;
      cleanup();
    };
    // Re-initialize only when style preset or 3D toggle changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stylePreset, enable3D, retryNonce]);

  // Sync markers into active map engine without full re-init
  useEffect(() => {
    if (engine === 'maplibre' && mapLibreRef.current) {
      const src = mapLibreRef.current.getSource('ntrip-places');
      if (src?.setData) src.setData(toGeoJson(markers));
    } else if (engine === 'leaflet' && leafletRef.current && leafletLayerRef.current) {
      void (async () => {
        const Lmod = await import('leaflet');
        const L = (Lmod as any).default ?? Lmod;
        const group = leafletLayerRef.current;
        group.clearLayers();
        for (const m of markers) {
          if (!validateLatLng(m.lat, m.lng).valid) continue;
          const isSelected = m.id === selectedId;
          const marker = L.circleMarker([m.lat, m.lng], {
            radius: isSelected ? 10 : 7,
            color: '#FFFFFF',
            weight: 2,
            fillColor: isSelected ? '#0066FF' : '#10233F',
            fillOpacity: 0.95,
          });
          marker.bindTooltip(m.priceLabel ? `${m.label} · ${m.priceLabel}` : m.label);
          marker.on('click', () => onSelectRef.current?.(m.id));
          marker.addTo(group);
        }
        if (userCenter && radiusKm && validateLatLng(userCenter.lat, userCenter.lng).valid) {
          L.circle([userCenter.lat, userCenter.lng], {
            radius: radiusKm * 1000,
            color: '#0066FF',
            weight: 1.5,
            fillColor: '#0066FF',
            fillOpacity: 0.08,
          }).addTo(group);
        }
      })();
    }
  }, [engine, markers, selectedId, userCenter, radiusKm]);

  const handleZoom = (delta: number) => {
    if (engine === 'maplibre' && mapLibreRef.current) {
      mapLibreRef.current.zoomTo(mapLibreRef.current.getZoom() + delta);
    } else if (engine === 'leaflet' && leafletRef.current) {
      leafletRef.current.setZoom(leafletRef.current.getZoom() + delta);
    }
  };

  const handleReset = () => {
    if (engine === 'maplibre' && mapLibreRef.current) {
      mapLibreRef.current.easeTo({ center: [center.lng, center.lat], zoom, pitch: 0 });
    } else if (engine === 'leaflet' && leafletRef.current) {
      leafletRef.current.setView([center.lat, center.lng], zoom);
    }
    setAreaDirty(false);
  };

  const handleGeolocate = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onGeolocationError?.('Location services are unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (engine === 'maplibre' && mapLibreRef.current) {
          mapLibreRef.current.easeTo({ center: [coords.lng, coords.lat], zoom: 13 });
        } else if (engine === 'leaflet' && leafletRef.current) {
          leafletRef.current.setView([coords.lat, coords.lng], 13);
        }
        onUserLocation?.(coords);
        setAreaDirty(true);
      },
      () => {
        onGeolocationError?.('Location permission denied. Use manual area selection.');
      },
      { timeout: 8000, maximumAge: 60000 }
    );
  };

  return (
    <div
      data-testid="ntrip-smart-map"
      data-map-engine={engine}
      data-map-ready={engine !== 'initializing' ? 'true' : 'false'}
      data-marker-count={markers.length}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#EAF2FC] overflow-hidden'
          : `relative w-full ${heightClassName} bg-[#EAF2FC] overflow-hidden`
      }
    >
      <div ref={containerRef} className="w-full h-full" aria-label={ariaLabel} />

      {/* Provider & status pill */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[75%]">
        <span className="rounded-md bg-white/95 border border-[#E2E8F0] px-2 py-1 text-[10px] font-semibold text-[#10233F] shadow-sm">
          {engine === 'maplibre'
            ? 'MapLibre · OpenFreeMap'
            : engine === 'leaflet'
              ? 'Leaflet · OSM Raster Fallback'
              : engine === 'unavailable'
                ? 'Map Offline (List Active)'
                : 'Loading Map…'}
        </span>
        {areaDirty && onSearchThisArea && lastBounds && (
          <button
            type="button"
            onClick={() => {
              onSearchThisArea(lastBounds);
              setAreaDirty(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0066FF] text-white px-2.5 py-1 text-[11px] font-semibold shadow-sm hover:bg-[#0052CC]"
          >
            <Search className="h-3 w-3" /> Search this area
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5 items-end">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="Zoom in"
            className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#10233F] hover:bg-[#F6F8FC]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="Zoom out"
            className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#10233F] hover:bg-[#F6F8FC]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset map view"
            className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#10233F] hover:bg-[#F6F8FC]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          {showGeolocationButton && (
            <button
              type="button"
              onClick={handleGeolocate}
              aria-label="Use my location"
              className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#0066FF] hover:bg-[#EFF6FF]"
            >
              <LocateFixed className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? 'Exit fullscreen map' : 'Open fullscreen map'}
            className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] shadow-sm flex items-center justify-center text-[#10233F] hover:bg-[#F6F8FC]"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showStyleSwitcher && engine === 'maplibre' && (
          <div className="bg-white/95 border border-[#E2E8F0] rounded-lg shadow-sm p-1 flex flex-col gap-1">
            <div className="flex items-center gap-1 px-1 text-[10px] font-semibold text-[#64748B]">
              <Layers className="h-3 w-3" /> Style
            </div>
            {MAP_CONFIG.styles.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStylePreset(st.id)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold text-left ${
                  stylePreset === st.id ? 'bg-[#0066FF] text-white' : 'text-[#172B4D] hover:bg-[#F1F5F9]'
                }`}
              >
                {st.label}
              </button>
            ))}
            {getMapStylePreset(stylePreset).supports3DBuildings && (
              <button
                type="button"
                onClick={() => setEnable3D((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                  enable3D ? 'bg-[#10233F] text-white' : 'text-[#172B4D] hover:bg-[#F1F5F9]'
                }`}
              >
                <Box className="h-3 w-3" /> 3D Tilt
              </button>
            )}
          </div>
        )}
      </div>

      {statusNote && (
        <div className="absolute bottom-2 right-2 z-20 max-w-xs rounded-md bg-white/95 border border-[#E2E8F0] px-2.5 py-1 text-[10px] text-[#64748B] shadow-sm">
          {statusNote}
        </div>
      )}

      {engine === 'unavailable' && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center bg-[#F1F5F9]">
          <div className="max-w-sm space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="text-sm font-bold text-[#10233F]">Map tiles unavailable</div>
            <p className="text-xs text-[#64748B]">
              External OpenFreeMap and OpenStreetMap tiles could not be loaded in this runtime. Switch to List view to browse all {markers.length} items with full details.
            </p>
            <button
              type="button"
              onClick={() => {
                setEngine('initializing');
                setRetryNonce((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0066FF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0052CC]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry Map
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
