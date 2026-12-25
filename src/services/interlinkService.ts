/**
 * NTrip Cross-Module Interlink Service
 * Single authoritative resolver linking destinations, stays, coffee, restaurants,
 * wellness, tours, tickets, mobility, transfers, workshops, local products,
 * packages, partners, planner, map search, and reels bidirectionally.
 */

import { DESTINATIONS, getDestinationBySlug } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DEMO_VENUES, DEMO_LOCAL_PRODUCTS } from '@/data/diningWellnessData';
import { DEMO_TOURS } from '@/data/toursData';
import { DEMO_TICKETS } from '@/data/ticketsData';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DEMO_TRANSFERS } from '@/data/transfersData';
import { DEMO_WORKSHOPS } from '@/data/localV2Data';
import { DEMO_PACKAGES } from '@/data/packagesData';
import { getPartnerById } from '@/data/partnersData';
import { DEMO_REELS } from '@/data/contentData';
import { straightLineDistanceKm } from '@/services/flexibleStayEngine';
import { validateLatLng } from '@/services/geocodingAdapter';
import type { Locale, MarketplaceServiceType, TravelPackageItem } from '@/types';

export type InterlinkModuleKey =
  | 'destination'
  | 'stay'
  | 'coffee'
  | 'restaurant'
  | 'wellness'
  | 'tour'
  | 'ticket'
  | 'vehicle'
  | 'transfer'
  | 'workshop'
  | 'local_product'
  | 'package'
  | 'partner';

export type RelationScope =
  | 'same_branch'
  | 'same_provider'
  | 'same_destination'
  | 'nearby_verified_coords'
  | 'other_destination'
  | 'general_recommendation';

export interface InterlinkCardItem {
  key: string;
  id: string;
  module: InterlinkModuleKey;
  moduleLabel: string;
  title: string;
  subtitle: string;
  href: string;
  image: string;
  priceVnd: number;
  rating?: number;
  supplierId?: string;
  destinationSlug?: string;
  relationScope: RelationScope;
  /** Straight-line Haversine km ONLY when both source and target have valid coordinates. */
  distanceKm?: number;
}

export interface InterlinkQuickLink {
  key: string;
  label: string;
  href: string;
  count?: number;
}

export interface RelatedEcosystemContext {
  destination?: {
    slug: string;
    name: string;
    href: string;
    region: string;
  };
  partner?: {
    id: string;
    slug: string;
    name: string;
    href: string;
    rating: number;
  };
  quickModuleLinks: InterlinkQuickLink[];
  containingPackages: InterlinkCardItem[];
  /** Strictly items in the same destination or verified nearby coordinates — NEVER other destinations. */
  relatedItems: InterlinkCardItem[];
  /** Explicitly separated suggestions from other destinations when the current destination is sparse. */
  otherDestinationItems: InterlinkCardItem[];
  samePartnerItems: InterlinkCardItem[];
  relatedReelsCount: number;
}

const MODULE_LABELS: Record<Locale, Record<InterlinkModuleKey, string>> = {
  vi: {
    destination: 'Điểm đến',
    stay: 'Lưu trú',
    coffee: 'Cà phê',
    restaurant: 'Nhà hàng',
    wellness: 'Spa & Trị liệu',
    tour: 'Tour',
    ticket: 'Vé tham quan',
    vehicle: 'Thuê xe',
    transfer: 'Đưa đón',
    workshop: 'Workshop',
    local_product: 'Đặc sản',
    package: 'Combo gói',
    partner: 'Đối tác',
  },
  en: {
    destination: 'Destination',
    stay: 'Stay',
    coffee: 'Coffee',
    restaurant: 'Restaurant',
    wellness: 'Wellness',
    tour: 'Tour',
    ticket: 'Ticket',
    vehicle: 'Rental',
    transfer: 'Transfer',
    workshop: 'Workshop',
    local_product: 'Local product',
    package: 'Package',
    partner: 'Partner',
  },
  zh: {
    destination: '目的地',
    stay: '住宿',
    coffee: '咖啡',
    restaurant: '餐厅',
    wellness: '水疗',
    tour: '当地游',
    ticket: '门票',
    vehicle: '租车',
    transfer: '接送',
    workshop: '手作课',
    local_product: '特产',
    package: '套餐',
    partner: '合作伙伴',
  },
  ja: {
    destination: '目的地',
    stay: '宿泊',
    coffee: 'カフェ',
    restaurant: 'レストラン',
    wellness: 'スパ',
    tour: 'ツアー',
    ticket: 'チケット',
    vehicle: 'レンタル',
    transfer: '送迎',
    workshop: 'ワークショップ',
    local_product: '特産品',
    package: 'パッケージ',
    partner: 'パートナー',
  },
};

