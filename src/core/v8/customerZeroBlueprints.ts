/**
 * NTRIP V8.5 UNIFIED — Five Customer Zero Acceptance Blueprints
 * Strictly DRAFT_NOT_PUBLISHED / SYNTHETIC_PILOT:
 * - Zero auto-publication to live commercial catalogs
 * - Zero real payments or PayOS transactions
 * - OpenStreetMap coordinates only
 * - Integer VND pricing exclusively
 * - Complete 6-language copy (vi-VN, en, zh-CN, ja-JP, ko-KR, es-419)
 */

import type { UnifiedLocaleCode } from './i18nV8';
import { ROAR_COFFEE_PILOT } from './roarCoffeePilot';

export type CustomerZeroId =
  | 'roar-coffee'
  | 'malay-house'
  | 'vivora'
  | 'bakera'
  | 'nestra';

export interface CustomerZeroOffering {
  id: string;
  category: string;
  name: Record<UnifiedLocaleCode, string>;
  description: Record<UnifiedLocaleCode, string>;
  priceVnd: number;
  imageUrl?: string;
  available: boolean;
  unitLabel?: Record<UnifiedLocaleCode, string>;
}

export interface CustomerZeroBranch {
  id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  openingHours: string;
  capacityLabel: string;
}

export interface CustomerZeroBlueprint {
  id: CustomerZeroId;
  slug: string;
  brandName: string;
  legalEntityNote: string;
  industryCode: string;
  businessModel: 'COFFEE_QR' | 'RESTAURANT_KDS' | 'SPA_BOOKING' | 'BAKERY_PREORDER' | 'STAY_PMS';
  provenance: 'SYNTHETIC_PILOT';
  publicationStatus: 'DRAFT_NOT_PUBLISHED';
  realPaymentsEnabled: false;
  contactEmail: string;
  tagline: Record<UnifiedLocaleCode, string>;
  workflowSummary: Record<UnifiedLocaleCode, string>;
  branch: CustomerZeroBranch;
  offerings: readonly CustomerZeroOffering[];
  promoDraft: {
    code: string;
    discountLabel: string;
    title: Record<UnifiedLocaleCode, string>;
    status: 'DRAFT_ONLY';
    active: false;
  };
  readinessChecklist: readonly {
    id: string;
    label: Record<UnifiedLocaleCode, string>;
    ready: boolean;
  }[];
}

const roarBranch = ROAR_COFFEE_PILOT.branches[0];
const roarPromo = ROAR_COFFEE_PILOT.promotions[0];

