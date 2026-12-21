/**
 * Global Search V2 — Vietnamese accent-insensitive cross-vertical search & intent parser.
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
  nearMe: boolean;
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
  else if (n.includes('workshop') || n.includes('lop')) detectedCategory = 'workshop';
  else if (n.includes('spa') || n.includes('massage') || n.includes('wellness')) detectedCategory = 'spa';
  else if (n.includes('ca phe') || n.includes('coffee') || n.includes('cafe')) detectedCategory = 'coffee';
  else if (n.includes('nha hang') || n.includes('hai san') || n.includes('bbq') || n.includes('an uong')) detectedCategory = 'restaurant';
  else if (n.includes('dua don') || n.includes('san bay') || n.includes('transfer')) detectedCategory = 'transfer';
  else if (n.includes('thue xe') || n.includes('xe may') || n.includes('o to') || n.includes('xe dap')) detectedCategory = 'vehicle';
  else if (n.includes('tour')) detectedCategory = 'tour';
  else if (n.includes('ve ') || n.includes('ticket')) detectedCategory = 'ticket';
  else if (n.includes('tieng') || n.includes('gio') || n.includes('hourly')) detectedCategory = 'hourly';
  else if (n.includes('khach san') || n.includes('phong') || n.includes('homestay') || n.includes('villa')) detectedCategory = 'stay';

  const nearMe = n.includes('gan toi') || n.includes('quanh day') || n.includes('near me');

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
    vehicle: '/rentals',
    transfer: '/transfers',
    restaurant: '/restaurants',
    coffee: '/coffee',
    spa: '/wellness',
    workshop: '/workshops',
    tour: '/tours',
    ticket: '/tickets',
    combo: '/packages',
  };

  return {
    rawQuery,
    normalized: n,
    detectedCategory,
    nearMe,
    maxBudgetVnd,
    guests,
    durationHours,
    keywords: n.split(' ').filter((w) => w.length >= 2),
    targetRoute: nearMe && detectedCategory === 'all' ? '/near-me' : routeMap[detectedCategory],
  };
}
