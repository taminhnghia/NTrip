import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Layers,
  LocateFixed,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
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
  routeCoordinates?: Array<{ lat: number; lng: number }> | null;
  routeColor?: string;
  ariaLabel?: string;
}

export type ActiveMapEngine = 'initializing' | 'maplibre' | 'leaflet' | 'unavailable';

export type MapLifecycleState =
  | 'INITIALIZING'
  | 'LOADING_VECTOR'
  | 'VECTOR_READY'
  | 'SWITCHING_PROVIDER'
  | 'LOADING_RASTER'
  | 'RASTER_READY'
  | 'DEGRADED'
  | 'UNAVAILABLE'
  | 'RETRYING';

type WorkerStatus = 'idle' | 'loaded' | 'error';

interface MapDiagnostics {
  engineInitialized: boolean;
  workerStatus: WorkerStatus;
  containerWidth: number;
  containerHeight: number;
  webglSupported: boolean;
  styleLoaded: boolean;
  basemapSourceReady: boolean;
  mapRendered: boolean;
  markersRendered: boolean;
  tilesLoaded: number;
  tileErrors: number;
  initDurationMs: number | null;
  fallbackReason: string | null;
  lastError: string | null;
  retryAttempt: number;
}

const MAX_VECTOR_AUTO_RETRIES = 1;
const RASTER_LOAD_TIMEOUT_MS = 6500;
const INITIAL_DIAGNOSTICS: MapDiagnostics = {
  engineInitialized: false,
  workerStatus: 'idle',
  containerWidth: 0,
  containerHeight: 0,
  webglSupported: false,
  styleLoaded: false,
  basemapSourceReady: false,
  mapRendered: false,
  markersRendered: false,
  tilesLoaded: 0,
  tileErrors: 0,
  initDurationMs: null,
  fallbackReason: null,
  lastError: null,
  retryAttempt: 0,
};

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

function buildCircleGeoJson(
  center: { lat: number; lng: number } | null | undefined,
  radiusKm: number | null | undefined,
  steps = 64
) {
  if (!center || !radiusKm || radiusKm <= 0 || !validateLatLng(center.lat, center.lng).valid) {
    return { type: 'FeatureCollection' as const, features: [] };
  }
  const coords: [number, number][] = [];
  const earthRadiusKm = 6371;
  const latRad = (center.lat * Math.PI) / 180;
  const lngRad = (center.lng * Math.PI) / 180;
  const angularDist = radiusKm / earthRadiusKm;

  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i / steps) * 2 * Math.PI;
    const pLat = Math.asin(
      Math.sin(latRad) * Math.cos(angularDist) +
        Math.cos(latRad) * Math.sin(angularDist) * Math.cos(bearing)
    );
    const pLng =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(latRad),
        Math.cos(angularDist) - Math.sin(latRad) * Math.sin(pLat)
      );
    coords.push([(pLng * 180) / Math.PI, (pLat * 180) / Math.PI]);
  }

  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: { radiusKm },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [coords],
        },
      },
    ],
  };
}

function buildRouteGeoJson(coords: Array<{ lat: number; lng: number }> | null | undefined) {
  const valid = (coords ?? []).filter((c) => validateLatLng(c.lat, c.lng).valid);
  if (valid.length < 2) {
    return { type: 'FeatureCollection' as const, features: [] };
  }
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'LineString' as const,
          coordinates: valid.map((c) => [c.lng, c.lat]),
        },
      },
    ],
  };
}

function formatErrorMessage(err: unknown): string {
  if (!err) return 'Unknown map error';
  if (typeof err === 'string') return err;
  if (typeof err === 'object') {
    const e = err as { error?: { message?: string }; message?: string };
    if (e.error?.message) return String(e.error.message);
    if (e.message) return String(e.message);
  }
  return 'Map provider error';
}

function isFatalMapLibreError(err: unknown): boolean {
  const msg = formatErrorMessage(err).toLowerCase();
  if (!msg) return false;
  // Ignore isolated non-fatal glyph/sprite warnings once style is loading
  if (msg.includes('glyph') || msg.includes('sprite') || msg.includes('image')) {
    return false;
  }
  return (
    msg.includes('style') ||
    msg.includes('worker') ||
    msg.includes('webgl') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('err_') ||
    msg.includes('cors') ||
    msg.includes('404') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503')
  );
}

