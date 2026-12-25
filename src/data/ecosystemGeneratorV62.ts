/**
 * NTrip V6.2.0 Deterministic Master Data Generator
 * Generates reproducible demo ecosystem catalog matching target counts without bloating
 * static JS bundles. Every record is strictly flagged `isDemo: true`, uses verified local
 * illustrative media from `/images/*.jpg`, and anchors coordinates to real Vietnam destinations
 * with bounded jitter. ZERO fabricated verification or real-business claims.
 *
 * Target Counts:
 *   50 destinations | 300 coffee | 300 restaurants | 200 wellness | 400 stays
 *   200 tours | 150 mobility | 100 workshops | 150 tickets | 500 local products | 100 packages
 */

import { MEDIA_ASSETS } from '@/config/media';
import type { LocalizedText } from '@/types';
import type { BusinessIndustryKey } from '@/config/businessRuleRegistry';
import type {
  AvailabilityOperationalState,
  CoordinatePrecision,
  PublicationStatus,
} from '@/services/listingCompletenessEngine';

export const ECOSYSTEM_TARGET_COUNTS = {
  destinations: 50,
  coffee: 300,
  restaurants: 300,
  wellness: 200,
  stays: 400,
  tours: 200,
  mobility: 150,
  workshops: 100,
  tickets: 150,
  localProducts: 500,
  packages: 100,
} as const;

export interface EcosystemDestinationRecord {
  id: string;
  slug: string;
  name: LocalizedText;
  region: 'north' | 'central' | 'highlands' | 'south';
  lat: number;
  lng: number;
  coverImage: string;
  isDemo: true;
}

export interface EcosystemIndustryHighlight {
  label: LocalizedText;
  value: LocalizedText;
}

