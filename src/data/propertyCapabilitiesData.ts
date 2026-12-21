import { STAY_ADDONS } from '@/data/stayMasterData';
import type { Property } from '@/types';
import type { PropertyCapabilityId, PropertyServiceCapability } from '@/types/smartStay';

const CAPABILITY_DEFS: Array<{
  category: PropertyCapabilityId;
  vi: string;
  en: string;
  zh: string;
  ja: string;
  pricingModel: PropertyServiceCapability['pricingModel'];
  priceVnd: number;
  owned: boolean;
  guestOnly: boolean;
  activeNow: boolean;
  linkedAddOnIdx?: number;
}> = [
  { category: 'BREAKFAST', vi: 'Bữa sáng tại phòng', en: 'In-room breakfast', zh: '客房早餐', ja: 'ルームサービス朝食', pricingModel: 'PER_PERSON', priceVnd: 140000, owned: true, guestOnly: true, activeNow: true, linkedAddOnIdx: 0 },
  { category: 'CAFE', vi: 'Cà phê đặc sản & Lounge', en: 'Specialty coffee & lounge', zh: '精品咖啡吧', ja: 'スペシャルティカフェ', pricingModel: 'PER_ITEM', priceVnd: 95000, owned: true, guestOnly: false, activeNow: true, linkedAddOnIdx: 1 },
  { category: 'LAUNDRY', vi: 'Giặt ủi nhanh trong ngày', en: 'Same-day laundry', zh: '当日快洗', ja: '当日ランドリー', pricingModel: 'PER_KG', priceVnd: 120000, owned: true, guestOnly: true, activeNow: true, linkedAddOnIdx: 5 },
  { category: 'MOTORBIKE_RENTAL', vi: 'Thuê xe máy giao tận nơi', en: 'Motorbike rental (delivery)', zh: '摩托车租赁（送车）', ja: 'バイクレンタル（配車付）', pricingModel: 'PER_DAY', priceVnd: 150000, owned: false, guestOnly: false, activeNow: true, linkedAddOnIdx: 9 },
  { category: 'AIRPORT_TRANSFER', vi: 'Đưa đón sân bay xe riêng', en: 'Private airport transfer', zh: '私人机场接送', ja: 'プライベート空港送迎', pricingModel: 'PER_TRIP', priceVnd: 320000, owned: false, guestOnly: false, activeNow: true, linkedAddOnIdx: 10 },
  { category: 'RESTAURANT', vi: 'Nhà hàng / BBQ sân vườn', en: 'Restaurant & garden BBQ', zh: '餐厅 / 庭院烧烤', ja: 'レストラン・BBQ', pricingModel: 'PER_SESSION', priceVnd: 590000, owned: true, guestOnly: false, activeNow: true, linkedAddOnIdx: 11 },
  { category: 'SPA', vi: 'Spa & Massage tinh dầu', en: 'Spa & aromatherapy massage', zh: '水疗精油按摩', ja: 'スパ・アロママッサージ', pricingModel: 'PER_SESSION', priceVnd: 420000, owned: false, guestOnly: false, activeNow: true, linkedAddOnIdx: 13 },
  { category: 'WORKSHOP', vi: 'Workshop pha chế địa phương', en: 'Local coffee workshop', zh: '本地咖啡体验课', ja: 'ローカルコーヒー体験', pricingModel: 'PER_PERSON', priceVnd: 280000, owned: false, guestOnly: false, activeNow: true, linkedAddOnIdx: 14 },
  { category: 'CAR_RENTAL', vi: 'Thuê ô tô tự lái (Phase 04D)', en: 'Self-drive car rental (Phase 04D)', zh: '自驾租车（04D阶段）', ja: 'レンタカー（04D予定）', pricingModel: 'PER_DAY', priceVnd: 950000, owned: false, guestOnly: false, activeNow: false },
  { category: 'LUGGAGE_STORAGE', vi: 'Gửi hành lý thông minh', en: 'Smart luggage storage', zh: '智能行李寄存', ja: 'スマート荷物預かり', pricingModel: 'PER_ITEM', priceVnd: 0, owned: true, guestOnly: true, activeNow: false },
  { category: 'COWORKING', vi: 'Không gian làm việc chung', en: 'Coworking desk pass', zh: '共享办公工位', ja: 'コワーキングスペース', pricingModel: 'PER_HOUR', priceVnd: 60000, owned: true, guestOnly: false, activeNow: false },
  { category: 'EVENT_SPACE', vi: 'Không gian sự kiện & tiệc nhỏ', en: 'Private event space', zh: '小型活动场地', ja: 'イベントスペース', pricingModel: 'CUSTOM_QUOTE', priceVnd: 0, owned: true, guestOnly: false, activeNow: false },
];

