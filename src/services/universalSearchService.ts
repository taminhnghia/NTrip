/**
 * NTrip V2.5 Universal Cross-Vertical Search Service
 * Searches stays, mobility, dining, coffee, spa, workshops, tours, tickets, combos, partners & videos.
 * Surfaces transparent organic reasons (no internal score numbers exposed to customers).
 */

import { PROPERTIES } from '@/data/propertiesSeed';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { DEMO_WORKSHOPS } from '@/data/localV2Data';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DEMO_TOURS } from '@/data/toursData';
import { DEMO_TICKETS } from '@/data/ticketsData';
import { DEMO_PACKAGES } from '@/data/packagesData';
import { DEMO_PARTNERS } from '@/data/partnersData';
import { DEMO_REELS } from '@/data/contentData';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { normalizeVi, resolveCityAlias } from '@/services/globalSearchV2';
import type { Locale } from '@/types';

export type UniversalSearchCategory =
  | 'all'
  | 'stay'
  | 'mobility'
  | 'restaurant'
  | 'coffee'
  | 'spa'
  | 'workshop'
  | 'tour'
  | 'ticket'
  | 'combo'
  | 'partner'
  | 'video';

export interface UniversalSearchItem {
  id: string;
  category: Exclude<UniversalSearchCategory, 'all'>;
  title: string;
  subtitle: string;
  destinationSlug: string;
  image: string;
  priceVnd: number;
  rating: number;
  to: string;
  organicReason: string;
  isAvailable: boolean;
}

export interface UniversalSearchFilters {
  query?: string;
  category?: UniversalSearchCategory;
  destinationSlug?: string;
  maxPriceVnd?: number;
  minRating?: number;
  sort?: 'recommended' | 'price_asc' | 'rating_desc';
  locale?: Locale;
  wishlistIds?: string[];
}

