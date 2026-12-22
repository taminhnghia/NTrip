/**
 * NTrip V2.5 Navi Travel Concierge 2.0 — Local Rule-Based Engine
 * Transparently operates offline/locally in PUBLIC_DEMO without external AI API calls.
 * Never invents suppliers, ratings, prices, availability, or live traffic data.
 * Never automatically submits bookings or payments.
 */

import { DESTINATIONS } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { DEMO_WORKSHOPS } from '@/data/localV2Data';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DEMO_TOURS } from '@/data/toursData';
import { DEMO_TICKETS } from '@/data/ticketsData';
import { DEMO_PACKAGES } from '@/data/packagesData';
import { normalizeVi, resolveCityAlias } from '@/services/globalSearchV2';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import type { CurrencyCode, Locale } from '@/types';

export type NaviServiceKind =
  | 'stay'
  | 'hourly'
  | 'coffee'
  | 'restaurant'
  | 'spa'
  | 'workshop'
  | 'vehicle'
  | 'transfer'
  | 'tour'
  | 'ticket'
  | 'combo'
  | 'nearby'
  | 'shopping'
  | 'daily_plan'
  | 'booking_management';

export interface NaviConversationContext {
  destinationSlug?: string;
  destinationName?: string;
  guests?: number;
  children?: number;
  budgetVnd?: number;
  timeOfDay?: NaviParsedIntentV25['timeOfDay'];
  relativeDateLabel?: string;
  serviceKinds: NaviServiceKind[];
}

export function mergeNaviContext(
  prior: NaviConversationContext | undefined,
  next: NaviParsedIntentV25
): NaviConversationContext {
  const mergedServices =
    next.serviceKinds.length > 0
      ? next.serviceKinds
      : prior?.serviceKinds ?? [];
  return {
    destinationSlug: next.destinationSlug ?? prior?.destinationSlug,
    destinationName: next.destinationName ?? prior?.destinationName,
    guests: next.guests ?? prior?.guests,
    children: next.children ?? prior?.children,
    budgetVnd: next.budgetVnd ?? prior?.budgetVnd,
    timeOfDay: next.timeOfDay ?? prior?.timeOfDay,
    relativeDateLabel: next.relativeDateLabel ?? prior?.relativeDateLabel,
    serviceKinds: mergedServices,
  };
}

export interface NaviParsedIntentV25 {
  rawQuery: string;
  destinationSlug?: string;
  destinationName?: string;
  relativeDateLabel?: string;
  timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'all_day';
  durationHours?: number;
  durationDays?: number;
  guests?: number;
  children?: number;
  rooms?: number;
  budgetVnd?: number;
  priceBasis?: 'total' | 'per_night' | 'per_hour' | 'per_person';
  serviceKinds: NaviServiceKind[];
  amenities: string[];
  nearMe: boolean;
  hotelDeliveryRequested: boolean;
  needsClarification: boolean;
  clarificationOptions: string[];
}

export interface NaviRecommendationCard {
  id: string;
  entityKind: 'stay' | 'coffee' | 'restaurant' | 'spa' | 'workshop' | 'vehicle' | 'tour' | 'ticket' | 'combo';
  title: string;
  location: string;
  image: string;
  rating: number;
  priceVnd: number;
  priceUnitLabel: string;
  availabilityLabel: string;
  reason: string;
  detailPath: string;
  bookingPath: string;
  destinationSlug: string;
}

export interface NaviConciergeReply {
  id: string;
  role: 'assistant';
  engineLabel: 'local_rule_based';
  content: string;
  intent: NaviParsedIntentV25;
  recommendations: NaviRecommendationCard[];
  suggestedTripTitle?: string;
  createdAt: string;
}

export interface NaviExternalAIAdapter {
  id: string;
  configured: boolean;
  ask: (prompt: string) => Promise<NaviConciergeReply | null>;
}

/** Optional placeholder adapter — remains disabled in PUBLIC_DEMO */
export const EXTERNAL_NAVI_ADAPTER: NaviExternalAIAdapter = {
  id: 'future-server-ai-proxy',
  configured: false,
  async ask() {
    return null;
  },
};

