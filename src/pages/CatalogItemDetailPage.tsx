import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Clock,
  ExternalLink,
  Info,
  MapPin,
  ShieldAlert,
  Tag,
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
import type { BusinessIndustryKey } from '@/config/businessRuleRegistry';
import type { InterlinkModuleKey } from '@/services/interlinkService';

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

/**
 * NTrip V6.4.0 Identity-Preserving Canonical Catalog Detail Page
 * Renders the EXACT canonical catalog entity (title, ID, provider ID, branch,
 * coordinates, pricing, commerce mode) without substituting an unrelated curated venue.
 * Transactional checkout is strictly disabled for discovery-only generated demo entities.
 */
export function CatalogItemDetailPage() {
  const { industry = '', slug = '' } = useParams<{ industry: string; slug: string }>();
  const { locale, lp } = useI18n();
  const { format: fmt } = useCurrency();

  const item = findCanonicalItemBySlug(slug);

  if (!item || (industry && item.industry !== industry)) {
    const fallbackList =
      INDUSTRY_TO_LIST_ROUTE[industry as BusinessIndustryKey] ?? '/search';
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-10">
        <EntityNotFound
          title="Không tìm thấy bản ghi danh mục"
          description="Mã định danh sản phẩm/dịch vụ không tồn tại hoặc không khớp phân hệ. NTrip không tự động thay thế bằng một đơn vị cung cấp khác."
          primaryTo={lp(fallbackList)}
          primaryLabel="Quay lại danh mục"
          secondaryTo={lp('/search')}
          secondaryLabel="Tìm kiếm toàn hệ sinh thái"
        />
      </div>
    );
  }

  const dest = getDestinationBySlug(item.destinationSlug);
  const partner = getPartnerById(item.supplierId);
  const listRoute = `${INDUSTRY_TO_LIST_ROUTE[item.industry]}?dest=${encodeURIComponent(item.destinationSlug)}`;
  const directionsUrl = buildExternalDirectionsUrl(item.lat, item.lng, item.title[locale]);
  const branchCode = `${item.supplierId}::${item.destinationSlug}`;

  return (
    <div
      data-testid="canonical-catalog-detail"
      data-entity-id={item.id}
      data-entity-slug={item.slug}
      data-entity-industry={item.industry}
      data-provider-id={item.supplierId}
      data-checkout-permitted="false"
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
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
          <Info className="h-3.5 w-3.5 shrink-0" />
          Discovery-only demo record · Checkout disabled
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <MediaGalleryLightbox images={[item.image]} alt={item.title[locale]} />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0F766E] uppercase">
              <span>{item.industry.replace('_', ' ')}</span>
              <span>·</span>
              <span>{item.categoryLabel.replace(/_/g, ' ')}</span>
              <span>·</span>
              <span className="font-mono text-[#64748B]">{item.id}</span>
            </div>
            <h1
              data-testid="canonical-entity-title"
              className="text-2xl sm:text-3xl font-bold text-[#10233F]"
            >
              {item.title[locale]}
            </h1>
            <p className="text-xs text-[#64748B]">
              Hình ảnh minh họa dùng cho môi trường demo (illustrative demo media). Dữ liệu hiển thị đúng định danh bản ghi gốc, không thay thế bằng một nhà cung cấp khác.
            </p>
          </div>

          {/* Exact Canonical Identity & Coordinates Grid */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">
              Định danh & thông tin chi nhánh (Canonical Record Identity)
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <dt className="text-[#64748B] flex items-center gap-1">
                  <Tag className="h-3.5 w-3.5 text-[#0066FF]" /> Slug định danh
                </dt>
                <dd className="font-mono font-semibold text-[#10233F] mt-1 break-all">
                  {item.slug}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <dt className="text-[#64748B] flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-[#0F766E]" /> Nhà cung cấp & chi nhánh
                </dt>
                <dd className="font-semibold text-[#10233F] mt-1">
                  {partner ? (
                    <Link to={lp(`/partners/${partner.slug}`)} className="text-[#0066FF] hover:underline">
                      {partner.name}
                    </Link>
                  ) : (
                    <span className="font-mono">{item.supplierId}</span>
                  )}
                  <span className="block font-mono text-[10px] text-[#64748B] mt-0.5">
                    branch: {branchCode}
                  </span>
                </dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <dt className="text-[#64748B] flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#0066FF]" /> Giờ hoạt động tham khảo
                </dt>
                <dd className="font-semibold text-[#10233F] mt-1 tabular-nums">{item.openingHours}</dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <dt className="text-[#64748B] flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#0F766E]" /> Sức chứa / tồn kho demo
                </dt>
                <dd className="font-semibold text-[#10233F] mt-1 tabular-nums">
                  {typeof item.stockCount === 'number'
                    ? `${item.stockCount} sản phẩm (demo stock)`
                    : `${item.capacity} khách`}
                </dd>
              </div>
            </dl>
          </div>

          {/* Exact Location Map */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="px-5 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#10233F]">
                <MapPin className="h-4 w-4 text-[#0066FF]" />
                <span>
                  {dest?.name[locale] ?? item.destinationSlug} ({item.lat.toFixed(5)}, {item.lng.toFixed(5)})
                </span>
              </div>
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#0066FF] hover:underline"
              >
                Chỉ đường <ExternalLink className="h-3 w-3" />
              </a>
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
              zoom={13}
              selectedId={item.id}
              heightClassName="h-[280px]"
              showStyleSwitcher={false}
              ariaLabel={`Map location for ${item.title[locale]}`}
            />
          </div>
        </div>

        {/* Right rail: Reference Pricing & Honest Discovery-Only Checkout Block */}
        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#64748B] uppercase">
              Giá tham khảo ({item.commerceMode.replace(/_/g, ' ')})
            </div>
            <div className="text-2xl font-bold text-[#10233F] tabular-nums">
              {fmt(item.priceVnd)}{' '}
              <span className="text-xs font-normal text-[#64748B]">
                / {item.pricingUnit.replace('per_', '')}
              </span>
            </div>
          </div>

          <div
            data-testid="discovery-only-checkout-block"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2 text-xs text-amber-950"
          >
            <div className="flex items-start gap-2 font-bold">
              <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <span>Chế độ khám phá — Không mở thanh toán trực tuyến</span>
            </div>
            <p className="text-amber-900/90 leading-relaxed">
              Bản ghi này thuộc bộ dữ liệu danh mục hệ sinh thái (2.400 mục minh họa) chưa gắn tồn kho/giá theo thời gian thực hoặc hợp đồng đối tác thương mại. Hệ thống chủ động khóa thanh toán để tránh thu tiền hoặc tạo đơn trên dữ liệu chưa xác thực.
            </p>
          </div>

          <button
            type="button"
            disabled
            aria-disabled="true"
            className="w-full h-11 rounded-xl bg-[#E2E8F0] text-[#64748B] text-sm font-semibold cursor-not-allowed"
          >
            Thanh toán tạm khóa (Discovery-only)
          </button>

          <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
            <Link
              to={lp(listRoute)}
              className="w-full h-10 rounded-xl border border-[#10233F] text-[#10233F] hover:bg-[#F8FAFC] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              Xem các dịch vụ có thể đặt thử tại {dest?.name[locale] ?? item.destinationSlug}
            </Link>
            <Link
              to={lp(`/search?dest=${encodeURIComponent(item.destinationSlug)}`)}
              className="w-full h-10 rounded-xl border border-[#E2E8F0] text-[#475569] hover:border-[#0066FF] hover:text-[#0066FF] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              Mở bản đồ khu vực {dest?.name[locale] ?? item.destinationSlug}
            </Link>
          </div>

          <div className="flex items-start gap-2 text-[11px] text-[#64748B] pt-1">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#94A3B8]" />
            <span>
              Chế độ: <strong>PUBLIC_DEMO / COMMERCIAL_DISABLED</strong>. Không có giao dịch tiền thật.
            </span>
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
