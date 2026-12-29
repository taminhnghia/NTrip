import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { findCanonicalItemBySlug } from '@/services/canonicalCatalogService';
import { getDestinationBySlug } from '@/data/destinations';
import { getPartnerById } from '@/data/partnersData';
import { buildExternalDirectionsUrl } from '@/config/mapConfig';
import { NTripSmartMapCanvas } from '@/components/maps/NTripSmartMapCanvas';
import { RelatedModulesSection } from '@/components/common/RelatedModulesSection';
import { EntityNotFound } from '@/components/common/EntityStates';
import { MediaGalleryLightbox } from '@/components/marketplace/MediaGalleryLightbox';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripStore } from '@/stores/useNTripStore';
import type { BusinessIndustryKey } from '@/config/businessRuleRegistry';
import type { InterlinkModuleKey } from '@/services/interlinkService';
import type { ListingEligibilityState } from '@/services/listingCompletenessEngine';
import type { UiLocale } from '@/locales/loader';
import type { MarketplaceServiceType } from '@/types';

const DEFAULT_BOOK_DATE = format(addDays(new Date(), 3), 'yyyy-MM-dd');

const INDUSTRY_TO_LIST_ROUTE: Record<BusinessIndustryKey, string> = {
  coffee: '/coffee',
  restaurant: '/restaurants',
  wellness: '/wellness',
  stay: '/stays',
  tour: '/tours',
  mobility: '/rentals',
  workshop: '/workshops',
  ticket: '/tickets',
  local_retail: '/local-products',
  package: '/packages',
};

const INDUSTRY_TO_INTERLINK_MODULE: Record<BusinessIndustryKey, InterlinkModuleKey> = {
  coffee: 'coffee',
  restaurant: 'restaurant',
  wellness: 'wellness',
  stay: 'stay',
  tour: 'tour',
  mobility: 'vehicle',
  workshop: 'workshop',
  ticket: 'ticket',
  local_retail: 'local_product',
  package: 'package',
};

const INDUSTRY_TO_CART_SERVICE_TYPE: Record<BusinessIndustryKey, MarketplaceServiceType> = {
  coffee: 'COFFEE_VOUCHER',
  restaurant: 'RESTAURANT',
  wellness: 'WELLNESS',
  stay: 'ACCOMMODATION',
  tour: 'TOUR',
  mobility: 'MOTORBIKE_RENTAL',
  workshop: 'LOCAL_EXPERIENCE',
  ticket: 'ATTRACTION_TICKET',
  local_retail: 'LOCAL_PRODUCT',
  package: 'PACKAGE',
};

const COPY: Record<
  UiLocale,
  {
    notFoundTitle: string;
    notFoundDesc: string;
    backCatalog: string;
    searchAll: string;
    mediaNote: string;
    highlightsTitle: string;
    amenitiesTitle: string;
    policyTitle: string;
    contactTitle: string;
    completenessTitle: string;
    missingPrefix: string;
    mapListingCoords: string;
    mapDestCenter: string;
    directions: string;
    hoursLabel: string;
    capacityLabel: string;
    addressLabel: string;
    addressMissing: string;
    hoursMissing: string;
    syntheticBadge: string;
    simulatedAddCart: string;
    simulatedBuyNow: string;
    checkoutBlockedBtn: string;
    checkoutReadyNote: string;
    checkoutBlockedTitle: string;
    browseOthers: string;
    openMap: string;
    qtyLabel: string;
    dateLabel: string;
    addedMsg: string;
    demoNotice: string;
    states: Record<ListingEligibilityState, { label: string; desc: string }>;
  }