export function parseNaviIntentV25(rawQuery: string, locale: Locale = 'vi'): NaviParsedIntentV25 {
  const n = normalizeVi(rawQuery);
  const destinationSlug = resolveCityAlias(n);
  const dest = destinationSlug ? DESTINATIONS.find((d) => d.slug === destinationSlug) : undefined;

  let relativeDateLabel: string | undefined;
  if (n.includes('cuoi tuan')) relativeDateLabel = 'Cuối tuần này';
  else if (n.includes('chu nhat')) relativeDateLabel = 'Chủ nhật';
  else if (n.includes('chieu nay')) relativeDateLabel = 'Chiều nay';
  else if (n.includes('hom nay') || n.includes('ngay bay gio')) relativeDateLabel = 'Hôm nay';
  else if (n.includes('ngay mai')) relativeDateLabel = 'Ngày mai';

  let timeOfDay: NaviParsedIntentV25['timeOfDay'];
  if (n.includes('sang')) timeOfDay = 'morning';
  else if (n.includes('chieu') || n.includes('nghi trua')) timeOfDay = 'afternoon';
  else if (n.includes('toi')) timeOfDay = 'evening';

  let durationHours: number | undefined;
  const hMatch = n.match(/(\d+)\s*(tieng|gio|h)/);
  if (hMatch) durationHours = Math.max(1, Math.min(24, Number(hMatch[1])));

  let durationDays: number | undefined;
  const dMatch = n.match(/(\d+)\s*(ngay|dem)/);
  if (dMatch) durationDays = Math.max(1, Math.min(14, Number(dMatch[1])));

  let guests: number | undefined;
  const gMatch = n.match(/(\d+)\s*(nguoi|khach|pax)/);
  if (gMatch) guests = Math.max(1, Math.min(50, Number(gMatch[1])));
  else if (n.includes('hai nguoi') || n.includes('cap doi')) guests = 2;

  let children: number | undefined;
  const cMatch = n.match(/(\d+)\s*(tre em|be)/);
  if (cMatch) children = Math.max(0, Math.min(20, Number(cMatch[1])));
  else if (n.includes('gia dinh') && !children) children = 1;

  let rooms: number | undefined;
  const rMatch = n.match(/(\d+)\s*(phong)/);
  if (rMatch) rooms = Math.max(1, Math.min(10, Number(rMatch[1])));

  let budgetVnd: number | undefined;
  let priceBasis: NaviParsedIntentV25['priceBasis'];
  const trMatch = n.match(/(\d+(?:\.\d+)?)\s*(trieu|tr)/);
  const kMatch = n.match(/(\d+)\s*(k|nghin|ngan)/);
  if (trMatch) {
    budgetVnd = Math.round(Number(trMatch[1]) * 1_000_000);
    priceBasis = durationDays && durationDays > 1 ? 'total' : 'per_night';
  } else if (kMatch) {
    budgetVnd = Math.round(Number(kMatch[1]) * 1_000);
    priceBasis = durationHours ? 'per_hour' : 'per_person';
  }

  const serviceKinds: NaviServiceKind[] = [];
  if (n.includes('tieng') || n.includes('theo gio') || n.includes('nghi trua')) serviceKinds.push('hourly');
  if (
    n.includes('khach san') ||
    n.includes('phong') ||
    n.includes('homestay') ||
    n.includes('villa') ||
    n.includes('resort') ||
    n.includes('gia dinh')
  ) {
    serviceKinds.push('stay');
  }
  if (n.includes('ca phe') || n.includes('cafe') || n.includes('coffee')) serviceKinds.push('coffee');
  if (n.includes('nha hang') || n.includes('dat ban') || n.includes('hai san') || n.includes('an uong')) {
    serviceKinds.push('restaurant');
  }
  if (n.includes('spa') || n.includes('massage') || n.includes('wellness')) serviceKinds.push('spa');
  if (n.includes('workshop') || n.includes('lam gom')) serviceKinds.push('workshop');
  if (n.includes('xe may') || n.includes('thue xe') || n.includes('o to') || n.includes('xe dien')) {
    serviceKinds.push('vehicle');
  }
  if (n.includes('dua don') || n.includes('san bay')) serviceKinds.push('transfer');
  if (n.includes('tour')) serviceKinds.push('tour');
  if (/(?:^|\s)ve(?:\s|$)/.test(n)) serviceKinds.push('ticket');
  if (n.includes('combo')) serviceKinds.push('combo');
  if (n.includes('mua sam') || n.includes('dac san') || n.includes('qua tang') || n.includes('shopping')) {
    serviceKinds.push('shopping');
  }
  if (n.includes('lich trinh') || n.includes('1 ngay') || n.includes('ke hoach') || n.includes('today')) {
    serviceKinds.push('daily_plan');
  }
  if (n.includes('dat cho cua toi') || n.includes('don hang') || n.includes('huy don') || n.includes('doi gio')) {
    serviceKinds.push('booking_management');
  }

  const nearMe = n.includes('gan toi') || n.includes('quanh day') || n.includes('near me');
  if (nearMe && serviceKinds.length === 0) serviceKinds.push('nearby');
  if (n.includes('co gi vui') && serviceKinds.length === 0) serviceKinds.push('nearby');

  const amenities: string[] = [];
  if (n.includes('bon tam')) amenities.push('Bồn tắm');
  if (n.includes('yen tinh')) amenities.push('Yên tĩnh');
  if (n.includes('o cam') || n.includes('wifi')) amenities.push('Có ổ cắm / làm việc');
  if (n.includes('hai san')) amenities.push('Hải sản');
  if (n.includes('xe may')) amenities.push('Thuê xe máy');
  if (n.includes('san vuon')) amenities.push('Sân vườn');
  if (n.includes('view nui')) amenities.push('View núi');
  if (n.includes('ho boi')) amenities.push('Hồ bơi');

  const hotelDeliveryRequested = n.includes('giao tan khach san') || n.includes('giao tan noi');

  const clarificationOptions: string[] = [];
  if (!destinationSlug && !nearMe) {
    clarificationOptions.push('Đà Lạt cuối tuần 2 người', 'Phú Quốc 4 ngày', 'TP.HCM nghỉ theo giờ');
  }
  if (serviceKinds.length === 0) {
    clarificationOptions.push('Tìm lưu trú', 'Tìm quán cà phê', 'Thuê xe máy', 'Lên lịch trình');
  }

  return {
    rawQuery,
    destinationSlug,
    destinationName: dest?.name[locale],
    relativeDateLabel,
    timeOfDay,
    durationHours,
    durationDays,
    guests,
    children,
    rooms,
    budgetVnd,
    priceBasis,
    serviceKinds,
    amenities,
    nearMe,
    hotelDeliveryRequested,
    needsClarification: clarificationOptions.length > 0 && rawQuery.trim().length < 22,
    clarificationOptions,
  };
}

