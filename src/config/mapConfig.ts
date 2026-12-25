/**
 * NTrip Smart Geo Engine 3.0 — Map Configuration
 * Primary engine: MapLibre GL JS + OpenFreeMap vector styles.
 * Fallback engine: Leaflet + OpenStreetMap raster tiles (when WebGL is unavailable or vector tiles fail).
 *
 * Production self-host guidance:
 *   Set VITE_MAP_STYLE_LIBERTY_URL / VITE_MAP_STYLE_BRIGHT_URL / VITE_MAP_STYLE_POSITRON_URL
 *   and VITE_MAP_OSM_TILE_URL to your self-hosted tile server / CDN before commercial launch.
 */

export type MapStylePresetId = 'standard' | 'bright' | 'minimal';

export interface MapStylePreset {
  id: MapStylePresetId;
  label: string;
  styleUrl: string;
  supports3DBuildings: boolean;
}

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : ({} as Record<string, string | undefined>);

export const MAP_CONFIG = {
  primaryEngine: 'maplibre-openfreemap' as const,
  fallbackEngine: 'leaflet-osm' as const,
  defaultCenter: { lat: 14.0583, lng: 108.2772 }, // Vietnam geographic center
  defaultZoom: 5,
  minZoom: 4,
  maxZoom: 18,
  clusterRadiusPx: 50,
  clusterMaxZoom: 13,
  radiusOptionsKm: [0.5, 1, 2, 5, 10, 20] as const,
  providerLoadTimeoutMs: 6500,
  attributionHtml:
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors · Tiles via OpenFreeMap',
  attributionText: '© OpenStreetMap contributors · OpenFreeMap',
  osmRasterTileUrl:
    env.VITE_MAP_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  styles: [
    {
      id: 'standard',
      label: 'Standard',
      styleUrl: env.VITE_MAP_STYLE_LIBERTY_URL || 'https://tiles.openfreemap.org/styles/liberty',
      supports3DBuildings: true,
    },
    {
      id: 'bright',
      label: 'Bright',
      styleUrl: env.VITE_MAP_STYLE_BRIGHT_URL || 'https://tiles.openfreemap.org/styles/bright',
      supports3DBuildings: false,
    },
    {
      id: 'minimal',
      label: 'Minimal',
      styleUrl: env.VITE_MAP_STYLE_POSITRON_URL || 'https://tiles.openfreemap.org/styles/positron',
      supports3DBuildings: false,
    },
  ] as MapStylePreset[],
} as const;

export function getMapStylePreset(id: MapStylePresetId): MapStylePreset {
  return MAP_CONFIG.styles.find((s) => s.id === id) ?? MAP_CONFIG.styles[0];
}

/**
 * Checks whether WebGL is available in the current browser runtime.
 * Returns false in SSR/Node or headless environments without GPU/SwiftShader.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Haversine straight-line distance in kilometers.
 * Always display labeled as straight-line ("chim bay") — never as road travel distance.
 */
export function computeStraightLineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Safe external directions link without claiming embedded routing or live traffic ETA */
export function buildExternalDirectionsUrl(lat: number, lng: number, label?: string): string {
  const encodedLabel = label ? `&query_place_id=&destination_label=${encodeURIComponent(label)}` : '';
  return `https://www.openstreetmap.org/directions?to=${lat.toFixed(6)}%2C${lng.toFixed(6)}${encodedLabel}`;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
