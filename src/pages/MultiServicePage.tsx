import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Layers, ShoppingBag } from 'lucide-react';
import {
  reorderBundleItems,
  scheduleMultiServiceBundle,
} from '@/services/multiServiceScheduler';
import { MultiServiceScheduler } from '@/components/booking/MultiServiceScheduler';
import { MEDIA_ASSETS } from '@/config/media';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { getDefaultStayDates } from '@/utils/date';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type { MultiServiceItemInput } from '@/types/v3';

const BASE_DAY_MS = Date.UTC(2026, 11, 23, 3, 0, 0); // 10:00 UTC+7

const DEMO_RESOURCES: Record<string, SharedResource> = {
  'res-table-win': { id: 'res-table-win', kind: 'table', supplierId: 'ven-cof-dl', capacity: 4, active: true },
  'res-spa-room-1': { id: 'res-spa-room-1', kind: 'spa_bed', supplierId: 'ven-spa-dl', capacity: 1, active: true },
  'res-staff-linh': { id: 'res-staff-linh', kind: 'staff', supplierId: 'ven-spa-dl', capacity: 1, active: true },
  'res-private-vip': { id: 'res-private-vip', kind: 'table', supplierId: 'ven-res-dl', capacity: 1, active: true },
  'res-car-airport': { id: 'res-car-airport', kind: 'vehicle', supplierId: 'sup-dalat-mobility', capacity: 1, active: true },
  'res-bike-vision': { id: 'res-bike-vision', kind: 'vehicle', supplierId: 'sup-dalat-mobility', capacity: 2, active: true },
};

const DEMO_EXISTING_BLOCKS: ResourceBlock[] = [
  {
    id: 'blk-staff-linh-busy',
    resourceId: 'res-staff-linh',
    resourceKind: 'staff',
    startMs: BASE_DAY_MS + 75 * 60000,
    endMs: BASE_DAY_MS + 120 * 60000,
    bufferMinutes: 10,
    capacityUsed: 1,
    refId: 'existing-spa-01',
    status: 'CONFIRMED',
  },
];

type PresetId = 'spa_combo' | 'cafe_combo' | 'restaurant_combo' | 'hotel_combo';