export function generateNaviConciergeReply(
  rawQuery: string,
  locale: Locale = 'vi',
  _currency: CurrencyCode = 'VND',
  priorContext?: NaviConversationContext
): NaviConciergeReply {
  const parsed = parseNaviIntentV25(rawQuery, locale);
  const merged = mergeNaviContext(priorContext, parsed);
  const intent: NaviParsedIntentV25 = {
    ...parsed,
    destinationSlug: merged.destinationSlug,
    destinationName: merged.destinationName,
    guests: merged.guests,
    children: merged.children,
    budgetVnd: merged.budgetVnd,
    timeOfDay: merged.timeOfDay,
    relativeDateLabel: merged.relativeDateLabel,
    serviceKinds: merged.serviceKinds,
  };
  const destSlug = intent.destinationSlug;
  const recommendations: NaviRecommendationCard[] = [];

  const wantStay = intent.serviceKinds.includes('stay') || intent.serviceKinds.includes('hourly') || intent.serviceKinds.length === 0;
  if (wantStay) {
    const matchedProps = PROPERTIES.filter((p) => {
      if (destSlug && p.destinationSlug !== destSlug) return false;
      if (intent.guests && p.guestCapacity < intent.guests) return false;
      return true;
    })
      .map((p) => {
        const price = getDiscountedNightlyPrice(p.basePriceVnd, p.discountPercent);
        const withinBudget = !intent.budgetVnd || price <= intent.budgetVnd;
        return { p, price, withinBudget };
      })
      .sort((a, b) => Number(b.withinBudget) - Number(a.withinBudget) || b.p.rating - a.p.rating)
      .slice(0, intent.serviceKinds.length > 1 ? 2 : 3);

    for (const { p, price, withinBudget } of matchedProps) {
      recommendations.push({
        id: `stay:${p.id}`,
        entityKind: 'stay',
        title: p.name[locale],
        location: p.addressDescription[locale],
        image: p.images[0],
        rating: p.rating,
        priceVnd: price,
        priceUnitLabel: intent.serviceKinds.includes('hourly') ? '/đêm tham khảo' : '/đêm',
        availabilityLabel: 'Còn phòng mẫu',
        reason: withinBudget
          ? intent.amenities.length > 0
            ? `Khớp khu vực · kiểm tra tiện ích ${intent.amenities[0]}`
            : 'Phù hợp ngân sách & sức chứa'
          : 'Lựa chọn đánh giá cao gần ngân sách của bạn',
        detailPath: `/stays/${p.slug}`,
        bookingPath: `/stays/${p.slug}`,
        destinationSlug: p.destinationSlug,
      });
    }
  }

  if (intent.serviceKinds.includes('coffee')) {
    const cafes = DEMO_VENUES.filter((v) => v.kind === 'coffee' && (!destSlug || v.destinationSlug === destSlug)).slice(0, 2);
    for (const v of cafes) {
      recommendations.push({
        id: `coffee:${v.id}`,
        entityKind: 'coffee',
        title: v.title[locale],
        location: v.address[locale],
        image: v.images[0],
        rating: v.rating,
        priceVnd: v.options[0]?.priceVnd ?? 39000,
        priceUnitLabel: '/món tham khảo',
        availabilityLabel: `Mở cửa ${v.openingHours}`,
        reason: intent.amenities.includes('Có ổ cắm / làm việc')
          ? 'Không gian phù hợp ngồi cà phê & làm việc'
          : 'Quán cà phê nổi bật trong danh mục NTrip',
        detailPath: `/coffee/${v.slug}/menu`,
        bookingPath: `/coffee/${v.slug}/menu`,
        destinationSlug: v.destinationSlug,
      });
    }
  }

  if (intent.serviceKinds.includes('restaurant')) {
    const rests = DEMO_VENUES.filter((v) => v.kind === 'restaurant' && (!destSlug || v.destinationSlug === destSlug)).slice(0, 2);
    for (const v of rests) {
      recommendations.push({
        id: `restaurant:${v.id}`,
        entityKind: 'restaurant',
        title: v.title[locale],
        location: v.address[locale],
        image: v.images[0],
        rating: v.rating,
        priceVnd: v.options[0]?.priceVnd ?? 150000,
        priceUnitLabel: '/suất tham khảo',
        availabilityLabel: `Mở cửa ${v.openingHours}`,
        reason: intent.guests ? `Nhận kiểm tra bàn trống cho ${intent.guests} khách` : 'Nhà hàng được yêu thích trên NTrip',
        detailPath: `/restaurants/${v.slug}/menu`,
        bookingPath: `/restaurants/${v.slug}/menu`,
        destinationSlug: v.destinationSlug,
      });
    }
  }

  if (intent.serviceKinds.includes('spa')) {
    const spas = DEMO_VENUES.filter((v) => v.kind === 'wellness' && (!destSlug || v.destinationSlug === destSlug)).slice(0, 2);
    for (const v of spas) {
      recommendations.push({
        id: `spa:${v.id}`,
        entityKind: 'spa',
        title: v.title[locale],
        location: v.address[locale],
        image: v.images[0],
        rating: v.rating,
        priceVnd: v.options[0]?.priceVnd ?? 320000,
        priceUnitLabel: '/liệu trình',
        availabilityLabel: `Mở cửa ${v.openingHours}`,
        reason: 'Hỗ trợ chọn kỹ thuật viên & khung giờ trống',
        detailPath: `/wellness/${v.slug}/treatments`,
        bookingPath: `/wellness/${v.slug}/treatments`,
        destinationSlug: v.destinationSlug,
      });
    }
  }

  if (intent.serviceKinds.includes('workshop')) {
    const ws = DEMO_WORKSHOPS.filter((w) => !destSlug || w.destinationSlug === destSlug).slice(0, 2);
    for (const w of ws) {
      recommendations.push({
        id: `workshop:${w.id}`,
        entityKind: 'workshop',
        title: w.title[locale],
        location: w.meetingPoint[locale],
        image: w.images[0],
        rating: w.rating,
        priceVnd: w.pricePerPersonVnd,
        priceUnitLabel: '/người',
        availabilityLabel: `Tối đa ${w.maxParticipants} chỗ/buổi`,
        reason: 'Workshop thủ công có kiểm tra sĩ số & danh sách chờ',
        detailPath: `/workshops/${w.slug}`,
        bookingPath: `/workshops/${w.slug}`,
        destinationSlug: w.destinationSlug,
      });
    }
  }

  if (intent.serviceKinds.includes('vehicle')) {
    const vehs = DEMO_VEHICLES.filter((v) => !destSlug || v.destinationSlug === destSlug).slice(0, 2);
    for (const v of vehs) {
      recommendations.push({
        id: `vehicle:${v.id}`,
        entityKind: 'vehicle',
        title: v.name,
        location: v.pickupLocations[0]?.[locale] ?? v.destinationSlug,
        image: v.images[0],
        rating: v.rating,
        priceVnd: v.dailyRateVnd,
        priceUnitLabel: '/ngày',
        availabilityLabel: `${v.fleetCount} xe trong đội xe mẫu`,
        reason: intent.hotelDeliveryRequested ? 'Hỗ trợ chọn giao xe tận khách sạn' : 'Sẵn sàng kiểm tra lịch thuê xe',
        detailPath: `/rentals/${v.slug}`,
        bookingPath: `/rentals/${v.slug}/availability`,
        destinationSlug: v.destinationSlug,
      });
    }
  }

  if (intent.serviceKinds.includes('tour')) {
    const tours = DEMO_TOURS.filter((tr) => !destSlug || tr.destinationSlug === destSlug).slice(0, 2);
    for (const tr of tours) {
      recommendations.push({
        id: `tour:${tr.id}`,
        entityKind: 'tour',
        title: tr.title[locale],
        location: tr.meetingPoint[locale],
        image: tr.images[0],
        rating: tr.rating,
        priceVnd: tr.adultPriceVnd,
        priceUnitLabel: '/người lớn',
        availabilityLabel: 'Có lịch khởi hành mẫu',
        reason: 'Tour bản địa có lịch trình rõ ràng',
        detailPath: `/tours/${tr.slug}`,
        bookingPath: `/tours/${tr.slug}`,
        destinationSlug: tr.destinationSlug,
      });
    }
  }

  if (intent.serviceKinds.includes('ticket')) {
    const tks = DEMO_TICKETS.filter((tk) => !destSlug || tk.destinationSlug === destSlug).slice(0, 2);
    for (const tk of tks) {
      recommendations.push({
        id: `ticket:${tk.id}`,
        entityKind: 'ticket',
        title: tk.title[locale],
        location: tk.address[locale],
        image: tk.images[0],
        rating: tk.rating,
        priceVnd: tk.options[0]?.priceVnd ?? 0,
        priceUnitLabel: '/vé',
        availabilityLabel: 'Kiểm tra theo khung giờ',
        reason: 'Vé tham quan có mã xác nhận mẫu',
        detailPath: `/tickets/${tk.slug}`,
        bookingPath: `/tickets/${tk.slug}`,
        destinationSlug: tk.destinationSlug,
      });
    }
  }

  if (intent.serviceKinds.includes('combo') || (intent.serviceKinds.includes('nearby') && recommendations.length < 3)) {
    const pkgs = DEMO_PACKAGES.filter((pk) => !destSlug || pk.destinationSlug === destSlug).slice(0, 2);
    for (const pk of pkgs) {
      recommendations.push({
        id: `combo:${pk.id}`,
        entityKind: 'combo',
        title: pk.title[locale],
        location: pk.destinationSlug,
        image: pk.images[0],
        rating: pk.rating,
        priceVnd: pk.packagePricePerPersonVnd,
        priceUnitLabel: '/combo',
        availabilityLabel: 'Gói tiết kiệm mẫu',
        reason: 'Kết hợp nhiều dịch vụ để tối ưu chi phí',
        detailPath: `/packages/${pk.slug}`,
        bookingPath: `/packages/${pk.slug}`,
        destinationSlug: pk.destinationSlug,
      });
    }
  }

  const destLabel = intent.destinationName ?? 'các điểm đến nổi bật';
  const summaryParts = [
    `Navi (trợ lý gợi ý cục bộ trên phiên bản trải nghiệm) đã lọc ${recommendations.length} lựa chọn có thật trong dữ liệu mẫu tại ${destLabel}`,
    intent.guests ? `cho ${intent.guests} khách` : '',
    intent.durationHours ? `trong ${intent.durationHours} giờ` : '',
    intent.durationDays ? `cho ${intent.durationDays} ngày` : '',
    intent.hotelDeliveryRequested ? 'có hỗ trợ giao tận khách sạn' : '',
  ].filter(Boolean);

  return {
    id: `navi25-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    role: 'assistant',
    engineLabel: 'local_rule_based',
    content: `${summaryParts.join(' ')}. Chọn thẻ bên dưới để xem chi tiết, so sánh hoặc tự thêm vào chuyến đi — Navi không bao giờ tự động đặt chỗ hay thanh toán.`,
    intent,
    recommendations: recommendations.slice(0, 6),
    suggestedTripTitle: intent.destinationName
      ? `${intent.destinationName} ${intent.durationDays ? `${intent.durationDays} ngày` : 'cuối tuần'} (Navi)`
      : 'Lịch trình gợi ý bởi Navi',
    createdAt: new Date().toISOString(),
  };
}
