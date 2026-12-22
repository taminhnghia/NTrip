/**
 * Verified local assets generated in this workspace, web-optimized in /public/images/.
 * Served directly by Vite dev server, Vercel CDN, and Node test runners with zero /src/ path reliance.
 */
export const MEDIA_ASSETS = {
  heroCoast: '/images/hero-coast.jpg',
  dalatMist: '/images/dalat-mist.jpg',
  phuquocVilla: '/images/phuquoc-villa.jpg',
  hoianLantern: '/images/hoian-lantern.jpg',
  sapaTerrace: '/images/sapa-terrace.jpg',
  nhatrangOcean: '/images/nhatrang-ocean.jpg',
} as const;

const LEGACY_MEDIA_MAP: Record<string, string> = {
  '/src/assets/images/hero_vietnam_coast_1797785614971.jpg': MEDIA_ASSETS.heroCoast,
  '/src/assets/images/dest_dalat_mist_1797785616929.jpg': MEDIA_ASSETS.dalatMist,
  '/src/assets/images/dest_phuquoc_villa_1797785617213.jpg': MEDIA_ASSETS.phuquocVilla,
  '/src/assets/images/dest_hoian_lantern_1797785617758.jpg': MEDIA_ASSETS.hoianLantern,
  '/src/assets/images/reel_sapa_terrace_1797785617299.jpg': MEDIA_ASSETS.sapaTerrace,
  '/src/assets/images/stay_nhatrang_ocean_1797785618181.jpg': MEDIA_ASSETS.nhatrangOcean,
  '/assets/aistudio/image_181f7ecb.png': MEDIA_ASSETS.dalatMist,
};

/**
 * Automatically maps legacy /src/assets/images/... paths (e.g. from persisted localStorage
 * cart/bookings) and broken banner thumbnails to optimized /images/*.jpg assets.
 */
export function resolveMediaSrc(src: string | undefined | null): string {
  if (!src) return '';
  const trimmed = src.trim();
  if (!trimmed) return '';
  return LEGACY_MEDIA_MAP[trimmed] ?? trimmed;
}

export const LANDSCAPE_MEDIA_POOL = [
  MEDIA_ASSETS.heroCoast,
  MEDIA_ASSETS.dalatMist,
  MEDIA_ASSETS.phuquocVilla,
  MEDIA_ASSETS.hoianLantern,
  MEDIA_ASSETS.nhatrangOcean,
] as const;

export const VERTICAL_MEDIA_POOL = [
  MEDIA_ASSETS.sapaTerrace,
  MEDIA_ASSETS.dalatMist,
  MEDIA_ASSETS.phuquocVilla,
  MEDIA_ASSETS.hoianLantern,
  MEDIA_ASSETS.nhatrangOcean,
  MEDIA_ASSETS.heroCoast,
] as const;
