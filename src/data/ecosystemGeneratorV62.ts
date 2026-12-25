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

export interface EcosystemCatalogRecord {
  id: string;
  slug: string;
  industry: BusinessIndustryKey;
  destinationSlug: string;
  supplierId: string;
  title: LocalizedText;
  categoryLabel: string;
  priceVnd: number;
  pricingUnit: string;
  capacity: number;
  openingHours: string;
  lat: number;
  lng: number;
  image: string;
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

  for (const spec of specs) {
    for (let i = 0; i < spec.count; i++) {
      const dest = destinations[(i * 7 + Math.floor(rng() * 11)) % destinations.length];
      // Small deterministic jitter within ~0.04 deg (~4km) of destination center
      const lat = Number((dest.lat + (rng() - 0.5) * 0.08).toFixed(6));
      const lng = Number((dest.lng + (rng() - 0.5) * 0.08).toFixed(6));
      const rawPrice = spec.minPrice + rng() * (spec.maxPrice - spec.minPrice);
      const priceVnd = Math.round(rawPrice / 1000) * 1000;
      const numStr = String(i + 1).padStart(3, '0');
      items.push({
        id: `eco-${spec.key}-${numStr}`,
        slug: `${spec.key}-${dest.slug}-${numStr}`,
        industry: spec.industry,
        destinationSlug: dest.slug,
        supplierId: SUPPLIER_PREFIXES[(i + spec.count) % SUPPLIER_PREFIXES.length],
        title: buildLocalizedName(spec.prefixVi, spec.prefixEn, spec.prefixZh, spec.prefixJa, dest, i),
        categoryLabel: spec.categoryLabel,
        priceVnd,
        pricingUnit: spec.pricingUnit,
        capacity: spec.industry === 'stay' ? 4 : spec.industry === 'workshop' ? 12 : 20,
        openingHours: spec.openingHours,
        lat,
        lng,
        image: MEDIA_POOL[(i + dest.slug.length) % MEDIA_POOL.length],
        stockCount: spec.industry === 'local_retail' ? Math.floor(rng() * 45) + 1 : undefined,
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
