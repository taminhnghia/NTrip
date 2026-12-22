import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Compass, ArrowRight } from 'lucide-react';
import { useNTripStore } from '@/stores/useNTripStore';
import { useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';

interface TimelineEntry {
  id: string;
  dateKey: string;
  category: string;
  title: string;
  status: string;
  amountVnd: number;
  to: string;
}

export function TimelinePage() {
  const { locale, lp } = useI18n();
  const { format: fmt } = useCurrency();

  const bookings = useNTripStore((s) => s.bookings);
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const childReservations = useMarketplaceStore((s) => s.childReservations);
  const foodOrders = useNTripV2Store((s) => s.foodOrders);
  const tableReservations = useNTripV2Store((s) => s.tableReservations);
  const spaAppointments = useNTripV2Store((s) => s.spaAppointments);
  const transferReservations = useNTripV2Store((s) => s.transferReservations);

  const entries = useMemo<TimelineEntry[]>(() => {
    const rows: TimelineEntry[] = [];

    for (const b of bookings) {
      rows.push({
        id: `stay-${b.id}`,
        dateKey: b.checkIn,
        category: 'Lưu trú',
        title: b.propertyName[locale],
        status: b.bookingStatus,
        amountVnd: b.priceSnapshot.totalPayableVnd,
        to: `/bookings/${b.id}`,
      });
    }

    for (const fb of flexBookings) {
      rows.push({
        id: `flex-${fb.id}`,
        dateKey: fb.startLocalIso.slice(0, 10),
        category: 'Stay linh hoạt',
        title: fb.propertyName[locale],
        status: fb.status,
        amountVnd: fb.priceSnapshot.totalPayableVnd,
        to: `/my-bookings/${fb.id}`,
      });
    }

    for (const sb of childReservations) {
      rows.push({
        id: `svc-${sb.id}`,
        dateKey: sb.date || sb.createdAt.slice(0, 10),
        category: sb.serviceType.replace(/_/g, ' '),
        title: sb.title,
        status: sb.bookingStatus,
        amountVnd: sb.totalVnd,
        to: `/service-bookings/${sb.id}`,
      });
    }

    for (const fo of foodOrders) {
      rows.push({
        id: `food-${fo.id}`,
        dateKey: fo.scheduledDate || fo.createdAt.slice(0, 10),
        category: 'Đặt món / Cà phê',
        title: `${fo.venueName} (${fo.lines.length} món)`,
        status: fo.status,
        amountVnd: fo.totalVnd,
        to: '/my-food-orders',
      });
    }

    for (const tr of tableReservations) {
      rows.push({
        id: `tbl-${tr.id}`,
        dateKey: tr.date,
        category: 'Đặt bàn',
        title: `${tr.venueName} (${tr.partySize} khách)`,
        status: tr.status,
        amountVnd: 0,
        to: '/my-reservations',
      });
    }

    for (const sa of spaAppointments) {
      rows.push({
        id: `spa-${sa.id}`,
        dateKey: sa.date,
        category: 'Spa / Wellness',
        title: sa.treatmentName,
        status: sa.status,
        amountVnd: sa.priceVnd,
        to: '/my-appointments',
      });
    }

    for (const tf of transferReservations) {
      rows.push({
        id: `trf-${tf.id}`,
        dateKey: tf.pickupDatetimeIso.slice(0, 10),
        category: 'Đưa đón',
        title: tf.transferTitle,
        status: tf.status,
        amountVnd: tf.totalPriceVnd,
        to: `/my-transfers/${tf.id}`,
      });
    }

    return rows.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [
    bookings,
    flexBookings,
    childReservations,
    foodOrders,
    tableReservations,
    spaAppointments,
    transferReservations,
    locale,
  ]);

  return (
    <div className="max-w-[1080px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <CalendarDays className="h-4 w-4" />
          NTrip Unified Timeline · PUBLIC_DEMO
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
          Dòng thời gian hoạt động hợp nhất
        </h1>
        <p className="text-sm text-[#64748B]">
          Xem tất cả đặt phòng, đặt bàn, cà phê, spa, thuê xe, đưa đón và trải nghiệm trên một màn hình theo thứ tự thời gian.
        </p>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-4">
          <Compass className="h-10 w-10 text-[#0066FF] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#10233F]">Chưa có hoạt động mô phỏng nào</h2>
            <p className="text-xs text-[#64748B]">Khám phá NTrip Today hoặc đặt thử một dịch vụ để thấy dòng thời gian cập nhật tự động.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to={lp('/today')} className="rounded-xl bg-[#0066FF] text-white px-5 py-2.5 text-xs font-semibold">
              Khám phá NTrip Today
            </Link>
            <Link to={lp('/multi-service')} className="rounded-xl border border-[#E2E8F0] text-[#172B4D] px-5 py-2.5 text-xs font-semibold">
              Thử đặt đa dịch vụ
            </Link>
          </div>
        </div>
      ) : (
        <ol className="space-y-3">
          {entries.map((item) => (
            <li key={item.id}>
              <Link
                to={lp(item.to)}
                className="rounded-2xl border border-[#E2E8F0] hover:border-[#0066FF] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#0066FF] tabular-nums">{item.dateKey}</span>
                    <span className="text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md font-medium">
                      {item.category}
                    </span>
                    <span className="text-[#166534] bg-[#DCFCE7] px-2 py-0.5 rounded-md font-semibold">
                      {item.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#172B4D] truncate">{item.title}</h3>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold text-[#10233F] tabular-nums">{fmt(item.amountVnd)}</span>
                  <ArrowRight className="h-4 w-4 text-[#64748B]" />
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