const PRESETS: Record<PresetId, { label: string; subtitle: string; image: string; items: MultiServiceItemInput[] }> = {
  spa_combo: {
    label: 'Spa nối tiếp (Da mặt → Gội đầu → Massage chân)',
    subtitle: 'Tự động phát hiện trùng lịch KTV và gợi ý giờ trống gần nhất.',
    image: MEDIA_ASSETS.hoianLantern,
    items: [
      {
        itemId: 'spa-1',
        serviceId: 'svc-spa-facial',
        venueId: 'ven-spa-dl',
        title: 'Chăm sóc da mặt thảo mộc',
        preferredStartMs: BASE_DAY_MS,
        durationMinutes: 45,
        prepMinutes: 5,
        transitionMinutes: 10,
        guestIndex: 0,
        executionMode: 'sequential',
        flexibleStart: true,
        priceVnd: 320000,
        resources: [{ resourceId: 'res-spa-room-1', resourceKind: 'spa_bed', quantity: 1, label: 'Phòng Hoa Thông' }],
      },
      {
        itemId: 'spa-2',
        serviceId: 'svc-spa-hair',
        venueId: 'ven-spa-dl',
        title: 'Gội đầu dưỡng sinh',
        preferredStartMs: BASE_DAY_MS + 60 * 60000,
        durationMinutes: 45,
        prepMinutes: 5,
        transitionMinutes: 10,
        guestIndex: 0,
        executionMode: 'sequential',
        flexibleStart: false,
        priceVnd: 240000,
        resources: [{ resourceId: 'res-staff-linh', resourceKind: 'staff', quantity: 1, label: 'KTV Linh' }],
      },
      {
        itemId: 'spa-3',
        serviceId: 'svc-spa-foot',
        venueId: 'ven-spa-dl',
        title: 'Massage chân đá nóng',
        preferredStartMs: BASE_DAY_MS + 135 * 60000,
        durationMinutes: 45,
        prepMinutes: 5,
        transitionMinutes: 5,
        guestIndex: 0,
        executionMode: 'sequential',
        flexibleStart: true,
        priceVnd: 220000,
        resources: [{ resourceId: 'res-spa-room-1', resourceKind: 'spa_bed', quantity: 1, label: 'Phòng Hoa Thông' }],
      },
    ],
  },
  cafe_combo: {
    label: 'Cà phê (Bàn cửa sổ + Đồ uống + Bánh)',
    subtitle: 'Kết hợp giữ chỗ bàn và đặt trước đồ uống cùng một lịch.',
    image: MEDIA_ASSETS.dalatMist,
    items: [
      {
        itemId: 'cafe-1',
        serviceId: 'svc-cafe-table',
        venueId: 'ven-cof-dl',
        title: 'Giữ bàn cửa sổ 2 khách',
        preferredStartMs: BASE_DAY_MS,
        durationMinutes: 90,
        prepMinutes: 0,
        transitionMinutes: 10,
        guestIndex: 0,
        executionMode: 'parallel',
        flexibleStart: false,
        priceVnd: 0,
        resources: [{ resourceId: 'res-table-win', resourceKind: 'table', quantity: 2, label: 'Bàn cửa sổ #4' }],
      },
      {
        itemId: 'cafe-2',
        serviceId: 'svc-cafe-drinks',
        venueId: 'ven-cof-dl',
        title: '2 ly Cà phê sữa đá + Trà đào cam sả',
        preferredStartMs: BASE_DAY_MS + 10 * 60000,
        durationMinutes: 15,
        prepMinutes: 5,
        transitionMinutes: 0,
        guestIndex: 1,
        executionMode: 'parallel',
        flexibleStart: false,
        priceVnd: 118000,
        resources: [],
      },
    ],
  },
  restaurant_combo: {
    label: 'Nhà hàng (Phòng riêng + Set menu + Trang trí)',
    subtitle: 'Gói tiệc sinh nhật/hội nhóm giữ phòng riêng và chuẩn bị món.',
    image: MEDIA_ASSETS.phuquocVilla,
    items: [
      {
        itemId: 'res-1',
        serviceId: 'svc-res-vip',
        venueId: 'ven-res-dl',
        title: 'Phòng ăn riêng VIP (8 chỗ)',
        preferredStartMs: BASE_DAY_MS + 8 * 3600000,
        durationMinutes: 120,
        prepMinutes: 15,
        transitionMinutes: 15,
        guestIndex: 0,
        executionMode: 'parallel',
        flexibleStart: false,
        priceVnd: 200000,
        resources: [{ resourceId: 'res-private-vip', resourceKind: 'table', quantity: 1, label: 'Phòng VIP 8 chỗ' }],
      },
      {
        itemId: 'res-2',
        serviceId: 'svc-res-setmenu',
        venueId: 'ven-res-dl',
        title: 'Set menu đặc sản cao nguyên (6–8 khách)',
        preferredStartMs: BASE_DAY_MS + 8 * 3600000 + 20 * 60000,
        durationMinutes: 90,
        prepMinutes: 20,
        transitionMinutes: 0,
        guestIndex: 1,
        executionMode: 'parallel',
        flexibleStart: false,
        priceVnd: 1650000,
        resources: [],
      },
    ],
  },
  hotel_combo: {
    label: 'Khách sạn + Đón sân bay + Thuê xe máy',
    subtitle: 'Kết nối chuyến đi liền mạch từ sân bay tới nơi lưu trú.',
    image: MEDIA_ASSETS.heroCoast,
    items: [
      {
        itemId: 'ht-1',
        serviceId: 'svc-trf-airport',
        venueId: 'sup-dalat-mobility',
        title: 'Đón sân bay Liên Khương (4 chỗ)',
        preferredStartMs: BASE_DAY_MS,
        durationMinutes: 45,
        prepMinutes: 10,
        transitionMinutes: 10,
        guestIndex: 0,
        executionMode: 'sequential',
        flexibleStart: true,
        priceVnd: 290000,
        resources: [{ resourceId: 'res-car-airport', resourceKind: 'vehicle', quantity: 1, label: 'Xe đón 4 chỗ' }],
      },
      {
        itemId: 'ht-2',
        serviceId: 'svc-veh-vision',
        venueId: 'sup-dalat-mobility',
        title: 'Giao Honda Vision 110cc tận khách sạn',
        preferredStartMs: BASE_DAY_MS + 90 * 60000,
        durationMinutes: 60,
        prepMinutes: 10,
        transitionMinutes: 0,
        guestIndex: 0,
        executionMode: 'sequential',
        flexibleStart: true,
        priceVnd: 150000,
        resources: [{ resourceId: 'res-bike-vision', resourceKind: 'vehicle', quantity: 1, label: 'Honda Vision' }],
      },
    ],
  },
};

