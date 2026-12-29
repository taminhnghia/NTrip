import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarPlus,
  Compass,
  MapPin,
  Package,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  getRelatedEcosystemContext,
  type InterlinkModuleKey,
} from '@/services/interlinkService';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { SmartImage } from '@/components/common/SmartImage';

interface RelatedModulesSectionProps {
  destinationSlug: string;
  currentId?: string;
  currentModule?: InterlinkModuleKey;
  supplierId?: string;
  showRelatedGrid?: boolean;
  maxRelatedItems?: number;
}

const COPY = {
  vi: {
    heading: 'Liên kết phân hệ & dịch vụ liên quan',
    destinationLabel: 'Điểm đến',
    partnerLabel: 'Đối tác',
    mapSearch: 'Tìm trên bản đồ',
    planner: 'Lập lịch trình',
    aiGuide: 'Hỏi NAVI AI',
    reels: 'Reels liên quan',
    bundledIn: 'Có trong combo tiết kiệm',
    samePartner: 'Dịch vụ khác cùng đối tác',
    exploreMore: 'Sản phẩm & dịch vụ cùng điểm đến',
    exploreOtherDest: 'Gợi ý ở điểm đến khác',
    freeReserve: 'Đặt bàn miễn phí',
    straightLineSuffix: 'đường thẳng',
  },
  en: {
    heading: 'Connected modules & related services',
    destinationLabel: 'Destination',
    partnerLabel: 'Partner',
    mapSearch: 'View on map',
    planner: 'Plan trip',
    aiGuide: 'Ask NAVI AI',
    reels: 'Related reels',
    bundledIn: 'Included in value bundles',
    samePartner: 'More from this partner',
    exploreMore: 'Same destination products & services',
    exploreOtherDest: 'Explore other destinations',
    freeReserve: 'Free reservation',
    straightLineSuffix: 'straight-line',
  },
  zh: {
    heading: '关联板块与相关服务',
    destinationLabel: '目的地',
    partnerLabel: '合作伙伴',
    mapSearch: '地图探索',
    planner: '行程规划',
    aiGuide: '咨询 NAVI AI',
    reels: '相关短视频',
    bundledIn: '包含在超值套餐中',
    samePartner: '该商家其他服务',
    exploreMore: '同一目的地更多产品与服务',
    exploreOtherDest: '探索其他目的地',
    freeReserve: '免费预订',
    straightLineSuffix: '直线距离',
  },
  ja: {
    heading: '関連モジュール・周辺サービス',
    destinationLabel: '目的地',
    partnerLabel: 'パートナー',
    mapSearch: '地図で見る',
    planner: '旅程を作成',
    aiGuide: 'NAVI AIに相談',
    reels: '関連リール',
    bundledIn: 'お得パッケージに含まれる',
    samePartner: '同じパートナーの他サービス',
    exploreMore: '同じ目的地の製品・サービス',
    exploreOtherDest: '他の目的地のおすすめ',
    freeReserve: '無料予約',
    straightLineSuffix: '直線距離',
  },
  ko: {
    heading: '연결된 모듈 및 관련 서비스',
    destinationLabel: '여행지',
    partnerLabel: '파트너',
    mapSearch: '지도에서 보기',
    planner: '일정 계획',
    aiGuide: 'NAVI AI 문의',
    reels: '관련 릴스',
    bundledIn: '알뜰 패키지에 포함됨',
    samePartner: '이 파트너의 다른 서비스',
    exploreMore: '같은 여행지의 상품 및 서비스',
    exploreOtherDest: '다른 여행지 둘러보기',
    freeReserve: '무료 예약',
    straightLineSuffix: '직선거리',
  },
  es: {
    heading: 'Módulos conectados y servicios relacionados',
    destinationLabel: 'Destino',
    partnerLabel: 'Socio',
    mapSearch: 'Ver en el mapa',
    planner: 'Planificar viaje',
    aiGuide: 'Preguntar a NAVI AI',
    reels: 'Reels relacionados',
    bundledIn: 'Incluido en combos de ahorro',
    samePartner: 'Más de este socio',
    exploreMore: 'Productos y servicios en el mismo destino',
    exploreOtherDest: 'Explorar otros destinos',
    freeReserve: 'Reserva gratuita',
    straightLineSuffix: 'en línea recta',
  },
} as const;

