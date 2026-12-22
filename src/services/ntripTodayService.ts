/**
 * NTrip Today — Everyday Local Discovery & Smart 1-Day Plan Engine (Module 04F — V3.0)
 * Uses current local time and opening hours honestly — zero fabricated scarcity or countdowns.
 */

import { DEMO_VENUES, DEMO_LOCAL_PRODUCTS } from '@/data/diningWellnessData';
import { DEMO_WORKSHOPS } from '@/data/localV2Data';
import type { Locale } from '@/types';
import type { DayPlanActivityV3, TodayCollectionConfig } from '@/types/v3';

export const TODAY_COLLECTIONS: TodayCollectionConfig[] = [
  { id: 'col-coffee-hopping', slug: 'coffee-hopping', title: { vi: 'Coffee Hopping', en: 'Coffee Hopping', zh: '咖啡打卡', ja: 'カフェ巡り' }, description: { vi: 'Quán cà phê đặc sản & góc ngồi chill.', en: 'Specialty roasters & cozy corners.', zh: '精品烘焙与舒适角落。', ja: 'スペシャルティカフェ巡り。' }, timeWindow: 'morning', tags: ['coffee'], categories: ['coffee'] },
  { id: 'col-romantic-date', slug: 'romantic-date', title: { vi: 'Hẹn hò lãng mạn', en: 'Romantic Date', zh: '浪漫约会', ja: 'ロマンチックデート' }, description: { vi: 'Bữa tối riêng tư, spa đôi & cà phê hoàng hôn.', en: 'Intimate dinners, spas & sunset cafes.', zh: '私密晚餐、双人Spa与日落咖啡。', ja: 'ディナー・スパ・カフェ。' }, timeWindow: 'evening', tags: ['couple'], categories: ['restaurant', 'spa', 'coffee'] },
  { id: 'col-family-day', slug: 'family-day', title: { vi: 'Ngày gia đình', en: 'Family Day', zh: '家庭日', ja: 'ファミリーデー' }, description: { vi: 'Hoạt động an toàn, dễ đi cho cả nhà.', en: 'Relaxed activities for all ages.', zh: '适合全家的轻松活动。', ja: '家族みんなで楽しめる体験。' }, timeWindow: 'weekend', tags: ['family'], categories: ['restaurant', 'workshop', 'ticket'] },
  { id: 'col-wellness-day', slug: 'wellness-day', title: { vi: 'Wellness Day', en: 'Wellness Day', zh: '疗愈日', ja: 'ウェルネスデー' }, description: { vi: 'Spa, massage thảo dược và tái tạo năng lượng.', en: 'Herbal massage & calm recovery.', zh: '草本按摩与身心放松。', ja: 'スパとリラクゼーション。' }, timeWindow: 'afternoon', tags: ['spa'], categories: ['spa'] },
  { id: 'col-food-discovery', slug: 'food-discovery', title: { vi: 'Khám phá ẩm thực', en: 'Food Discovery', zh: '美食探索', ja: 'グルメ発見' }, description: { vi: 'Món ngon địa phương từ sáng đến tối.', en: 'Local flavors all day long.', zh: '全天候本地美味。', ja: '地元の名物グルメ。' }, timeWindow: 'midday', tags: ['food'], categories: ['restaurant', 'coffee'] },
  { id: 'col-workation', slug: 'workation', title: { vi: 'Workation', en: 'Workation', zh: '旅居办公', ja: 'ワーケーション' }, description: { vi: 'Cà phê có ổ cắm, yên tĩnh & lưu trú ngắn ngày.', en: 'Quiet cafes & flexible stays.', zh: '安静咖啡与灵活住宿。', ja: '仕事しやすいカフェと滞在。' }, timeWindow: 'morning', tags: ['work'], categories: ['coffee', 'stay'] },
  { id: 'col-weekend-escape', slug: 'weekend-escape', title: { vi: 'Đổi gió cuối tuần', en: 'Weekend Escape', zh: '周末逃离', ja: '週末エスケープ' }, description: { vi: 'Lịch trình ngắn gọn cho 48 giờ thư giãn.', en: 'Short curated 48h resets.', zh: '48小时放松短途游。', ja: '48時間のリフレッシュ旅。' }, timeWindow: 'weekend', tags: ['weekend'], categories: ['stay', 'tour', 'mobility'] },
  { id: 'col-rainy-day', slug: 'rainy-day', title: { vi: 'Ngày mưa làm gì?', en: 'Rainy Day', zh: '雨天去哪', ja: '雨の日の過ごし方' }, description: { vi: 'Hoạt động trong nhà ấm cúng.', en: 'Cozy indoor picks.', zh: '舒适室内活动。', ja: '屋内のおすすめ体験。' }, timeWindow: 'any', tags: ['indoor'], categories: ['coffee', 'spa', 'workshop'] },
  { id: 'col-nightlife', slug: 'nightlife', title: { vi: 'Buổi tối sôi động', en: 'Nightlife', zh: '夜生活', ja: 'ナイトライフ' }, description: { vi: 'Ăn tối muộn & khám phá thành phố về đêm.', en: 'Evening dining & city lights.', zh: '夜间美食与城市灯光。', ja: '夜の街とダイニング。' }, timeWindow: 'evening', tags: ['evening'], categories: ['restaurant'] },
  { id: 'col-budget', slug: 'budget-friendly', title: { vi: 'Tiết kiệm', en: 'Budget Friendly', zh: '高性价比', ja: 'コスパ重視' }, description: { vi: 'Trải nghiệm chất lượng dưới mức giá mềm.', en: 'Great picks at gentle prices.', zh: '实惠优质体验。', ja: 'お手頃価格の定番。' }, timeWindow: 'any', tags: ['budget'], categories: ['coffee', 'workshop'] },
  { id: 'col-premium', slug: 'premium-experience', title: { vi: 'Trải nghiệm cao cấp', en: 'Premium Experience', zh: '高端体验', ja: 'プレミアム体験' }, description: { vi: 'Dịch vụ chăm sóc tinh tế & không gian riêng.', en: 'Elevated spaces & tailored care.', zh: '精致空间与定制护理。', ja: '上質な空間とサービス。' }, timeWindow: 'any', tags: ['premium'], categories: ['spa', 'restaurant', 'stay'] },
  { id: 'col-solo', slug: 'solo-adventure', title: { vi: 'Đi một mình', en: 'Solo Adventure', zh: '独自探索', ja: 'ひとり旅' }, description: { vi: 'Góc cà phê đọc sách, workshop & thuê xe.', en: 'Slow cafes, workshops & rides.', zh: '慢咖啡、工坊与骑行。', ja: 'カフェ・体験・レンタサイクル。' }, timeWindow: 'any', tags: ['solo'], categories: ['coffee', 'workshop', 'mobility'] },
  { id: 'col-friends', slug: 'friends-gathering', title: { vi: 'Họp nhóm bạn bè', en: 'Friends Gathering', zh: '好友聚会', ja: '友だちと集まる' }, description: { vi: 'Đặt bàn nhóm, hoạt động vui & chia chi phí.', en: 'Group dining & fun activities.', zh: '团体聚餐与趣味活动。', ja: 'グループ向け食事・体験。' }, timeWindow: 'weekend', tags: ['group'], categories: ['restaurant', 'workshop', 'tour'] },
  { id: 'col-culture', slug: 'local-culture', title: { vi: 'Văn hóa bản địa', en: 'Local Culture', zh: '在地文化', ja: 'ローカル文化' }, description: { vi: 'Workshop thủ công, ẩm thực & tour kể chuyện.', en: 'Crafts, heritage food & stories.', zh: '手工艺工坊与传统美食。', ja: '伝統工芸と郷土料理。' }, timeWindow: 'any', tags: ['culture'], categories: ['workshop', 'tour', 'ticket'] },
];