export const CUSTOMER_ZERO_BLUEPRINTS_V85: readonly CustomerZeroBlueprint[] = [
  {
    id: 'roar-coffee',
    slug: ROAR_COFFEE_PILOT.slug,
    brandName: ROAR_COFFEE_PILOT.brandName,
    legalEntityNote: 'Công ty Cổ phần Đầu tư AG',
    industryCode: 'IND-12',
    businessModel: 'COFFEE_QR',
    provenance: 'SYNTHETIC_PILOT',
    publicationStatus: 'DRAFT_NOT_PUBLISHED',
    realPaymentsEnabled: false,
    contactEmail: ROAR_COFFEE_PILOT.contactEmail,
    tagline: ROAR_COFFEE_PILOT.tagline,
    workflowSummary: {
      'vi-VN': 'Menu QR tại bàn · Đặt bàn giữ chỗ · Đẩy ticket pha chế KDS (Mô phỏng bản nháp)',
      en: 'Table QR menu · Table reservation hold · Barista KDS ticket flow (Draft simulation)',
      'zh-CN': '餐桌二维码点单 · 预订留座 · 吧台出单流转（草案模拟）',
      'ja-JP': 'テーブルQR注文 · 席予約キープ · バリスタKDS連携（下書き）',
      'ko-KR': '테이블 QR 주문 · 좌석 예약 · 바리스타 KDS 티켓 흐름 (초안 시뮬레이션)',
      'es-419': 'Menú QR en mesa · Reserva de mesa · Flujo KDS de barista (Simulación en borrador)',
    },
    branch: {
      id: roarBranch.id,
      code: roarBranch.code,
      name: roarBranch.name,
      address: roarBranch.address,
      city: roarBranch.city,
      lat: roarBranch.lat,
      lng: roarBranch.lng,
      openingHours: roarBranch.openingHours,
      capacityLabel: `${roarBranch.seatingCapacity} seats`,
    },
    offerings: ROAR_COFFEE_PILOT.menuItems.map((m) => ({
      id: m.id,
      category: m.category,
      name: m.name,
      description: m.description,
      priceVnd: m.priceVnd,
      imageUrl: m.imageUrl,
      available: m.available,
    })),
    promoDraft: {
      code: roarPromo.code,
      discountLabel: roarPromo.discountLabel,
      title: roarPromo.title,
      status: 'DRAFT_ONLY',
      active: false,
    },
    readinessChecklist: [
      {
        id: 'legal',
        label: {
          'vi-VN': 'Thông tin pháp nhân mẫu: Công ty Cổ phần Đầu tư AG',
          en: 'Draft legal entity profile: AG Investment JSC',
          'zh-CN': '主体档案草案：AG Investment JSC',
          'ja-JP': '法人プロフィール下書き：AG Investment JSC',
          'ko-KR': '법인 프로필 초안: AG Investment JSC',
          'es-419': 'Perfil legal en borrador: AG Investment JSC',
        },
        ready: true,
      },
      {
        id: 'osm',
        label: {
          'vi-VN': 'Tọa độ OpenStreetMap Đà Lạt (11.9404, 108.4583)',
          en: 'OpenStreetMap Da Lat pin (11.9404, 108.4583)',
          'zh-CN': 'OpenStreetMap 大叻坐标 (11.9404, 108.4583)',
          'ja-JP': 'OpenStreetMap ダラット座標 (11.9404, 108.4583)',
          'ko-KR': 'OpenStreetMap 달랏 좌표 (11.9404, 108.4583)',
          'es-419': 'Pin OpenStreetMap Da Lat (11.9404, 108.4583)',
        },
        ready: true,
      },
      {
        id: 'qr_kds',
        label: {
          'vi-VN': 'Menu giá VND nguyên & luồng QR -> KDS',
          en: 'Integer VND menu & QR -> KDS simulation',
          'zh-CN': '整数 VND 菜单与扫码到出单流程',
          'ja-JP': 'VND整数価格メニューとQR→KDS連携',
          'ko-KR': '정수 VND 메뉴 및 QR -> KDS 시뮬레이션',
          'es-419': 'Menú VND entero y simulación QR -> KDS',
        },
        ready: true,
      },
      {
        id: 'gate',
        label: {
          'vi-VN': 'Xuất bản công khai & thanh toán thật (ĐANG KHÓA)',
          en: 'Live publishing & real payments (LOCKED OFF)',
          'zh-CN': '公开发布与真实支付（已锁定关闭）',
          'ja-JP': '公開配信・実決済（ロック中・OFF）',
          'ko-KR': '실제 게시 및 실결제 (잠금 OFF)',
          'es-419': 'Publicación real y pagos reales (BLOQUEADO OFF)',
        },
        ready: false,
      },
    ],
  },
  {
    id: 'malay-house',
    slug: 'malay-house-pilot',
    brandName: 'Malay House',
    legalEntityNote: 'Customer Zero Restaurant Blueprint',
    industryCode: 'IND-10',
    businessModel: 'RESTAURANT_KDS',
    provenance: 'SYNTHETIC_PILOT',
    publicationStatus: 'DRAFT_NOT_PUBLISHED',
    realPaymentsEnabled: false,
    contactEmail: 'malay-house-pilot@ntrip.invalid',
    tagline: {
      'vi-VN': 'Ẩm thực Malaysia bản địa · Đặt bàn & vận hành bếp KDS (Bản nháp)',
      en: 'Malaysian culinary dining · Table booking & KDS kitchen flow (Draft)',
      'zh-CN': '马来西亚风味餐厅 · 餐桌预订与后厨 KDS 流转（草案）',
      'ja-JP': 'マレーシア料理 · 席予約＆キッチンKDS運用（下書き）',
      'ko-KR': '말레이시아 요리 전문점 · 테이블 예약 & 주방 KDS 흐름 (초안)',
      'es-419': 'Cocina malasia · Reserva de mesa y flujo KDS de cocina (Borrador)',
    },
    workflowSummary: {
      'vi-VN': 'Đặt bàn theo khung giờ · Order POS/QR · Chia bill chính xác VND',
      en: 'Time-slot table booking · POS/QR order entry · Exact VND bill split',
      'zh-CN': '分时段订桌 · POS/QR 点单 · VND 精确分账',
      'ja-JP': '時間指定予約 · POS/QR注文 · VND精算割り勘',
      'ko-KR': '시간대별 좌석 예약 · POS/QR 주문 · VND 정확 분할 정산',
      'es-419': 'Reserva por horario · Comandas POS/QR · División exacta en VND',
    },
    branch: {
      id: 'mh-br-01',
      code: 'MH-HCM-01',
      name: 'Malay House — District 1 (Draft)',
      address: 'Khu trung tâm Quận 1, TP.HCM (tọa độ mẫu OSM)',
      city: 'TP. Hồ Chí Minh',
      lat: 10.776889,
      lng: 106.700806,
      openingHours: '10:30 – 22:30',
      capacityLabel: '64 seats',
    },
    offerings: [
      {
        id: 'mh-m-01',
        category: 'signature',
        name: {
          'vi-VN': 'Nasi Lemak Hoàng Gia',
          en: 'Royal Nasi Lemak Platter',
          'zh-CN': '皇家椰浆饭套餐',
          'ja-JP': 'ロイヤル・ナシレマ',
          'ko-KR': '로얄 나시레막 플래터',
          'es-419': 'Plato Royal Nasi Lemak',
        },
        description: {
          'vi-VN': 'Cơm nước cốt dừa lá dứa kèm sambal cay nhẹ, cá cơm giòn và trứng.',
          en: 'Pandan coconut rice with house sambal, crispy anchovies, and egg.',
          'zh-CN': '班兰椰浆饭配自制参巴酱、香脆江鱼仔与鸡蛋。',
          'ja-JP': 'パンダン香るココナッツライスにサンバルと小魚を添えて。',
          'ko-KR': '판단 코코넛 밥과 수제 삼발, 바삭한 멸치와 계란.',
          'es-419': 'Arroz de coco y pandan con sambal casero, anchoas crujientes y huevo.',
        },
        priceVnd: 135_000,
        available: true,
      },
      {
        id: 'mh-m-02',
        category: 'grill',
        name: {
          'vi-VN': 'Satay Gà Sốt Đậu Phộng',
          en: 'Chicken Satay with Peanut Sauce',
          'zh-CN': '鸡肉沙嗲配花生酱',
          'ja-JP': 'チキンサテ ピーナッツソース',
          'ko-KR': '치킨 사테 & 땅콩 소스',
          'es-419': 'Satay de Pollo con Salsa de Maní',
        },
        description: {
          'vi-VN': '6 xiên gà ướp sả nướng than hoa kèm dưa leo và bánh gạo.',
          en: 'Six charcoal-grilled lemongrass skewers with cucumber and ketupat.',
          'zh-CN': '六串香茅炭烤鸡肉串配黄瓜与米糕。',
          'ja-JP': '炭火焼きレモングラス串6本、きゅうりとケトゥパット付き。',
          'ko-KR': '레몬그라스 숯불 닭꼬치 6개, 오이 및 떡 포함.',
          'es-419': 'Seis brochetas a la brasa con limoncillo, pepino y pastel de arroz.',
        },
        priceVnd: 115_000,
        available: true,
      },
      {
        id: 'mh-m-03',
        category: 'beverage',
        name: {
          'vi-VN': 'Teh Tarik Kéo Tay',
          en: 'Hand-Pulled Teh Tarik',
          'zh-CN': '手拉马来西亚奶茶',
          'ja-JP': 'ハンドプル・テタレ',
          'ko-KR': '수제 테타릭 밀크티',
          'es-419': 'Teh Tarik Batido a Mano',
        },
        description: {
          'vi-VN': 'Trà đen béo mịn tạo bọt truyền thống, dùng nóng hoặc đá.',
          en: 'Frothy traditional Malaysian milk tea served hot or iced.',
          'zh-CN': '丝滑拉沫传统马来奶茶，可选冷热。',
          'ja-JP': 'きめ細かい泡立ちの伝統マレーシアミルクティー。',
          'ko-KR': '부드러운 거품의 전통 말레이시아 밀크티 (핫/아이스).',
          'es-419': 'Té con leche malasio espumoso, frío o caliente.',
        },
        priceVnd: 45_000,
        available: true,
      },
    ],
    promoDraft: {
      code: 'MALAY-PILOT-10',
      discountLabel: '10%',
      title: {
        'vi-VN': 'Ưu đãi bàn đặt trước 10% (Bản nháp)',
        en: 'Pre-booked table 10% off (Draft)',
        'zh-CN': '提前订桌 9 折（草案）',
        'ja-JP': '事前予約テーブル10%オフ（下書き）',
        'ko-KR': '사전 테이블 예약 10% 할인 (초안)',
        'es-419': '10% desc. por reserva previa (Borrador)',
      },
      status: 'DRAFT_ONLY',
      active: false,
    },
    readinessChecklist: [
      {
        id: 'menu_kds',
        label: {
          'vi-VN': 'Thực đơn phân món bếp & ticket KDS',
          en: 'Categorized menu & KDS kitchen ticket flow',
          'zh-CN': '分类菜单与后厨 KDS 流程',
          'ja-JP': 'カテゴリ別メニューとKDS連携',
          'ko-KR': '분류 메뉴 및 주방 KDS 티켓 흐름',
          'es-419': 'Menú por categorías y flujo KDS',
        },
        ready: true,
      },
      {
        id: 'table_split',
        label: {
          'vi-VN': 'Đặt bàn theo khung giờ & chia bill VND',
          en: 'Time-slot booking & exact VND bill split',
          'zh-CN': '分时段预订与精确分账',
          'ja-JP': '時間枠予約とVND割り勘',
          'ko-KR': '시간대별 예약 및 정확한 VND 분할 정산',
          'es-419': 'Reserva por horario y división VND',
        },
        ready: true,
      },
      {
        id: 'gate',
        label: {
          'vi-VN': 'Thanh toán thật & phát hành công khai (ĐANG KHÓA)',
          en: 'Real payments & live launch (LOCKED OFF)',
          'zh-CN': '真实支付与公开发布（已锁定关闭）',
          'ja-JP': '実決済・公開配信（ロック中・OFF）',
          'ko-KR': '실결제 및 실제 게시 (잠금 OFF)',
          'es-419': 'Pagos reales y lanzamiento (BLOQUEADO OFF)',
        },
        ready: false,
      },
    ],
  },
  {
    id: 'vivora',
    slug: 'vivora-pilot',
    brandName: 'VIVORA',
    legalEntityNote: 'Customer Zero Wellness & Spa Blueprint',
    industryCode: 'IND-18',
    businessModel: 'SPA_BOOKING',
    provenance: 'SYNTHETIC_PILOT',
    publicationStatus: 'DRAFT_NOT_PUBLISHED',
    realPaymentsEnabled: false,
    contactEmail: 'vivora-pilot@ntrip.invalid',
    tagline: {
      'vi-VN': 'Spa & Trị liệu phục hồi · Lịch hẹn kỹ thuật viên & phòng riêng (Bản nháp)',
      en: 'Wellness & Spa sanctuary · Therapist & room scheduling (Draft)',
      'zh-CN': '水疗与身心疗愈 · 技师与包间排班（草案）',
      'ja-JP': 'ウェルネス＆スパ · セラピスト・個室予約（下書き）',
      'ko-KR': '웰니스 & 스파 · 테라피스트 및 룸 스케줄링 (초안)',
      'es-419': 'Spa y bienestar · Agenda de terapeutas y cabinas (Borrador)',
    },
    workflowSummary: {
      'vi-VN': 'Chọn liệu trình · Gán kỹ thuật viên & phòng tránh trùng lịch · Check-in',
      en: 'Treatment selection · Conflict-free therapist & room slot · Check-in',
      'zh-CN': '选择疗程 · 技师与房间防冲突排班 · 到店签到',
      'ja-JP': '施術選択 · 重複防止シフト割当 · チェックイン',
      'ko-KR': '케어 선택 · 테라피스트/룸 중복 방지 배정 · 체크인',
      'es-419': 'Selección de tratamiento · Asignación sin conflictos · Check-in',
    },
    branch: {
      id: 'vv-br-01',
      code: 'VV-DN-01',
      name: 'VIVORA Wellness — Da Nang (Draft)',
      address: 'Khu ven sông Hàn, Đà Nẵng (tọa độ mẫu OSM)',
      city: 'Đà Nẵng',
      lat: 16.067782,
      lng: 108.220833,
      openingHours: '09:00 – 21:30',
      capacityLabel: '8 treatment rooms',
    },
    offerings: [
      {
        id: 'vv-s-01',
        category: 'massage',
        name: {
          'vi-VN': 'Trị liệu Thảo mộc 60 phút',
          en: 'Herbal Recovery Therapy (60m)',
          'zh-CN': '草本舒缓疗愈 60 分钟',
          'ja-JP': 'ハーバルリカバリー 60分',
          'ko-KR': '허벌 리커버리 테라피 (60분)',
          'es-419': 'Terapia Herbal de Recuperación (60m)',
        },
        description: {
          'vi-VN': 'Kết hợp túi thảo dược ấm và tinh dầu sả chanh tự nhiên.',
          en: 'Warm herbal compress with natural lemongrass essential oil.',
          'zh-CN': '温热草本包搭配天然香茅精油舒缓筋骨。',
          'ja-JP': '温かいハーブボールとレモングラス精油の施術。',
          'ko-KR': '따뜻한 허브 볼과 천연 레몬그라스 오일 케어.',
          'es-419': 'Compresa herbal tibia con aceite esencial de limoncillo.',
        },
        priceVnd: 580_000,
        available: true,
      },
      {
        id: 'vv-s-02',
        category: 'facial',
        name: {
          'vi-VN': 'Chăm sóc da Cấp ẩm Khoáng',
          en: 'Mineral Hydration Facial (75m)',
          'zh-CN': '矿物质深层补水护理 75 分钟',
          'ja-JP': 'ミネラル保湿フェイシャル 75分',
          'ko-KR': '미네랄 수분 페이셜 (75분)',
          'es-419': 'Facial Hidratante Mineral (75m)',
        },
        description: {
          'vi-VN': 'Làm sạch dịu nhẹ và phục hồi hàng rào ẩm sau chuyến đi.',
          en: 'Gentle cleansing and deep moisture recovery after travel.',
          'zh-CN': '温和清洁与旅行后深层补水修护。',
          'ja-JP': '旅後の肌を整える保湿集中ケア。',
          'ko-KR': '여행 후 피부를 진정시키는 집중 수분 관리.',
          'es-419': 'Limpieza suave y recuperación profunda post-viaje.',
        },
        priceVnd: 720_000,
        available: true,
      },
    ],
    promoDraft: {
      code: 'VIVORA-PILOT-15',
      discountLabel: '15%',
      title: {
        'vi-VN': 'Giảm 15% khung giờ trưa (Bản nháp)',
        en: 'Midday wellness slot 15% off (Draft)',
        'zh-CN': '午间护理时段 85 折（草案）',
        'ja-JP': '平日昼枠 15%オフ（下書き）',
        'ko-KR': '평일 낮 타임 15% 할인 (초안)',
        'es-419': '15% desc. turno mediodía (Borrador)',
      },
      status: 'DRAFT_ONLY',
      active: false,
    },
    readinessChecklist: [
      {
        id: 'slot_guard',
        label: {
          'vi-VN': 'Ràng buộc trùng kỹ thuật viên & phòng trị liệu',
          en: 'Therapist & room conflict protection',
          'zh-CN': '技师与包间时间冲突校验',
          'ja-JP': 'セラピスト・個室の重複予約防止',
          'ko-KR': '테라피스트 및 룸 중복 방지 검증',
          'es-419': 'Protección de conflictos de terapeuta y cabina',
        },
        ready: true,
      },
      {
        id: 'gate',
        label: {
          'vi-VN': 'Thanh toán thật & phát hành công khai (ĐANG KHÓA)',
          en: 'Real payments & live launch (LOCKED OFF)',
          'zh-CN': '真实支付与公开发布（已锁定关闭）',
          'ja-JP': '実決済・公開配信（ロック中・OFF）',
          'ko-KR': '실결제 및 실제 게시 (잠금 OFF)',
          'es-419': 'Pagos reales y lanzamiento (BLOQUEADO OFF)',
        },
        ready: false,
      },
    ],
  },
  {
    id: 'bakera',
    slug: 'bakera-pilot',
    brandName: 'BAKERA',
    legalEntityNote: 'Customer Zero Artisan Bakery Blueprint',
    industryCode: 'IND-13',
    businessModel: 'BAKERY_PREORDER',
    provenance: 'SYNTHETIC_PILOT',
    publicationStatus: 'DRAFT_NOT_PUBLISHED',
    realPaymentsEnabled: false,
    contactEmail: 'bakera-pilot@ntrip.invalid',
    tagline: {
      'vi-VN': 'Tiệm bánh thủ công · Đặt trước & nhận theo khung giờ (Bản nháp)',
      en: 'Artisan bakery · Pre-order & scheduled pickup slots (Draft)',
      'zh-CN': '手工烘焙坊 · 预订下单与定时自提（草案）',
      'ja-JP': 'アルチザンベーカリー · 事前注文＆時間指定受取（下書き）',
      'ko-KR': '아티잔 베이커리 · 사전 주문 & 픽업 시간 예약 (초안)',
      'es-419': 'Panadería artesanal · Preventa y recogida programada (Borrador)',
    },
    workflowSummary: {
      'vi-VN': 'Chọn mẻ bánh · Khóa khung giờ nhận bánh · Thông báo sẵn sàng tại quầy',
      en: 'Select bake batch · Lock pickup time slot · Ready-at-counter handoff',
      'zh-CN': '选择出炉批次 · 锁定自提时段 · 柜台取货提醒',
      'ja-JP': '焼き上がり選択 · 受取枠予約 · カウンター受渡',
      'ko-KR': '베이킹 배치 선택 · 픽업 시간 확정 · 카운터 수령',
      'es-419': 'Elegir horneado · Reservar franja de recogida · Entrega en mostrador',
    },
    branch: {
      id: 'bk-br-01',
      code: 'BK-HN-01',
      name: 'BAKERA — Hoan Kiem (Draft)',
      address: 'Khu vực Hoàn Kiếm, Hà Nội (tọa độ mẫu OSM)',
      city: 'Hà Nội',
      lat: 21.028511,
      lng: 105.854167,
      openingHours: '06:30 – 20:00',
      capacityLabel: 'Daily batches: 3',
    },
    offerings: [
      {
        id: 'bk-p-01',
        category: 'sourdough',
        name: {
          'vi-VN': 'Sourdough Nguyên Cám',
          en: 'Wholegrain Country Sourdough',
          'zh-CN': '全麦乡村酸种面包',
          'ja-JP': '全粒粉カントリーサワードゥ',
          'ko-KR': '통밀 컨트리 사워도우',
          'es-419': 'Masa Madre Integral Artesanal',
        },
        description: {
          'vi-VN': 'Ủ men tự nhiên 24 giờ, vỏ giòn ruột mềm thơm.',
          en: '24-hour naturally leavened loaf with crisp crust.',
          'zh-CN': '24 小时天然发酵，外脆内软麦香浓郁。',
          'ja-JP': '24時間天然酵母発酵の香ばしいカンパーニュ。',
          'ko-KR': '24시간 천연 발효로 겉바속촉한 식감.',
          'es-419': 'Fermentación natural de 24 horas con corteza crujiente.',
        },
        priceVnd: 95_000,
        available: true,
      },
      {
        id: 'bk-p-02',
        category: 'pastry',
        name: {
          'vi-VN': 'Hộp 4 Bánh Croissant & Pain au Chocolat',
          en: 'Box of 4 Butter Viennoiserie',
          'zh-CN': '黄油可颂巧克力卷礼盒（4枚）',
          'ja-JP': 'バターヴィエノワズリー 4個ボックス',
          'ko-KR': '버터 페이스트리 4구 박스',
          'es-419': 'Caja de 4 Viennoiserie de Mantequilla',
        },
        description: {
          'vi-VN': 'Gói quà mang đi buổi sáng, nướng mới mỗi mẻ.',
          en: 'Freshly baked gift box ideal for morning pickup.',
          'zh-CN': '清晨现烤外带礼盒，适合早餐分享。',
          'ja-JP': '朝のテイクアウトに最適な焼きたてボックス。',
          'ko-KR': '아침 픽업에 좋은 갓 구운 기프트 박스.',
          'es-419': 'Caja recién horneada ideal para recoger por la mañana.',
        },
        priceVnd: 185_000,
        available: true,
      },
    ],
    promoDraft: {
      code: 'BAKERA-MORNING',
      discountLabel: '10%',
      title: {
        'vi-VN': 'Đặt trước sáng sớm giảm 10% (Bản nháp)',
        en: 'Morning pre-order 10% off (Draft)',
        'zh-CN': '早间预订 9 折（草案）',
        'ja-JP': 'モーニング事前予約 10%オフ（下書き）',
        'ko-KR': '모닝 사전 주문 10% 할인 (초안)',
        'es-419': 'Preventa matutina 10% desc. (Borrador)',
      },
      status: 'DRAFT_ONLY',
      active: false,
    },
    readinessChecklist: [
      {
        id: 'pickup_slots',
        label: {
          'vi-VN': 'Lịch mẻ bánh & khung giờ nhận hàng',
          en: 'Bake batches & scheduled pickup windows',
          'zh-CN': '出炉批次与预约自提时段',
          'ja-JP': '焼き上がり管理と受取枠予約',
          'ko-KR': '베이킹 배치 및 픽업 시간 관리',
          'es-419': 'Lotes de horneado y franjas de recogida',
        },
        ready: true,
      },
      {
        id: 'gate',
        label: {
          'vi-VN': 'Thanh toán thật & phát hành công khai (ĐANG KHÓA)',
          en: 'Real payments & live launch (LOCKED OFF)',
          'zh-CN': '真实支付与公开发布（已锁定关闭）',
          'ja-JP': '実決済・公開配信（ロック中・OFF）',
          'ko-KR': '실결제 및 실제 게시 (잠금 OFF)',
          'es-419': 'Pagos reales y lanzamiento (BLOQUEADO OFF)',
        },
        ready: false,
      },
    ],
  },
  {
    id: 'nestra',
    slug: 'nestra-pilot',
    brandName: 'NESTRA',
    legalEntityNote: 'Customer Zero Boutique Stay & PMS Blueprint',
    industryCode: 'IND-02',
    businessModel: 'STAY_PMS',
    provenance: 'SYNTHETIC_PILOT',
    publicationStatus: 'DRAFT_NOT_PUBLISHED',
    realPaymentsEnabled: false,
    contactEmail: 'nestra-pilot@ntrip.invalid',
    tagline: {
      'vi-VN': 'Lưu trú boutique · Đặt phòng, buồng phòng & folio PMS (Bản nháp)',
      en: 'Boutique stay · Room booking, housekeeping & PMS folio (Draft)',
      'zh-CN': '精品住宿 · 房态管理、客房清洁与 PMS 账单（草案）',
      'ja-JP': 'ブティックステイ · 客室予約・清掃＆PMSフォリオ（下書き）',
      'ko-KR': '부티크 스테이 · 객실 예약, 하우스키핑 & PMS 폴리오 (초안)',
      'es-419': 'Estancia boutique · Reserva, limpieza y folio PMS (Borrador)',
    },
    workflowSummary: {
      'vi-VN': 'Check-in / Check-out · Trạng thái CLEAN/OCCUPIED/DIRTY · Ghi nhận folio VND',
      en: 'Check-in / Check-out · CLEAN/OCCUPIED/DIRTY tracking · Integer VND folio',
      'zh-CN': '入住/退房 · 房态流转 · VND 整数账单入账',
      'ja-JP': 'チェックイン/アウト · 清掃状態管理 · VNDフォリオ記帳',
      'ko-KR': '체크인/체크아웃 · 객실 상태 전환 · 정수 VND 폴리오',
      'es-419': 'Check-in/out · Estado de habitación · Folio en VND entero',
    },
    branch: {
      id: 'ns-br-01',
      code: 'NS-PQ-01',
      name: 'NESTRA Pine & Sea — Phu Quoc (Draft)',
      address: 'Khu Dương Đông, Phú Quốc (tọa độ mẫu OSM)',
      city: 'Phú Quốc',
      lat: 10.218691,
      lng: 103.959221,
      openingHours: '24/7 Front Desk',
      capacityLabel: '18 boutique rooms',
    },
    offerings: [
      {
        id: 'ns-r-01',
        category: 'room',
        name: {
          'vi-VN': 'Phòng Deluxe Hướng Vườn',
          en: 'Garden View Deluxe Room',
          'zh-CN': '园景豪华客房',
          'ja-JP': 'ガーデンビュー・デラックス',
          'ko-KR': '가든 뷰 디럭스 룸',
          'es-419': 'Habitación Deluxe Vista al Jardín',
        },
        description: {
          'vi-VN': '32m², ban công thoáng, hỗ trợ nhận phòng linh hoạt.',
          en: '32 sqm with private balcony and flexible check-in.',
          'zh-CN': '32㎡ 独立阳台，支持灵活入住。',
          'ja-JP': '32㎡バルコニー付き、柔軟なチェックイン対応。',
          'ko-KR': '32㎡ 전용 발코니, 유연한 체크인 지원.',
          'es-419': '32 m² con balcón privado y check-in flexible.',
        },
        priceVnd: 1_450_000,
        available: true,
      },
      {
        id: 'ns-r-02',
        category: 'suite',
        name: {
          'vi-VN': 'Suite Hoàng Hôn Biển',
          en: 'Sunset Sea Suite',
          'zh-CN': '海景日落套房',
          'ja-JP': 'サンセット・シースイート',
          'ko-KR': '선셋 시 스위트',
          'es-419': 'Suite Atardecer frente al Mar',
        },
        description: {
          'vi-VN': '48m², bồn tắm thư giãn và gói bữa sáng bản địa.',
          en: '48 sqm with soaking tub and local breakfast option.',
          'zh-CN': '48㎡ 浴缸配本地早餐选择。',
          'ja-JP': '48㎡ バスタブ＆ローカル朝食付き。',
          'ko-KR': '48㎡ 욕조 및 로컬 조식 옵션 포함.',
          'es-419': '48 m² con bañera y opción de desayuno local.',
        },
        priceVnd: 2_650_000,
        available: true,
      },
    ],
    promoDraft: {
      code: 'NESTRA-STAY-2N',
      discountLabel: '12%',
      title: {
        'vi-VN': 'Ưu đãi lưu trú từ 2 đêm 12% (Bản nháp)',
        en: '2-night stay bundle 12% off (Draft)',
        'zh-CN': '连住 2 晚 88 折（草案）',
        'ja-JP': '2連泊プラン 12%オフ（下書き）',
        'ko-KR': '2박 연박 패키지 12% 할인 (초안)',
        'es-419': 'Estancia de 2 noches 12% desc. (Borrador)',
      },
      status: 'DRAFT_ONLY',
      active: false,
    },
    readinessChecklist: [
      {
        id: 'pms_folio',
        label: {
          'vi-VN': 'Sơ đồ phòng, buồng phòng & ghi nhận folio PMS',
          en: 'Room board, housekeeping & PMS folio posting',
          'zh-CN': '房态看板、客房清洁与 PMS 账单',
          'ja-JP': '客室ボード・清掃管理・PMSフォリオ',
          'ko-KR': '객실 보드, 하우스키핑 및 PMS 폴리오',
          'es-419': 'Tablero PMS, limpieza y folio',
        },
        ready: true,
      },
      {
        id: 'gate',
        label: {
          'vi-VN': 'Thanh toán thật & phát hành công khai (ĐANG KHÓA)',
          en: 'Real payments & live launch (LOCKED OFF)',
          'zh-CN': '真实支付与公开发布（已锁定关闭）',
          'ja-JP': '実決済・公開配信（ロック中・OFF）',
          'ko-KR': '실결제 및 실제 게시 (잠금 OFF)',
          'es-419': 'Pagos reales y lanzamiento (BLOQUEADO OFF)',
        },
        ready: false,
      },
    ],
  },
] as const;