export function MultiServicePage() {
  const { lp } = useI18n();
  const navigate = useNavigate();
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [presetId, setPresetId] = useState<PresetId>('spa_combo');
  const [items, setItems] = useState<MultiServiceItemInput[]>(PRESETS.spa_combo.items);

  const selectPreset = (id: PresetId) => {
    setPresetId(id);
    setItems(PRESETS[id].items);
  };

  const result = useMemo(
    () =>
      scheduleMultiServiceBundle({
        items,
        resourcesById: DEMO_RESOURCES,
        existingBlocks: DEMO_EXISTING_BLOCKS,
      }),
    [items]
  );

  const handleMoveItem = (fromIndex: number, toIndex: number) => {
    setItems((prev) => reorderBundleItems(prev, fromIndex, toIndex));
  };

  const handleApplySuggested = (itemId: string, suggestedStartMs: number) => {
    setItems((prev) =>
      prev.map((it) => (it.itemId === itemId ? { ...it, preferredStartMs: suggestedStartMs } : it))
    );
    showToast('Đã cập nhật sang khung giờ trống gần nhất.');
  };

  const handleAddBundleToCart = () => {
    if (!result.allValid) {
      showToast('Vui lòng giải quyết xung đột giờ trước khi thêm vào giỏ.');
      return;
    }
    const preset = PRESETS[presetId];
    const dates = getDefaultStayDates();
    addToCart({
      serviceType: 'PACKAGE',
      serviceId: `ms-${presetId}-${Date.now()}`,
      serviceSlug: `multi-service-${presetId}`,
      title: preset.label,
      subtitle: `${items.length} dịch vụ · ${result.totalDurationMinutes} phút (Demo)`,
      image: preset.image,
      destinationSlug: 'da-lat',
      supplierId: 'sup-ntrip-multiservice',
      supplierName: 'NTrip Multi-Service Demo',
      date: dates.checkIn,
      quantity: 1,
      travellers: 1,
      unitPriceVnd: result.totalPriceVnd,
      baseSubtotalVnd: result.totalPriceVnd,
      serviceFeeVnd: 0,
      depositRequiredVnd: 0,
      payableNowVnd: result.totalPriceVnd,
      payableLaterVnd: 0,
      totalPriceVnd: result.totalPriceVnd,
      confirmationMode: 'INSTANT',
      cancellationPolicy: 'free_24h',
      metadata: { source: 'multi_service_v3', presetId },
    });
    showToast('Đã thêm lịch đa dịch vụ vào giỏ thông minh.');
    navigate(lp('/cart'));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <Layers className="h-4 w-4" />
          NTrip Multi-Service Scheduler · PUBLIC_DEMO
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
          Đặt kết hợp nhiều dịch vụ tại cùng một lịch
        </h1>
        <p className="text-sm text-[#64748B] max-w-2xl">
          Kiểm tra trùng lịch khách, phòng trị liệu, kỹ thuật viên, bàn riêng và xe đưa đón theo khoảng thời gian chuẩn. Không tự động tạo đơn hàng thật.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(Object.keys(PRESETS) as PresetId[]).map((id) => {
          const active = presetId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectPreset(id)}
              className={`text-left rounded-2xl border p-4 transition-all ${
                active
                  ? 'border-[#0066FF] bg-[#0066FF]/[0.05] shadow-sm'
                  : 'border-[#E2E8F0] bg-white hover:border-[#0066FF]/50'
              }`}
            >
              <div className="text-xs font-bold text-[#10233F] flex items-center gap-1.5 mb-1">
                <CalendarClock className="h-3.5 w-3.5 text-[#0066FF]" />
                Gói mẫu
              </div>
              <div className="text-sm font-semibold text-[#172B4D] leading-snug">{PRESETS[id].label}</div>
              <p className="text-[11px] text-[#64748B] mt-1">{PRESETS[id].subtitle}</p>
            </button>
          );
        })}
      </div>

      <MultiServiceScheduler
        result={result}
        onMoveItem={handleMoveItem}
        onApplySuggestedTime={handleApplySuggested}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <p className="text-xs text-[#64748B] max-w-xl">
          Chế độ trải nghiệm công khai (PUBLIC_DEMO): kiểm tra xung đột chạy cục bộ trên trình duyệt để minh họa luồng đặt nhiều dịch vụ.
        </p>
        <button
          type="button"
          onClick={handleAddBundleToCart}
          disabled={!result.allValid}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] text-white px-5 py-3 text-sm font-semibold transition-colors"
        >
          <ShoppingBag className="h-4 w-4" />
          Thêm gói kết hợp vào giỏ (Demo)
        </button>
      </div>
    </div>
  );
}