export function RelatedModulesSection({
  destinationSlug,
  currentId,
  currentModule,
  supplierId,
  showRelatedGrid = true,
  maxRelatedItems = 8,
}: RelatedModulesSectionProps) {
  const { locale, uiLocale, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const copy = COPY[uiLocale] ?? COPY.vi;

  const ctx = useMemo(
    () =>
      getRelatedEcosystemContext({
        destinationSlug,
        currentId,
        currentModule,
        supplierId,
        locale,
        maxRelatedItems,
      }),
    [destinationSlug, currentId, currentModule, supplierId, locale, maxRelatedItems]
  );

  return (
    <section
      data-testid="related-modules-section"
      className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-6"
    >
      {/* Header & Core Ecosystem Context Links */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#10233F] inline-flex items-center gap-2">
            <Compass className="h-4.5 w-4.5 text-[#0066FF]" />
            {copy.heading}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <Link
              to={lp(`/search?dest=${encodeURIComponent(destinationSlug)}`)}
              className="inline-flex items-center gap-1 text-[#0F766E] hover:underline"
            >
              <MapPin className="h-3.5 w-3.5" />
              {copy.mapSearch}
            </Link>
            <Link
              to={lp(`/planner?dest=${encodeURIComponent(destinationSlug)}`)}
              className="inline-flex items-center gap-1 text-[#172B4D] hover:text-[#0066FF]"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              {copy.planner}
            </Link>
            <Link
              to={lp(`/ai?dest=${encodeURIComponent(destinationSlug)}`)}
              className="inline-flex items-center gap-1 text-[#0066FF] hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {copy.aiGuide}
            </Link>
            {ctx.relatedReelsCount > 0 && (
              <Link
                to={lp('/reels')}
                className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#0066FF]"
              >
                {copy.reels} ({ctx.relatedReelsCount})
              </Link>
            )}
          </div>
        </div>

        {/* Destination + Partner Direct Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ctx.destination && (
            <Link
              to={lp(ctx.destination.href)}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] hover:border-[#0066FF] px-4 py-3 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MapPin className="h-4 w-4 text-[#0066FF] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-[#64748B]">{copy.destinationLabel}</div>
                  <div className="text-sm font-bold text-[#10233F] truncate">{ctx.destination.name}</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#64748B] shrink-0" />
            </Link>
          )}
          {ctx.partner && (
            <Link
              to={lp(ctx.partner.href)}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] hover:border-[#0066FF] px-4 py-3 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="h-4 w-4 text-[#0F766E] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-[#64748B]">
                    {copy.partnerLabel} · ★ {ctx.partner.rating.toFixed(1)}
                  </div>
                  <div className="text-sm font-bold text-[#10233F] truncate">{ctx.partner.name}</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#64748B] shrink-0" />
            </Link>
          )}
        </div>

        {/* All Module Hub Shortcuts for this Destination */}
        <div className="flex flex-wrap gap-2 pt-1">
          {ctx.quickModuleLinks.map((lnk) => (
            <Link
              key={lnk.key}
              to={lp(lnk.href)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] hover:text-[#0066FF] px-3 py-1.5 text-xs font-semibold text-[#172B4D] transition-colors"
            >
              <span>{lnk.label}</span>
              {typeof lnk.count === 'number' && lnk.count > 0 && (
                <span className="text-[10px] font-bold text-[#64748B] tabular-nums">{lnk.count}</span>
              )}
            </Link>
          ))}
        </div>
      </div>

      {/* Packages Containing Current Item */}
      {ctx.containingPackages.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-[#F1F5F9]">
          <h3 className="text-sm font-bold text-[#10233F] inline-flex items-center gap-1.5">
            <Package className="h-4 w-4 text-[#0F766E]" />
            {copy.bundledIn}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ctx.containingPackages.map((pkg) => (
              <Link
                key={pkg.key}
                to={lp(pkg.href)}
                className="flex items-center gap-3 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA]/60 hover:border-[#0F766E] p-3 transition-colors"
              >
                <div className="h-16 w-20 rounded-lg overflow-hidden shrink-0 bg-[#E2E8F0]">
                  <SmartImage src={pkg.image} alt={pkg.title} className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[10px] font-bold uppercase text-[#0F766E]">{pkg.subtitle}</div>
                  <div className="text-sm font-bold text-[#10233F] line-clamp-1">{pkg.title}</div>
                  <div className="text-xs font-bold text-[#0F766E] tabular-nums">{fmt(pkg.priceVnd)}</div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#0F766E] shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Other Offerings from Same Partner */}
      {ctx.samePartnerItems.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-[#F1F5F9]">
          <h3 className="text-sm font-bold text-[#10233F]">{copy.samePartner}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ctx.samePartnerItems.map((item) => (
              <Link
                key={`partner-${item.key}`}
                to={lp(item.href)}
                className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] hover:border-[#0066FF] bg-[#F8FAFC] p-2.5 transition-colors"
              >
                <div className="h-14 w-16 rounded-lg overflow-hidden shrink-0 bg-[#E2E8F0]">
                  <SmartImage src={item.image} alt={item.title} className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase text-[#0066FF]">{item.moduleLabel}</div>
                  <div className="text-xs font-bold text-[#10233F] line-clamp-1">{item.title}</div>
                  <div className="text-[11px] font-semibold text-[#172B4D] tabular-nums">
                    {item.priceVnd === 0 ? copy.freeReserve : fmt(item.priceVnd)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Same-Destination Related Products & Services Grid */}
      {showRelatedGrid && ctx.relatedItems.length > 0 && (
        <div data-testid="related-same-destination" className="space-y-3 pt-4 border-t border-[#F1F5F9]">
          <h3 className="text-sm font-bold text-[#10233F]">{copy.exploreMore}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ctx.relatedItems.map((item) => (
              <Link
                key={item.key}
                data-relation-scope={item.relationScope}
                to={lp(item.href)}
                className="group rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] overflow-hidden flex flex-col transition-colors"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#F1F5F9]">
                  <SmartImage
                    src={item.image}
                    alt={item.title}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3 flex-1 flex flex-col justify-between gap-1.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase">
                      <span className="text-[#0066FF]">{item.moduleLabel}</span>
                      {typeof item.rating === 'number' && (
                        <span className="inline-flex items-center gap-0.5 text-[#172B4D] tabular-nums">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {item.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-[#10233F] line-clamp-2 mt-0.5">{item.title}</div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs pt-1.5 border-t border-[#F1F5F9]">
                    <span className="font-bold text-[#10233F] tabular-nums">
                      {item.priceVnd === 0 ? copy.freeReserve : fmt(item.priceVnd)}
                    </span>
                    <span className="text-[11px] font-semibold text-[#0066FF] truncate max-w-[120px]">
                      {typeof item.distanceKm === 'number'
                        ? `~${item.distanceKm.toFixed(1)} km (${copy.straightLineSuffix})`
                        : item.subtitle}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Explicitly Separated Suggestions from Other Destinations */}
      {showRelatedGrid && ctx.otherDestinationItems.length > 0 && (
        <div data-testid="related-other-destinations" className="space-y-3 pt-4 border-t border-[#F1F5F9]">
          <h3 className="text-sm font-bold text-[#475569]">{copy.exploreOtherDest}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ctx.otherDestinationItems.map((item) => (
              <Link
                key={item.key}
                data-relation-scope={item.relationScope}
                to={lp(item.href)}
                className="group rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0066FF] overflow-hidden flex flex-col transition-colors"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#F1F5F9]">
                  <SmartImage
                    src={item.image}
                    alt={item.title}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3 flex-1 flex flex-col justify-between gap-1.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase">
                      <span className="text-[#64748B]">{item.moduleLabel}</span>
                      <span className="text-[#0F766E] truncate max-w-[110px]">{item.subtitle}</span>
                    </div>
                    <div className="text-xs font-bold text-[#10233F] line-clamp-2 mt-0.5">{item.title}</div>
                  </div>
                  <div className="text-xs font-bold text-[#10233F] tabular-nums pt-1.5 border-t border-[#E2E8F0]">
                    {item.priceVnd === 0 ? copy.freeReserve : fmt(item.priceVnd)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
