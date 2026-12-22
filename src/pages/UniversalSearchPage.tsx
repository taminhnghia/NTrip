import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, RotateCcw, Search, Star } from 'lucide-react';
import { DESTINATIONS } from '@/data/destinations';
import {
  searchAllServices,
  type UniversalSearchCategory,
} from '@/services/universalSearchService';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { SmartImage } from '@/components/common/SmartImage';

const TABS: Array<{ id: UniversalSearchCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'stay', label: 'Lưu trú' },
  { id: 'mobility', label: 'Di chuyển' },
  { id: 'restaurant', label: 'Ăn uống' },
  { id: 'coffee', label: 'Cà phê' },
  { id: 'spa', label: 'Spa' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'tour', label: 'Tour' },
  { id: 'ticket', label: 'Vé' },
  { id: 'combo', label: 'Combo' },
  { id: 'partner', label: 'Đối tác' },
  { id: 'video', label: 'Video' },
];

const SUGGESTED_KEYWORDS = [
  'Đà Lạt',
  'cà phê',
  'spa',
  'thuê xe',
  'workshop',
  'Phú Quốc',
  'TP.HCM',
  'combo',
];

export function UniversalSearchPage() {
  const { locale, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const [params, setParams] = useSearchParams();
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const searchHistory = useNTripV2Store((s) => s.searchHistory);
  const addSearchHistory = useNTripV2Store((s) => s.addSearchHistory);

  const qParam = params.get('q') ?? '';
  const catParam = (params.get('cat') as UniversalSearchCategory) || 'all';
  const cityParam = params.get('city') ?? '';
  const sortParam = (params.get('sort') as 'recommended' | 'price_asc' | 'rating_desc') || 'recommended';
  const maxPriceParam = Number(params.get('maxPrice') || '0') || undefined;

  const [draftQuery, setDraftQuery] = useState(qParam);

  const updateParams = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const result = useMemo(
    () =>
      searchAllServices({
        query: qParam,
        category: catParam,
        destinationSlug: cityParam || undefined,
        maxPriceVnd: maxPriceParam,
        sort: sortParam,
        locale,
        wishlistIds,
      }),
    [qParam, catParam, cityParam, maxPriceParam, sortParam, locale, wishlistIds]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftQuery.trim();
    if (cleaned) addSearchHistory(cleaned);
    updateParams({ q: cleaned || undefined });
  };

  const clearFilters = () => {
    setDraftQuery('');
    setParams(new URLSearchParams(), { replace: true });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">Tìm kiếm toàn bộ dịch vụ</h1>
        <p className="text-sm text-[#64748B]">
          Lưu trú, di chuyển, ăn uống, cà phê, spa, workshop, tour, vé và combo trên cùng một trang — liên kết giữ nguyên bộ lọc khi chia sẻ.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Tìm địa điểm, món cà phê, spa, thuê xe, workshop..."
              className="w-full h-11 rounded-xl border border-[#CBD5E1] pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>
          <select
            value={cityParam}
            onChange={(e) => updateParams({ city: e.target.value || undefined })}
            aria-label="Chọn điểm đến"
            className="h-11 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
          >
            <option value="">Mọi điểm đến</option>
            {DESTINATIONS.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name[locale]}
              </option>
            ))}
          </select>
          <select
            value={sortParam}
            onChange={(e) => updateParams({ sort: e.target.value })}
            aria-label="Sắp xếp kết quả"
            className="h-11 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
          >
            <option value="recommended">Đề xuất phù hợp</option>
            <option value="price_asc">Giá tăng dần</option>
            <option value="rating_desc">Đánh giá cao nhất</option>
          </select>
          <button
            type="submit"
            className="h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-6 text-sm font-semibold text-white whitespace-nowrap"
          >
            Tìm kiếm
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#64748B] font-medium">Gợi ý:</span>
          {SUGGESTED_KEYWORDS.map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => {
                setDraftQuery(kw);
                addSearchHistory(kw);
                updateParams({ q: kw });
              }}
              className="rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] px-2.5 py-1 font-medium text-[#334155]"
            >
              {kw}
            </button>
          ))}
          {searchHistory.slice(0, 4).map((kw) => (
            <button
              key={`hist-${kw}`}
              type="button"
              onClick={() => {
                setDraftQuery(kw);
                updateParams({ q: kw });
              }}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-[#475569] hover:border-[#0066FF]"
            >
              ↺ {kw}
            </button>
          ))}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Nhóm kết quả tìm kiếm">
        {TABS.map((tab) => {
          const active = catParam === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => updateParams({ cat: tab.id === 'all' ? undefined : tab.id })}
              className={`shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#0066FF] bg-[#0066FF] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0066FF]'
              }`}
            >
              {tab.label} ({result.countsByCategory[tab.id]})
            </button>
          );
        })}
      </div>

      {/* Results */}
      {result.items.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-3">
          <Compass className="h-8 w-8 text-[#0066FF] mx-auto" />
          <h2 className="text-lg font-bold text-[#10233F]">Chưa tìm thấy kết quả phù hợp</h2>
          <p className="text-sm text-[#64748B]">
            Thử nới lỏng từ khóa, bỏ lọc điểm đến hoặc chuyển sang mục Tất cả dịch vụ.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0066FF] px-5 text-sm font-semibold text-white"
          >
            <RotateCcw className="h-4 w-4" />
            Xóa bộ lọc
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {result.items.map((item) => (
            <Link
              key={item.id}
              to={lp(item.to)}
              className="group rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#0066FF] transition-colors flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#F1F5F9]">
                <SmartImage
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="font-semibold text-[#0066FF]">{TABS.find((t) => t.id === item.category)?.label}</span>
                    <span className="inline-flex items-center gap-0.5 tabular-nums font-semibold text-[#172B4D]">
                      <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                      {item.rating.toFixed(1)}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-[#172B4D] line-clamp-2">{item.title}</h2>
                  <p className="text-xs text-[#64748B] line-clamp-1">{item.subtitle}</p>
                  <p className="text-[11px] text-[#0F766E]">{item.organicReason}</p>
                </div>
                {item.priceVnd > 0 && (
                  <div className="text-sm font-bold text-[#10233F] tabular-nums pt-2 border-t border-[#F1F5F9]">
                    {fmt(item.priceVnd)}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