export function buildPropertyServiceCapabilities(property: Property): PropertyServiceCapability[] {
  const seedOffset = property.id.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
  const subsetCount = property.category === 'resort' || property.category === 'villa' ? 8 : 6;
  const chosen = CAPABILITY_DEFS.filter((_, idx) => (idx + seedOffset) % 2 === 0 || idx < 4).slice(0, subsetCount);

  return chosen.map((def, idx) => {
    const linked = def.linkedAddOnIdx !== undefined ? STAY_ADDONS[def.linkedAddOnIdx] : undefined;
    return {
      serviceId: `svc-${property.id}-${def.category.toLowerCase()}`,
      propertyId: property.id,
      supplierId: def.owned ? `owner-${property.id}` : `partner-demo-${((seedOffset + idx) % 8) + 1}`,
      category: def.category,
      name: { vi: def.vi, en: def.en, zh: def.zh, ja: def.ja },
      description: {
        vi: def.activeNow
          ? 'Dịch vụ Demo sẵn sàng đặt kèm hoặc yêu cầu sau khi giữ phòng.'
          : 'Khả năng mở rộng kiến trúc cho Phase 04D/04E — chưa mở đặt tự động.',
        en: def.activeNow
          ? 'Demo service ready to attach to your stay or request separately.'
          : 'Architecture slot prepared for Phase 04D/04E — not yet bookable.',
        zh: def.activeNow ? '演示服务，可随订单勾选或预订后追加。' : '为04D/04E阶段预留的架构能力，暂未开放预订。',
        ja: def.activeNow ? '予約時または滞在中に追加可能なデモサービスです。' : 'Phase 04D/04E 向けの拡張枠（現在受付停止中）。',
      },
      gallery: [property.images[0]],
      pricingModel: def.pricingModel,
      unitPriceVnd: def.priceVnd,
      operatingHours: def.category === 'CAFE' || def.category === 'RESTAURANT' ? '07:00–22:00' : '08:00–20:00',
      bookingRequirements: {
        vi: def.owned ? 'Xác nhận bởi nơi lưu trú (Demo)' : 'Thực hiện bởi đối tác liên kết (Demo)',
        en: def.owned ? 'Fulfilled by property (Demo)' : 'Fulfilled by affiliated partner (Demo)',
        zh: def.owned ? '由住宿方提供（演示）' : '由合作方履约（演示）',
        ja: def.owned ? '施設直営サービス（デモ）' : '提携パートナー提供（デモ）',
      },
      available: def.activeNow,
      cancellationPolicy: def.category === 'RESTAURANT' ? 'non_refundable' : 'free_24h',
      paymentPolicy: def.owned ? 'pay_at_property' : 'pay_now',
      fulfillmentMode: def.owned ? 'property_owned' : 'affiliated_partner',
      guestEligibility: def.guestOnly ? 'staying_guests_only' : 'all_customers',
      requiresSupplierConfirmation: !def.owned,
      publicationStatus: def.activeNow ? 'active' : 'coming_soon',
      linkedAddOnId: linked?.id,
    };
  });
}
