/**
 * Global Search V2.1 — Vietnamese accent-insensitive cross-vertical search,
 * city alias normalization, amenity extraction & natural-language intent parser.
 */

export function normalizeVi(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const CITY_ALIASES: Record<string, string> = {
  'tp hcm': 'tp-hcm',
  tphcm: 'tp-hcm',
  'ho chi minh': 'tp-hcm',
  hcm: 'tp-hcm',
  'sai gon': 'tp-hcm',
  saigon: 'tp-hcm',
  sg: 'tp-hcm',
  'da lat': 'da-lat',
  dalat: 'da-lat',
  'da nang': 'da-nang',
  danang: 'da-nang',
  'phu quoc': 'phu-quoc',
  phuquoc: 'phu-quoc',
  'hoi an': 'hoi-an',
  hoian: 'hoi-an',
  'ha noi': 'ha-noi',
  hanoi: 'ha-noi',
  'nha trang': 'nha-trang',
  nhatrang: 'nha-trang',
  'sa pa': 'sa-pa',
  sapa: 'sa-pa',
  'vung tau': 'vung-tau',
  vungtau: 'vung-tau',
  hue: 'hue',
};

export function resolveCityAlias(raw: string): string | undefined {
  const n = normalizeVi(raw);
  if (!n) return undefined;
  if (CITY_ALIASES[n]) return CITY_ALIASES[n];
  // Check longer aliases first so "tp hcm" matches before "hcm"
  const sorted = Object.keys(CITY_ALIASES).sort((a, b) => b.length - a.length);
  for (const alias of sorted) {
    const pattern = new RegExp(`(?:^|\\s)${alias}(?:$|\\s)`);
    if (pattern.test(n)) {
      return CITY_ALIASES[alias];
    }
  }
  return undefined;
}

export interface GlobalSearchIntent {
  rawQuery: string;
  normalized: string;
  detectedCategory:
    | 'all'
    | 'stay'
    | 'hourly'
    | 'vehicle'
    | 'transfer'
    | 'restaurant'
    | 'coffee'
    | 'spa'
    | 'workshop'
    | 'tour'
    | 'ticket'
    | 'combo';
  detectedCitySlug?: string;
  nearMe: boolean;
  requiresGarden: boolean;
  instantConfirmOnly: boolean;
  detectedAmenities: string[];
  maxBudgetVnd?: number;
  guests?: number;
  durationHours?: number;
  keywords: string[];
  targetRoute: string;
}

export function parseGlobalSearchIntent(rawQuery: string): GlobalSearchIntent {
  const n = normalizeVi(rawQuery);
  let detectedCategory: GlobalSearchIntent['detectedCategory'] = 'all';

  if (n.includes('combo')) detectedCategory = 'combo';
  else if (n.includes('workshop') || n.includes('lop') || n.includes('lam gom') || n.includes('pha che'))
    detectedCategory = 'workshop';
  else if (n.includes('spa') || n.includes('massage') || n.includes('wellness') || n.includes('tri lieu'))
    detectedCategory = 'spa';
  else if (n.includes('ca phe') || n.includes('coffee') || n.includes('cafe')) detectedCategory = 'coffee';
  else if (
    n.includes('nha hang') ||
    n.includes('hai san') ||
    n.includes('bbq') ||
    n.includes('an uong') ||
    n.includes('dat ban')
  )
    detectedCategory = 'restaurant';
  else if (n.includes('dua don') || n.includes('san bay') || n.includes('transfer'))
    detectedCategory = 'transfer';
  else if (
    n.includes('thue xe') ||
    n.includes('xe may') ||
    n.includes('xe dien') ||
    n.includes('o to') ||
    n.includes('xe dap')
  )
    detectedCategory = 'vehicle';
  else if (n.includes('tour')) detectedCategory = 'tour';
  else if (/(?:^|\s)ve(?:\s|$)/.test(n) || n.includes('ticket')) detectedCategory = 'ticket';
  else if (n.includes('tieng') || n.includes('theo gio') || n.includes('hourly') || n.includes('nghi trua'))
    detectedCategory = 'hourly';
  else if (
    n.includes('khach san') ||
    n.includes('phong') ||
    n.includes('homestay') ||
    n.includes('villa') ||
    n.includes('resort') ||
    n.includes('luu tru')
  )
    detectedCategory = 'stay';

  const nearMe = n.includes('gan toi') || n.includes('quanh day') || n.includes('near me');
  const requiresGarden = n.includes('san vuon') || n.includes('vuon');
  const instantConfirmOnly =
    n.includes('xac nhan ngay') || n.includes('tuc thi') || n.includes('instant');
  const detectedCitySlug = resolveCityAlias(n);

  const detectedAmenities: string[] = [];
  if (n.includes('view nui')) detectedAmenities.push('mountain_view');
  if (n.includes('view bien') || n.includes('gan bien')) detectedAmenities.push('sea_view');
  if (n.includes('ho boi')) detectedAmenities.push('pool');
  if (requiresGarden) detectedAmenities.push('garden');
  if (n.includes('xe dien') || n.includes('may dien')) detectedAmenities.push('electric');
  if (n.includes('muoi')) detectedAmenities.push('salt_coffee');
  if (n.includes('wifi') || n.includes('lam viec')) detectedAmenities.push('workspace');

  let maxBudgetVnd: number | undefined;
  const bMatch = n.match(/(\d+(?:\.\d+)?)\s*(k|nghin|ngan|trieu|tr)/);
  if (bMatch) {
    const val = Number(bMatch[1]);
    maxBudgetVnd = bMatch[2].startsWith('tr') ? Math.round(val * 1000000) : Math.round(val * 1000);
  }

  let guests: number | undefined;
  const gMatch = n.match(/(\d+)\s*(nguoi|khach|pax)/);
  if (gMatch) guests = Math.max(1, Math.min(30, Number(gMatch[1])));

  let durationHours: number | undefined;
  const hMatch = n.match(/(\d+)\s*(tieng|gio|h)/);
  if (hMatch) durationHours = Math.max(1, Math.min(24, Number(hMatch[1])));

  const routeMap: Record<GlobalSearchIntent['detectedCategory'], string> = {
    all: '/explore',
    stay: '/stays',
    hourly: '/stays/hourly',
    vehicle: n.includes('dien') ? '/rentals/electric' : n.includes('o to') ? '/rentals/cars' : '/rentals',
    transfer: n.includes('san bay') ? '/transfers/airport' : '/transfers',
    restaurant: '/restaurants',
    coffee: '/coffee',
    spa: '/wellness',
    workshop: '/workshops',
    tour: '/tours',
    ticket: '/tickets',
    combo: '/packages',
  };

  let targetRoute = nearMe && detectedCategory === 'all' ? '/near-me' : routeMap[detectedCategory];
  const params = new URLSearchParams();
  if (detectedCitySlug) params.set('city', detectedCitySlug);
  if (maxBudgetVnd) params.set('maxPrice', String(maxBudgetVnd));
  if (guests) params.set('guests', String(guests));
  if (instantConfirmOnly) params.set('instant', '1');
  if (requiresGarden) params.set('garden', '1');
  const qs = params.toString();
  if (qs) targetRoute = `${targetRoute}?${qs}`;

  return {
    rawQuery,
    normalized: n,
    detectedCategory,
    detectedCitySlug,
    nearMe,
    requiresGarden,
    instantConfirmOnly,
    detectedAmenities,
    maxBudgetVnd,
    guests,
    durationHours,
    keywords: n.split(' ').filter((w) => w.length >= 2),
    targetRoute,
  };
}