export function searchAllServices(filters: UniversalSearchFilters = {}): {
  items: UniversalSearchItem[];
  countsByCategory: Record<UniversalSearchCategory, number>;
  detectedCitySlug?: string;
} {
  const locale = filters.locale ?? 'vi';
  const rawQ = (filters.query ?? '').trim();
  const nq = normalizeVi(rawQ);
  const detectedCitySlug = filters.destinationSlug || (rawQ ? resolveCityAlias(rawQ) : undefined);
  const favSet = new Set(filters.wishlistIds ?? []);

  const catalog: UniversalSearchItem[] = [];

  for (const p of PROPERTIES) {
    const price = getDiscountedNightlyPrice(p.basePriceVnd, p.discountPercent);
    catalog.push({
      id: `stay:${p.id}`,
      category: 'stay',
      title: p.name[locale],
      subtitle: p.addressDescription[locale],
      destinationSlug: p.destinationSlug,
      image: p.images[0],
      priceVnd: price,
      rating: p.rating,
      to: `/stays/${p.slug}`,
      organicReason: favSet.has(p.id)
        ? 'Bạn đã lưu địa điểm này'
        : p.amenities.includes('motorbike_rental' as never)
          ? 'Có dịch vụ thuê xe'
          : 'Đánh giá cao & phù hợp lưu trú',
      isAvailable: true,
    });
  }

  for (const v of DEMO_VENUES) {
    const cat = v.kind === 'coffee' ? 'coffee' : v.kind === 'wellness' ? 'spa' : 'restaurant';
    catalog.push({
      id: `${cat}:${v.id}`,
      category: cat,
      title: v.title[locale],
      subtitle: `${v.openingHours} · ${v.address[locale]}`,
      destinationSlug: v.destinationSlug,
      image: v.images[0],
      priceVnd: v.options[0]?.priceVnd ?? 0,
      rating: v.rating,
      to:
        cat === 'coffee'
          ? `/coffee/${v.slug}/menu`
          : cat === 'spa'
            ? `/wellness/${v.slug}/treatments`
            : `/restaurants/${v.slug}/menu`,
      organicReason: v.confirmationMode === 'INSTANT' ? 'Xác nhận ngay (Demo)' : 'Kiểm tra lịch trước khi đặt',
      isAvailable: true,
    });
  }

  for (const w of DEMO_WORKSHOPS) {
    catalog.push({
      id: `workshop:${w.id}`,
      category: 'workshop',
      title: w.title[locale],
      subtitle: w.meetingPoint[locale],
      destinationSlug: w.destinationSlug,
      image: w.images[0],
      priceVnd: w.pricePerPersonVnd,
      rating: w.rating,
      to: `/workshops/${w.slug}`,
      organicReason: 'Trải nghiệm bản địa theo buổi',
      isAvailable: true,
    });
  }

  for (const vh of DEMO_VEHICLES) {
    catalog.push({
      id: `mobility:${vh.id}`,
      category: 'mobility',
      title: vh.name,
      subtitle: vh.pickupLocations[0]?.[locale] ?? vh.destinationSlug,
      destinationSlug: vh.destinationSlug,
      image: vh.images[0],
      priceVnd: vh.dailyRateVnd,
      rating: vh.rating,
      to: `/rentals/${vh.slug}`,
      organicReason: 'Thuê xe theo giờ hoặc theo ngày',
      isAvailable: vh.fleetCount > 0,
    });
  }

  for (const tr of DEMO_TOURS) {
    catalog.push({
      id: `tour:${tr.id}`,
      category: 'tour',
      title: tr.title[locale],
      subtitle: tr.meetingPoint[locale],
      destinationSlug: tr.destinationSlug,
      image: tr.images[0],
      priceVnd: tr.adultPriceVnd,
      rating: tr.rating,
      to: `/tours/${tr.slug}`,
      organicReason: 'Lịch trình tham quan trọn gói',
      isAvailable: true,
    });
  }

  for (const tk of DEMO_TICKETS) {
    catalog.push({
      id: `ticket:${tk.id}`,
      category: 'ticket',
      title: tk.title[locale],
      subtitle: tk.address[locale],
      destinationSlug: tk.destinationSlug,
      image: tk.images[0],
      priceVnd: tk.options[0]?.priceVnd ?? 0,
      rating: tk.rating,
      to: `/tickets/${tk.slug}`,
      organicReason: 'Vé tham quan chọn khung giờ',
      isAvailable: true,
    });
  }

  for (const pk of DEMO_PACKAGES) {
    catalog.push({
      id: `combo:${pk.id}`,
      category: 'combo',
      title: pk.title[locale],
      subtitle: 'Gói kết hợp tiết kiệm',
      destinationSlug: pk.destinationSlug,
      image: pk.images[0],
      priceVnd: pk.packagePricePerPersonVnd,
      rating: pk.rating,
      to: `/packages/${pk.slug}`,
      organicReason: 'Phù hợp tối ưu ngân sách',
      isAvailable: true,
    });
  }

  for (const pt of DEMO_PARTNERS) {
    catalog.push({
      id: `partner:${pt.id}`,
      category: 'partner',
      title: pt.name,
      subtitle: pt.serviceTypes.join(', '),
      destinationSlug: pt.destinationSlugs[0] ?? '',
      image: pt.coverImage,
      priceVnd: 0,
      rating: pt.rating,
      to: `/partners/${pt.slug}`,
      organicReason: 'Gian hàng đối tác đa dịch vụ',
      isAvailable: true,
    });
  }

  for (const r of DEMO_REELS) {
    catalog.push({
      id: `video:${r.id}`,
      category: 'video',
      title: r.caption[locale],
      subtitle: r.creator.name,
      destinationSlug: r.destinationSlug,
      image: r.thumbnailImage,
      priceVnd: 0,
      rating: 4.8,
      to: `/reels/${r.slug}`,
      organicReason: 'Video trải nghiệm thực tế',
      isAvailable: true,
    });
  }

  const matchedBase = catalog.filter((item) => {
    if (detectedCitySlug && item.destinationSlug && item.destinationSlug !== detectedCitySlug) return false;
    if (filters.maxPriceVnd && item.priceVnd > 0 && item.priceVnd > filters.maxPriceVnd) return false;
    if (filters.minRating && item.rating < filters.minRating) return false;
    if (!nq) return true;
    const hay = normalizeVi(`${item.title} ${item.subtitle} ${item.category} ${item.destinationSlug}`);
    if (hay.includes(nq)) return true;
    // Also match when the query strictly matches the resolved city alias
    if (detectedCitySlug && item.destinationSlug === detectedCitySlug) return true;
    const tokens = nq.split(' ').filter((w) => w.length >= 2);
    return tokens.some((tok) => hay.includes(tok));
  });

  const countsByCategory: Record<UniversalSearchCategory, number> = {
    all: matchedBase.length,
    stay: 0,
    mobility: 0,
    restaurant: 0,
    coffee: 0,
    spa: 0,
    workshop: 0,
    tour: 0,
    ticket: 0,
    combo: 0,
    partner: 0,
    video: 0,
  };
  for (const item of matchedBase) {
    countsByCategory[item.category] += 1;
  }

  const cat = filters.category ?? 'all';
  const filtered = cat === 'all' ? matchedBase : matchedBase.filter((x) => x.category === cat);

  const sorted = [...filtered].sort((a, b) => {
    if (filters.sort === 'price_asc') return (a.priceVnd || Number.MAX_SAFE_INTEGER) - (b.priceVnd || Number.MAX_SAFE_INTEGER);
    if (filters.sort === 'rating_desc') return b.rating - a.rating;
    return Number(b.isAvailable) - Number(a.isAvailable) || b.rating - a.rating;
  });

  return { items: sorted, countsByCategory, detectedCitySlug };
}

/** Haversine straight-line distance (never mislabeled as road driving distance) */
export function straightLineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
