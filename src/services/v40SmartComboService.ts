/**
 * NTrip V4.0.0 Smart Combo & Day Planner Engine
 * Builds feasible combinations strictly from real UnifiedCatalogService records.
 * Explicitly labels estimated travel time and never fabricates savings.
 */

import { MEDIA_ASSETS } from '@/config/media';
import type { SmartComboTemplateV40, UnifiedCatalogService } from '@/types/v40';

export const SMART_COMBO_TEMPLATES_V40: SmartComboTemplateV40[] = [
  {
    id: 'combo-coffee-pottery',
    title: { vi: 'Cà phê sáng & Workshop làm gốm', en: 'Morning Coffee & Pottery Workshop', zh: '晨间咖啡与陶艺工坊', ja: '朝カフェ＆陶芸ワークショップ' },
    subtitle: { vi: 'Phù hợp ngày mưa hoặc cặp đôi cuối tuần.', en: 'Ideal for rainy mornings or creative couples.', zh: '适合雨天或周末情侣体验。', ja: '雨の朝やカップルにおすすめ。' },
    tags: ['coffee', 'workshop', 'rainy_day', 'romantic'],
    preferredCategories: ['cafe', 'workshop'],
    serviceIds: ['svc-cafe-table', 'svc-cafe-drinks', 'svc-wk-pottery'],
    defaultStartTime: '09:00',
    comboDiscountPercent: 5,
    image: MEDIA_ASSETS.sapaTerrace,
  },
  {
    id: 'combo-romantic-dinner',
    title: { vi: 'Bữa tối riêng tư & Trang trí kỷ niệm', en: 'Romantic Dinner & Celebration Decor', zh: '浪漫晚餐与纪念日布置', ja: 'ロマンティックディナー＆装飾' },
    subtitle: { vi: 'Bao gồm phòng VIP, set menu và trang trí bàn.', en: 'Includes VIP dining room, set menu, and celebration decor.', zh: '包含VIP包间、套餐与桌面布置。', ja: 'VIP個室・セット・テーブル装飾込み。' },
    tags: ['romantic', 'dinner', 'event', 'premium'],
    preferredCategories: ['restaurant', 'event'],
    serviceIds: ['svc-res-vip', 'svc-res-setmenu', 'svc-res-decor'],
    defaultStartTime: '18:00',
    comboDiscountPercent: 5,
    image: MEDIA_ASSETS.phuquocVilla,
  },
  {
    id: 'combo-spa-tea',
    title: { vi: 'Spa thư giãn & Trà chiều', en: 'Spa Retreat & Afternoon Tea', zh: '水疗放松与下午茶', ja: 'スパ＆アフタヌーンティー' },
    subtitle: { vi: 'Liệu trình da mặt, gội đầu dưỡng sinh và bánh ngọt.', en: 'Herbal facial, hair wash, and afternoon pastries.', zh: '草本面部护理、洗头与甜点下午茶。', ja: 'フェイシャル・ヘッドスパ・スイーツ。' },
    tags: ['spa', 'wellness', 'relaxation', 'rainy_day'],
    preferredCategories: ['spa', 'salon', 'cafe'],
    serviceIds: ['svc-spa-facial', 'svc-spa-hair', 'svc-cafe-cake'],
    defaultStartTime: '14:00',
    comboDiscountPercent: 5,
    image: MEDIA_ASSETS.hoianLantern,
  },
  {
    id: 'combo-hotel-mobility',
    title: { vi: 'Lưu trú + Đón sân bay + Thuê xe 24h', en: 'Stay + Airport Pickup + 24h Motorbike', zh: '住宿 + 接机 + 24小时摩托租赁', ja: '宿泊＋空港送迎＋24時間バイク' },
    subtitle: { vi: 'Phòng chiếm dụng trọn đêm, xe đủ 24 giờ.', en: 'Full-night room occupancy and complete 24-hour motorbike rental.', zh: '完整夜间房态与24小时车辆占用。', ja: '正規1泊確保と24時間車両レンタル。' },
    tags: ['stay', 'mobility', 'weekend', 'family'],
    preferredCategories: ['accommodation', 'mobility'],
    serviceIds: ['svc-stay-prop-1', 'svc-trf-airport', 'svc-veh-vision'],
    defaultStartTime: '14:00',
    comboDiscountPercent: 0,
    image: MEDIA_ASSETS.heroCoast,
  },
];

export function resolveSmartCombo(
  template: SmartComboTemplateV40,
  catalog: UnifiedCatalogService[]
): {
  items: UnifiedCatalogService[];
  rawSumVnd: number;
  estimatedDiscountVnd: number;
  finalTotalVnd: number;
  estimatedTravelBufferMinutes: number;
  isEstimatedTravelTime: true;
  allAvailableInCatalog: boolean;
} {
  const byId = new Map(catalog.map((c) => [c.serviceId, c]));
  const items: UnifiedCatalogService[] = [];
  for (const id of template.serviceIds) {
    const found = byId.get(id);
    if (found && found.publicationStatus === 'PUBLISHED') {
      items.push(found);
    } else if (id === 'svc-stay-prop-1') {
      const stay = catalog.find((c) => c.category === 'accommodation' && c.priceUnit === 'per_night' && c.publicationStatus === 'PUBLISHED');
      if (stay) items.push(stay);
    }
  }
  const rawSumVnd = items.reduce((s, it) => s + Math.max(0, Math.round(it.priceVnd)), 0);
  const allFound = items.length === template.serviceIds.length;
  const estimatedDiscountVnd =
    allFound && template.comboDiscountPercent > 0
      ? Math.round((rawSumVnd * template.comboDiscountPercent) / 100)
      : 0;
  const uniqueVenues = new Set(items.map((it) => it.venueId)).size;
  return {
    items,
    rawSumVnd,
    estimatedDiscountVnd,
    finalTotalVnd: Math.max(0, rawSumVnd - estimatedDiscountVnd),
    estimatedTravelBufferMinutes: Math.max(0, uniqueVenues - 1) * 15,
    isEstimatedTravelTime: true,
    allAvailableInCatalog: allFound,
  };
}