export function getInterlinkModuleLabel(module: InterlinkModuleKey, locale: Locale): string {
  return MODULE_LABELS[locale]?.[module] ?? MODULE_LABELS.en[module];
}

function venueHref(kind: 'restaurant' | 'coffee' | 'wellness', slug: string): string {
  if (kind === 'coffee') return `/coffee/${slug}`;
  if (kind === 'wellness') return `/wellness/${slug}`;
  return `/restaurants/${slug}`;
}

/**
 * Resolves a package's includedItem (`refId` + `serviceType`) directly to its real detail route.
 */
export function resolvePackageIncludedRoute(item: {
  serviceType: MarketplaceServiceType;
  refId: string;
}): string | undefined {
  const { refId, serviceType } = item;

  if (serviceType === 'ACCOMMODATION') {
    const prop = PROPERTIES.find((p) => p.id === refId);
    return prop ? `/stays/${prop.slug}` : undefined;
  }
  if (serviceType === 'TOUR' || serviceType === 'LOCAL_EXPERIENCE') {
    const tour = DEMO_TOURS.find((t) => t.id === refId);
    return tour ? `/tours/${tour.slug}` : undefined;
  }
  if (serviceType === 'ATTRACTION_TICKET') {
    const ticket = DEMO_TICKETS.find((t) => t.id === refId);
    return ticket ? `/tickets/${ticket.slug}` : undefined;
  }
  if (serviceType === 'TRANSFER') {
    const trf = DEMO_TRANSFERS.find((t) => t.id === refId);
    return trf ? `/transfers/${trf.slug}` : undefined;
  }
  if (serviceType === 'MOTORBIKE_RENTAL' || serviceType === 'CAR_RENTAL') {
    const veh = DEMO_VEHICLES.find((v) => v.id === refId);
    return veh ? `/rentals/${veh.slug}` : undefined;
  }
  if (serviceType === 'WELLNESS' || serviceType === 'RESTAURANT' || serviceType === 'COFFEE_VOUCHER') {
    const venue = DEMO_VENUES.find((v) => v.id === refId);
    return venue ? venueHref(venue.kind, venue.slug) : undefined;
  }
  if (serviceType === 'LOCAL_PRODUCT') {
    const prd = DEMO_LOCAL_PRODUCTS.find((p) => p.id === refId);
    return prd ? `/local-products/${prd.slug}` : undefined;
  }

  // Fallback cross-pool lookup by refId in case serviceType label differs
  const prop = PROPERTIES.find((p) => p.id === refId);
  if (prop) return `/stays/${prop.slug}`;
  const tour = DEMO_TOURS.find((t) => t.id === refId);
  if (tour) return `/tours/${tour.slug}`;
  const ticket = DEMO_TICKETS.find((t) => t.id === refId);
  if (ticket) return `/tickets/${ticket.slug}`;
  const trf = DEMO_TRANSFERS.find((t) => t.id === refId);
  if (trf) return `/transfers/${trf.slug}`;
  const venue = DEMO_VENUES.find((v) => v.id === refId);
  if (venue) return venueHref(venue.kind, venue.slug);
  const ws = DEMO_WORKSHOPS.find((w) => w.id === refId);
  if (ws) return `/workshops/${ws.slug}`;
  const prd = DEMO_LOCAL_PRODUCTS.find((p) => p.id === refId);
  if (prd) return `/local-products/${prd.slug}`;
  return undefined;
}

/**
 * Finds all travel packages that bundle a given item ID (`prop-1`, `tour-dl-cloud`, etc.).
 */
