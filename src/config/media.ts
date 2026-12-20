/**
 * Verified local assets generated in this workspace.
 * Zero unverified external image URLs are used.
 */
export const MEDIA_ASSETS = {
  heroCoast: '/src/assets/images/hero_vietnam_coast_1797785614971.jpg',
  dalatMist: '/src/assets/images/dest_dalat_mist_1797785616929.jpg',
  phuquocVilla: '/src/assets/images/dest_phuquoc_villa_1797785617213.jpg',
  hoianLantern: '/src/assets/images/dest_hoian_lantern_1797785617758.jpg',
  sapaTerrace: '/src/assets/images/reel_sapa_terrace_1797785617299.jpg',
  nhatrangOcean: '/src/assets/images/stay_nhatrang_ocean_1797785618181.jpg',
} as const;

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
