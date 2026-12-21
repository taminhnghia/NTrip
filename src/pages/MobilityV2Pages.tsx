import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Navigation,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { addDays, format } from 'date-fns';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DEMO_TRANSFERS } from '@/data/transfersData';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import {
  calculateExtendedVehicleQuote,
  estimateDemoRoute,
  generateVehicleUnits,
} from '@/services/mobilityEngine';
import type { MobilityRentalMode, VehicleHandoverStatus } from '@/types/v2';
import { SmartImage } from '@/components/common/SmartImage';

const TOMORROW = format(addDays(new Date(), 1), 'yyyy-MM-dd');
const IN_3_DAYS = format(addDays(new Date(), 3), 'yyyy-MM-dd');

const HANDOVER_SEQUENCE: VehicleHandoverStatus[] = [
  'CONFIRMED',
  'READY_FOR_PICKUP',
  'DELIVERED',
  'IN_USE',
  'RETURN_PENDING',
  'RETURNED',
  'INSPECTION',
  'COMPLETED',
];

export function MobilityHubPage() {
  const { locale, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const [origin, setOrigin] = useState('Sân bay Đà Nẵng (DAD)');
  const [destination, setDestination] = useState('Phố Cổ Hội An');
  const [stops, setStops] = useState(0);
  const routeEst = useMemo(
    () => estimateDemoRoute({ origin, destination, extraStopsCount: stops }),
    [origin, destination, stops]
  );

  const fleetUnits = useMemo(() => generateVehicleUnits(DEMO_VEHICLES), []);
  const electricCount = DEMO_VEHICLES.filter((v) => v.fuel === 'electric').length;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-[#00E0CE] uppercase tracking-wide">
            NTrip Mobility V2 · Demo Simulation
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">
            Thuê xe linh hoạt, xe điện & đưa đón sân bay
          </h1>
          <p className="text-sm text-white/80">
            Quản lý {DEMO_VEHICLES.length} dòng xe ({fleetUnits.length} đơn vị xe vật lý mô phỏng), tách biệt tiền cọc khỏi phí thuê, hỗ trợ quy trình giao/nhận số hóa và ước tính lộ trình Demo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={lp('/rentals/motorbikes')} className="rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2.5 text-xs font-semibold text-white">
            Xe máy
          </Link>
          <Link to={lp('/rentals/cars')} className="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-semibold text-white">
            Ô tô tự lái
          </Link>
          <Link to={lp('/rentals/electric')} className="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-semibold text-white">
            Xe điện ({electricCount})
          </Link>
          <Link to={lp('/rentals/bicycles')} className="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-semibold text-white">
            Xe đạp
          </Link>
          <Link to={lp('/rentals/with-driver')} className="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-semibold text-white">
            Có tài xế
          </Link>
        </div>
      </div>

      {/* Category shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { to: '/transfers/airport', icon: Navigation, title: 'Đưa đón sân bay', desc: 'Chờ miễn phí 60 phút, giá cố định mô phỏng.' },
          { to: '/transfers/private', icon: Car, title: 'Xe riêng theo giờ', desc: 'Chủ động điểm dừng, linh hoạt lịch trình.' },
          { to: '/transfers/intercity', icon: Compass, title: 'Liên tỉnh', desc: 'Đà Nẵng–Hội An, sân bay–resort và nhiều tuyến.' },
          { to: '/my-transfers', icon: Clock, title: 'Chuyến đưa đón của tôi', desc: 'Theo dõi và hủy hoàn tiền Demo an toàn.' },
        ].map(({ to, icon: Icon, title, desc }) => (
          <Link
            key={to}
            to={lp(to)}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 hover:border-[#0066FF] transition-colors space-y-2"
          >
            <Icon className="h-5 w-5 text-[#0066FF]" />
            <h2 className="text-sm font-bold text-[#172B4D]">{title}</h2>
            <p className="text-xs text-[#64748B]">{desc}</p>
          </Link>
        ))}
      </div>

      {/* Simulated Route Estimator */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#172B4D]">Ước tính lộ trình mô phỏng (Demo)</h2>
            <p className="text-xs text-[#64748B]">Không sử dụng GPS trực tiếp, bản đồ kẹt xe hay theo dõi chuyến bay thực tế.</p>
          </div>
          <span className="text-xs font-medium text-[#B45309] bg-[#FEF3C7] px-2.5 py-1 rounded-lg">
            Simulated Estimate
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="Điểm đón"
            className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Điểm đến"
            className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
          <select
            value={stops}
            onChange={(e) => setStops(Number(e.target.value))}
            className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white"
          >
            <option value={0}>0 điểm dừng phụ</option>
            <option value={1}>1 điểm dừng (+15p)</option>
            <option value={2}>2 điểm dừng (+30p)</option>
            <option value={3}>3 điểm dừng (+45p)</option>
          </select>
          <div className="h-10 rounded-xl bg-[#F6F8FC] border border-[#E2E8F0] px-3 flex items-center justify-between text-sm font-semibold text-[#10233F] tabular-nums">
            <span>{routeEst.estimatedDistanceKm} km</span>
            <span>~{routeEst.estimatedDurationMinutes} phút</span>
          </div>
        </div>
      </section>

      {/* Featured Vehicles */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#172B4D]">Xe nổi bật hỗ trợ thuê linh hoạt</h2>
          <Link to={lp('/rentals')} className="text-xs font-semibold text-[#0066FF] hover:underline">
            Xem tất cả
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {DEMO_VEHICLES.slice(0, 4).map((v) => (
            <div key={v.id} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col">
              <div className="aspect-[16/10] bg-[#F1F5F9]">
                <SmartImage src={v.images[0]} alt={v.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[11px] font-medium text-[#0066FF] uppercase">{v.kind} · {v.fuel}</div>
                  <h3 className="text-sm font-bold text-[#172B4D]">{v.name}</h3>
                  <p className="text-xs text-[#64748B] line-clamp-2 mt-1">{v.description[locale]}</p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-bold text-[#10233F] tabular-nums">{fmt(v.dailyRateVnd)}/ngày</span>
                    <span className="text-[#64748B] tabular-nums">Cọc riêng: {fmt(v.securityDepositVnd)}</span>
                  </div>
                  <div className="flex gap-2">
                    <Link to={lp(`/rentals/${v.slug}/availability`)} className="flex-1 h-9 rounded-xl border border-[#E2E8F0] hover:border-[#0066FF] text-xs font-semibold flex items-center justify-center">
                      Lịch trống
                    </Link>
                    <Link to={lp(`/rentals/${v.slug}/checkout`)} className="flex-1 h-9 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold flex items-center justify-center">
                      Thuê ngay
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Transfers highlight */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#172B4D]">Tuyến đưa đón phổ biến (Demo)</h2>
          <Link to={lp('/transfers')} className="text-xs font-semibold text-[#0066FF] hover:underline">
            Tất cả tuyến
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {DEMO_TRANSFERS.slice(0, 3).map((tr) => (
            <Link key={tr.id} to={lp(`/transfers/${tr.slug}`)} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#0066FF] space-y-2">
              <div className="text-[11px] font-semibold text-[#0F766E] uppercase">{tr.category}</div>
              <h3 className="text-sm font-bold text-[#172B4D]">{tr.title[locale]}</h3>
              <p className="text-xs text-[#64748B]">{tr.defaultOrigin[locale]} → {tr.defaultDestination[locale]}</p>
              <div className="text-sm font-bold text-[#10233F] tabular-nums pt-1">{fmt(tr.baseFareVnd)}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export function MobilityCategoryListPage({ filter }: { filter: 'bicycles' | 'electric' | 'with_driver' }) {
  const { locale, lp } = useI18n();
  const { format: fmt } = useCurrency();

  const items = useMemo(() => {
    if (filter === 'electric') return DEMO_VEHICLES.filter((v) => v.fuel === 'electric');
    if (filter === 'bicycles') return DEMO_VEHICLES.filter((v) => v.category.includes('bike') || v.kind === 'motorbike').slice(0, 4);
    return DEMO_VEHICLES.filter((v) => v.kind === 'car');
  }, [filter]);

  const meta = {
    bicycles: { title: 'Thuê xe đạp & xe nhẹ dạo phố (Demo)', desc: 'Dành cho trải nghiệm dạo biển, phố cổ và hồ Xuân Hương. Dữ liệu minh họa chế độ Demo.', icon: Bike },
    electric: { title: 'Xe điện xanh (Electric Mobility)', desc: 'Giảm tiếng ồn, tiết kiệm nhiên liệu. Phí sạc pin tùy chọn hiển thị minh bạch.', icon: Zap },
    with_driver: { title: 'Thuê xe kèm tài xế riêng (Demo)', desc: 'Tài xế địa phương am hiểu cung đường, tách riêng phụ phí làm thêm giờ.', icon: Car },
  }[filter];

  const Icon = meta.icon;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/mobility')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> Mobility Hub
      </Link>
      <div className="space-y-1">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <Icon className="h-4 w-4" /> DEMO CATALOG
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{meta.title}</h1>
        <p className="text-sm text-[#64748B]">{meta.desc}</p>
      </div>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
          Chưa có mẫu xe phù hợp trong bộ dữ liệu Demo hiện tại.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((v) => (
            <div key={v.id} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="aspect-[16/10] bg-[#F1F5F9]">
                <SmartImage src={v.images[0]} alt={v.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <h2 className="text-base font-bold text-[#172B4D]">{v.name}</h2>
                  <p className="text-xs text-[#64748B] mt-1">{v.description[locale]}</p>
                </div>
                <div className="flex justify-between text-xs border-t border-[#F1F5F9] pt-2">
                  <span className="font-bold text-[#10233F] tabular-nums">{fmt(v.dailyRateVnd)}/ngày</span>
                  <span className="text-[#64748B] tabular-nums">Cọc: {fmt(v.securityDepositVnd)}</span>
                </div>
                <div className="flex gap-2">
                  <Link to={lp(`/rentals/${v.slug}/availability`)} className="flex-1 h-9 rounded-xl border border-[#E2E8F0] text-xs font-semibold flex items-center justify-center hover:border-[#0066FF]">
                    Xem xe vật lý
                  </Link>
                  <Link to={lp(`/rentals/${v.slug}/checkout`)} className="flex-1 h-9 rounded-xl bg-[#0066FF] text-white text-xs font-semibold flex items-center justify-center">
                    Đặt thuê V2
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function RentalAvailabilityPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { lp } = useI18n();
  const vehicle = DEMO_VEHICLES.find((v) => v.slug === slug);

  if (!vehicle) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-[#64748B]">Không tìm thấy phương tiện.</div>;
  }

  const units = generateVehicleUnits([vehicle]);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp(`/rentals/${vehicle.slug}`)} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> Quay lại {vehicle.name}
      </Link>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2">
        <h1 className="text-2xl font-bold text-[#172B4D]">Tình trạng đơn vị xe vật lý — {vehicle.name}</h1>
        <p className="text-xs text-[#64748B]">
          Tách biệt VehicleListing và VehicleUnit (đệm vệ sinh {vehicle.turnaroundBufferMinutes} phút + đệm giao xe 30 phút). Không lộ biển số/giấy tờ riêng tư.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {units.map((u) => (
          <div key={u.unitId} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#10233F] tabular-nums">{u.internalFleetCode}</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#ECFDF5] text-[#0F766E]">
                {u.availabilityStatus}
              </span>
            </div>
            <div className="text-xs text-[#64748B] space-y-1">
              <div>Bảo dưỡng: <strong className="text-[#172B4D]">{u.maintenanceStatus}</strong></div>
              <div>Mức nhiên liệu/pin: <strong className="text-[#172B4D] tabular-nums">{u.energyLevelPercent}%</strong></div>
              <div>Số km (Demo): <strong className="text-[#172B4D] tabular-nums">{u.mileageKm.toLocaleString()} km</strong></div>
            </div>
          </div>
        ))}
      </div>
      <Link to={lp(`/rentals/${vehicle.slug}/checkout`)} className="inline-flex h-11 px-6 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold items-center">
        Tiếp tục cấu hình & báo giá V2
      </Link>
    </div>
  );
}

export function RentalCheckoutV2Page() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const vehicle = DEMO_VEHICLES.find((v) => v.slug === slug);
  const showToast = useNTripStore((s) => s.showToast);
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const createVehicleHandover = useNTripV2Store((s) => s.createVehicleHandover);

  const [startIso, setStartIso] = useState(`${TOMORROW}T09:00`);
  const [endIso, setEndIso] = useState(`${IN_3_DAYS}T09:00`);
  const [requestedMode, setRequestedMode] = useState<MobilityRentalMode>('full_day');
  const [hotelDelivery, setHotelDelivery] = useState(false);
  const [airportPickup, setAirportPickup] = useState(false);
  const [differentReturn, setDifferentReturn] = useState(false);
  const [extraHelmets, setExtraHelmets] = useState(0);
  const [childSeats, setChildSeats] = useState(0);
  const [extraDriver, setExtraDriver] = useState(false);
  const [insuranceUpgrade, setInsuranceUpgrade] = useState(false);
  const [isHoliday, setIsHoliday] = useState(false);
  const [includeCharging, setIncludeCharging] = useState(false);

  const quote = useMemo(() => {
    if (!vehicle) return null;
    return calculateExtendedVehicleQuote({
      vehicle,
      startIso,
      endIso,
      requestedMode,
      hotelDelivery,
      airportPickup,
      differentReturn,
      extraHelmets,
      childSeats,
      extraDriver,
      insuranceUpgrade,
      isHoliday,
      includeCharging,
    });
  }, [
    vehicle,
    startIso,
    endIso,
    requestedMode,
    hotelDelivery,
    airportPickup,
    differentReturn,
    extraHelmets,
    childSeats,
    extraDriver,
    insuranceUpgrade,
    isHoliday,
    includeCharging,
  ]);

  if (!vehicle || !quote) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-[#64748B]">Không tìm thấy phương tiện.</div>;
  }

  const handleConfirm = (goCart: boolean) => {
    if (!quote.valid) {
      showToast('Khung thời gian thuê không hợp lệ.');
      return;
    }
    const unit = generateVehicleUnits([vehicle])[0];
    const handover = createVehicleHandover({
      reservationId: `vr-demo-${Date.now()}`,
      vehicleId: vehicle.id,
      unitId: unit.unitId,
      vehicleName: vehicle.name,
      status: 'CONFIRMED',
      pickupMethod: airportPickup ? 'airport_pickup' : hotelDelivery ? 'hotel_delivery' : 'supplier',
      returnMethod: differentReturn ? 'different_branch' : 'same_branch',
      pickupLocation: hotelDelivery ? 'Giao tận nơi lưu trú (Demo)' : vehicle.pickupLocations[0]?.vi ?? 'Trung tâm (Demo)',
      returnLocation: differentReturn ? 'Điểm trả khác (Demo)' : vehicle.pickupLocations[0]?.vi ?? 'Trung tâm (Demo)',
      startIso,
      endIso,
      depositHeldVnd: quote.refundableDepositVnd,
      depositSettledVnd: 0,
      depositDeductionVnd: 0,
      inspections: [],
    });

    if (goCart) {
      addToCart({
        serviceType: vehicle.kind === 'car' ? 'CAR_RENTAL' : 'MOTORBIKE_RENTAL',
        serviceId: vehicle.id,
        serviceSlug: vehicle.slug,
        title: vehicle.name,
        subtitle: `${quote.selectedMode} · ${quote.durationHours}h`,
        image: vehicle.images[0],
        destinationSlug: vehicle.destinationSlug,
        supplierId: vehicle.supplierId,
        supplierName: 'WheelRent Mobility (Demo)',
        date: startIso.slice(0, 10),
        startTime: startIso.slice(11, 16),
        endTime: endIso.slice(11, 16),
        quantity: 1,
        travellers: 1,
        unitPriceVnd: quote.baseRentalVnd,
        baseSubtotalVnd: quote.totalRentalFeeVnd - quote.serviceFeeVnd,
        serviceFeeVnd: quote.serviceFeeVnd,
        depositRequiredVnd: quote.refundableDepositVnd,
        payableNowVnd: quote.totalRentalFeeVnd,
        payableLaterVnd: 0,
        totalPriceVnd: quote.totalRentalFeeVnd,
        confirmationMode: vehicle.confirmationMode,
        cancellationPolicy: vehicle.cancellationPolicy,
        metadata: { handoverId: handover.id, selectedMode: quote.selectedMode },
      });
      showToast('Đã thêm thuê xe V2 vào Giỏ thông minh.');
      navigate(lp('/cart'));
    } else {
      showToast('Đã tạo hồ sơ bàn giao xe Demo.');
      navigate(lp(`/my-rentals/${handover.id}`));
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp(`/rentals/${vehicle.slug}`)} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> {vehicle.name}
      </Link>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-5">
          <h1 className="text-xl font-bold text-[#172B4D]">Cấu hình thuê xe V2 — {vehicle.name}</h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Nhận xe</label>
              <input type="datetime-local" value={startIso} onChange={(e) => setStartIso(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Trả xe</label>
              <input type="datetime-local" value={endIso} onChange={(e) => setEndIso(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#64748B] mb-1.5">Chế độ thuê</label>
            <div className="flex flex-wrap gap-2">
              {(['hourly', 'half_day', 'overnight', 'full_day', 'rolling_24h', 'weekly', 'monthly'] as MobilityRentalMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRequestedMode(m)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    requestedMode === m ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {quote.valid && quote.savingsVsSelectedVnd > 0 && (
            <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-3 flex items-center justify-between gap-3">
              <div className="text-xs text-[#0F766E]">
                <Sparkles className="inline h-3.5 w-3.5 mr-1" />
                Gói <strong>{quote.recommendedMode}</strong> tiết kiệm <strong>{fmt(quote.savingsVsSelectedVnd)}</strong> (hệ thống không tự đổi).
              </div>
              <button
                type="button"
                onClick={() => setRequestedMode(quote.recommendedMode)}
                className="px-2.5 py-1 rounded-lg bg-[#0F766E] text-white text-xs font-semibold shrink-0"
              >
                Áp dụng
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] cursor-pointer">
              <input type="checkbox" checked={hotelDelivery} onChange={(e) => setHotelDelivery(e.target.checked)} disabled={!vehicle.hotelDeliveryAvailable} />
              <span>Giao tận nơi lưu trú ({fmt(vehicle.hotelDeliveryFeeVnd)})</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] cursor-pointer">
              <input type="checkbox" checked={airportPickup} onChange={(e) => setAirportPickup(e.target.checked)} disabled={!vehicle.airportPickupAvailable} />
              <span>Nhận tại sân bay ({fmt(vehicle.airportPickupFeeVnd)})</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] cursor-pointer">
              <input type="checkbox" checked={differentReturn} onChange={(e) => setDifferentReturn(e.target.checked)} disabled={!vehicle.differentReturnAllowed} />
              <span>Trả khác chi nhánh ({fmt(vehicle.differentReturnFeeVnd)})</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] cursor-pointer">
              <input type="checkbox" checked={insuranceUpgrade} onChange={(e) => setInsuranceUpgrade(e.target.checked)} />
              <span>Nâng cấp bảo hiểm ({fmt(vehicle.insuranceUpgradePerDayVnd)}/ngày)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] cursor-pointer">
              <input type="checkbox" checked={extraDriver} onChange={(e) => setExtraDriver(e.target.checked)} />
              <span>Thêm tài xế phụ (100k/ngày)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] cursor-pointer">
              <input type="checkbox" checked={isHoliday} onChange={(e) => setIsHoliday(e.target.checked)} />
              <span>Mô phỏng ngày lễ (+20%)</span>
            </label>
            {vehicle.fuel === 'electric' && (
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] cursor-pointer">
                <input type="checkbox" checked={includeCharging} onChange={(e) => setIncludeCharging(e.target.checked)} />
                <span>Gói sạc điện (30k/ngày)</span>
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[#64748B] mb-1">Mũ bảo hiểm thêm (20k/cái)</label>
              <input type="number" min={0} max={4} value={extraHelmets} onChange={(e) => setExtraHelmets(Math.max(0, Number(e.target.value) || 0))} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-3 tabular-nums" />
            </div>
            <div>
              <label className="block text-[#64748B] mb-1">Ghế trẻ em (50k/ngày)</label>
              <input type="number" min={0} max={2} value={childSeats} onChange={(e) => setChildSeats(Math.max(0, Number(e.target.value) || 0))} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-3 tabular-nums" />
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#172B4D]">Bảng giá chi tiết (Demo)</h2>
          {!quote.valid ? (
            <div className="text-sm text-[#DC2626]">Thời gian trả xe phải sau thời gian nhận xe.</div>
          ) : (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span>Thuê cơ bản ({quote.durationHours}h · {quote.selectedMode})</span><span className="tabular-nums font-medium">{fmt(quote.baseRentalVnd)}</span></div>
              {quote.deliveryFeeVnd > 0 && <div className="flex justify-between"><span>Giao tận nơi</span><span className="tabular-nums">{fmt(quote.deliveryFeeVnd)}</span></div>}
              {quote.airportPickupFeeVnd > 0 && <div className="flex justify-between"><span>Nhận tại sân bay</span><span className="tabular-nums">{fmt(quote.airportPickupFeeVnd)}</span></div>}
              {quote.differentReturnFeeVnd > 0 && <div className="flex justify-between"><span>Trả khác điểm</span><span className="tabular-nums">{fmt(quote.differentReturnFeeVnd)}</span></div>}
              {quote.insuranceFeeVnd > 0 && <div className="flex justify-between"><span>Bảo hiểm nâng cấp</span><span className="tabular-nums">{fmt(quote.insuranceFeeVnd)}</span></div>}
              {quote.extraHelmetFeeVnd > 0 && <div className="flex justify-between"><span>Mũ bảo hiểm thêm</span><span className="tabular-nums">{fmt(quote.extraHelmetFeeVnd)}</span></div>}
              {quote.childSeatFeeVnd > 0 && <div className="flex justify-between"><span>Ghế trẻ em</span><span className="tabular-nums">{fmt(quote.childSeatFeeVnd)}</span></div>}
              {quote.extraDriverFeeVnd > 0 && <div className="flex justify-between"><span>Tài xế phụ</span><span className="tabular-nums">{fmt(quote.extraDriverFeeVnd)}</span></div>}
              {quote.holidaySurchargeVnd > 0 && <div className="flex justify-between"><span>Phụ thu lễ</span><span className="tabular-nums">{fmt(quote.holidaySurchargeVnd)}</span></div>}
              {quote.cleaningFeeVnd > 0 && <div className="flex justify-between"><span>Phí vệ sinh</span><span className="tabular-nums">{fmt(quote.cleaningFeeVnd)}</span></div>}
              {quote.chargingFeeVnd > 0 && <div className="flex justify-between"><span>Phí sạc điện</span><span className="tabular-nums">{fmt(quote.chargingFeeVnd)}</span></div>}
              <div className="flex justify-between"><span>Phí dịch vụ (4%)</span><span className="tabular-nums">{fmt(quote.serviceFeeVnd)}</span></div>
              <div className="flex justify-between text-base font-bold text-[#10233F] pt-3 border-t border-[#E2E8F0]">
                <span>Tổng phí thuê</span>
                <span className="tabular-nums">{fmt(quote.totalRentalFeeVnd)}</span>
              </div>
              <div className="rounded-xl bg-[#F6F8FC] border border-[#E2E8F0] p-3 flex justify-between text-[#0F766E] font-semibold">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> Tiền cọc hoàn lại (tách biệt)</span>
                <span className="tabular-nums">{fmt(quote.refundableDepositVnd)}</span>
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2 pt-2">
            <button type="button" onClick={() => handleConfirm(true)} className="h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold">
              Thêm vào Giỏ thông minh
            </button>
            <button type="button" onClick={() => handleConfirm(false)} className="h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold">
              Tạo hồ sơ bàn giao số (Demo)
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function MyRentalDetailV2Page() {
  const { id = '' } = useParams<{ id: string }>();
  const { lp } = useI18n();
  const { format: fmt } = useCurrency();
  const handover = useNTripV2Store((s) => s.vehicleHandovers.find((h) => h.id === id));
  const advanceHandoverStatus = useNTripV2Store((s) => s.advanceHandoverStatus);
  const addVehicleInspection = useNTripV2Store((s) => s.addVehicleInspection);
  const showToast = useNTripStore((s) => s.showToast);

  const [mileage, setMileage] = useState(1450);
  const [energy, setEnergy] = useState(90);
  const [note, setNote] = useState('Xe sạch, đủ 2 mũ bảo hiểm (Demo)');

  if (!handover) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <p className="text-sm text-[#64748B]">Không tìm thấy hồ sơ bàn giao xe này.</p>
        <Link to={lp('/my-rentals')} className="inline-flex h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold items-center">
          Về danh sách thuê xe
        </Link>
      </div>
    );
  }

  const idx = HANDOVER_SEQUENCE.indexOf(handover.status);
  const nextStatus = idx >= 0 && idx < HANDOVER_SEQUENCE.length - 1 ? HANDOVER_SEQUENCE[idx + 1] : null;

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/my-rentals')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> Thuê xe của tôi
      </Link>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#B45309]">HỒ SƠ BÀN GIAO SỐ (DEMO)</div>
            <h1 className="text-2xl font-bold text-[#172B4D]">{handover.vehicleName}</h1>
          </div>
          <span className="px-3 py-1 rounded-xl bg-[#EFF6FF] text-[#0066FF] text-xs font-bold">
            {handover.status}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#64748B]">
          <div>Nhận: <strong className="text-[#172B4D]">{handover.pickupLocation}</strong> · {handover.startIso}</div>
          <div>Trả: <strong className="text-[#172B4D]">{handover.returnLocation}</strong> · {handover.endIso}</div>
          <div>Tiền cọc hoàn lại (riêng biệt): <strong className="text-[#0F766E] tabular-nums">{fmt(handover.depositHeldVnd)}</strong></div>
          <div>Mã đơn vị xe: <strong className="text-[#172B4D] tabular-nums">{handover.unitId}</strong></div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {HANDOVER_SEQUENCE.map((st, i) => (
            <span
              key={st}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                i <= idx ? 'bg-[#0F766E] text-white' : 'bg-[#F1F5F9] text-[#64748B]'
              }`}
            >
              {st}
            </span>
          ))}
        </div>

        {nextStatus && (
          <button
            type="button"
            onClick={() => {
              const ok = advanceHandoverStatus(handover.id, nextStatus);
              showToast(ok ? `Đã chuyển trạng thái sang ${nextStatus}.` : 'Chuyển trạng thái không hợp lệ.');
            }}
            className="h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold"
          >
            Chuyển bước tiếp theo: {nextStatus}
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-[#172B4D]">Nhật ký kiểm tra xe (Biên bản mô phỏng)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="number" value={mileage} onChange={(e) => setMileage(Number(e.target.value) || 0)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" placeholder="Số km" />
          <input type="number" min={0} max={100} value={energy} onChange={(e) => setEnergy(Number(e.target.value) || 0)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" placeholder="% pin/xăng" />
          <input value={note} onChange={(e) => setNote(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" placeholder="Ghi chú kiểm tra" />
        </div>
        <button
          type="button"
          onClick={() => {
            addVehicleInspection(handover.id, {
              stage: handover.status === 'RETURNED' || handover.status === 'INSPECTION' ? 'RETURN' : 'HANDOVER',
              recordedAtIso: new Date().toISOString(),
              mileageKm: mileage,
              energyLevelPercent: energy,
              existingDamages: [],
              photoLabels: ['demo-check-front'],
              customerConfirmed: true,
              notes: note,
            });
            showToast('Đã lưu biên bản kiểm tra Demo.');
          }}
          className="h-9 px-4 rounded-xl border border-[#10233F] text-[#10233F] text-xs font-semibold"
        >
          Ghi nhận kiểm tra
        </button>

        {handover.inspections.length > 0 && (
          <ul className="space-y-2 pt-2 border-t border-[#F1F5F9]">
            {handover.inspections.map((ins) => (
              <li key={ins.id} className="text-xs flex items-center justify-between gap-2 py-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#0F766E]" />
                  <strong>{ins.stage}</strong> · {ins.mileageKm} km · {ins.energyLevelPercent}% · {ins.notes}
                </span>
                <span className="text-[#64748B] tabular-nums">{ins.recordedAtIso.slice(0, 16).replace('T', ' ')}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function TransfersCategoryV2Page({ mode }: { mode: 'airport' | 'private' | 'intercity' }) {
  const { locale, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const createTransferReservation = useNTripV2Store((s) => s.createTransferReservation);
  const showToast = useNTripStore((s) => s.showToast);

  const [pickupLocation, setPickupLocation] = useState(mode === 'airport' ? 'Sân bay Đà Nẵng (DAD)' : 'Khách sạn trung tâm');
  const [destination, setDestination] = useState(mode === 'intercity' ? 'Phố Cổ Hội An' : 'Bãi biển Mỹ Khê');
  const [flightNumber, setFlightNumber] = useState('');
  const [passengers, setPassengers] = useState(2);
  const [pickupAt, setPickupAt] = useState(`${TOMORROW}T10:00`);
  const [extraStops, setExtraStops] = useState(0);

  const est = useMemo(() => estimateDemoRoute({ origin: pickupLocation, destination, extraStopsCount: extraStops }), [pickupLocation, destination, extraStops]);

  const list = useMemo(() => {
    if (mode === 'airport') return DEMO_TRANSFERS.filter((t) => t.category === 'airport_pickup' || t.category === 'group_van');
    if (mode === 'intercity') return DEMO_TRANSFERS.filter((t) => t.category === 'intercity');
    return DEMO_TRANSFERS;
  }, [mode]);

  const titles = {
    airport: 'Đưa đón sân bay (Demo — Không theo dõi chuyến bay thật)',
    private: 'Xe riêng có tài xế theo giờ (Demo)',
    intercity: 'Di chuyển liên tỉnh (Demo)',
  };

  const bookQuick = (tItem: (typeof DEMO_TRANSFERS)[number]) => {
    const fare = tItem.baseFareVnd + extraStops * 80000;
    const rec = createTransferReservation({
      transferId: tItem.id,
      transferTitle: tItem.title[locale],
      tripType: extraStops > 0 ? 'multi_stop' : 'one_way',
      pickupLocation,
      destination,
      extraStops: [],
      pickupDatetimeIso: pickupAt,
      flightNumber: flightNumber.trim() || undefined,
      passengers,
      luggage: passengers,
      childSeats: 0,
      estimatedDistanceKm: est.estimatedDistanceKm,
      estimatedDurationMinutes: est.estimatedDurationMinutes,
      totalPriceVnd: fare,
      status: 'CONFIRMED',
      contactName: 'Khách Demo',
      contactPhone: '0900000000',
      specialRequests: '',
    });
    showToast(`Đã đặt chuyến đưa đón ${rec.reference} (Demo).`);
    navigate(lp(`/my-transfers/${rec.id}`));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/mobility')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> Mobility Hub
      </Link>
      <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{titles[mode]}</h1>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <input value={pickupLocation} onChange={(e) => setPickupLocation(e.target.value)} placeholder="Điểm đón" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Điểm đến" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        <input type="datetime-local" value={pickupAt} onChange={(e) => setPickupAt(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
        <input value={flightNumber} onChange={(e) => setFlightNumber(e.target.value)} placeholder="Mã chuyến bay (tùy chọn)" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        <div className="flex gap-2">
          <input type="number" min={1} max={16} value={passengers} onChange={(e) => setPassengers(Math.max(1, Number(e.target.value) || 1))} className="w-1/2 h-10 rounded-xl border border-[#E2E8F0] px-2 text-sm tabular-nums" title="Số khách" />
          <input type="number" min={0} max={5} value={extraStops} onChange={(e) => setExtraStops(Math.max(0, Number(e.target.value) || 0))} className="w-1/2 h-10 rounded-xl border border-[#E2E8F0] px-2 text-sm tabular-nums" title="Điểm dừng phụ" />
        </div>
        <div className="md:col-span-3 lg:col-span-5 text-xs text-[#64748B]">
          Ước tính lộ trình mô phỏng: <strong className="text-[#172B4D] tabular-nums">{est.estimatedDistanceKm} km</strong> · <strong className="text-[#172B4D] tabular-nums">~{est.estimatedDurationMinutes} phút</strong> (Simulated Estimate — không gồm dữ liệu kẹt xe thời gian thực).
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {list.map((tr) => (
          <div key={tr.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[#0F766E] uppercase">{tr.vehicleClass[locale]} · ≤{tr.maxPassengers} khách</div>
              <h2 className="text-base font-bold text-[#172B4D]">{tr.title[locale]}</h2>
              <p className="text-xs text-[#64748B]">Miễn phí chờ {tr.waitingFreeMinutes} phút · {tr.defaultOrigin[locale]} → {tr.defaultDestination[locale]}</p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9]">
              <span className="text-base font-bold text-[#10233F] tabular-nums">{fmt(tr.baseFareVnd + extraStops * 80000)}</span>
              <button type="button" onClick={() => bookQuick(tr)} className="h-9 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold">
                Đặt chuyến Demo
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MyTransfersPage() {
  const { lp } = useI18n();
  const { format: fmt } = useCurrency();
  const transfers = useNTripV2Store((s) => s.transferReservations);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#172B4D]">Chuyến đưa đón của tôi (Demo)</h1>
        <Link to={lp('/transfers/airport')} className="h-9 px-4 rounded-xl bg-[#0066FF] text-white text-xs font-semibold flex items-center">
          Đặt chuyến mới
        </Link>
      </div>
      {transfers.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          Bạn chưa có chuyến đưa đón nào trong phiên Demo này.
        </div>
      ) : (
        <div className="space-y-3">
          {transfers.map((tr) => (
            <Link key={tr.id} to={lp(`/my-transfers/${tr.id}`)} className="block rounded-2xl border border-[#E2E8F0] bg-white p-5 hover:border-[#0066FF]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#0066FF] tabular-nums">{tr.reference} · {tr.status}</div>
                  <h2 className="text-base font-bold text-[#172B4D]">{tr.transferTitle}</h2>
                  <p className="text-xs text-[#64748B]">{tr.pickupLocation} → {tr.destination} · {tr.pickupDatetimeIso}</p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-[#10233F] tabular-nums">{fmt(tr.totalPriceVnd)}</div>
                  {tr.refundStatus && <div className="text-[11px] text-[#B45309] font-semibold">Refund: {tr.refundStatus}</div>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function MyTransferDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { lp } = useI18n();
  const { format: fmt } = useCurrency();
  const tr = useNTripV2Store((s) => s.transferReservations.find((x) => x.id === id));
  const cancelTransfer = useNTripV2Store((s) => s.cancelTransferReservation);
  const showToast = useNTripStore((s) => s.showToast);

  if (!tr) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-[#64748B]">Không tìm thấy chuyến đưa đón.</div>;
  }

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/my-transfers')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> Chuyến đưa đón của tôi
      </Link>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#0066FF] tabular-nums">{tr.reference} · Demo Estimate</div>
            <h1 className="text-2xl font-bold text-[#172B4D]">{tr.transferTitle}</h1>
          </div>
          <span className="px-3 py-1 rounded-xl bg-[#F1F5F9] text-xs font-bold text-[#10233F]">{tr.status}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#64748B] border-y border-[#F1F5F9] py-4">
          <div>Điểm đón: <strong className="text-[#172B4D]">{tr.pickupLocation}</strong></div>
          <div>Điểm đến: <strong className="text-[#172B4D]">{tr.destination}</strong></div>
          <div>Giờ đón: <strong className="text-[#172B4D] tabular-nums">{tr.pickupDatetimeIso}</strong></div>
          <div>Số khách: <strong className="text-[#172B4D] tabular-nums">{tr.passengers}</strong></div>
          <div>Lộ trình ước tính: <strong className="text-[#172B4D] tabular-nums">{tr.estimatedDistanceKm} km · ~{tr.estimatedDurationMinutes}p</strong></div>
          <div>Tổng cước (Demo): <strong className="text-[#10233F] tabular-nums">{fmt(tr.totalPriceVnd)}</strong></div>
        </div>
        {tr.refundStatus && (
          <div className="rounded-xl bg-[#FEF3C7] text-[#92400E] p-3 text-xs font-medium">
            Trạng thái hoàn tiền Demo: <strong>{tr.refundStatus}</strong> (chờ xử lý — không hoàn tiền tức thì vào ngân hàng).
          </div>
        )}
        {tr.status !== 'CANCELLED' && (
          <button
            type="button"
            onClick={() => {
              cancelTransfer(tr.id);
              showToast('Đã hủy chuyến đưa đón. Hoàn tiền Demo chuyển sang REQUESTED.');
            }}
            className="h-10 px-5 rounded-xl border border-[#DC2626] text-[#DC2626] text-xs font-semibold hover:bg-[#FEF2F2]"
          >
            Hủy chuyến (Demo)
          </button>
        )}
      </div>
    </div>
  );
}