export function findPackagesContainingRefId(refId?: string): TravelPackageItem[] {
  if (!refId) return [];
  return DEMO_PACKAGES.filter((pkg) => pkg.includedItems.some((it) => it.refId === refId));
}

/**
 * Builds the full bidirectional ecosystem graph for any detail page.
 */
export function getRelatedEcosystemContext(params: {
  destinationSlug: string;
  currentId?: string;
  currentModule?: InterlinkModuleKey;
  supplierId?: string;
  sourceCoords?: { lat: number; lng: number };
  locale: Locale;
  maxRelatedItems?: number;
}): RelatedEcosystemContext {
  const { destinationSlug, currentId, currentModule, supplierId, sourceCoords, locale, maxRelatedItems = 8 } = params;
  const destObj = getDestinationBySlug(destinationSlug) ?? DESTINATIONS.find((d) => d.slug === destinationSlug);
  const partnerObj = supplierId ? getPartnerById(supplierId) : undefined;
  const anchorCoords =
    sourceCoords && validateLatLng(sourceCoords.lat, sourceCoords.lng).valid
      ? sourceCoords
      : destObj?.coordinates && validateLatLng(destObj.coordinates.lat, destObj.coordinates.lng).valid
        ? destObj.coordinates
        : undefined;

  const isCurrentEntity = (mod: InterlinkModuleKey, id: string) => {
    if (!currentId) return false;
    if (currentModule) return mod === currentModule && id === currentId;
    return id === currentId;
  };

  const computeDistanceKm = (target?: { lat: number; lng: number }): number | undefined => {
    if (!anchorCoords || !target || !validateLatLng(target.lat, target.lng).valid) return undefined;
    return Number(straightLineDistanceKm(anchorCoords.lat, anchorCoords.lng, target.lat, target.lng).toFixed(1));
  };

  const staysHere = PROPERTIES.filter((p) => p.destinationSlug === destinationSlug);
  const venuesHere = DEMO_VENUES.filter((v) => v.destinationSlug === destinationSlug);
  const coffeeHere = venuesHere.filter((v) => v.kind === 'coffee');
  const restaurantsHere = venuesHere.filter((v) => v.kind === 'restaurant');
  const wellnessHere = venuesHere.filter((v) => v.kind === 'wellness');
  const toursHere = DEMO_TOURS.filter((t) => t.destinationSlug === destinationSlug);
  const ticketsHere = DEMO_TICKETS.filter((t) => t.destinationSlug === destinationSlug);
  const vehiclesHere = DEMO_VEHICLES.filter((v) => v.destinationSlug === destinationSlug);
  const transfersHere = DEMO_TRANSFERS.filter((t) => t.destinationSlug === destinationSlug);
  const workshopsHere = DEMO_WORKSHOPS.filter((w) => w.destinationSlug === destinationSlug);
  const productsHere = DEMO_LOCAL_PRODUCTS.filter((p) => p.destinationSlug === destinationSlug);
  const packagesHere = DEMO_PACKAGES.filter((p) => p.destinationSlug === destinationSlug);

  const encDest = encodeURIComponent(destinationSlug);
  const quickModuleLinks: InterlinkQuickLink[] = [
    { key: 'stays', label: getInterlinkModuleLabel('stay', locale), href: `/stays?dest=${encDest}`, count: staysHere.length },
    { key: 'coffee', label: getInterlinkModuleLabel('coffee', locale), href: `/coffee?dest=${encDest}`, count: coffeeHere.length },
    { key: 'restaurants', label: getInterlinkModuleLabel('restaurant', locale), href: `/restaurants?dest=${encDest}`, count: restaurantsHere.length },
    { key: 'wellness', label: getInterlinkModuleLabel('wellness', locale), href: `/wellness?dest=${encDest}`, count: wellnessHere.length },
    { key: 'tours', label: getInterlinkModuleLabel('tour', locale), href: `/tours?dest=${encDest}`, count: toursHere.length },
    { key: 'tickets', label: getInterlinkModuleLabel('ticket', locale), href: `/tickets?dest=${encDest}`, count: ticketsHere.length },
    { key: 'rentals', label: getInterlinkModuleLabel('vehicle', locale), href: `/rentals?dest=${encDest}`, count: vehiclesHere.length },
    { key: 'transfers', label: getInterlinkModuleLabel('transfer', locale), href: `/transfers?dest=${encDest}`, count: transfersHere.length },
    { key: 'workshops', label: getInterlinkModuleLabel('workshop', locale), href: `/workshops?dest=${encDest}`, count: workshopsHere.length },
    { key: 'local_products', label: getInterlinkModuleLabel('local_product', locale), href: `/local-products?dest=${encDest}`, count: productsHere.length },
    { key: 'packages', label: getInterlinkModuleLabel('package', locale), href: `/packages?dest=${encDest}`, count: packagesHere.length },
  ];

  // Build candidate pool strictly for the current destination (never silently mix other destinations)
  const candidates: InterlinkCardItem[] = [];
  const pushUnique = (item: InterlinkCardItem) => {
    if (isCurrentEntity(item.module, item.id)) return;
    if (candidates.some((c) => c.key === item.key)) return;
    candidates.push(item);
  };

  if (staysHere[0]) {
    const p = staysHere[0];
    pushUnique({
      key: `stay:${p.id}`,
      id: p.id,
      module: 'stay',
      moduleLabel: getInterlinkModuleLabel('stay', locale),
      title: p.name[locale],
      subtitle: destObj?.name[locale] ?? destinationSlug,
      href: `/stays/${p.slug}`,
      image: p.images[0],
      priceVnd: p.basePriceVnd,
      rating: p.rating,
      destinationSlug: p.destinationSlug,
      relationScope: 'same_destination',
      distanceKm: computeDistanceKm(p.coordinates),
    });
  }
  if (toursHere[0]) {
    const t = toursHere[0];
    pushUnique({
      key: `tour:${t.id}`,
      id: t.id,
      module: 'tour',
      moduleLabel: getInterlinkModuleLabel('tour', locale),
      title: t.title[locale],
      subtitle: `${t.durationHours}h`,
      href: `/tours/${t.slug}`,
      image: t.images[0],
      priceVnd: t.adultPriceVnd,
      rating: t.rating,
      supplierId: t.supplierId,
      destinationSlug: t.destinationSlug,
      relationScope: supplierId && t.supplierId === supplierId ? 'same_branch' : 'same_destination',
    });
  }
  for (const v of [coffeeHere[0], restaurantsHere[0], wellnessHere[0]].filter(Boolean)) {
    pushUnique({
      key: `venue:${v.id}`,
      id: v.id,
      module: v.kind,
      moduleLabel: getInterlinkModuleLabel(v.kind, locale),
      title: v.title[locale],
      subtitle: v.subCategory[locale],
      href: venueHref(v.kind, v.slug),
      image: v.images[0],
      priceVnd: Math.min(...v.options.map((o) => o.priceVnd)),
      rating: v.rating,
      supplierId: v.supplierId,
      destinationSlug: v.destinationSlug,
      relationScope: supplierId && v.supplierId === supplierId ? 'same_branch' : 'same_destination',
    });
  }
  if (ticketsHere[0]) {
    const tk = ticketsHere[0];
    pushUnique({
      key: `ticket:${tk.id}`,
      id: tk.id,
      module: 'ticket',
      moduleLabel: getInterlinkModuleLabel('ticket', locale),
      title: tk.title[locale],
      subtitle: tk.openingHours,
      href: `/tickets/${tk.slug}`,
      image: tk.images[0],
      priceVnd: tk.options[0]?.priceVnd ?? 0,
      rating: tk.rating,
      supplierId: tk.supplierId,
      destinationSlug: tk.destinationSlug,
      relationScope: supplierId && tk.supplierId === supplierId ? 'same_branch' : 'same_destination',
    });
  }
  if (workshopsHere[0]) {
    const w = workshopsHere[0];
    pushUnique({
      key: `workshop:${w.id}`,
      id: w.id,
      module: 'workshop',
      moduleLabel: getInterlinkModuleLabel('workshop', locale),
      title: w.title[locale],
      subtitle: `${w.durationMinutes}m`,
      href: `/workshops/${w.slug}`,
      image: w.images[0],
      priceVnd: w.pricePerPersonVnd,
      supplierId: w.supplierId,
      destinationSlug: w.destinationSlug,
      relationScope: supplierId && w.supplierId === supplierId ? 'same_branch' : 'same_destination',
    });
  }
  if (vehiclesHere[0]) {
    const vh = vehiclesHere[0];
    pushUnique({
      key: `vehicle:${vh.id}`,
      id: vh.id,
      module: 'vehicle',
      moduleLabel: getInterlinkModuleLabel('vehicle', locale),
      title: vh.name,
      subtitle: vh.brand,
      href: `/rentals/${vh.slug}`,
      image: vh.images[0],
      priceVnd: vh.dailyRateVnd,
      rating: vh.rating,
      supplierId: vh.supplierId,
      destinationSlug: vh.destinationSlug,
      relationScope: supplierId && vh.supplierId === supplierId ? 'same_branch' : 'same_destination',
    });
  }
  if (transfersHere[0]) {
    const tr = transfersHere[0];
    pushUnique({
      key: `transfer:${tr.id}`,
      id: tr.id,
      module: 'transfer',
      moduleLabel: getInterlinkModuleLabel('transfer', locale),
      title: tr.title[locale],
      subtitle: `${tr.durationMinutes}m`,
      href: `/transfers/${tr.slug}`,
      image: tr.images[0],
      priceVnd: tr.baseFareVnd,
      rating: tr.rating,
      supplierId: tr.supplierId,
      destinationSlug: tr.destinationSlug,
      relationScope: supplierId && tr.supplierId === supplierId ? 'same_branch' : 'same_destination',
    });
  }
  if (productsHere[0]) {
    const pr = productsHere[0];
    if (pr.stockCount > 0) {
      pushUnique({
        key: `product:${pr.id}`,
        id: pr.id,
        module: 'local_product',
        moduleLabel: getInterlinkModuleLabel('local_product', locale),
        title: pr.title[locale],
        subtitle: pr.categoryLabel[locale],
        href: `/local-products/${pr.slug}`,
        image: pr.images[0],
        priceVnd: pr.priceVnd,
        rating: pr.rating,
        supplierId: pr.supplierId,
        destinationSlug: pr.destinationSlug,
        relationScope: supplierId && pr.supplierId === supplierId ? 'same_branch' : 'same_destination',
      });
    }
  }
  if (packagesHere[0]) {
    const pk = packagesHere[0];
    pushUnique({
      key: `package:${pk.id}`,
      id: pk.id,
      module: 'package',
      moduleLabel: getInterlinkModuleLabel('package', locale),
      title: pk.title[locale],
      subtitle: `${pk.durationDays}D${pk.durationNights}N · -${pk.savingsPercent}%`,
      href: `/packages/${pk.slug}`,
      image: pk.images[0],
      priceVnd: pk.packagePricePerPersonVnd,
      rating: pk.rating,
      supplierId: pk.supplierId,
      destinationSlug: pk.destinationSlug,
      relationScope: supplierId && pk.supplierId === supplierId ? 'same_branch' : 'same_destination',
    });
  }

  // Strictly separate recommendations from OTHER destinations (never label them as nearby!)
  const otherDestinationItems: InterlinkCardItem[] = [];
  if (candidates.length < 4) {
    for (const pr of DEMO_LOCAL_PRODUCTS) {
      if (otherDestinationItems.length >= 4) break;
      if (pr.destinationSlug === destinationSlug || pr.stockCount <= 0) continue;
      if (isCurrentEntity('local_product', pr.id)) continue;
      otherDestinationItems.push({
        key: `other-product:${pr.id}`,
        id: pr.id,
        module: 'local_product',
        moduleLabel: getInterlinkModuleLabel('local_product', locale),
        title: pr.title[locale],
        subtitle: getDestinationBySlug(pr.destinationSlug)?.name[locale] ?? pr.destinationSlug,
        href: `/local-products/${pr.slug}`,
        image: pr.images[0],
        priceVnd: pr.priceVnd,
        rating: pr.rating,
        supplierId: pr.supplierId,
        destinationSlug: pr.destinationSlug,
        relationScope: 'other_destination',
      });
    }
    for (const pk of DEMO_PACKAGES) {
      if (otherDestinationItems.length >= 4) break;
      if (pk.destinationSlug === destinationSlug) continue;
      if (isCurrentEntity('package', pk.id)) continue;
      otherDestinationItems.push({
        key: `other-package:${pk.id}`,
        id: pk.id,
        module: 'package',
        moduleLabel: getInterlinkModuleLabel('package', locale),
        title: pk.title[locale],
        subtitle: getDestinationBySlug(pk.destinationSlug)?.name[locale] ?? pk.destinationSlug,
        href: `/packages/${pk.slug}`,
        image: pk.images[0],
        priceVnd: pk.packagePricePerPersonVnd,
        rating: pk.rating,
        supplierId: pk.supplierId,
        destinationSlug: pk.destinationSlug,
        relationScope: 'other_destination',
      });
    }
  }

  const containingPackages: InterlinkCardItem[] = findPackagesContainingRefId(currentId).map((pk) => ({
    key: `pkg-contains:${pk.id}`,
    id: pk.id,
    module: 'package',
    moduleLabel: getInterlinkModuleLabel('package', locale),
    title: pk.title[locale],
    subtitle: `${pk.durationDays}D${pk.durationNights}N · -${pk.savingsPercent}%`,
    href: `/packages/${pk.slug}`,
    image: pk.images[0],
    priceVnd: pk.packagePricePerPersonVnd,
    rating: pk.rating,
    supplierId: pk.supplierId,
    destinationSlug: pk.destinationSlug,
    relationScope: pk.destinationSlug === destinationSlug ? 'same_destination' : 'general_recommendation',
  }));

  const samePartnerItems: InterlinkCardItem[] = supplierId
    ? getAllPartnerCrossModuleItems(supplierId, locale)
        .filter((it) => !isCurrentEntity(it.module, it.id))
        .map((it): InterlinkCardItem => ({
          ...it,
          relationScope: it.destinationSlug === destinationSlug ? 'same_branch' : 'same_provider',
        }))
        .slice(0, 6)
    : [];

  const relatedReelsCount = DEMO_REELS.filter(
    (r) => r.destinationSlug === destinationSlug || r.propertyId === currentId
  ).length;

  return {
    destination: destObj
      ? {
          slug: destObj.slug,
          name: destObj.name[locale],
          href: `/destinations/${destObj.slug}`,
          region: destObj.region,
        }
      : undefined,
    partner: partnerObj
      ? {
          id: partnerObj.id,
          slug: partnerObj.slug,
          name: partnerObj.name,
          href: `/partners/${partnerObj.slug}`,
          rating: partnerObj.rating,
        }
      : undefined,
    quickModuleLinks,
    containingPackages,
    relatedItems: candidates.slice(0, maxRelatedItems),
    otherDestinationItems,
    samePartnerItems,
    relatedReelsCount,
  };
}

