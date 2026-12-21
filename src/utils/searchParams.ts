import type {
  AmenityKey,
  BudgetMode,
  PropertyCategory,
  SearchState,
  SortOption,
  TravelStyle,
} from '@/types';
import { getDefaultStayDates, validateDateRange } from './date';

const VALID_BUDGET_MODES: BudgetMode[] = ['PER_NIGHT', 'TOTAL_STAY', 'PER_PERSON'];
const VALID_SORT_OPTIONS: SortOption[] = [
  'recommended', 'price_asc', 'price_desc', 'nightly_asc',
  'rating_desc', 'reviews_desc', 'discount_desc', 'distance_asc', 'suitability_desc',
];
const VALID_VIEWS: Array<SearchState['viewMode']> = ['grid', 'list', 'map'];
const VALID_FLEX: Array<SearchState['flexDays']> = [0, 1, 3, 7];

function clampInt(raw: string | null, fallback: number, min: number, max: number): number {
  if (raw === null || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

function splitList<T extends string>(params: URLSearchParams, key: string): T[] {
  const values = params.getAll(key).flatMap((v) => v.split(',')).map((s) => s.trim()).filter(Boolean);
  return Array.from(new Set(values)) as T[];
}

export function serializeSearchToParams(search: SearchState): URLSearchParams {
  const p = new URLSearchParams();
  if (search.destination.trim()) p.set('dest', search.destination.trim());
  if (search.checkIn) p.set('checkIn', search.checkIn);
  if (search.checkOut) p.set('checkOut', search.checkOut);
  p.set('adults', String(search.adults));
  p.set('children', String(search.children));
  if (search.children > 0 && search.childAges.length > 0) {
    p.set('childAges', search.childAges.slice(0, search.children).join(','));
  }
  p.set('rooms', String(search.rooms));
  if (search.categories.length > 0) p.set('cat', search.categories.join(','));
  if (search.amenities.length > 0) p.set('am', search.amenities.join(','));
  if (search.travelStyles.length > 0) p.set('style', search.travelStyles.join(','));
  if (search.minPriceVnd > 0) p.set('minPrice', String(search.minPriceVnd));
  if (search.maxPriceVnd > 0) p.set('maxPrice', String(search.maxPriceVnd));
  if (search.budgetMode !== 'PER_NIGHT') p.set('budgetMode', search.budgetMode);
  if (search.minRating > 0) p.set('rating', String(search.minRating));
  if (search.minBedrooms > 0) p.set('bedrooms', String(search.minBedrooms));
  if (search.minBathrooms > 0) p.set('bathrooms', String(search.minBathrooms));
  if (search.maxDistanceKm > 0) p.set('dist', String(search.maxDistanceKm));
  if (search.hasVideoOnly) p.set('video', '1');
  if (search.freeCancellationOnly) p.set('freeCancel', '1');
  if (search.instantBookingOnly) p.set('instant', '1');
  if (search.includeUnavailable) p.set('showUnavail', '1');
  if (search.flexDays > 0) p.set('flex', String(search.flexDays));
  if (search.sortBy !== 'recommended') p.set('sort', search.sortBy);
  if (search.viewMode !== 'grid') p.set('view', search.viewMode);
  if (search.page > 1) p.set('page', String(search.page));
  return p;
}

export function deserializeParamsToSearch(
  params: URLSearchParams,
  defaults: SearchState
): SearchState {
  const defaultDates = getDefaultStayDates();
  const rawCheckIn = params.get('checkIn') || defaults.checkIn || defaultDates.checkIn;
  const rawCheckOut = params.get('checkOut') || defaults.checkOut || defaultDates.checkOut;
  const validRange = validateDateRange(rawCheckIn, rawCheckOut);
  const checkIn = validRange.valid ? rawCheckIn : defaultDates.checkIn;
  const checkOut = validRange.valid ? rawCheckOut : defaultDates.checkOut;

  const adults = clampInt(params.get('adults'), defaults.adults, 1, 20);
  const children = clampInt(params.get('children'), 0, 0, 10);
  const rawAges = splitList<string>(params, 'childAges')
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 17);
  const childAges = children === 0
    ? []
    : Array.from({ length: children }, (_, i) => rawAges[i] ?? 6);

  const rawBudgetMode = params.get('budgetMode') as BudgetMode | null;
  const budgetMode: BudgetMode =
    rawBudgetMode && VALID_BUDGET_MODES.includes(rawBudgetMode) ? rawBudgetMode : 'PER_NIGHT';

  const rawSort = params.get('sort') as SortOption | null;
  const sortBy: SortOption = rawSort && VALID_SORT_OPTIONS.includes(rawSort) ? rawSort : 'recommended';

  const rawView = params.get('view') as SearchState['viewMode'] | null;
  const viewMode: SearchState['viewMode'] = rawView && VALID_VIEWS.includes(rawView) ? rawView : 'grid';

  const rawFlex = Number(params.get('flex')) as SearchState['flexDays'];
  const flexDays: SearchState['flexDays'] = VALID_FLEX.includes(rawFlex) ? rawFlex : 0;

  return {
    destination: (params.get('dest') ?? '').trim(),
    checkIn,
    checkOut,
    adults,
    children,
    childAges,
    rooms: clampInt(params.get('rooms'), 1, 1, 10),
    categories: splitList<PropertyCategory>(params, 'cat'),
    amenities: splitList<AmenityKey>(params, 'am'),
    travelStyles: splitList<TravelStyle>(params, 'style'),
    minPriceVnd: clampInt(params.get('minPrice'), 0, 0, 100000000),
    maxPriceVnd: clampInt(params.get('maxPrice'), 0, 0, 100000000),
    budgetMode,
    minRating: (() => {
      const r = Number(params.get('rating'));
      return Number.isFinite(r) && r >= 0 && r <= 5 ? r : 0;
    })(),
    minBedrooms: clampInt(params.get('bedrooms'), 0, 0, 12),
    minBathrooms: clampInt(params.get('bathrooms'), 0, 0, 12),
    maxDistanceKm: clampInt(params.get('dist'), 0, 0, 50),
    hasVideoOnly: params.get('video') === '1',
    freeCancellationOnly: params.get('freeCancel') === '1',
    instantBookingOnly: params.get('instant') === '1',
    includeUnavailable: params.get('showUnavail') === '1',
    flexDays,
    sortBy,
    viewMode,
    page: clampInt(params.get('page'), 1, 1, 100),
  };
}