> = {
  vi: {
    notFoundTitle: 'Không tìm thấy bản ghi danh mục',
    notFoundDesc: 'Mục này không tồn tại hoặc không khớp phân hệ. NTrip không thay thế bằng một đơn vị cung cấp khác.',
    backCatalog: 'Quay lại danh mục',
    searchAll: 'Tìm kiếm toàn hệ sinh thái',
    mediaNote: 'Hình ảnh minh họa dùng cho môi trường demo (synthetic demo provider).',
    highlightsTitle: 'Thông tin & cấu hình chuyên ngành',
    amenitiesTitle: 'Tiện ích & hình thức phục vụ',
    policyTitle: 'Chính sách đặt dịch vụ & hoàn hủy',
    contactTitle: 'Liên hệ chi nhánh (mô phỏng)',
    completenessTitle: 'Mức độ hoàn thiện hồ sơ',
    missingPrefix: 'Thiếu trường bắt buộc:',
    mapListingCoords: 'Tọa độ cấp bản ghi (demo)',
    mapDestCenter: 'Tâm điểm đến (chưa có tọa độ chính xác)',
    directions: 'Chỉ đường',
    hoursLabel: 'Giờ hoạt động',
    capacityLabel: 'Sức chứa / tồn kho',
    addressLabel: 'Địa chỉ',
    addressMissing: 'Chưa cập nhật địa chỉ',
    hoursMissing: 'Chưa cập nhật giờ mở cửa',
    syntheticBadge: 'Nhà cung cấp mẫu · Chưa xác minh thực tế',
    simulatedAddCart: 'Thêm vào giỏ hàng (Demo)',
    simulatedBuyNow: 'Đặt thử ngay (Mô phỏng)',
    checkoutBlockedBtn: 'Thanh toán tạm khóa',
    checkoutReadyNote: 'Hồ sơ demo đầy đủ — cho phép đặt thử mô phỏng (không thu tiền thật).',
    checkoutBlockedTitle: 'Không mở đặt dịch vụ trực tuyến',
    browseOthers: 'Xem dịch vụ cùng phân hệ tại',
    openMap: 'Mở bản đồ khu vực',
    qtyLabel: 'Số lượng',
    dateLabel: 'Ngày sử dụng',
    addedMsg: 'Đã thêm vào giỏ hàng mô phỏng',
    demoNotice: 'Chế độ PUBLIC_DEMO / COMMERCIAL_DISABLED — không phát sinh giao dịch thật.',
    states: {
      TRANSACTION_READY: { label: 'Sẵn sàng đặt thử (Demo)', desc: 'Hồ sơ demo đủ 16 tiêu chí bắt buộc.' },
      DISCOVERY_ONLY: { label: 'Chỉ khám phá', desc: 'Hiển thị thông tin tham khảo, chưa mở đặt chỗ trực tuyến.' },
      PROFILE_INCOMPLETE: { label: 'Hồ sơ chưa đầy đủ', desc: 'Thiếu dữ liệu vận hành nên tạm khóa đặt dịch vụ.' },
      TEMPORARILY_UNAVAILABLE: { label: 'Tạm ngưng phục vụ', desc: 'Hết hàng hoặc tạm đóng cửa bảo trì.' },
      SUSPENDED: { label: 'Đang tạm khóa', desc: 'Mục này đang bị ẩn hoặc chờ kiểm duyệt lại.' },
    },
  },
  en: {
    notFoundTitle: 'Catalog record not found',
    notFoundDesc: 'This listing does not exist or does not match the requested industry. NTrip never substitutes another provider.',
    backCatalog: 'Back to catalog',
    searchAll: 'Search full ecosystem',
    mediaNote: 'Illustrative demo media for a synthetic provider record.',
    highlightsTitle: 'Industry storefront details',
    amenitiesTitle: 'Amenities & fulfillment options',
    policyTitle: 'Booking & cancellation policy',
    contactTitle: 'Branch contact (simulated)',
    completenessTitle: 'Listing completeness',
    missingPrefix: 'Missing fields:',
    mapListingCoords: 'Listing-level coordinates (demo)',
    mapDestCenter: 'Destination center (exact pin pending)',
    directions: 'Directions',
    hoursLabel: 'Opening hours',
    capacityLabel: 'Capacity / stock',
    addressLabel: 'Address',
    addressMissing: 'Address pending',
    hoursMissing: 'Opening hours pending',
    syntheticBadge: 'Synthetic demo provider · Not a verified real business',
    simulatedAddCart: 'Add to cart (Demo)',
    simulatedBuyNow: 'Try simulated booking',
    checkoutBlockedBtn: 'Checkout locked',
    checkoutReadyNote: 'Complete demo listing — simulated checkout enabled (no real money charged).',
    checkoutBlockedTitle: 'Online booking unavailable',
    browseOthers: 'Explore more in',
    openMap: 'Open area map',
    qtyLabel: 'Quantity',
    dateLabel: 'Service date',
    addedMsg: 'Added to simulated cart',
    demoNotice: 'Mode PUBLIC_DEMO / COMMERCIAL_DISABLED — no real transactions occur.',
    states: {
      TRANSACTION_READY: { label: 'Ready (Demo)', desc: 'All 16 completeness checks passed for demo simulation.' },
      DISCOVERY_ONLY: { label: 'Discovery only', desc: 'Reference listing without online booking enabled.' },
      PROFILE_INCOMPLETE: { label: 'Incomplete profile', desc: 'Missing required operational data; booking locked.' },
      TEMPORARILY_UNAVAILABLE: { label: 'Temporarily unavailable', desc: 'Out of stock or paused for maintenance.' },
      SUSPENDED: { label: 'Suspended', desc: 'Hidden pending moderation review.' },
    },
  },
  zh: {
    notFoundTitle: '未找到目录记录',
    notFoundDesc: '该记录不存在或与行业分类不匹配。NTrip 不会自动替换为其他商家。',
    backCatalog: '返回目录',
    searchAll: '搜索全生态',
    mediaNote: '演示环境示意图片（合成演示商家）。',
    highlightsTitle: '行业详情与配置',
    amenitiesTitle: '设施与履约方式',
    policyTitle: '预订与取消政策',
    contactTitle: '门店联系（模拟）',
    completenessTitle: '资料完整度',
    missingPrefix: '缺少字段：',
    mapListingCoords: '房源/门店级坐标（演示）',
    mapDestCenter: '目的地中心点（待补充精确坐标）',
    directions: '导航',
    hoursLabel: '营业时间',
    capacityLabel: '容量 / 库存',
    addressLabel: '地址',
    addressMissing: '地址待补充',
    hoursMissing: '营业时间待补充',
    syntheticBadge: '合成演示商家 · 非实名认证实体店',
    simulatedAddCart: '加入购物车（演示）',
    simulatedBuyNow: '立即模拟预订',
    checkoutBlockedBtn: '暂停下单',
    checkoutReadyNote: '演示资料已完整 — 可进行模拟下单（不扣真实资金）。',
    checkoutBlockedTitle: '暂不开放线上预订',
    browseOthers: '查看更多同区域服务：',
    openMap: '打开区域地图',
    qtyLabel: '数量',
    dateLabel: '使用日期',
    addedMsg: '已加入模拟购物车',
    demoNotice: 'PUBLIC_DEMO / COMMERCIAL_DISABLED 模式 — 无真实交易。',
    states: {
      TRANSACTION_READY: { label: '可模拟下单（演示）', desc: '已通过全部16项完整度校验。' },
      DISCOVERY_ONLY: { label: '仅浏览', desc: '仅作参考展示，暂未开放预订。' },
      PROFILE_INCOMPLETE: { label: '资料不完整', desc: '缺少关键运营信息，已锁定下单。' },
      TEMPORARILY_UNAVAILABLE: { label: '暂不可用', desc: '缺货或临时维护中。' },
      SUSPENDED: { label: '已暂停', desc: '正在审核中或已下架。' },
    },
  },
  ja: {
    notFoundTitle: 'カタログ記録が見つかりません',
    notFoundDesc: '該当する商品・サービスが存在しません。NTrip は別の事業者に自動置換しません。',
    backCatalog: 'カタログに戻る',
    searchAll: '全体を検索',
    mediaNote: 'デモ環境用のイメージ画像（合成デモ事業者）。',
    highlightsTitle: '業種別の詳細・設定',
    amenitiesTitle: '設備・提供方式',
    policyTitle: '予約・キャンセル規定',
    contactTitle: '店舗連絡先（デモ）',
    completenessTitle: '情報充実度',
    missingPrefix: '未入力項目:',
    mapListingCoords: '施設単位の座標（デモ）',
    mapDestCenter: 'エリア中心座標（詳細位置は未設定）',
    directions: '経路案内',
    hoursLabel: '営業時間',
    capacityLabel: '定員 / 在庫',
    addressLabel: '住所',
    addressMissing: '住所未設定',
    hoursMissing: '営業時間未設定',
    syntheticBadge: 'デモ用事業者 · 実在確認済みではありません',
    simulatedAddCart: 'カートに追加（デモ）',
    simulatedBuyNow: 'デモ予約へ進む',
    checkoutBlockedBtn: '予約ロック中',
    checkoutReadyNote: 'デモ必須項目が揃っています（実際の決済は発生しません）。',
    checkoutBlockedTitle: 'オンライン予約は利用不可',
    browseOthers: '同エリアの他サービス:',
    openMap: 'エリア地図を開く',
    qtyLabel: '数量',
    dateLabel: '利用日',
    addedMsg: 'デモカートに追加しました',
    demoNotice: 'PUBLIC_DEMO / COMMERCIAL_DISABLED — 実取引は発生しません。',
    states: {
      TRANSACTION_READY: { label: 'デモ予約可能', desc: '16項目の完全性チェックを通過。' },
      DISCOVERY_ONLY: { label: '閲覧のみ', desc: '参考情報のみ掲載。予約は未対応。' },
      PROFILE_INCOMPLETE: { label: '情報未完了', desc: '必須情報が不足しているためロック中。' },
      TEMPORARILY_UNAVAILABLE: { label: '一時停止中', desc: '在庫切れまたはメンテナンス中。' },
      SUSPENDED: { label: '停止中', desc: '審査中または非公開状態。' },
    },
  },
  ko: {
    notFoundTitle: '카탈로그 항목을 찾을 수 없습니다',
    notFoundDesc: '해당 항목이 존재하지 않거나 요청한 업종과 일치하지 않습니다. NTrip은 다른 업체로 임의 대체하지 않습니다.',
    backCatalog: '카탈로그로 돌아가기',
    searchAll: '전체 생태계 검색',
    mediaNote: '데모 환경용 예시 이미지입니다 (합성 데모 제공업체).',
    highlightsTitle: '업종별 상세 정보 및 구성',
    amenitiesTitle: '편의시설 및 이용 방식',
    policyTitle: '예약 및 취소 정책',
    contactTitle: '지점 연락처 (시뮬레이션)',
    completenessTitle: '프로필 완성도',
    missingPrefix: '누락된 항목:',
    mapListingCoords: '개별 항목 좌표 (데모)',
    mapDestCenter: '여행지 중심 좌표 (정확한 핀 대기 중)',
    directions: '길찾기',
    hoursLabel: '운영 시간',
    capacityLabel: '수용 인원 / 재고',
    addressLabel: '주소',
    addressMissing: '주소 미등록',
    hoursMissing: '운영 시간 미등록',
    syntheticBadge: '합성 데모 제공업체 · 실제 인증 업체 아님',
    simulatedAddCart: '장바구니 담기 (데모)',
    simulatedBuyNow: '시뮬레이션 예약하기',
    checkoutBlockedBtn: '결제 잠금됨',
    checkoutReadyNote: '데모 필수 정보가 완료되었습니다 — 시뮬레이션 예약 가능 (실제 결제 없음).',
    checkoutBlockedTitle: '온라인 예약을 이용할 수 없습니다',
    browseOthers: '같은 지역 서비스 더 보기:',
    openMap: '지역 지도 열기',
    qtyLabel: '수량',
    dateLabel: '이용일',
    addedMsg: '시뮬레이션 장바구니에 추가되었습니다',
    demoNotice: 'PUBLIC_DEMO / COMMERCIAL_DISABLED 모드 — 실제 거래가 발생하지 않습니다.',
    states: {
      TRANSACTION_READY: { label: '데모 예약 가능', desc: '16개 필수 완성도 기준을 모두 통과했습니다.' },
      DISCOVERY_ONLY: { label: '탐색 전용', desc: '참고용 정보이며 온라인 예약은 지원하지 않습니다.' },
      PROFILE_INCOMPLETE: { label: '프로필 미완성', desc: '필수 운영 데이터가 부족하여 예약이 잠겨 있습니다.' },
      TEMPORARILY_UNAVAILABLE: { label: '일시 이용 불가', desc: '품절 또는 점검으로 일시 중단되었습니다.' },
      SUSPENDED: { label: '일시 정지됨', desc: '검토 대기 중이거나 숨김 처리된 항목입니다.' },
    },
  },
  es: {
    notFoundTitle: 'Registro del catálogo no encontrado',
    notFoundDesc: 'Este anuncio no existe o no coincide con la industria solicitada. NTrip nunca sustituye a otro proveedor.',
    backCatalog: 'Volver al catálogo',
    searchAll: 'Buscar en todo el ecosistema',
    mediaNote: 'Multimedia ilustrativa de demostración para un proveedor sintético.',
    highlightsTitle: 'Detalles y configuración de la industria',
    amenitiesTitle: 'Comodidades y opciones de servicio',
    policyTitle: 'Política de reserva y cancelación',
    contactTitle: 'Contacto de la sucursal (simulado)',
    completenessTitle: 'Nivel de integridad del perfil',
    missingPrefix: 'Campos faltantes:',
    mapListingCoords: 'Coordenadas del anuncio (demo)',
    mapDestCenter: 'Centro del destino (pin exacto pendiente)',
    directions: 'Cómo llegar',
    hoursLabel: 'Horario de atención',
    capacityLabel: 'Capacidad / stock',
    addressLabel: 'Dirección',
    addressMissing: 'Dirección pendiente',
    hoursMissing: 'Horario pendiente',
    syntheticBadge: 'Proveedor de demostración sintético · No verificado en el mundo real',
    simulatedAddCart: 'Agregar al carrito (Demo)',
    simulatedBuyNow: 'Probar reserva simulada',
    checkoutBlockedBtn: 'Pago bloqueado',
    checkoutReadyNote: 'Perfil de demostración completo — reserva simulada habilitada (sin cobro real).',
    checkoutBlockedTitle: 'Reserva en línea no disponible',
    browseOthers: 'Explorar más en',
    openMap: 'Abrir mapa del área',
    qtyLabel: 'Cantidad',
    dateLabel: 'Fecha del servicio',
    addedMsg: 'Agregado al carrito simulado',
    demoNotice: 'Modo PUBLIC_DEMO / COMMERCIAL_DISABLED — no ocurren transacciones reales.',
    states: {
      TRANSACTION_READY: { label: 'Listo (Demo)', desc: 'Aprobó las 16 verificaciones de integridad para simulación.' },
      DISCOVERY_ONLY: { label: 'Solo descubrimiento', desc: 'Registro de referencia sin reserva en línea.' },
      PROFILE_INCOMPLETE: { label: 'Perfil incompleto', desc: 'Faltan datos operativos obligatorios; reserva bloqueada.' },
      TEMPORARILY_UNAVAILABLE: { label: 'Temporalmente no disponible', desc: 'Agotado o en mantenimiento temporal.' },
      SUSPENDED: { label: 'Suspendido', desc: 'Oculto en espera de revisión de moderación.' },
    },
  },
};