export function isOpenAtHour(openingHours: string, hour24: number): boolean {
  const m = openingHours.match(/(\d{1,2}):\d{2}\s*[–-]\s*(\d{1,2}):\d{2}/);
  if (!m) return true;
  const openH = Number(m[1]);
  const closeH = Number(m[2]);
  if (closeH <= openH) return hour24 >= openH || hour24 < closeH; // crosses midnight
  return hour24 >= openH && hour24 < closeH;
}

export function generateOneDayLocalPlan(input: {
  destinationSlug?: string;
  locale?: Locale;
  travelBufferMinutes?: number;
}): DayPlanActivityV3[] {
  const locale = input.locale ?? 'vi';
  const buf = Math.max(10, Math.min(45, input.travelBufferMinutes ?? 20));
  const dest = input.destinationSlug;

  const pickVenue = (kind: 'coffee' | 'restaurant' | 'wellness') =>
    DEMO_VENUES.find((v) => v.kind === kind && (!dest || v.destinationSlug === dest)) ??
    DEMO_VENUES.find((v) => v.kind === kind)!;

  const cafe = pickVenue('coffee');
  const restaurant = pickVenue('restaurant');
  const spa = pickVenue('wellness');
  const ws =
    DEMO_WORKSHOPS.find((w) => !dest || w.destinationSlug === dest) ??
    DEMO_WORKSHOPS[0];
  const shop =
    DEMO_LOCAL_PRODUCTS.find((p) => !dest || p.destinationSlug === dest) ??
    DEMO_LOCAL_PRODUCTS[0];

  const items: DayPlanActivityV3[] = [
    {
      id: 'today-1-coffee',
      startTime: '08:00',
      endTime: '09:30',
      durationMinutes: 90,
      travelBufferMinutes: buf,
      category: 'coffee',
      title: `Cà phê sáng: ${cafe.title[locale]}`,
      venueId: cafe.id,
      venueSlug: cafe.slug,
      openingHours: cafe.openingHours,
      estimatedCostVnd: cafe.options[0]?.priceVnd ?? 45000,
      routePath: `/coffee/${cafe.slug}/menu`,
      isEstimate: true,
    },
    {
      id: 'today-2-workshop',
      startTime: '10:00',
      endTime: '11:30',
      durationMinutes: ws.durationMinutes || 90,
      travelBufferMinutes: buf,
      category: 'workshop',
      title: ws.title[locale],
      venueId: ws.id,
      venueSlug: ws.slug,
      openingHours: '09:00–17:30',
      estimatedCostVnd: ws.pricePerPersonVnd,
      routePath: `/workshops/${ws.slug}`,
      isEstimate: true,
    },
    {
      id: 'today-3-lunch',
      startTime: '12:00',
      endTime: '13:30',
      durationMinutes: 90,
      travelBufferMinutes: buf,
      category: 'restaurant',
      title: `Ăn trưa tại ${restaurant.title[locale]}`,
      venueId: restaurant.id,
      venueSlug: restaurant.slug,
      openingHours: restaurant.openingHours,
      estimatedCostVnd: restaurant.options[0]?.priceVnd ?? 180000,
      routePath: `/restaurants/${restaurant.slug}/menu`,
      isEstimate: true,
    },
    {
      id: 'today-4-spa',
      startTime: '14:00',
      endTime: '15:30',
      durationMinutes: 90,
      travelBufferMinutes: buf,
      category: 'spa',
      title: `Thư giãn tại ${spa.title[locale]}`,
      venueId: spa.id,
      venueSlug: spa.slug,
      openingHours: spa.openingHours,
      estimatedCostVnd: spa.options[0]?.priceVnd ?? 320000,
      routePath: `/wellness/${spa.slug}/treatments`,
      isEstimate: true,
    },
    {
      id: 'today-5-shop',
      startTime: '17:00',
      endTime: '18:00',
      durationMinutes: 60,
      travelBufferMinutes: buf,
      category: 'shopping',
      title: `Đặc sản địa phương: ${shop.title[locale]}`,
      venueId: shop.id,
      venueSlug: shop.slug,
      openingHours: '08:00–21:00',
      estimatedCostVnd: shop.priceVnd ?? 160000,
      routePath: `/local-products/${shop.slug}`,
      isEstimate: true,
    },
    {
      id: 'today-6-dinner',
      startTime: '19:00',
      endTime: '20:45',
      durationMinutes: 105,
      travelBufferMinutes: 0,
      category: 'restaurant',
      title: `Ăn tối: ${restaurant.title[locale]}`,
      venueId: restaurant.id,
      venueSlug: restaurant.slug,
      openingHours: restaurant.openingHours,
      estimatedCostVnd: Math.round((restaurant.options[0]?.priceVnd ?? 220000) * 1.25),
      routePath: `/restaurants/${restaurant.slug}/menu`,
      isEstimate: true,
    },
  ];

  return items;
}