/**
 * NTrip Smart Geo Engine 3.0 Canvas (V7.0.1 Hardened Runtime)
 * - Primary: lazy-loaded MapLibre GL JS v6 with explicit Vite ?url ES-module worker
 *   initialization (`setWorkerUrl`) + OpenFreeMap vector styles + GeoJSON clustering.
 * - Fallback: single-flight lazy-loaded Leaflet + OpenStreetMap raster tiles with real
 *   tileload/tileerror verification (never reports ready before tiles load).
 * - Explicit 9-state lifecycle, generation tokens, WebGL context-loss recovery,
 *   ResizeObserver + delayed resize/invalidateSize, and dev-only diagnostics panel.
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
  routeCoordinates = null,
  routeColor = '#0F766E',
  ariaLabel = 'NTrip Interactive Map',
}: NTripSmartMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapLibreRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const leafletLayerRef = useRef<any>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const initGenRef = useRef(0);
  const fallbackStartedRef = useRef(false);
  const lastViewKeyRef = useRef<string>(`${center.lat.toFixed(4)},${center.lng.toFixed(4)},${zoom}`);

  const [engine, setEngine] = useState<ActiveMapEngine>('initializing');
  const [lifecycle, setLifecycle] = useState<MapLifecycleState>('INITIALIZING');
  const [stylePreset, setStylePreset] = useState<MapStylePresetId>('standard');
  const [enable3D, setEnable3D] = useState(false);
  const [areaDirty, setAreaDirty] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [lastBounds, setLastBounds] = useState<SmartMapBounds | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [containerMounted, setContainerMounted] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagnostics, setDiagnostics] = useState<MapDiagnostics>(INITIAL_DIAGNOSTICS);

  const isInteractiveReady =
    (lifecycle === 'VECTOR_READY' || lifecycle === 'RASTER_READY') && diagnostics.mapRendered;
  const activeStylePreset = getMapStylePreset(stylePreset);

  useEffect(() => {
    setContainerMounted(Boolean(containerRef.current));
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  // Ref mirrors keep event handlers fresh without tearing down the map instance
  const markersRef = useRef(markers);
  markersRef.current = markers;
  const userCenterRef = useRef(userCenter);
  userCenterRef.current = userCenter;
  const radiusKmRef = useRef(radiusKm);
  radiusKmRef.current = radiusKm;
  const routeCoordsRef = useRef(routeCoordinates);
  routeCoordsRef.current = routeCoordinates;
  const routeColorRef = useRef(routeColor);
  routeColorRef.current = routeColor;
  const centerRef = useRef(center);
  centerRef.current = center;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const onSelectRef = useRef(onSelectMarker);
  onSelectRef.current = onSelectMarker;
  const onPickRef = useRef(onPickCoordinates);
  onPickRef.current = onPickCoordinates;
  const onBoundsRef = useRef(onBoundsChange);
  onBoundsRef.current = onBoundsChange;

  useEffect(() => {
    const gen = ++initGenRef.current;
    fallbackStartedRef.current = false;
    let cancelled = false;
    let vectorRetryCount = 0;
    let vectorAttemptGen = 0;
    let rasterAttemptGen = 0;
    const sharedTimers: Array<ReturnType<typeof setTimeout>> = [];
    const vectorTimers: Array<ReturnType<typeof setTimeout>> = [];
    const rasterTimers: Array<ReturnType<typeof setTimeout>> = [];
    let webglLostCleanup: (() => void) | null = null;
    const initStartedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const isStale = () => cancelled || initGenRef.current !== gen || !containerRef.current;

    const clearTimerList = (list: Array<ReturnType<typeof setTimeout>>) => {
      while (list.length > 0) {
        const id = list.pop();
        if (id) clearTimeout(id);
      }
    };

    const scheduleVectorTimer = (attempt: number, fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        if (!isStale() && attempt === vectorAttemptGen) fn();
      }, ms);
      vectorTimers.push(id);
      return id;
    };

    const scheduleRasterTimer = (attempt: number, fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        if (!isStale() && attempt === rasterAttemptGen) fn();
      }, ms);
      rasterTimers.push(id);
      return id;
    };

    const clearTimers = () => {
      clearTimerList(sharedTimers);
      clearTimerList(vectorTimers);
      clearTimerList(rasterTimers);
    };

    const measureContainer = () => {
      const el = containerRef.current;
      if (!el) return { w: 0, h: 0 };
      const rect = el.getBoundingClientRect();
      return { w: Math.round(rect.width), h: Math.round(rect.height) };
    };

    const patchDiagnostics = (partial: Partial<MapDiagnostics>) => {
      if (isStale()) return;
      setDiagnostics((prev) => ({ ...prev, ...partial }));
    };

    const destroyMapInstances = () => {
      if (webglLostCleanup) {
        try {
          webglLostCleanup();
        } catch {
          // ignore cleanup error
        }
        webglLostCleanup = null;
      }
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      if (mapLibreRef.current) {
        try {
          mapLibreRef.current.remove();
        } catch {
          // ignore cleanup error
        }
        mapLibreRef.current = null;
      }
      if (leafletRef.current) {
        try {
          leafletRef.current.remove();
        } catch {
          // ignore cleanup error
        }
        leafletRef.current = null;
        leafletLayerRef.current = null;
      }
    };

    const initLeafletFallback = async (reason: string) => {
      if (isStale() || fallbackStartedRef.current) return;
      fallbackStartedRef.current = true;
      vectorAttemptGen += 1; // Invalidate any in-flight vector attempt callbacks
      const rasterAttempt = ++rasterAttemptGen;
      const isRasterStale = () => isStale() || rasterAttempt !== rasterAttemptGen;
      clearTimers();
      setLifecycle('SWITCHING_PROVIDER');
      setStatusNote(reason);
      patchDiagnostics({
        fallbackReason: reason,
        styleLoaded: false,
        basemapSourceReady: false,
        mapRendered: false,
        markersRendered: false,
        tilesLoaded: 0,
        tileErrors: 0,
      });
      destroyMapInstances();

      if (isRasterStale()) return;
      setLifecycle('LOADING_RASTER');

      try {
        const Lmod = await import('leaflet');
        await import('leaflet/dist/leaflet.css');
        if (isRasterStale() || !containerRef.current) return;

        const L = (Lmod as any).default ?? Lmod;
        const dims = measureContainer();
        patchDiagnostics({ containerWidth: dims.w, containerHeight: dims.h });

        const map = L.map(containerRef.current, {
          center: [centerRef.current.lat, centerRef.current.lng],
          zoom: zoomRef.current,
          zoomControl: false,
          attributionControl: true,
        });

        let rasterLoadedCount = 0;
        let rasterErrorCount = 0;
        let rasterSettled = false;

        const tileLayer = L.tileLayer(MAP_CONFIG.osmRasterTileUrl, {
          maxZoom: MAP_CONFIG.maxZoom,
          attribution: '© OpenStreetMap contributors',
        });

        tileLayer.on('loading', () => {
          if (isRasterStale()) return;
          if (!rasterSettled) setLifecycle('LOADING_RASTER');
        });

        tileLayer.on('tileload', (ev: any) => {
          if (isRasterStale()) return;
          const tileEl = ev?.tile as HTMLImageElement | undefined;
          const hasPixels = !tileEl || (tileEl.naturalWidth > 0 && tileEl.naturalHeight > 0);
          if (!hasPixels) {
            rasterErrorCount += 1;
            patchDiagnostics({
              tileErrors: rasterErrorCount,
              lastError: 'Raster tile decoded with zero dimensions',
            });
            return;
          }
          rasterLoadedCount += 1;
          rasterSettled = true;
          const elapsed = Math.round(
            (typeof performance !== 'undefined' ? performance.now() : Date.now()) - initStartedAt
          );
          const degraded = rasterErrorCount >= 4 && rasterErrorCount > rasterLoadedCount;
          setEngine('leaflet');
          setLifecycle(degraded ? 'DEGRADED' : 'RASTER_READY');
          setStatusNote(
            degraded
              ? 'Some OpenStreetMap raster tiles failed to load. Map remains partially usable.'
              : reason
          );
          patchDiagnostics({
            engineInitialized: true,
            basemapSourceReady: true,
            mapRendered: true,
            tilesLoaded: rasterLoadedCount,
            tileErrors: rasterErrorCount,
            initDurationMs: elapsed,
            styleLoaded: true,
          });
        });

        tileLayer.on('tileerror', (ev: any) => {
          if (isRasterStale()) return;
          rasterErrorCount += 1;
          const errMsg = formatErrorMessage(ev?.error || 'Raster tile load failed');
          patchDiagnostics({
            tilesLoaded: rasterLoadedCount,
            tileErrors: rasterErrorCount,
            lastError: errMsg,
          });
          if (rasterLoadedCount > 0 && rasterErrorCount >= 4 && rasterErrorCount >= rasterLoadedCount) {
            setLifecycle('DEGRADED');
            setStatusNote('Some OpenStreetMap raster tiles failed to load. Map remains partially usable.');
          }
        });

        tileLayer.addTo(map);
        const group = L.layerGroup().addTo(map);
        leafletRef.current = map;
        leafletLayerRef.current = group;
        setEngine('leaflet');
        patchDiagnostics({ engineInitialized: true });

        const updateBounds = () => {
          if (isRasterStale()) return;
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
          if (isRasterStale()) return;
          if (onPickRef.current && ev?.latlng) {
            onPickRef.current(Number(ev.latlng.lat.toFixed(6)), Number(ev.latlng.lng.toFixed(6)));
          }
        });

        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
          const ro = new ResizeObserver(() => {
            if (isRasterStale() || !leafletRef.current) return;
            const nextDims = measureContainer();
            patchDiagnostics({ containerWidth: nextDims.w, containerHeight: nextDims.h });
            leafletRef.current.invalidateSize({ animate: false });
          });
          ro.observe(containerRef.current);
          resizeObserverRef.current = ro;
        }

        // Delayed post-layout invalidations fix 0px/partial-tile rendering in animated tabs/grids
        scheduleRasterTimer(rasterAttempt, () => {
          if (leafletRef.current) leafletRef.current.invalidateSize({ animate: false });
        }, 120);
        scheduleRasterTimer(rasterAttempt, () => {
          if (leafletRef.current) leafletRef.current.invalidateSize({ animate: false });
        }, 380);

        scheduleRasterTimer(rasterAttempt, () => {
          if (rasterLoadedCount === 0) {
            setEngine('unavailable');
            setLifecycle('UNAVAILABLE');
            const msg =
              'OpenFreeMap and OpenStreetMap tiles could not be loaded. List view remains active.';
            setStatusNote(msg);
            patchDiagnostics({
              mapRendered: false,
              basemapSourceReady: false,
              lastError: rasterErrorCount > 0 ? 'All OSM raster tiles failed' : 'OSM raster tile timeout',
              tilesLoaded: 0,
              tileErrors: rasterErrorCount,
            });
          } else if (rasterErrorCount > rasterLoadedCount) {
            setLifecycle('DEGRADED');
          }
        }, RASTER_LOAD_TIMEOUT_MS);
      } catch (err) {
        if (!isStale()) {
          setEngine('unavailable');
          setLifecycle('UNAVAILABLE');
          const msg = 'Map tiles are unavailable in this environment. List view remains active.';
          setStatusNote(msg);
          patchDiagnostics({ lastError: formatErrorMessage(err) });
        }
      }
    };

    const configureMapLibreWorker = async (maplibregl: any): Promise<boolean> => {
      try {
        const workerMod = await import('maplibre-gl/dist/maplibre-gl-worker.mjs?url');
        const rawUrl = (workerMod as any)?.default ?? workerMod;
        if (typeof rawUrl === 'string' && rawUrl.length > 0) {
          const absoluteUrl =
            typeof window !== 'undefined' && /^\/(?!\/)/.test(rawUrl)
              ? new URL(rawUrl, window.location.origin).href
              : rawUrl;
          if (typeof maplibregl.setWorkerUrl === 'function') {
            maplibregl.setWorkerUrl(absoluteUrl);
          }
          if (maplibregl.config && typeof maplibregl.config === 'object') {
            maplibregl.config.WORKER_URL = absoluteUrl;
          }
          patchDiagnostics({ workerStatus: 'loaded' });
          return true;
        }
        patchDiagnostics({ workerStatus: 'error', lastError: 'Empty MapLibre worker URL' });
        return false;
      } catch (err) {
        patchDiagnostics({
          workerStatus: 'error',
          lastError: `Worker asset load failed: ${formatErrorMessage(err)}`,
        });
        return false;
      }
    };

    const initMapLibre = async () => {
      clearTimerList(vectorTimers);
      const vectorAttempt = ++vectorAttemptGen;
      const isAttemptStale = () => isStale() || vectorAttempt !== vectorAttemptGen;
      if (isAttemptStale() || !containerRef.current) return;

      const webglOk = isWebGLAvailable();
      const dims = measureContainer();
      setEngine('initializing');
      setLifecycle(retryNonce > 0 || vectorRetryCount > 0 ? 'RETRYING' : 'INITIALIZING');
      setDiagnostics({
        ...INITIAL_DIAGNOSTICS,
        containerWidth: dims.w,
        containerHeight: dims.h,
        webglSupported: webglOk,
        retryAttempt: retryNonce + vectorRetryCount,
      });

      if (!webglOk) {
        await initLeafletFallback('WebGL unavailable — switched to OpenStreetMap raster fallback.');
        return;
      }

      setLifecycle('LOADING_VECTOR');

      try {
        const mlMod = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        if (isAttemptStale() || !containerRef.current) return;

        const maplibregl = (mlMod as any).default ?? mlMod;
        const workerOk = await configureMapLibreWorker(maplibregl);
        if (isAttemptStale() || !containerRef.current) return;
        if (!workerOk) {
          await initLeafletFallback('Vector map worker unavailable — switched to OpenStreetMap raster fallback.');
          return;
        }

        const preset = getMapStylePreset(stylePreset);
        let styleReady = false;
        let mapLoaded = false;
        let mapRenderedFlag = false;
        let basemapSourceReadyFlag = false;
        let vectorTileCount = 0;
        let vectorErrorCount = 0;
        let fatalErrorHandled = false;

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: preset.styleUrl,
          center: [centerRef.current.lng, centerRef.current.lat],
          zoom: zoomRef.current,
          minZoom: MAP_CONFIG.minZoom,
          maxZoom: MAP_CONFIG.maxZoom,
          pitch: enable3D && preset.supports3DBuildings ? 45 : 0,
          attributionControl: true,
        });
        mapLibreRef.current = map;
        patchDiagnostics({ engineInitialized: true });

        const canvas = typeof map.getCanvas === 'function' ? map.getCanvas() : null;
        if (canvas && typeof canvas.addEventListener === 'function') {
          const onContextLost = (ev: Event) => {
            if (isAttemptStale()) return;
            ev.preventDefault();
            patchDiagnostics({ lastError: 'WebGL context lost', mapRendered: false });
            void initLeafletFallback('WebGL context lost — switched to OpenStreetMap raster fallback.');
          };
          canvas.addEventListener('webglcontextlost', onContextLost, false);
          webglLostCleanup = () => canvas.removeEventListener('webglcontextlost', onContextLost, false);
        }

        scheduleVectorTimer(vectorAttempt, () => {
          if (!mapLoaded && !fallbackStartedRef.current) {
            patchDiagnostics({ lastError: 'Vector provider timeout' });
            void initLeafletFallback('Vector map timed out — switched to OpenStreetMap raster fallback.');
          }
        }, MAP_CONFIG.providerLoadTimeoutMs);

        map.on('styledata', () => {
          if (isAttemptStale()) return;
          if (!styleReady && typeof map.isStyleLoaded === 'function' && map.isStyleLoaded()) {
            styleReady = true;
            patchDiagnostics({ styleLoaded: true });
          }
        });

        map.on('sourcedata', (ev: any) => {
          if (isAttemptStale()) return;
          if (
            ev?.isSourceLoaded &&
            ev?.sourceId &&
            ev.sourceId !== 'ntrip-places' &&
            ev.sourceId !== 'ntrip-radius' &&
            ev.sourceId !== 'ntrip-route'
          ) {
            basemapSourceReadyFlag = true;
            vectorTileCount += 1;
            patchDiagnostics({ basemapSourceReady: true, tilesLoaded: vectorTileCount });
          }
        });

        map.on('render', () => {
          if (isAttemptStale() || !mapLoaded || mapRenderedFlag) return;
          const c = typeof map.getCanvas === 'function' ? map.getCanvas() : null;
          if (c && c.width > 0 && c.height > 0 && basemapSourceReadyFlag) {
            mapRenderedFlag = true;
            patchDiagnostics({ mapRendered: true });
            setLifecycle('VECTOR_READY');
          }
        });

        map.on('error', (ev: any) => {
          if (isAttemptStale()) return;
          const msg = formatErrorMessage(ev);
          const fatal = isFatalMapLibreError(ev);
          const isWorkerErr = msg.toLowerCase().includes('worker');
          vectorErrorCount += 1;
          patchDiagnostics({
            lastError: msg,
            tileErrors: vectorErrorCount,
            ...(isWorkerErr ? { workerStatus: 'error' as const } : {}),
          });
          if (!mapLoaded && (fatal || isWorkerErr) && !fatalErrorHandled) {
            fatalErrorHandled = true;
            clearTimerList(vectorTimers);
            if (vectorRetryCount < MAX_VECTOR_AUTO_RETRIES && !isWorkerErr) {
              vectorRetryCount += 1;
              vectorAttemptGen += 1; // Invalidate remaining callbacks from failed attempt immediately
              const retryAttemptToken = vectorAttemptGen;
              setLifecycle('RETRYING');
              destroyMapInstances();
              const retryTimer = setTimeout(() => {
                if (!isStale() && retryAttemptToken === vectorAttemptGen) {
                  void initMapLibre();
                }
              }, 250);
              sharedTimers.push(retryTimer);
              return;
            }
            void initLeafletFallback('Vector map provider unreachable — switched to OpenStreetMap raster fallback.');
          } else if (mapLoaded && fatal) {
            setLifecycle('DEGRADED');
            setStatusNote('Some vector map tiles encountered network errors.');
          }
        });

        map.on('load', () => {
          if (isAttemptStale()) return;
          mapLoaded = true;
          styleReady = true;
          clearTimerList(vectorTimers);
          setStatusNote(null);

          // Radius overlay source/layers keep radius visualization identical to Leaflet
          map.addSource('ntrip-radius', {
            type: 'geojson',
            data: buildCircleGeoJson(userCenterRef.current, radiusKmRef.current),
          });
          map.addLayer({
            id: 'ntrip-radius-fill',
            type: 'fill',
            source: 'ntrip-radius',
            paint: {
              'fill-color': '#0066FF',
              'fill-opacity': 0.08,
            },
          });
          map.addLayer({
            id: 'ntrip-radius-line',
            type: 'line',
            source: 'ntrip-radius',
            paint: {
              'line-color': '#0066FF',
              'line-width': 1.5,
              'line-opacity': 0.85,
            },
          });

          map.addSource('ntrip-route', {
            type: 'geojson',
            data: buildRouteGeoJson(routeCoordsRef.current),
          });
          map.addLayer({
            id: 'ntrip-route-line',
            type: 'line',
            source: 'ntrip-route',
            layout: {
              'line-join': 'round',
              'line-cap': 'round',
            },
            paint: {
              'line-color': routeColorRef.current,
              'line-width': 4,
              'line-opacity': 0.9,
            },
          });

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

          // MapLibre v6 uses Promise-based getClusterExpansionZoom(clusterId)
          map.on('click', 'ntrip-clusters', (e: any) => {
            const features = map.queryRenderedFeatures(e.point, { layers: ['ntrip-clusters'] });
            const clusterId = features?.[0]?.properties?.cluster_id;
            const coords = features?.[0]?.geometry?.coordinates;
            const src = map.getSource('ntrip-places');
            if (clusterId != null && coords && src?.getClusterExpansionZoom) {
              Promise.resolve(src.getClusterExpansionZoom(clusterId))
                .then((nextZoom: number) => {
                  if (!isStale() && mapLibreRef.current && typeof nextZoom === 'number') {
                    map.easeTo({ center: coords, zoom: nextZoom });
                  }
                })
                .catch(() => {
                  // Ignore stale cluster expansion errors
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
            if (isStale()) return;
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
            const ro = new ResizeObserver(() => {
              if (isAttemptStale() || !mapLibreRef.current) return;
              const nextDims = measureContainer();
              patchDiagnostics({ containerWidth: nextDims.w, containerHeight: nextDims.h });
              mapLibreRef.current.resize();
            });
            ro.observe(containerRef.current);
            resizeObserverRef.current = ro;
          }

          scheduleVectorTimer(vectorAttempt, () => mapLibreRef.current?.resize(), 120);
          scheduleVectorTimer(vectorAttempt, () => mapLibreRef.current?.resize(), 350);

          const c = typeof map.getCanvas === 'function' ? map.getCanvas() : null;
          const hasCanvasSize = Boolean(c && c.width > 0 && c.height > 0);
          const renderedNow = hasCanvasSize && basemapSourceReadyFlag;
          if (renderedNow) mapRenderedFlag = true;

          const elapsed = Math.round(
            (typeof performance !== 'undefined' ? performance.now() : Date.now()) - initStartedAt
          );
          setEngine('maplibre');
          setLifecycle(renderedNow ? 'VECTOR_READY' : 'LOADING_VECTOR');
          patchDiagnostics({
            engineInitialized: true,
            styleLoaded: true,
            basemapSourceReady: basemapSourceReadyFlag,
            mapRendered: renderedNow,
            markersRendered: true,
            tilesLoaded: vectorTileCount,
            initDurationMs: elapsed,
            containerWidth: measureContainer().w,
            containerHeight: measureContainer().h,
          });
        });
      } catch (err) {
        patchDiagnostics({ lastError: formatErrorMessage(err) });
        await initLeafletFallback('Vector map engine unavailable — using OpenStreetMap raster fallback.');
      }
    };

    void initMapLibre();
    return () => {
      cancelled = true;
      clearTimers();
      destroyMapInstances();
    };
    // Re-initialize only when style preset, 3D toggle, or explicit retry changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stylePreset, enable3D, retryNonce]);

  // Keep live map centered when destination or anchor props change
  useEffect(() => {
    const viewKey = `${center.lat.toFixed(4)},${center.lng.toFixed(4)},${zoom}`;
    if (viewKey === lastViewKeyRef.current) return;
    lastViewKeyRef.current = viewKey;
    if (!validateLatLng(center.lat, center.lng).valid) return;

    if (engine === 'maplibre' && mapLibreRef.current) {
      mapLibreRef.current.easeTo({ center: [center.lng, center.lat], zoom });
    } else if (engine === 'leaflet' && leafletRef.current) {
      leafletRef.current.setView([center.lat, center.lng], zoom);
    }
  }, [center.lat, center.lng, zoom, engine]);

  // Resize map whenever fullscreen mode toggles
  useEffect(() => {
    const id = setTimeout(() => {
      if (engine === 'maplibre' && mapLibreRef.current) {
        mapLibreRef.current.resize();
      } else if (engine === 'leaflet' && leafletRef.current) {
        leafletRef.current.invalidateSize({ animate: false });
      }
    }, 100);
    return () => clearTimeout(id);
  }, [isFullscreen, engine]);

  // Sync markers and radius overlay into active map engine without full re-init
  useEffect(() => {
    if (engine === 'maplibre' && mapLibreRef.current) {
      const placeSrc = mapLibreRef.current.getSource('ntrip-places');
      if (placeSrc?.setData) {
        placeSrc.setData(toGeoJson(markers));
        setDiagnostics((prev) => (prev.markersRendered ? prev : { ...prev, markersRendered: true }));
      }
      const radiusSrc = mapLibreRef.current.getSource('ntrip-radius');
      if (radiusSrc?.setData) radiusSrc.setData(buildCircleGeoJson(userCenter, radiusKm));
      const routeSrc = mapLibreRef.current.getSource('ntrip-route');
      if (routeSrc?.setData) routeSrc.setData(buildRouteGeoJson(routeCoordinates));
    } else if (engine === 'leaflet' && leafletRef.current && leafletLayerRef.current) {
      void (async () => {
        const Lmod = await import('leaflet');
        if (!leafletRef.current || !leafletLayerRef.current) return;
        const L = (Lmod as any).default ?? Lmod;
        const group = leafletLayerRef.current;
        group.clearLayers();
        const validRoute = (routeCoordinates ?? []).filter((c) => validateLatLng(c.lat, c.lng).valid);
        if (validRoute.length >= 2) {
          L.polyline(
            validRoute.map((c) => [c.lat, c.lng]),
            { color: routeColor, weight: 4, opacity: 0.9 }
          ).addTo(group);
        }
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
        setDiagnostics((prev) => (prev.markersRendered ? prev : { ...prev, markersRendered: true }));
      })();
    }
  }, [engine, markers, selectedId, userCenter, radiusKm, routeCoordinates, routeColor]);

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

  const handleRetry = () => {
    setEngine('initializing');
    setLifecycle('RETRYING');
    setStatusNote(null);
    setRetryNonce((n) => n + 1);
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
      (err) => {
        if (err?.code === 3) {
          onGeolocationError?.('Location request timed out. Use manual area selection.');
        } else {
          onGeolocationError?.('Location permission denied. Use manual area selection.');
        }
      },
      { timeout: 8000, maximumAge: 60000 }
    );
  };

  const providerLabel =
    lifecycle === 'VECTOR_READY'
      ? 'MapLibre · OpenFreeMap'
      : lifecycle === 'RASTER_READY'
        ? 'Leaflet · OSM Raster Fallback'
        : lifecycle === 'DEGRADED'
          ? engine === 'leaflet'
            ? 'Leaflet · Degraded Tiles'
            : 'MapLibre · Degraded Tiles'
          : lifecycle === 'UNAVAILABLE'
            ? 'Map Offline (List Active)'
            : lifecycle === 'SWITCHING_PROVIDER' || lifecycle === 'LOADING_RASTER'
              ? 'Loading OSM Fallback…'
              : lifecycle === 'RETRYING'
                ? 'Retrying Map…'
                : 'Loading Map…';

  return (
    <div
      data-testid="ntrip-smart-map"
      data-map-engine={engine}
      data-map-lifecycle={lifecycle}
      data-map-ready={isInteractiveReady ? 'true' : 'false'}
      data-container-mounted={containerMounted ? 'true' : 'false'}
      data-engine-initialized={diagnostics.engineInitialized ? 'true' : 'false'}
      data-style-loaded={diagnostics.styleLoaded ? 'true' : 'false'}
      data-basemap-source-ready={diagnostics.basemapSourceReady ? 'true' : 'false'}
      data-map-rendered={diagnostics.mapRendered ? 'true' : 'false'}
      data-markers-rendered={diagnostics.markersRendered ? 'true' : 'false'}
      data-tiles-loaded={diagnostics.tilesLoaded}
      data-tile-errors={diagnostics.tileErrors}
      data-worker-status={diagnostics.workerStatus}
      data-fallback-active={engine === 'leaflet' ? 'true' : 'false'}
      data-provider-unavailable={lifecycle === 'UNAVAILABLE' ? 'true' : 'false'}
      data-webgl-supported={diagnostics.webglSupported ? 'true' : 'false'}
      data-marker-count={markers.length}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#EAF2FC] overflow-hidden min-h-[320px]'
          : `relative w-full ${heightClassName} min-h-[260px] bg-[#EAF2FC] overflow-hidden`
      }
    >
      <div
        ref={containerRef}
        className="w-full h-full min-h-[240px]"
        aria-label={ariaLabel}
      />

      {/* Provider & status pill */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[75%]">
        <span className="rounded-md bg-white/95 border border-[#E2E8F0] px-2 py-1 text-[10px] font-semibold text-[#10233F] shadow-sm">
          {providerLabel}
        </span>
        {import.meta.env.DEV && (
          <button
            type="button"
            data-testid="map-diagnostics-toggle"
            onClick={() => setShowDiagnostics((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md bg-white/95 border border-[#CBD5E1] px-1.5 py-1 text-[10px] font-semibold text-[#334155] shadow-sm hover:bg-[#F8FAFC]"
          >
            <Activity className="h-3 w-3" /> Diag
          </button>
        )}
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

      {/* Dev-only diagnostic panel (never shipped to production users) */}
      {import.meta.env.DEV && showDiagnostics && (
        <div
          data-testid="map-diagnostics-panel"
          className="absolute top-12 left-3 z-30 w-64 rounded-lg border border-[#CBD5E1] bg-white/95 p-2.5 text-[10px] text-[#1E293B] shadow-md space-y-1 font-mono"
        >
          <div className="font-bold text-[#0F172A]">Map Diagnostics (Dev Only)</div>
          <div>engine: {engine} (init: {String(diagnostics.engineInitialized)})</div>
          <div>lifecycle: {lifecycle}</div>
          <div>worker: {diagnostics.workerStatus}</div>
          <div>webgl: {String(diagnostics.webglSupported)}</div>
          <div>size: {diagnostics.containerWidth}x{diagnostics.containerHeight}px</div>
          <div>styleLoaded: {String(diagnostics.styleLoaded)}</div>
          <div>sourceReady: {String(diagnostics.basemapSourceReady)}</div>
          <div>rendered: {String(diagnostics.mapRendered)} / markers: {String(diagnostics.markersRendered)}</div>
          <div>tiles: {diagnostics.tilesLoaded} ok / {diagnostics.tileErrors} err</div>
          <div>markerCount: {markers.length}</div>
          <div>initMs: {diagnostics.initDurationMs ?? 'pending'}</div>
          <div className="truncate">styleUrl: {activeStylePreset.styleUrl}</div>
          {diagnostics.fallbackReason && (
            <div className="text-[#B45309] break-words">fallback: {diagnostics.fallbackReason}</div>
          )}
          {diagnostics.lastError && (
            <div className="text-[#DC2626] break-words">err: {diagnostics.lastError}</div>
          )}
        </div>
      )}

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
            {activeStylePreset.supports3DBuildings && (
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

      {statusNote && lifecycle !== 'UNAVAILABLE' && (
        <div className="absolute bottom-2 right-2 z-20 max-w-xs rounded-md bg-white/95 border border-[#E2E8F0] px-2.5 py-1 text-[10px] text-[#64748B] shadow-sm">
          {statusNote}
        </div>
      )}

      {lifecycle === 'UNAVAILABLE' && (
        <div
          data-testid="map-unavailable-fallback"
          className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center bg-[#F1F5F9]"
        >
          <div className="max-w-sm space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="text-sm font-bold text-[#10233F]">Map tiles unavailable</div>
            <p className="text-xs text-[#64748B]">
              External OpenFreeMap and OpenStreetMap tiles could not be loaded in this runtime. Switch to List view to browse all {markers.length} items with full details.
            </p>
            <button
              type="button"
              data-testid="map-retry-btn"
              onClick={handleRetry}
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