/**
 * Returns every product/service operated by a given partner across ALL NTrip modules.
 */
export function getAllPartnerCrossModuleItems(supplierId: string, locale: Locale): InterlinkCardItem[] {
  const out: InterlinkCardItem[] = [];

  for (const v of DEMO_VENUES.filter((x) => x.supplierId === supplierId)) {
    out.push({
      key: `venue:${v.id}`,
      id: v.id,
      module: v.kind,
      moduleLabel: getInterlinkModuleLabel(v.kind, locale),
      title: v.title[locale],
      subtitle: `${v.destinationSlug} · ${v.openingHours}`,
      href: venueHref(v.kind, v.slug),
      image: v.images[0],
      priceVnd: Math.min(...v.options.map((o) => o.priceVnd)),
      rating: v.rating,
      supplierId,
      destinationSlug: v.destinationSlug,
      relationScope: 'same_provider',
    });
  }
  for (const t of DEMO_TOURS.filter((x) => x.supplierId === supplierId)) {
    out.push({
      key: `tour:${t.id}`,
      id: t.id,
      module: 'tour',
      moduleLabel: getInterlinkModuleLabel('tour', locale),
      title: t.title[locale],
      subtitle: `${t.durationHours}h`,
      href: `/tours/${t.slug}`,
      image: t.images[0],
      priceVnd: t.adultPriceVnd,
      rating: t.rating,
      supplierId,
      destinationSlug: t.destinationSlug,
      relationScope: 'same_provider',
    });
  }
  for (const tk of DEMO_TICKETS.filter((x) => x.supplierId === supplierId)) {
    out.push({
      key: `ticket:${tk.id}`,
      id: tk.id,
      module: 'ticket',
      moduleLabel: getInterlinkModuleLabel('ticket', locale),
      title: tk.title[locale],
      subtitle: tk.openingHours,
      href: `/tickets/${tk.slug}`,
      image: tk.images[0],
      priceVnd: tk.options[0]?.priceVnd ?? 0,
      rating: tk.rating,
      supplierId,
      destinationSlug: tk.destinationSlug,
      relationScope: 'same_provider',
    });
  }
  for (const vh of DEMO_VEHICLES.filter((x) => x.supplierId === supplierId)) {
    out.push({
      key: `vehicle:${vh.id}`,
      id: vh.id,
      module: 'vehicle',
      moduleLabel: getInterlinkModuleLabel('vehicle', locale),
      title: vh.name,
      subtitle: `${vh.transmission} · ${vh.fuel}`,
      href: `/rentals/${vh.slug}`,
      image: vh.images[0],
      priceVnd: vh.dailyRateVnd,
      rating: vh.rating,
      supplierId,
      destinationSlug: vh.destinationSlug,
      relationScope: 'same_provider',
    });
  }
  for (const tr of DEMO_TRANSFERS.filter((x) => x.supplierId === supplierId)) {
    out.push({
      key: `transfer:${tr.id}`,
      id: tr.id,
      module: 'transfer',
      moduleLabel: getInterlinkModuleLabel('transfer', locale),
      title: tr.title[locale],
      subtitle: `${tr.durationMinutes}m`,
      href: `/transfers/${tr.slug}`,
      image: tr.images[0],
      priceVnd: tr.baseFareVnd,
      rating: tr.rating,
      supplierId,
      destinationSlug: tr.destinationSlug,
      relationScope: 'same_provider',
    });
  }
  for (const ws of DEMO_WORKSHOPS.filter((x) => x.supplierId === supplierId)) {
    out.push({
      key: `workshop:${ws.id}`,
      id: ws.id,
      module: 'workshop',
      moduleLabel: getInterlinkModuleLabel('workshop', locale),
      title: ws.title[locale],
      subtitle: `${ws.durationMinutes}m`,
      href: `/workshops/${ws.slug}`,
      image: ws.images[0],
      priceVnd: ws.pricePerPersonVnd,
      supplierId,
      destinationSlug: ws.destinationSlug,
      relationScope: 'same_provider',
    });
  }
  for (const pr of DEMO_LOCAL_PRODUCTS.filter((x) => x.supplierId === supplierId)) {
    out.push({
      key: `product:${pr.id}`,
      id: pr.id,
      module: 'local_product',
      moduleLabel: getInterlinkModuleLabel('local_product', locale),
      title: pr.title[locale],
      subtitle: pr.categoryLabel[locale],
      href: `/local-products/${pr.slug}`,
      image: pr.images[0],
      priceVnd: pr.priceVnd,
      rating: pr.rating,
      supplierId,
      destinationSlug: pr.destinationSlug,
      relationScope: 'same_provider',
    });
  }
  for (const pk of DEMO_PACKAGES.filter((x) => x.supplierId === supplierId)) {
    out.push({
      key: `package:${pk.id}`,
      id: pk.id,
      module: 'package',
      moduleLabel: getInterlinkModuleLabel('package', locale),
      title: pk.title[locale],
      subtitle: `${pk.durationDays}D${pk.durationNights}N · -${pk.savingsPercent}%`,
      href: `/packages/${pk.slug}`,
      image: pk.images[0],
      priceVnd: pk.packagePricePerPersonVnd,
      rating: pk.rating,
      supplierId,
      destinationSlug: pk.destinationSlug,
      relationScope: 'same_provider',
    });
  }

  return out;
}