function stateBadgeStyle(state: ListingEligibilityState): string {
  switch (state) {
    case 'TRANSACTION_READY':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'DISCOVERY_ONLY':
      return 'border-sky-200 bg-sky-50 text-sky-800';
    case 'PROFILE_INCOMPLETE':
      return 'border-amber-200 bg-amber-50 text-amber-900';
    case 'TEMPORARILY_UNAVAILABLE':
      return 'border-orange-200 bg-orange-50 text-orange-900';
    case 'SUSPENDED':
      return 'border-rose-200 bg-rose-50 text-rose-800';
  }
}

/**
 * NTrip V6.5.0 Rich Identity-Preserving Canonical Storefront Page (SMP62/63)
 * Renders the EXACT canonical catalog entity using structured industry details,
 * diverse gallery media, completeness status, honest coordinate precision,
 * and simulated-only checkout strictly gated by ListingCompletenessEngine.
 */
export function CatalogItemDetailPage() {
  const { industry = '', slug = '' } = useParams<{ industry: string; slug: string }>();
  const { locale, uiLocale, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [qty, setQty] = useState(1);
  const [date, setDate] = useState(DEFAULT_BOOK_DATE);

  const copy = COPY[uiLocale] ?? COPY.vi;
  const item = findCanonicalItemBySlug(slug);

  if (!item || (industry && item.industry !== industry)) {
    const fallbackList = INDUSTRY_TO_LIST_ROUTE[industry as BusinessIndustryKey] ?? '/search';
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-10">
        <EntityNotFound
          title={copy.notFoundTitle}
          description={copy.notFoundDesc}
          primaryTo={lp(fallbackList)}
          primaryLabel={copy.backCatalog}
          secondaryTo={lp('/search')}
          secondaryLabel={copy.searchAll}
        />
      </div>
    );
  }

  const dest = getDestinationBySlug(item.destinationSlug);
  const partner = getPartnerById(item.supplierId);
  const listRoute = `${INDUSTRY_TO_LIST_ROUTE[item.industry]}?dest=${encodeURIComponent(item.destinationSlug)}`;
  const directionsUrl = buildExternalDirectionsUrl(item.lat, item.lng, item.title[locale]);
  const { completeness } = item;
  const stateCopy = copy.states[completeness.listingState];
  const canSimulateCheckout = completeness.isSimulatedCheckoutPermitted;
  const maxQty =
    typeof item.stockCount === 'number' && item.stockCount > 0 ? Math.min(20, item.stockCount) : 10;
  const safeQty = Math.min(Math.max(1, qty), maxQty);
  const subtotalVnd = item.priceVnd * safeQty;

  const handleSimulatedAdd = (goCheckout: boolean) => {
    if (!canSimulateCheckout) return;
    addToCart({
      serviceType: INDUSTRY_TO_CART_SERVICE_TYPE[item.industry],
      serviceId: item.id,
      serviceSlug: item.slug,
      title: item.title[locale],
      subtitle: `${item.categoryLabel.replace(/_/g, ' ')} · ${dest?.name[locale] ?? item.destinationSlug}`,
      image: item.image,
      destinationSlug: item.destinationSlug,
      supplierId: item.supplierId,
      supplierName: partner?.name ?? 'NTrip Synthetic Demo Provider',
      date,
      quantity: safeQty,
      travellers: safeQty,
      unitPriceVnd: item.priceVnd,
      baseSubtotalVnd: subtotalVnd,
      serviceFeeVnd: 0,
      depositRequiredVnd: 0,
      payableNowVnd: subtotalVnd,
      payableLaterVnd: 0,
      totalPriceVnd: subtotalVnd,
      confirmationMode: 'INSTANT',
      cancellationPolicy: 'free_24h',
      metadata: {
        source: 'canonical_catalog_demo',
        simulatedOnly: true,
        listingState: completeness.listingState,
        providerVerificationStatus: completeness.providerVerificationStatus,
      },
    });
    showToast(`${copy.addedMsg}: ${item.title[locale]}`);
    if (goCheckout) navigate(lp('/service-checkout'));
  };

  return (
    <div
      data-testid="canonical-catalog-detail"
      data-entity-id={item.id}
      data-entity-slug={item.slug}
      data-entity-industry={item.industry}
      data-provider-id={item.supplierId}
      data-listing-state={completeness.listingState}
      data-completeness-score={completeness.completenessScore}
      data-checkout-permitted={canSimulateCheckout ? 'simulated' : 'false'}
      data-live-checkout-permitted="false"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={lp(listRoute)}
          className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]"
        >
          <ArrowLeft className="h-4 w-4" />
          {dest ? `${dest.name[locale]} · ` : ''}{item.industry.replace('_', ' ')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${stateBadgeStyle(completeness.listingState)}`}
          >
            {canSimulateCheckout ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <Info className="h-3.5 w-3.5 shrink-0" />}
            {stateCopy.label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <MediaGalleryLightbox images={item.galleryImages} alt={item.title[locale]} />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0F766E] uppercase">
              <span>{item.industry.replace('_', ' ')}</span>
              <span>·</span>
              <span>{dest?.name[locale] ?? item.destinationSlug}</span>
            </div>
            <h1
              data-testid="canonical-entity-title"
              className="text-2xl sm:text-3xl font-bold text-[#10233F]"
            >
              {item.title[locale]}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">{item.description[locale]}</p>
            <p className="text-[11px] text-[#64748B]">
              {copy.mediaNote} · {copy.syntheticBadge}
            </p>
          </div>

          {/* Industry Storefront Highlights */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">{copy.highlightsTitle}</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {item.industryHighlights.map((hl, idx) => (
                <div key={idx} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <dt className="text-[#64748B] font-medium">{hl.label[locale]}</dt>
                  <dd className="font-semibold text-[#10233F] mt-1">{hl.value[locale]}</dd>
                </div>
              ))}
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <dt className="text-[#64748B] flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#0066FF]" /> {copy.hoursLabel}
                </dt>
                <dd className="font-semibold text-[#10233F] mt-1 tabular-nums">
                  {item.openingHours || copy.hoursMissing}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <dt className="text-[#64748B] flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#0F766E]" /> {copy.capacityLabel}
                </dt>
                <dd className="font-semibold text-[#10233F] mt-1 tabular-nums">
                  {typeof item.stockCount === 'number'
                    ? `${item.stockCount} SKU`
                    : `${item.capacity} guests`}
                </dd>
              </div>
            </dl>
          </div>

          {/* Amenities & Fulfillment */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">{copy.amenitiesTitle}</h2>
            <div className="flex flex-wrap gap-2">
              {item.amenities.map((am) => (
                <span key={am} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#334155]">
                  {am}
                </span>
              ))}
              {item.fulfillmentModes.map((fm) => (
                <span key={fm} className="rounded-lg border border-[#CCFBF1] bg-[#F0FDFA] px-2.5 py-1 text-xs font-medium text-[#0F766E]">
                  {fm.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          </div>

          {/* Policy & Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1.5 text-xs">
              <div className="font-bold text-[#10233F]">{copy.policyTitle}</div>
              <p className="text-[#475569] leading-relaxed">{item.bookingPolicySummary[locale]}</p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1.5 text-xs">
              <div className="font-bold text-[#10233F] flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#0F766E]" />
                {copy.contactTitle}
              </div>
              {partner ? (
                <Link to={lp(`/partners/${partner.slug}`)} className="font-semibold text-[#0066FF] hover:underline block">
                  {partner.name}
                </Link>
              ) : (
                <div className="text-[#475569]">Demo Partner</div>
              )}
              <div className="text-[#475569] flex items-center gap-1.5">
                <Phone className="h-3 w-3 text-[#64748B]" /> {item.contactPhone}
              </div>
              <div className="text-[#475569] flex items-center gap-1.5 truncate">
                <Mail className="h-3 w-3 text-[#64748B]" /> {item.contactEmail}
              </div>
            </div>
          </div>

          {/* Location Map with Honest Coordinate Precision */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="px-5 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#10233F] min-w-0">
                <MapPin className="h-4 w-4 text-[#0066FF] shrink-0" />
                <span className="truncate">
                  {item.address[locale] || copy.addressMissing}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] text-[#64748B]">
                  {item.coordinatePrecision === 'listing_coordinates'
                    ? copy.mapListingCoords
                    : copy.mapDestCenter}
                </span>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#0066FF] hover:underline"
                >
                  {copy.directions} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
            <NTripSmartMapCanvas
              markers={[
                {
                  id: item.id,
                  lat: item.lat,
                  lng: item.lng,
                  label: item.title[locale],
                  priceLabel: fmt(item.priceVnd),
                  category: item.industry,
                },
              ]}
              center={{ lat: item.lat, lng: item.lng }}
              zoom={item.coordinatePrecision === 'listing_coordinates' ? 13 : 11}
              selectedId={item.id}
              heightClassName="h-[280px]"
              showStyleSwitcher={false}
              ariaLabel={`Map location for ${item.title[locale]}`}
            />
          </div>
        </div>

        {/* Right rail: Completeness + Simulated Booking or Honest Block */}
        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#64748B] uppercase">
              {item.commerceMode.replace(/_/g, ' ')}
            </div>
            <div className="text-2xl font-bold text-[#10233F] tabular-nums">
              {fmt(item.priceVnd)}{' '}
              <span className="text-xs font-normal text-[#64748B]">
                / {item.pricingUnit.replace('per_', '')}
              </span>
            </div>
          </div>

          {/* Listing Completeness Bar */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between font-semibold text-[#10233F]">
              <span>{copy.completenessTitle}</span>
              <span className="tabular-nums">{completeness.completenessScore}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full transition-all ${canSimulateCheckout ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${completeness.completenessScore}%` }}
              />
            </div>
            <div className="text-[11px] text-[#64748B]">{stateCopy.desc}</div>
            {completeness.missingFields.length > 0 && (
              <div className="text-[11px] text-amber-800">
                <strong>{copy.missingPrefix}</strong>{' '}
                {completeness.missingFields.map((f) => f.replace(/([A-Z])/g, ' $1').toLowerCase()).join(', ')}
              </div>
            )}
          </div>

          {canSimulateCheckout ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-[#64748B] font-medium">{copy.dateLabel}</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2.5 tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#64748B] font-medium">{copy.qtyLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={maxQty}
                    value={safeQty}
                    onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2.5 tabular-nums"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between text-sm font-bold text-[#10233F] pt-2 border-t border-[#F1F5F9]">
                <span>Total (Demo)</span>
                <span className="tabular-nums">{fmt(subtotalVnd)}</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  data-testid="canonical-add-cart-btn"
                  onClick={() => handleSimulatedAdd(false)}
                  className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] hover:bg-[#F8FAFC] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  {copy.simulatedAddCart}
                </button>
                <button
                  type="button"
                  data-testid="canonical-book-demo-btn"
                  onClick={() => handleSimulatedAdd(true)}
                  className="flex-1 h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold"
                >
                  {copy.simulatedBuyNow}
                </button>
              </div>
              <p className="text-[11px] text-emerald-700">{copy.checkoutReadyNote}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                data-testid="discovery-only-checkout-block"
                className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1.5 text-xs text-amber-950"
              >
                <div className="flex items-start gap-2 font-bold">
                  <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{copy.checkoutBlockedTitle} — {stateCopy.label}</span>
                </div>
                <p className="text-amber-900/90 leading-relaxed">{stateCopy.desc}</p>
              </div>
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full h-11 rounded-xl bg-[#E2E8F0] text-[#64748B] text-sm font-semibold cursor-not-allowed"
              >
                {copy.checkoutBlockedBtn}
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
            <Link
              to={lp(listRoute)}
              className="w-full h-10 rounded-xl border border-[#E2E8F0] text-[#172B4D] hover:border-[#0066FF] text-xs font-semibold flex items-center justify-center"
            >
              {copy.browseOthers} {dest?.name[locale] ?? item.destinationSlug}
            </Link>
            <Link
              to={lp(`/search?dest=${encodeURIComponent(item.destinationSlug)}`)}
              className="w-full h-10 rounded-xl border border-[#E2E8F0] text-[#475569] hover:border-[#0066FF] hover:text-[#0066FF] text-xs font-semibold flex items-center justify-center"
            >
              {copy.openMap}
            </Link>
          </div>

          <div className="flex items-start gap-2 text-[11px] text-[#64748B] pt-1">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#94A3B8]" />
            <span>{copy.demoNotice}</span>
          </div>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={item.destinationSlug}
        currentId={item.id}
        currentModule={INDUSTRY_TO_INTERLINK_MODULE[item.industry]}
        supplierId={item.supplierId}
      />
    </div>
  );
}