export interface EcosystemCatalogRecord {
  id: string;
  slug: string;
  industry: BusinessIndustryKey;
  destinationSlug: string;
  supplierId: string;
  title: LocalizedText;
  description: LocalizedText;
  address: LocalizedText;
  categoryLabel: string;
  priceVnd: number;
  pricingUnit: string;
  capacity: number;
  openingHours: string;
  lat: number;
  lng: number;
  coordinatePrecision: CoordinatePrecision;
  image: string;
  galleryImages: string[];
  amenities: string[];
  industryHighlights: EcosystemIndustryHighlight[];
  contactPhone: string;
  contactEmail: string;
  variantCount: number;
  hasResourceConfig: boolean;
  hasBookingPolicy: boolean;
  bookingPolicySummary: LocalizedText;
  fulfillmentModes: string[];
  hasLegalDisclosure: boolean;
  hasContactChannel: boolean;
  availabilityStatus: AvailabilityOperationalState;
  publicationStatus: PublicationStatus;
  isDiscoveryOnlyFlag: boolean;
  stockCount?: number;
  isDemo: true;
  mediaDisclaimer: 'illustrative_demo_media';
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE_DEST_SEEDS: Array<{ slug: string; vi: string; en: string; zh: string; ja: string; region: EcosystemDestinationRecord['region']; lat: number; lng: number }> = [
  { slug: 'ha-noi', vi: 'Hà Nội', en: 'Hanoi', zh: '河内', ja: 'ハノイ', region: 'north', lat: 21.0285, lng: 105.8542 },
  { slug: 'tp-hcm', vi: 'TP.HCM', en: 'Ho Chi Minh City', zh: '胡志明市', ja: 'ホーチミン', region: 'south', lat: 10.8231, lng: 106.6297 },
  { slug: 'da-nang', vi: 'Đà Nẵng', en: 'Da Nang', zh: '岘港', ja: 'ダナン', region: 'central', lat: 16.0544, lng: 108.2022 },
  { slug: 'da-lat', vi: 'Đà Lạt', en: 'Da Lat', zh: '大叻', ja: 'ダラット', region: 'highlands', lat: 11.9404, lng: 108.4583 },
  { slug: 'hoi-an', vi: 'Hội An', en: 'Hoi An', zh: '会安', ja: 'ホイアン', region: 'central', lat: 15.8801, lng: 108.338 },
  { slug: 'phu-quoc', vi: 'Phú Quốc', en: 'Phu Quoc', zh: '富国岛', ja: 'フーコック', region: 'south', lat: 10.2899, lng: 103.984 },
  { slug: 'nha-trang', vi: 'Nha Trang', en: 'Nha Trang', zh: '芽庄', ja: 'ニャチャン', region: 'central', lat: 12.2388, lng: 109.1967 },
  { slug: 'hue', vi: 'Huế', en: 'Hue', zh: '顺化', ja: 'フエ', region: 'central', lat: 16.4637, lng: 107.5909 },
  { slug: 'sa-pa', vi: 'Sa Pa', en: 'Sa Pa', zh: '沙坝', ja: 'サパ', region: 'north', lat: 22.3364, lng: 103.8438 },
  { slug: 'ha-long', vi: 'Hạ Long', en: 'Ha Long', zh: '下龙湾', ja: 'ハロン湾', region: 'north', lat: 20.9101, lng: 107.1839 },
  { slug: 'ninh-binh', vi: 'Ninh Bình', en: 'Ninh Binh', zh: '宁平', ja: 'ニンビン', region: 'north', lat: 20.2506, lng: 105.9745 },
  { slug: 'quy-nhon', vi: 'Quy Nhơn', en: 'Quy Nhon', zh: '归仁', ja: 'クイニョン', region: 'central', lat: 13.7829, lng: 109.2196 },
  { slug: 'mui-ne', vi: 'Mũi Né', en: 'Mui Ne', zh: '美奈', ja: 'ムイネー', region: 'central', lat: 10.9333, lng: 108.2872 },
  { slug: 'vung-tau', vi: 'Vũng Tàu', en: 'Vung Tau', zh: '头顿', ja: 'ブンタウ', region: 'south', lat: 10.346, lng: 107.0843 },
  { slug: 'can-tho', vi: 'Cần Thơ', en: 'Can Tho', zh: '芹苴', ja: 'カントー', region: 'south', lat: 10.0452, lng: 105.7469 },
  { slug: 'phu-yen', vi: 'Phú Yên', en: 'Phu Yen', zh: '富安', ja: 'フーイエン', region: 'central', lat: 13.0882, lng: 109.0929 },
  { slug: 'mang-den', vi: 'Măng Đen', en: 'Mang Den', zh: '芒登', ja: 'マンデン', region: 'highlands', lat: 14.5973, lng: 108.2921 },
  { slug: 'ta-dung', vi: 'Tà Đùng', en: 'Ta Dung', zh: '塔东', ja: 'タドゥン', region: 'highlands', lat: 11.8621, lng: 107.9896 },
  { slug: 'ho-tram', vi: 'Hồ Tràm', en: 'Ho Tram', zh: '胡湛', ja: 'ホートラム', region: 'south', lat: 10.4678, lng: 107.4564 },
  { slug: 'con-dao', vi: 'Côn Đảo', en: 'Con Dao', zh: '昆岛', ja: 'コンダオ', region: 'south', lat: 8.6852, lng: 106.6054 },
  { slug: 'ha-giang', vi: 'Hà Giang', en: 'Ha Giang', zh: '河江', ja: 'ハザン', region: 'north', lat: 22.8026, lng: 104.9784 },
  { slug: 'cao-bang', vi: 'Cao Bằng', en: 'Cao Bang', zh: '高平', ja: 'カオバン', region: 'north', lat: 22.6667, lng: 106.25 },
  { slug: 'moc-chau', vi: 'Mộc Châu', en: 'Moc Chau', zh: '木州', ja: 'モクチャウ', region: 'north', lat: 20.8473, lng: 104.6401 },
  { slug: 'tam-dao', vi: 'Tam Đảo', en: 'Tam Dao', zh: '三岛', ja: 'タムダオ', region: 'north', lat: 21.4557, lng: 105.6433 },
  { slug: 'mai-chau', vi: 'Mai Châu', en: 'Mai Chau', zh: '迈州', ja: 'マイチャウ', region: 'north', lat: 20.6606, lng: 105.0751 },
  { slug: 'cat-ba', vi: 'Cát Bà', en: 'Cat Ba', zh: '吉婆岛', ja: 'カットバ', region: 'north', lat: 20.7277, lng: 107.048 },
  { slug: 'bao-loc', vi: 'Bảo Lộc', en: 'Bao Loc', zh: '保禄', ja: 'バオロック', region: 'highlands', lat: 11.5475, lng: 107.8077 },
  { slug: 'buon-ma-thuot', vi: 'Buôn Ma Thuột', en: 'Buon Ma Thuot', zh: '邦美蜀', ja: 'バンメトート', region: 'highlands', lat: 12.6662, lng: 108.0382 },
  { slug: 'tay-ninh', vi: 'Tây Ninh', en: 'Tay Ninh', zh: '西宁', ja: 'タイニン', region: 'south', lat: 11.3352, lng: 106.1099 },
  { slug: 'chau-doc', vi: 'Châu Đốc', en: 'Chau Doc', zh: '朱笃', ja: 'チャウドック', region: 'south', lat: 10.7031, lng: 105.1186 },
  { slug: 'hai-phong', vi: 'Hải Phòng', en: 'Hai Phong', zh: '海防', ja: 'ハイフォン', region: 'north', lat: 20.8449, lng: 106.6881 },
  { slug: 'quang-binh', vi: 'Quảng Bình', en: 'Quang Binh', zh: '广平', ja: 'クアンビン', region: 'central', lat: 17.4689, lng: 106.6223 },
  { slug: 'ly-son', vi: 'Lý Sơn', en: 'Ly Son', zh: '李山岛', ja: 'リーソン島', region: 'central', lat: 15.3822, lng: 109.115 },
  { slug: 'cu-lao-cham', vi: 'Cù Lao Chàm', en: 'Cham Islands', zh: '占婆岛', ja: 'チャム島', region: 'central', lat: 15.9598, lng: 108.5105 },
  { slug: 'phan-rang', vi: 'Phan Rang', en: 'Phan Rang', zh: '藩朗', ja: 'ファンラン', region: 'central', lat: 11.5643, lng: 108.9886 },
  { slug: 'cam-ranh', vi: 'Cam Ranh', en: 'Cam Ranh', zh: '金兰', ja: 'カムラン', region: 'central', lat: 11.9214, lng: 109.1591 },
  { slug: 'pleiku', vi: 'Pleiku', en: 'Pleiku', zh: '波来古', ja: 'プレイク', region: 'highlands', lat: 13.9833, lng: 108.0 },
  { slug: 'kon-tum', vi: 'Kon Tum', en: 'Kon Tum', zh: '昆嵩', ja: 'コントゥム', region: 'highlands', lat: 14.3497, lng: 108.0005 },
  { slug: 'ben-tre', vi: 'Bến Tre', en: 'Ben Tre', zh: '槟椥', ja: 'ベンチェ', region: 'south', lat: 10.2434, lng: 106.3756 },
  { slug: 'vinh-long', vi: 'Vĩnh Long', en: 'Vinh Long', zh: '永隆', ja: 'ヴィンロン', region: 'south', lat: 10.2537, lng: 105.9722 },
  { slug: 'rach-gia', vi: 'Rạch Giá', en: 'Rach Gia', zh: '迪石', ja: 'ラックザー', region: 'south', lat: 10.0125, lng: 105.0809 },
  { slug: 'ha-tien', vi: 'Hà Tiên', en: 'Ha Tien', zh: '河仙', ja: 'ハティエン', region: 'south', lat: 10.3831, lng: 104.4876 },
  { slug: 'soc-trang', vi: 'Sóc Trăng', en: 'Soc Trang', zh: '朔庄', ja: 'ソクチャン', region: 'south', lat: 9.6037, lng: 105.98 },
  { slug: 'bac-ninh', vi: 'Bắc Ninh', en: 'Bac Ninh', zh: '北宁', ja: 'バクニン', region: 'north', lat: 21.1861, lng: 106.0763 },
  { slug: 'lang-son', vi: 'Lạng Sơn', en: 'Lang Son', zh: '谅山', ja: 'ランソン', region: 'north', lat: 21.8537, lng: 106.7615 },
  { slug: 'dien-bien', vi: 'Điện Biên', en: 'Dien Bien', zh: '奠边', ja: 'ディエンビエン', region: 'north', lat: 21.386, lng: 103.023 },
  { slug: 'pu-luong', vi: 'Pù Luông', en: 'Pu Luong', zh: '蒲隆', ja: 'プルオン', region: 'north', lat: 20.4716, lng: 105.1333 },
  { slug: 'nghe-an', vi: 'Nghệ An', en: 'Nghe An', zh: '乂安', ja: 'ゲアン', region: 'central', lat: 18.6796, lng: 105.6813 },
  { slug: 'binh-dinh', vi: 'Bình Định', en: 'Binh Dinh', zh: '平定', ja: 'ビンディン', region: 'central', lat: 13.7829, lng: 109.2196 },
  { slug: 'long-hai', vi: 'Long Hải', en: 'Long Hai', zh: '龙海', ja: 'ロンハイ', region: 'south', lat: 10.3853, lng: 107.2292 },
];

const MEDIA_POOL = [
  MEDIA_ASSETS.heroCoast,
  MEDIA_ASSETS.dalatMist,
  MEDIA_ASSETS.phuquocVilla,
  MEDIA_ASSETS.hoianLantern,
  MEDIA_ASSETS.sapaTerrace,
  MEDIA_ASSETS.nhatrangOcean,
];

const SUPPLIER_PREFIXES = ['sup-demo-01', 'sup-demo-02', 'sup-demo-03', 'sup-demo-04', 'sup-demo-05', 'sup-demo-06', 'sup-demo-07', 'sup-demo-08'];

export interface GeneratedEcosystemDataset {
  version: '6.2.0';
  seed: number;
  destinations: EcosystemDestinationRecord[];
  items: EcosystemCatalogRecord[];
  countsByIndustry: Record<keyof typeof ECOSYSTEM_TARGET_COUNTS, number>;
}

let cachedDataset: GeneratedEcosystemDataset | null = null;

function buildLocalizedName(prefixVi: string, prefixEn: string, prefixZh: string, prefixJa: string, dest: EcosystemDestinationRecord, idx: number): LocalizedText {
  const num = String(idx + 1).padStart(3, '0');
  return {
    vi: `${prefixVi} ${dest.name.vi} #${num} (Demo)`,
    en: `${prefixEn} ${dest.name.en} #${num} (Demo)`,
    zh: `${prefixZh} ${dest.name.zh} #${num} (演示)`,
    ja: `${prefixJa} ${dest.name.ja} #${num} (デモ)`,
  };
}

export function generateEcosystemDataset(seed = 20260620): GeneratedEcosystemDataset {
  if (cachedDataset && cachedDataset.seed === seed) return cachedDataset;

  const rng = mulberry32(seed);
  const destinations: EcosystemDestinationRecord[] = BASE_DEST_SEEDS.map((d, i) => ({
    id: `eco-dest-${String(i + 1).padStart(2, '0')}`,
    slug: d.slug,
    name: { vi: d.vi, en: d.en, zh: d.zh, ja: d.ja },
    region: d.region,
    lat: d.lat,
    lng: d.lng,
    coverImage: MEDIA_POOL[i % MEDIA_POOL.length],
    isDemo: true,
  }));

  const specs: Array<{
    key: keyof typeof ECOSYSTEM_TARGET_COUNTS;
    industry: BusinessIndustryKey;
    count: number;
    prefixVi: string;
    prefixEn: string;
    prefixZh: string;
    prefixJa: string;
    categoryLabel: string;
    minPrice: number;
    maxPrice: number;
    pricingUnit: string;
    openingHours: string;
  }> = [
    { key: 'coffee', industry: 'coffee', count: ECOSYSTEM_TARGET_COUNTS.coffee, prefixVi: 'Cà phê Rang Xay', prefixEn: 'Specialty Coffee', prefixZh: '精品咖啡', prefixJa: 'ロースタリーカフェ', categoryLabel: 'specialty_coffee', minPrice: 35000, maxPrice: 95000, pricingUnit: 'per_item', openingHours: '07:00-22:00' },
    { key: 'restaurants', industry: 'restaurant', count: ECOSYSTEM_TARGET_COUNTS.restaurants, prefixVi: 'Nhà hàng Địa phương', prefixEn: 'Local Kitchen', prefixZh: '本地餐厅', prefixJa: 'ローカル食堂', categoryLabel: 'regional_dining', minPrice: 120000, maxPrice: 650000, pricingUnit: 'per_table', openingHours: '10:30-22:30' },
    { key: 'wellness', industry: 'wellness', count: ECOSYSTEM_TARGET_COUNTS.wellness, prefixVi: 'Spa Thảo mộc', prefixEn: 'Herbal Spa', prefixZh: '草本水疗', prefixJa: 'ハーバルスパ', categoryLabel: 'spa_therapy', minPrice: 280000, maxPrice: 1400000, pricingUnit: 'per_session', openingHours: '09:00-21:30' },
    { key: 'stays', industry: 'stay', count: ECOSYSTEM_TARGET_COUNTS.stays, prefixVi: 'Lưu trú Nghỉ dưỡng', prefixEn: 'Boutique Stay', prefixZh: '精品住宿', prefixJa: 'ブティック滞在', categoryLabel: 'stay_property', minPrice: 650000, maxPrice: 4800000, pricingUnit: 'per_night', openingHours: '14:00-12:00' },
    { key: 'tours', industry: 'tour', count: ECOSYSTEM_TARGET_COUNTS.tours, prefixVi: 'Tour Khám phá', prefixEn: 'Discovery Tour', prefixZh: '探索之旅', prefixJa: '発見ツアー', categoryLabel: 'day_tour', minPrice: 350000, maxPrice: 2200000, pricingUnit: 'per_person', openingHours: '06:30-19:00' },
    { key: 'mobility', industry: 'mobility', count: ECOSYSTEM_TARGET_COUNTS.mobility, prefixVi: 'Thuê xe & Đưa đón', prefixEn: 'Vehicle Rental', prefixZh: '租车出行', prefixJa: 'レンタカー・送迎', categoryLabel: 'vehicle_rental', minPrice: 150000, maxPrice: 1800000, pricingUnit: 'per_vehicle', openingHours: '06:00-22:00' },
    { key: 'workshops', industry: 'workshop', count: ECOSYSTEM_TARGET_COUNTS.workshops, prefixVi: 'Workshop Thủ công', prefixEn: 'Craft Workshop', prefixZh: '手作体验课', prefixJa: 'クラフト体験', categoryLabel: 'craft_workshop', minPrice: 220000, maxPrice: 950000, pricingUnit: 'per_person', openingHours: '09:00-20:00' },
    { key: 'tickets', industry: 'ticket', count: ECOSYSTEM_TARGET_COUNTS.tickets, prefixVi: 'Vé Tham quan', prefixEn: 'Attraction Pass', prefixZh: '景点门票', prefixJa: '観光チケット', categoryLabel: 'attraction_ticket', minPrice: 80000, maxPrice: 950000, pricingUnit: 'per_person', openingHours: '08:00-21:00' },
    { key: 'localProducts', industry: 'local_retail', count: ECOSYSTEM_TARGET_COUNTS.localProducts, prefixVi: 'Đặc sản Bản địa', prefixEn: 'Local Specialty', prefixZh: '地方特产', prefixJa: 'ご当地名産', categoryLabel: 'artisan_product', minPrice: 55000, maxPrice: 680000, pricingUnit: 'per_quantity', openingHours: '08:00-21:00' },
    { key: 'packages', industry: 'package', count: ECOSYSTEM_TARGET_COUNTS.packages, prefixVi: 'Gói Combo Du lịch', prefixEn: 'Travel Bundle', prefixZh: '旅行套餐', prefixJa: '旅行パッケージ', categoryLabel: 'bundle_package', minPrice: 1450000, maxPrice: 9500000, pricingUnit: 'per_package', openingHours: '08:00-20:00' },
  ];

  const items: EcosystemCatalogRecord[] = [];
  const countsByIndustry: Record<keyof typeof ECOSYSTEM_TARGET_COUNTS, number> = {
    destinations: destinations.length,
    coffee: 0,
    restaurants: 0,
    wellness: 0,
    stays: 0,
    tours: 0,
    mobility: 0,
    workshops: 0,
    tickets: 0,
    localProducts: 0,
    packages: 0,
  };

  const STREET_NAMES = ['Đường Trần Phú', 'Đường Nguyễn Huệ', 'Đường Lê Lợi', 'Đường Phan Chu Trinh', 'Đường Hai Bà Trưng', 'Đường Hùng Vương'];

  const INDUSTRY_DEFAULTS: Record<
    BusinessIndustryKey,
    {
      amenities: string[];
      fulfillmentModes: string[];
      desc: (dest: EcosystemDestinationRecord) => LocalizedText;
      policy: LocalizedText;
      highlights: (price: number, capacity: number, idx: number) => EcosystemIndustryHighlight[];
    }
  > = {
    coffee: {
      amenities: ['Wi-Fi', 'Power outlets', 'Air conditioning', 'Takeaway'],
      fulfillmentModes: ['pickup', 'dine_in', 'table_reservation'],
      desc: (d) => ({
        vi: `Chi nhánh cà phê rang xay tại ${d.name.vi} (dữ liệu mẫu), phục vụ menu pha chế tùy chỉnh size, nhiệt độ, độ ngọt, đá, sữa và topping.`,
        en: `Specialty coffee branch in ${d.name.en} (demo record) with customizable size, temperature, sweetness, ice, milk, and toppings.`,
        zh: `位于${d.name.zh}的精品咖啡分店（演示数据），支持杯型、温度、甜度、冰量、奶类与加料定制。`,
        ja: `${d.name.ja}のスペシャルティカフェ支店（デモデータ）。サイズ・温度・甘さ・氷・ミルク・トッピングをカスタマイズ可能。`,
      }),
      policy: {
        vi: 'Giữ bàn 15 phút. Đơn mang đi chuẩn bị trong 10–15 phút (mô phỏng demo).',
        en: 'Tables held for 15 min. Pickup orders prepared in 10–15 min (demo simulation).',
        zh: '餐位保留15分钟。自取订单约10–15分钟准备（演示模拟）。',
        ja: '席は15分保持。テイクアウトは10〜15分で準備（デモ）。',
      },
      highlights: (_p, cap, idx) => [
        { label: { vi: 'Nhóm đồ uống', en: 'Menu groups', zh: '饮品分类', ja: 'メニュー構成' }, value: { vi: 'Espresso, Cold Brew, Trà & Bánh', en: 'Espresso, Cold Brew, Tea & Pastry', zh: '意式、冷萃、茶饮与烘焙', ja: 'エスプレッソ・コールドブリュー・紅茶・軽食' } },
        { label: { vi: 'Tùy chỉnh món', en: 'Customization', zh: '定制选项', ja: 'カスタマイズ' }, value: { vi: 'Size, nhiệt độ, đá, đường, sữa, shot', en: 'Size, temp, ice, sugar, milk, extra shot', zh: '杯型、温度、冰量、糖度、奶类、加浓', ja: 'サイズ・温度・氷・甘さ・ミルク・ショット' } },
        { label: { vi: 'Số chỗ ngồi', en: 'Seating capacity', zh: '座位数', ja: '席数' }, value: { vi: `${cap} khách (Khu làm việc #${(idx % 3) + 1})`, en: `${cap} seats (Quiet zone #${(idx % 3) + 1})`, zh: `${cap}座（办公区 #${(idx % 3) + 1}）`, ja: `${cap}席（ワークゾーン #${(idx % 3) + 1}）` } },
      ],
    },
    restaurant: {
      amenities: ['Group tables', 'Private dining room', 'Advance ordering', 'Parking'],
      fulfillmentModes: ['table_reservation', 'advance_food_order', 'dine_in'],
      desc: (d) => ({
        vi: `Nhà hàng ẩm thực vùng miền tại ${d.name.vi} (dữ liệu mẫu), hỗ trợ đặt bàn, phòng riêng, gọi món trước và đặt cọc nhóm.`,
        en: `Regional restaurant in ${d.name.en} (demo record) supporting table reservations, private rooms, advance ordering, and group deposits.`,
        zh: `位于${d.name.zh}的地方特色餐厅（演示数据），支持订座、包间、提前点餐与团体押金。`,
        ja: `${d.name.ja}の郷土料理レストラン（デモデータ）。席予約・個室・事前注文・団体デポジットに対応。`,
      }),
      policy: {
        vi: 'Miễn phí hủy đặt bàn trước 2 giờ; đặt món trước cần cọc mô phỏng.',
        en: 'Free table cancellation 2h prior; advance orders require a demo deposit.',
        zh: '提前2小时可免费取消订座；提前点餐需模拟押金。',
        ja: '2時間前まで席キャンセル無料。事前注文はデモデポジットが必要。',
      },
      highlights: (p, cap) => [
        { label: { vi: 'Khu vực ăn uống', en: 'Dining areas', zh: '用餐区域', ja: 'ダイニングエリア' }, value: { vi: 'Sảnh chính, sân vườn, phòng riêng', en: 'Main hall, garden, private room', zh: '大厅、花园、私密包间', ja: 'メインホール・ガーデン・個室' } },
        { label: { vi: 'Chi tiêu tối thiểu', en: 'Min. spend (demo)', zh: '最低消费（演示）', ja: '最低利用額（デモ）' }, value: { vi: `${p.toLocaleString()} VND / bàn`, en: `${p.toLocaleString()} VND / table`, zh: `${p.toLocaleString()} VND / 桌`, ja: `${p.toLocaleString()} VND / 卓` } },
        { label: { vi: 'Sức chứa nhóm', en: 'Group capacity', zh: '团体容量', ja: '団体定員' }, value: { vi: `Tối đa ${cap} khách`, en: `Up to ${cap} guests`, zh: `最多 ${cap} 位`, ja: `最大 ${cap} 名` } },
      ],
    },
    wellness: {
      amenities: ['Private treatment rooms', 'Herbal tea', 'Shower', 'Locker'],
      fulfillmentModes: ['appointment', 'reschedule'],
      desc: (d) => ({
        vi: `Cơ sở spa thảo mộc tại ${d.name.vi} (dữ liệu mẫu), khóa lịch KTV, phòng và thiết bị kèm thời gian chuẩn bị và dọn phòng.`,
        en: `Herbal spa in ${d.name.en} (demo record) with therapist, room, and equipment scheduling plus prep/cleanup buffers.`,
        zh: `位于${d.name.zh}的草本水疗中心（演示数据），支持技师、房间与设备排班及准备清洁缓冲时间。`,
        ja: `${d.name.ja}のハーバルスパ（デモデータ）。セラピスト・部屋・設備予約と準備/清掃バッファに対応。`,
      }),
      policy: {
        vi: 'Đổi lịch miễn phí trước 4 giờ. Tự động cộng 15p chuẩn bị + 10p dọn phòng.',
        en: 'Free reschedule 4h prior. Includes 15m prep + 10m cleanup buffer.',
        zh: '提前4小时免费改期。自动含15分钟准备与10分钟清洁缓冲。',
        ja: '4時間前まで変更無料。準備15分・清掃10分のバッファ込み。',
      },
      highlights: (_p, cap) => [
        { label: { vi: 'Liệu trình', en: 'Treatments', zh: '疗程项目', ja: '施術メニュー' }, value: { vi: 'Gội thảo mộc, Massage đá nóng, Body care', en: 'Herbal wash, hot stone, body care', zh: '草本洗头、热石按摩、身体护理', ja: 'ハーバルヘッドスパ・ホットストーン・ボディケア' } },
        { label: { vi: 'Chống trùng lịch', en: 'Resource guard', zh: '防冲突排期', ja: '重複防止' }, value: { vi: 'Khóa đồng thời KTV + Phòng + Thiết bị', en: 'Locks therapist + room + equipment', zh: '同步锁定技师+房间+设备', ja: 'スタッフ・部屋・設備を同時ロック' } },
        { label: { vi: 'Phục vụ cùng lúc', en: 'Concurrent slots', zh: '同时接待', ja: '同時枠' }, value: { vi: `${Math.max(2, Math.floor(cap / 4))} phòng`, en: `${Math.max(2, Math.floor(cap / 4))} rooms`, zh: `${Math.max(2, Math.floor(cap / 4))} 间`, ja: `${Math.max(2, Math.floor(cap / 4))} 室` } },
      ],
    },
    stay: {
      amenities: ['Wi-Fi', 'Breakfast option', 'Air conditioning', 'Check-in desk'],
      fulfillmentModes: ['overnight', 'hourly', 'day_use'],
      desc: (d) => ({
        vi: `Cơ sở lưu trú nghỉ dưỡng tại ${d.name.vi} (dữ liệu mẫu), hỗ trợ thuê theo giờ, trong ngày, qua đêm và kiểm tra tồn phòng.`,
        en: `Boutique stay in ${d.name.en} (demo record) supporting hourly, day-use, overnight stays, and room inventory checks.`,
        zh: `位于${d.name.zh}的精品住宿（演示数据），支持钟点房、日间房、过夜与房态校验。`,
        ja: `${d.name.ja}のブティック滞在（デモデータ）。時間利用・デイユース・宿泊・在庫管理に対応。`,
      }),
      policy: {
        vi: 'Nhận phòng 14:00, trả phòng 12:00. Hoàn cọc mô phỏng nếu hủy trước 48 giờ.',
        en: 'Check-in 14:00, check-out 12:00. Simulated deposit refund 48h prior.',
        zh: '14:00入住，12:00退房。提前48小时取消可模拟退还押金。',
        ja: 'チェックイン14:00・アウト12:00。48時間前までデモ返金可。',
      },
      highlights: (_p, cap) => [
        { label: { vi: 'Hình thức lưu trú', en: 'Stay modes', zh: '入住模式', ja: '滞在タイプ' }, value: { vi: 'Theo giờ, Day-use, Qua đêm', en: 'Hourly, day-use, overnight', zh: '钟点房、日间房、过夜', ja: '時間利用・デイユース・宿泊' } },
        { label: { vi: 'Loại phòng mẫu', en: 'Room types', zh: '房型示例', ja: '客室タイプ' }, value: { vi: 'Standard, Deluxe, Family Suite', en: 'Standard, Deluxe, Family Suite', zh: '标准间、豪华间、家庭套房', ja: 'スタンダード・デラックス・スイート' } },
        { label: { vi: 'Sức chứa/phòng', en: 'Occupancy', zh: '可住人数', ja: '定員' }, value: { vi: `Tối đa ${cap} khách`, en: `Up to ${cap} guests`, zh: `最多 ${cap} 人`, ja: `最大 ${cap} 名` } },
      ],
    },
    tour: {
      amenities: ['Local guide', 'Pickup point', 'Bottled water', 'Insurance info'],
      fulfillmentModes: ['scheduled_departure', 'pickup'],
      desc: (d) => ({
        vi: `Tour khám phá tại ${d.name.vi} (dữ liệu mẫu) kèm lịch trình chi tiết, điểm đón, hướng dẫn viên và danh mục bao gồm/không bao gồm.`,
        en: `Discovery tour in ${d.name.en} (demo record) with itinerary, pickup points, guide assignment, and inclusions/exclusions.`,
        zh: `位于${d.name.zh}的探索之旅（演示数据），含行程安排、接送点、导游及费用说明。`,
        ja: `${d.name.ja}の発見ツアー（デモデータ）。行程・送迎場所・ガイド・料金内訳を掲載。`,
      }),
      policy: {
        vi: 'Miễn phí hủy trước 24 giờ so với giờ khởi hành. Yêu cầu có mặt trước 15 phút.',
        en: 'Free cancellation 24h before departure. Arrive 15 min early.',
        zh: '出发前24小时可免费取消。请提前15分钟集合。',
        ja: '出発24時間前までキャンセル無料。15分前に集合。',
      },
      highlights: (_p, cap) => [
        { label: { vi: 'Lịch trình', en: 'Schedule', zh: '行程时段', ja: 'スケジュール' }, value: { vi: 'Khởi hành 07:30 · Về 16:30', en: 'Departs 07:30 · Returns 16:30', zh: '07:30出发 · 16:30返回', ja: '07:30発 · 16:30着' } },
        { label: { vi: 'Bao gồm', en: 'Included', zh: '包含项目', ja: '含まれるもの' }, value: { vi: 'HDV địa phương, xe đưa đón, nước suối', en: 'Local guide, shuttle, bottled water', zh: '当地导游、接送车、饮用水', ja: '現地ガイド・送迎・飲料水' } },
        { label: { vi: 'Quy mô nhóm', en: 'Group size', zh: '团队规模', ja: '催行人数' }, value: { vi: `Tối đa ${cap} khách`, en: `Up to ${cap} guests`, zh: `最多 ${cap} 人`, ja: `最大 ${cap} 名` } },
      ],
    },
    mobility: {
      amenities: ['Helmets/safety kit', 'Hotel delivery', 'Inspection checklist', 'Deposit hold'],
      fulfillmentModes: ['pickup', 'hotel_delivery', 'return_inspection'],
      desc: (d) => ({
        vi: `Dịch vụ thuê xe và đưa đón tại ${d.name.vi} (dữ liệu mẫu), quản lý thông số xe, tiền cọc, giao nhận tận khách sạn và trả xe.`,
        en: `Mobility & rental service in ${d.name.en} (demo record) with vehicle specs, refundable deposit, hotel delivery, and return checks.`,
        zh: `位于${d.name.zh}的租车与接送服务（演示数据），含车辆参数、押金、酒店送车及还车检查。`,
        ja: `${d.name.ja}のレンタル・送迎（デモデータ）。車両仕様・保証金・ホテル配車・返却点検に対応。`,
      }),
      policy: {
        vi: 'Cần giấy phép lái xe phù hợp khi nhận xe. Tiền cọc giữ riêng biệt với giá thuê.',
        en: 'Valid driving license required at handover. Security deposit tracked separately.',
        zh: '取车需出示有效驾照。押金与租金单独核算。',
        ja: '受取時に免許証が必要。保証金はレンタル料と別管理。',
      },
      highlights: (p) => [
        { label: { vi: 'Giao nhận', en: 'Handover', zh: '取还车', ja: '受け渡し' }, value: { vi: 'Tại cửa hàng hoặc giao khách sạn', en: 'Store pickup or hotel delivery', zh: '门店自取或送至酒店', ja: '店舗受取またはホテル配車' } },
        { label: { vi: 'Cọc tham khảo', en: 'Demo deposit', zh: '参考押金', ja: '参考保証金' }, value: { vi: `${Math.round(p * 2).toLocaleString()} VND`, en: `${Math.round(p * 2).toLocaleString()} VND`, zh: `${Math.round(p * 2).toLocaleString()} VND`, ja: `${Math.round(p * 2).toLocaleString()} VND` } },
        { label: { vi: 'Biên bản xe', en: 'Condition log', zh: '车况检查', ja: '点検ログ' }, value: { vi: 'Ảnh trước/sau & đối chiếu nhiên liệu', en: 'Before/after photos & fuel check', zh: '前后拍照与油量核对', ja: '前後写真・燃料確認' } },
      ],
    },
    workshop: {
      amenities: ['Materials included', 'Instructor guidance', 'Take-home item', 'Waitlist'],
      fulfillmentModes: ['scheduled_session', 'waitlist'],
      desc: (d) => ({
        vi: `Lớp workshop thủ công tại ${d.name.vi} (dữ liệu mẫu) gồm giảng viên hướng dẫn, nguyên liệu, giới hạn chỗ và danh sách chờ.`,
        en: `Craft workshop in ${d.name.en} (demo record) with instructor, materials, seat capacity limits, and automatic waitlist option.`,
        zh: `位于${d.name.zh}的手作课程（演示数据），含导师指导、材料、名额限制与候补机制。`,
        ja: `${d.name.ja}のクラフト体験（デモデータ）。講師・材料・定員管理・キャンセル待ちに対応。`,
      }),
      policy: {
        vi: 'Phù hợp người mới. Nếu suất đầy có thể đăng ký danh sách chờ.',
        en: 'Beginner friendly. Join waitlist automatically when a session is full.',
        zh: '零基础友好。满员时可加入候补名单。',
        ja: '初心者歓迎。満席時はキャンセル待ち登録可。',
      },
      highlights: (_p, cap) => [
        { label: { vi: 'Nguyên liệu', en: 'Materials', zh: '课程材料', ja: '材料' }, value: { vi: 'Bao gồm toàn bộ dụng cụ & thành phẩm', en: 'All tools & take-home item included', zh: '含全部工具及成品带走', ja: '道具・持ち帰り作品込み' } },
        { label: { vi: 'Sĩ số lớp', en: 'Class size', zh: '班额', ja: '定員' }, value: { vi: `Tối đa ${cap} học viên / ca`, en: `Up to ${cap} learners / slot`, zh: `每场最多 ${cap} 人`, ja: `各回最大 ${cap} 名` } },
        { label: { vi: 'Danh sách chờ', en: 'Waitlist', zh: '候补', ja: '待機リスト' }, value: { vi: 'Tự động kích hoạt khi kín chỗ', en: 'Enabled automatically when full', zh: '满员后自动开放', ja: '満席時に自動受付' } },
      ],
    },
    ticket: {
      amenities: ['Digital QR pass', 'Single-use validation', 'Clear validity window'],
      fulfillmentModes: ['qr_ticket', 'date_specific'],
      desc: (d) => ({
        vi: `Vé tham quan điện tử tại ${d.name.vi} (dữ liệu mẫu), hỗ trợ mã QR, khung ngày sử dụng và chính sách chuyển nhượng/hoàn vé rõ ràng.`,
        en: `Electronic attraction pass in ${d.name.en} (demo record) with QR redemption, validity window, and transfer/refund rules.`,
        zh: `位于${d.name.zh}的电子景点门票（演示数据），支持二维码核销、有效期及转让退改规则。`,
        ja: `${d.name.ja}の電子チケット（デモデータ）。QR入場・有効期限・譲渡/払戻規定を明示。`,
      }),
      policy: {
        vi: 'Vé chỉ sử dụng 1 lần. Vé đã quét QR không thể chuyển nhượng hoặc hoàn tiền.',
        en: 'Single-use QR ticket. Redeemed tickets cannot be transferred or refunded.',
        zh: '单次核销二维码门票。已使用门票不可转让或退款。',
        ja: '1回限り有効のQRチケット。利用後は譲渡・払戻不可。',
      },
      highlights: () => [
        { label: { vi: 'Soát vé', en: 'Redemption', zh: '核销方式', ja: '認証方式' }, value: { vi: 'Mã QR điện tử (chống quét trùng)', en: 'Digital QR (single-use guard)', zh: '电子二维码（防重复核销）', ja: 'デジタルQR（二重利用防止）' } },
        { label: { vi: 'Hiệu lực', en: 'Validity', zh: '有效期', ja: '有効期限' }, value: { vi: 'Theo ngày đặt hoặc mở ngày', en: 'Date-specific or open-date', zh: '指定日期或开放日期', ja: '日付指定またはオープン' } },
      ],
    },
    local_retail: {
      amenities: ['SKU tracking', 'Gift packaging', 'Pickup & delivery', 'Return policy'],
      fulfillmentModes: ['pickup', 'local_delivery', 'shipping'],
      desc: (d) => ({
        vi: `Đặc sản bản địa từ ${d.name.vi} (dữ liệu mẫu), có quản lý tồn kho SKU, chọn biến thể, nhận tại quầy hoặc giao hàng nội thành.`,
        en: `Local specialty from ${d.name.en} (demo record) with SKU stock tracking, variants, pickup, and local delivery options.`,
        zh: `来自${d.name.zh}的地方特产（演示数据），支持SKU库存、规格选择、自提与同城配送。`,
        ja: `${d.name.ja}のご当地特産品（デモデータ）。SKU在庫・バリエーション・受取/配送に対応。`,
      }),
      policy: {
        vi: 'Đổi trả trong 7 ngày nếu sản phẩm còn nguyên tem (mô phỏng demo).',
        en: '7-day return if sealed and unused (demo policy).',
        zh: '未拆封商品7天内可退换（演示规则）。',
        ja: '未開封に限り7日以内返品可（デモ規定）。',
      },
      highlights: (_p, _c, idx) => [
        { label: { vi: 'Biến thể SKU', en: 'SKU variants', zh: 'SKU规格', ja: 'SKU規格' }, value: { vi: `Gói 250g / 500g / Hộp quà #${(idx % 4) + 1}`, en: `250g / 500g / Gift box #${(idx % 4) + 1}`, zh: `250g / 500g / 礼盒 #${(idx % 4) + 1}`, ja: `250g / 500g / ギフト箱 #${(idx % 4) + 1}` } },
        { label: { vi: 'Giao nhận', en: 'Fulfillment', zh: '履约方式', ja: '受取・配送' }, value: { vi: 'Nhận tại quầy, giao nội thành, ship tỉnh', en: 'Pickup, local delivery, shipping', zh: '门店自提、同城配送、快递', ja: '店舗受取・地域配送・宅配' } },
      ],
    },
    package: {
      amenities: ['Multi-provider bundle', 'Bundle savings', 'Safe partial cancellation'],
      fulfillmentModes: ['multi_use_package', 'partial_cancellation'],
      desc: (d) => ({
        vi: `Gói combo du lịch tại ${d.name.vi} (dữ liệu mẫu) kết hợp nhiều dịch vụ con và hỗ trợ hủy từng phần an toàn không ảnh hưởng dịch vụ còn lại.`,
        en: `Travel combo in ${d.name.en} (demo record) bundling multiple component services with safe partial cancellation support.`,
        zh: `位于${d.name.zh}的旅行套餐（演示数据），组合多项子服务并支持安全部分取消。`,
        ja: `${d.name.ja}の旅行パッケージ（デモデータ）。複数サービスを統合し安全な部分キャンセルに対応。`,
      }),
      policy: {
        vi: 'Giá gói phân bổ theo từng dịch vụ thành phần; hủy riêng lẻ theo quy tắc từng mục.',
        en: 'Pricing allocated per component service; partial cancellation applies per line.',
        zh: '价格按子服务拆解分配；按单项规则处理部分取消。',
        ja: '料金は構成サービスごとに配分。部分キャンセルは項目別に処理。',
      },
      highlights: () => [
        { label: { vi: 'Thành phần gói', en: 'Included components', zh: '套餐构成', ja: '構成内容' }, value: { vi: 'Lưu trú + Trải nghiệm + Đưa đón', en: 'Stay + Experience + Transfer', zh: '住宿 + 体验 + 接送', ja: '宿泊＋体験＋送迎' } },
        { label: { vi: 'Hủy từng phần', en: 'Partial cancel', zh: '部分取消', ja: '部分キャンセル' }, value: { vi: 'Không làm hỏng các dòng dịch vụ còn lại', en: 'Preserves unaffected sibling lines', zh: '不影响其他有效订单项', ja: '他サービスの有効状態を保持' } },
      ],
    },
  };

  for (const spec of specs) {
    const def = INDUSTRY_DEFAULTS[spec.industry];
    for (let i = 0; i < spec.count; i++) {
      const dest = destinations[(i * 7 + Math.floor(rng() * 11)) % destinations.length];
      // Deterministic realistic coordinate precision (90% listing-level jitter, 10% destination center)
      const isDestCenterOnly = i % 10 === 9;
      const lat = isDestCenterOnly
        ? dest.lat
        : Number((dest.lat + (rng() - 0.5) * 0.08).toFixed(6));
      const lng = isDestCenterOnly
        ? dest.lng
        : Number((dest.lng + (rng() - 0.5) * 0.08).toFixed(6));
      const rawPrice = spec.minPrice + rng() * (spec.maxPrice - spec.minPrice);
      const priceVnd = Math.round(rawPrice / 1000) * 1000;
      const numStr = String(i + 1).padStart(3, '0');
      const capacity = spec.industry === 'stay' ? 4 : spec.industry === 'workshop' ? 12 : 20;

      // Deterministic diverse 3-image gallery using media pool offset
      const primaryIdx = (i + dest.slug.length) % MEDIA_POOL.length;
      const galleryImages = [
        MEDIA_POOL[primaryIdx],
        MEDIA_POOL[(primaryIdx + 1) % MEDIA_POOL.length],
        MEDIA_POOL[(primaryIdx + 2) % MEDIA_POOL.length],
      ];

      // Deterministic state bucket across 100 slots per industry:
      // 0..44 (45%): TRANSACTION_READY | 45..69 (25%): DISCOVERY_ONLY
      // 70..87 (18%): PROFILE_INCOMPLETE | 88..94 (7%): TEMPORARILY_UNAVAILABLE | 95..99 (5%): SUSPENDED
      const bucket = (i * 13 + spec.count) % 100;
      const isIncomplete = bucket >= 70 && bucket < 88;
      const isTempUnavailable = bucket >= 88 && bucket < 95;
      const isSuspended = bucket >= 95;
      const isDiscoveryOnlyFlag = bucket >= 45 && bucket < 70;

      const street = STREET_NAMES[(i + dest.slug.length) % STREET_NAMES.length];
      const streetNo = 10 + ((i * 7) % 190);
      const address: LocalizedText = isIncomplete && i % 2 === 0
        ? { vi: '', en: '', zh: '', ja: '' }
        : {
            vi: `${streetNo} ${street}, ${dest.name.vi} (Địa chỉ minh họa)`,
            en: `${streetNo} ${street}, ${dest.name.en} (Demo address)`,
            zh: `${dest.name.zh}${street}${streetNo}号（演示地址）`,
            ja: `${dest.name.ja} ${street} ${streetNo}（デモ住所）`,
          };

      const supplierId = SUPPLIER_PREFIXES[(i + spec.count) % SUPPLIER_PREFIXES.length];
      const stockCount =
        spec.industry === 'local_retail'
          ? isTempUnavailable
            ? 0
            : Math.floor(rng() * 45) + 1
          : undefined;

      items.push({
        id: `eco-${spec.key}-${numStr}`,
        slug: `${spec.key}-${dest.slug}-${numStr}`,
        industry: spec.industry,
        destinationSlug: dest.slug,
        supplierId,
        title: buildLocalizedName(spec.prefixVi, spec.prefixEn, spec.prefixZh, spec.prefixJa, dest, i),
        description: def.desc(dest),
        address,
        categoryLabel: spec.categoryLabel,
        priceVnd,
        pricingUnit: spec.pricingUnit,
        capacity,
        openingHours: isIncomplete && i % 2 === 1 ? '' : spec.openingHours,
        lat,
        lng,
        coordinatePrecision: isDestCenterOnly ? 'destination_center' : 'listing_coordinates',
        image: galleryImages[0],
        galleryImages: isIncomplete && i % 3 === 0 ? [galleryImages[0]] : galleryImages,
        amenities: def.amenities,
        industryHighlights: def.highlights(priceVnd, capacity, i),
        contactPhone: `+84-000-${String(1000 + (i % 8999))}`,
        contactEmail: `${supplierId}.${spec.key}@example.invalid`,
        variantCount: isIncomplete && i % 5 === 0 ? 0 : 2 + (i % 3),
        hasResourceConfig: !isIncomplete || i % 2 === 0,
        hasBookingPolicy: !(isIncomplete && i % 3 === 1),
        bookingPolicySummary: def.policy,
        fulfillmentModes: isIncomplete && i % 4 === 0 ? [] : def.fulfillmentModes,
        hasLegalDisclosure: !(isIncomplete && i % 6 === 0),
        hasContactChannel: true,
        availabilityStatus: isSuspended
          ? 'suspended'
          : isTempUnavailable
            ? 'temporarily_unavailable'
            : 'available',
        publicationStatus: isSuspended ? 'hidden' : 'published',
        isDiscoveryOnlyFlag,
        stockCount,
        isDemo: true,
        mediaDisclaimer: 'illustrative_demo_media',
      });
      countsByIndustry[spec.key]++;
    }
  }

  cachedDataset = {
    version: '6.2.0',
    seed,
    destinations,
    items,
    countsByIndustry,
  };
  return cachedDataset;
}

export function queryEcosystemCatalog(params: {
  industry?: BusinessIndustryKey;
  destinationSlug?: string;
  page?: number;
  pageSize?: number;
}): { items: EcosystemCatalogRecord[]; total: number; page: number; pageSize: number } {
  const ds = generateEcosystemDataset();
  const filtered = ds.items.filter((it) => {
    if (params.industry && it.industry !== params.industry) return false;
    if (params.destinationSlug && it.destinationSlug !== params.destinationSlug) return false;
    return true;
  });
  const pageSize = Math.max(1, Math.min(100, params.pageSize ?? 24));
  const page = Math.max(1, params.page ?? 1);
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
}