export function getCustomerZeroBlueprint(id: CustomerZeroId): CustomerZeroBlueprint {
  return CUSTOMER_ZERO_BLUEPRINTS_V85.find((b) => b.id === id) ?? CUSTOMER_ZERO_BLUEPRINTS_V85[0];
}

export const CUSTOMER_ZERO_UI_COPY_V85: Record<
  UnifiedLocaleCode,
  {
    selectorLabel: string;
    legalEntityLabel: string;
    qrCardTitle: string;
    qrOfflineNote: string;
    copyLinkBtn: string;
    copiedLinkMsg: string;
    promoDraftLabel: string;
  }
> = {
  'vi-VN': {
    selectorLabel: 'Chọn mô hình Customer Zero (5)',
    legalEntityLabel: 'Pháp nhân / Hồ sơ',
    qrCardTitle: 'Mã QR chuẩn (quét camera)',
    qrOfflineNote: 'Mã QR chuẩn ISO/IEC 18004 — quét trực tiếp bằng camera điện thoại (chỉ mở bản nháp).',
    copyLinkBtn: 'Sao chép liên kết',
    copiedLinkMsg: 'Đã sao chép liên kết gian hàng nháp.',
    promoDraftLabel: 'Mã ưu đãi nháp',
  },
  en: {
    selectorLabel: 'Select Customer Zero Model (5)',
    legalEntityLabel: 'Entity / Profile',
    qrCardTitle: 'Standard QR Code (Camera)',
    qrOfflineNote: 'Standard ISO/IEC 18004 QR code — scannable by any phone camera (draft preview URL).',
    copyLinkBtn: 'Copy Share Link',
    copiedLinkMsg: 'Draft storefront share link copied.',
    promoDraftLabel: 'Draft promo code',
  },
  'zh-CN': {
    selectorLabel: '选择 Customer Zero 模型 (5)',
    legalEntityLabel: '主体 / 档案',
    qrCardTitle: '标准二维码（相机扫码）',
    qrOfflineNote: '标准 ISO/IEC 18004 二维码，支持手机相机直接扫码（草案链接）。',
    copyLinkBtn: '复制分享链接',
    copiedLinkMsg: '已复制草案店铺分享链接。',
    promoDraftLabel: '优惠券草案代码',
  },
  'ja-JP': {
    selectorLabel: 'Customer Zero モデル選択 (5)',
    legalEntityLabel: '法人・プロフィール',
    qrCardTitle: '標準QRコード（カメラ読取）',
    qrOfflineNote: 'ISO/IEC 18004 標準QRコード — スマホカメラで読取可能（下書きURL）。',
    copyLinkBtn: '共有リンクをコピー',
    copiedLinkMsg: '下書き店舗リンクをコピーしました。',
    promoDraftLabel: '下書きプロモコード',
  },
  'ko-KR': {
    selectorLabel: 'Customer Zero 모델 선택 (5)',
    legalEntityLabel: '법인 / 프로필',
    qrCardTitle: '표준 QR 코드 (카메라 스캔)',
    qrOfflineNote: 'ISO/IEC 18004 표준 QR 코드 — 휴대폰 카메라로 스캔 가능 (초안 URL).',
    copyLinkBtn: '공유 링크 복사',
    copiedLinkMsg: '초안 스토어프론트 링크가 복사되었습니다.',
    promoDraftLabel: '초안 프로모션 코드',
  },
  'es-419': {
    selectorLabel: 'Elegir modelo Customer Zero (5)',
    legalEntityLabel: 'Entidad / Perfil',
    qrCardTitle: 'Código QR estándar (Cámara)',
    qrOfflineNote: 'Código QR ISO/IEC 18004 escaneable con la cámara del teléfono (URL borrador).',
    copyLinkBtn: 'Copiar enlace',
    copiedLinkMsg: 'Enlace de tienda en borrador copiado.',
    promoDraftLabel: 'Código promo borrador',
  },
};
