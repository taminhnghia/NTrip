/**
 * NTRIP V8 UNIFIED — Customer Zero: ROAR Coffee Pilot Draft Blueprint
 * Strictly DRAFT / SYNTHETIC_PILOT:
 * - Never auto-published to live commercial catalog
 * - Zero real payments or PayOS transactions
 * - Uses OpenStreetMap coordinates (zero Google Maps / Mapbox)
 * - Uses integer VND pricing exclusively
 */

import type { UnifiedLocaleCode } from './i18nV8';

export interface RoarMenuItem {
  id: string;
  category: 'signature' | 'espresso' | 'cold_brew' | 'tea_pastry';
  name: Record<UnifiedLocaleCode, string>;
  description: Record<UnifiedLocaleCode, string>;
  priceVnd: number;
  imageUrl: string;
  available: boolean;
  tags: string[];
}

export interface RoarBranch {
  id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  openingHours: string;
  seatingCapacity: number;
  supportsTableBooking: boolean;
  supportsQrOrder: boolean;
}

export interface RoarPromoDraft {
  id: string;
  code: string;
  title: Record<UnifiedLocaleCode, string>;
  discountLabel: string;
  active: boolean;
  status: 'DRAFT_ONLY';
}

export const ROAR_COFFEE_PILOT = {
  id: 'cz-roar-coffee',
  slug: 'roar-coffee-pilot',
  brandName: 'ROAR Coffee',
  provenance: 'SYNTHETIC_PILOT' as const,
  publicationStatus: 'DRAFT_NOT_PUBLISHED' as const,
  realPaymentsEnabled: false,
  contactEmail: 'roar-pilot@ntrip.invalid',
  tagline: {
    'vi-VN': 'Cà phê đặc sản & không gian gặp gỡ bản địa (Hồ sơ mẫu Customer Zero)',
    en: 'Specialty coffee & local gathering space (Customer Zero draft blueprint)',
    'zh-CN': '精品咖啡与本地社交空间（Customer Zero 草案模板）',
    'ja-JP': 'スペシャルティコーヒーとローカル空間（Customer Zero 下書き）',
    'ko-KR': '스페셜티 커피 & 로컬 공간 (Customer Zero 초안)',
    'es-419': 'Café de especialidad y espacio local (Borrador Customer Zero)',
  } satisfies Record<UnifiedLocaleCode, string>,
  branches: [
    {
      id: 'roar-br-01',
      code: 'ROAR-DL-01',
      name: 'ROAR Coffee — Trung tâm Đà Lạt (Draft)',
      address: 'Khu vực trung tâm, Phường 1, Đà Lạt (tọa độ mẫu OSM)',
      city: 'Đà Lạt',
      lat: 11.940419,
      lng: 108.458313,
      openingHours: '07:00 – 22:00',
      seatingCapacity: 48,
      supportsTableBooking: true,
      supportsQrOrder: true,
    },
  ] satisfies RoarBranch[],
  menuItems: [
    {
      id: 'roar-m-01',
      category: 'signature',
      name: {
        'vi-VN': 'Cà phê Muối ROAR',
        en: 'ROAR Salted Cream Coffee',
        'zh-CN': 'ROAR 海盐奶油咖啡',
        'ja-JP': 'ROAR 塩クリームコーヒー',
        'ko-KR': 'ROAR 솔티드 크림 커피',
        'es-419': 'Café con Crema Salada ROAR',
      },
      description: {
        'vi-VN': 'Robusta rang đậm phối lớp kem muối mịn nhẹ.',
        en: 'Bold dark-roast phin balanced with silky sea-salt cream.',
        'zh-CN': '浓香深烘滴滤咖啡搭配丝滑海盐奶盖。',
        'ja-JP': '深煎りコーヒーに滑らかな塩クリームを重ねた一杯。',
        'ko-KR': '진한 로스팅 커피와 부드러운 솔트 크림의 조화.',
        'es-419': 'Café tostado intenso equilibrado con crema de sal marina.',
      },
      priceVnd: 49_000,
      imageUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=75',
      available: true,
      tags: ['signature', 'iced'],
    },
    {
      id: 'roar-m-02',
      category: 'cold_brew',
      name: {
        'vi-VN': 'Cold Brew Cam Sả',
        en: 'Orange Lemongrass Cold Brew',
        'zh-CN': '香橙香茅冷萃咖啡',
        'ja-JP': 'オレンジレモングラス・コールドブリュー',
        'ko-KR': '오렌지 레몬그라스 콜드브루',
        'es-419': 'Cold Brew de Naranja y Limoncillo',
      },
      description: {
        'vi-VN': 'Arabica ủ lạnh 18 giờ, hậu vị cam vàng thanh mát.',
        en: '18-hour slow-steeped Arabica with bright citrus notes.',
        'zh-CN': '18 小时低温慢萃阿拉比卡，柑橘尾韵清爽。',
        'ja-JP': '18時間水出しアラビカに柑橘の爽やかな香り。',
        'ko-KR': '18시간 저온 추출 아라비카와 상큼한 시트러스 향.',
        'es-419': 'Arábica macerado 18 horas con notas cítricas frescas.',
      },
      priceVnd: 59_000,
      imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=600&q=75',
      available: true,
      tags: ['cold_brew', 'refreshing'],
    },
    {
      id: 'roar-m-03',
      category: 'espresso',
      name: {
        'vi-VN': 'Flat White Cầu Đất',
        en: 'Cau Dat Flat White',
        'zh-CN': '求地高原澳白',
        'ja-JP': 'カウダット・フラットホワイト',
        'ko-KR': '까우닷 플랫화이트',
        'es-419': 'Flat White de Cau Dat',
      },
      description: {
        'vi-VN': 'Espresso đôi hạt Cầu Đất cùng sữa tươi đánh mịn.',
        en: 'Double ristretto from Cau Dat beans with velvety microfoam.',
        'zh-CN': '求地高原双份浓缩配绵密热奶泡。',
        'ja-JP': 'カウダット産豆のダブルショットと繊細なミルク。',
        'ko-KR': '까우닷 원두 더블 리스트레토와 부드러운 벨벳 밀크.',
        'es-419': 'Doble ristretto de granos Cau Dat con microespuma suave.',
      },
      priceVnd: 55_000,
      imageUrl: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=600&q=75',
      available: true,
      tags: ['hot', 'espresso'],
    },
    {
      id: 'roar-m-04',
      category: 'tea_pastry',
      name: {
        'vi-VN': 'Croissant Bơ Pháp',
        en: 'French Butter Croissant',
        'zh-CN': '法式黄油可颂',
        'ja-JP': '発酵バタークロワッサン',
        'ko-KR': '프렌치 버터 크루아상',
        'es-419': 'Croissant de Mantequilla Francesa',
      },
      description: {
        'vi-VN': 'Bánh nướng mới mỗi sáng, lớp vỏ giòn thơm.',
        en: 'Freshly baked flaky pastry paired with espresso.',
        'zh-CN': '每日清晨现烤，酥脆黄油层次丰富。',
        'ja-JP': '毎朝焼き上げる香ばしいサクサク食感。',
        'ko-KR': '매일 아침 갓 구워 바삭한 버터 페이스트리.',
        'es-419': 'Horneado fresco cada mañana con capas crujientes.',
      },
      priceVnd: 45_000,
      imageUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=75',
      available: true,
      tags: ['pastry', 'morning'],
    },
  ] satisfies RoarMenuItem[],
  promotions: [
    {
      id: 'roar-promo-01',
      code: 'ROAR-PILOT-10',
      title: {
        'vi-VN': 'Ưu đãi trải nghiệm thử nghiệm 10% (Bản nháp)',
        en: 'Pilot preview 10% off (Draft)',
        'zh-CN': '试点体验 9 折（草案）',
        'ja-JP': 'パイロット体験 10%オフ（下書き）',
        'ko-KR': '파일럿 체험 10% 할인 (초안)',
        'es-419': 'Vista previa piloto 10% desc. (Borrador)',
      },
      discountLabel: '10%',
      active: false,
      status: 'DRAFT_ONLY',
    },
  ] satisfies RoarPromoDraft[],
  readinessChecklist: [
    { id: 'profile', label: 'Company profile & contact draft', ready: true },
    { id: 'branch', label: 'Branch address & opening hours (07:00–22:00)', ready: true },
    { id: 'osm_pin', label: 'OpenStreetMap pin coordinates (11.9404, 108.4583)', ready: true },
    { id: 'menu', label: 'Drink & pastry menu with VND integer prices', ready: true },
    { id: 'table_booking', label: 'Table reservation workflow (draft simulation)', ready: true },
    { id: 'qr_order', label: 'QR ordering & Kitchen ticket progression', ready: true },
    { id: 'promo_reviews', label: 'Promotion draft & synthetic review gate', ready: true },
    { id: 'publish_gate', label: 'Live publishing & real payments (LOCKED OFF)', ready: false },
  ],
} as const;
