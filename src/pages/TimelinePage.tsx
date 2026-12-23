import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronDown, ChevronUp, Compass, Layers } from 'lucide-react';
import { useNTripStore } from '@/stores/useNTripStore';
import { useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { formatSlotRange } from '@/services/multiServiceScheduler';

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
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();

  const bookings = useNTripStore((s) => s.bookings);
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const childReservations = useMarketplaceStore((s) => s.childReservations);
  const foodOrders = useNTripV2Store((s) => s.foodOrders);
  const tableReservations = useNTripV2Store((s) => s.tableReservations);
  const spaAppointments = useNTripV2Store((s) => s.spaAppointments);
  const transferReservations = useNTripV2Store((s) => s.transferReservations);

  const structuredOrders = useNTripV35Store((s) => s.structuredOrders);
  const cancelSubOrder = useNTripV35Store((s) => s.cancelSubOrder);
  const providerRejectSubOrder = useNTripV35Store((s) => s.providerRejectSubOrder);
  const providerAcceptSubOrder = useNTripV35Store((s) => s.providerAcceptSubOrder);
  const completeSubOrder = useNTripV35Store((s) => s.completeSubOrder);
  const showToast = useNTripStore((s) => s.showToast);

  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedOrderIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const entries = useMemo<TimelineEntry[]>(() => {
    const rows: TimelineEntry[] = [];

    for (const b of bookings) {
      rows.push({
        id: `stay-${b.id}`,
        dateKey: b.checkIn,
        category: 'Stay',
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
        category: 'Flexible Stay',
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
        category: 'Cafe / Food',
        title: `${fo.venueName} (${fo.lines.length})`,
        status: fo.status,
        amountVnd: fo.totalVnd,
        to: '/my-food-orders',
      });
    }

    for (const tr of tableReservations) {
      rows.push({
        id: `tbl-${tr.id}`,
        dateKey: tr.date,
        category: 'Table',
        title: `${tr.venueName} (${tr.partySize})`,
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
        category: 'Transfer',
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

  const handleAction = (res: { ok: boolean; reason?: string }, okLabel: string) => {
    if (res.ok) showToast(okLabel);
    else showToast(res.reason || 'Action unavailable');
  };

  return (
    <div className="max-w-[1080px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <CalendarDays className="h-4 w-4" />
          NTrip Unified Timeline · PUBLIC_DEMO
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
          {t('v35.footerTimeline')}
        </h1>
        <p className="text-sm text-[#64748B]">{t('v35.tlDemoNotice')}</p>
      </div>

      {/* V3.5 Structured Multi-Service Orders */}
      {structuredOrders.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#0066FF]" />
            {t('v35.tlStructuredHeading')} ({structuredOrders.length})
          </h2>

          <div className="space-y-4">
            {structuredOrders.map((order) => {
              const expanded = expandedOrderIds[order.masterOrderId] ?? true;
              return (
                <article
                  key={order.masterOrderId}
                  className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(order.masterOrderId)}
                    className="w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-left bg-[#F6F8FC] hover:bg-[#EFF6FF]/60 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#0066FF] tabular-nums">{order.bookingDateIso}</span>
                        <span className="font-mono text-[11px] text-[#475569] bg-white border border-[#E2E8F0] px-2 py-0.5 rounded-md">
                          {order.masterOrderId}
                        </span>
                        <span className="font-semibold text-[#10233F] bg-[#DBEAFE] px-2 py-0.5 rounded-md">
                          {order.orderStatus}
                        </span>
                        <span className="font-medium text-[#475569] bg-white border border-[#E2E8F0] px-2 py-0.5 rounded-md">
                          {order.paymentStatus}
                        </span>
                      </div>
                      <div className="text-xs text-[#64748B] flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                        <span>{t('v35.tlCollected')}: <strong className="text-[#16A34A]">{fmt(order.totalCollectedVnd)}</strong></span>
                        <span>{t('v35.tlOutstanding')}: <strong className="text-[#10233F]">{fmt(order.outstandingBalanceVnd)}</strong></span>
                        <span>{t('v35.tlRefunded')}: <strong className="text-[#DC2626]">{fmt(order.totalRefundedVnd)}</strong></span>
                        {order.securityDepositHeldVnd > 0 && (
                          <span>{t('v35.tlSecurityDeposit')}: <strong>{fmt(order.securityDepositHeldVnd)}</strong></span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-base font-bold text-[#10233F] tabular-nums">{fmt(order.totalChargesVnd)}</span>
                      {expanded ? <ChevronUp className="h-4 w-4 text-[#64748B]" /> : <ChevronDown className="h-4 w-4 text-[#64748B]" />}
                    </div>
                  </button>

                  {expanded && (
                    <div className="p-4 sm:p-5 space-y-4">
                      <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                        {t('v35.tlSubOrders')} ({order.subOrders.length})
                      </div>
                      {order.subOrders.map((sub) => (
                        <div key={sub.subOrderId} className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-bold text-[#10233F]">{sub.providerId}</span>
                              <span className="bg-[#F1F5F9] text-[#475569] px-2 py-0.5 rounded-md font-medium">
                                {sub.confirmationStatus}
                              </span>
                              <span className="bg-[#F1F5F9] text-[#475569] px-2 py-0.5 rounded-md">
                                {sub.paymentStatus}
                              </span>
                              {sub.refundStatus !== 'NONE' && (
                                <span className="bg-[#FEE2E2] text-[#991B1B] px-2 py-0.5 rounded-md font-medium">
                                  REFUND: {sub.refundStatus}
                                </span>
                              )}
                            </div>
                            <span className="text-sm font-bold text-[#10233F] tabular-nums">{fmt(sub.allocatedChargeVnd)}</span>
                          </div>

                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-[#64748B]">{t('v35.tlComponents')}:</div>
                            <ul className="space-y-1 text-xs text-[#172B4D]">
                              {sub.items.map((it) => (
                                <li key={it.bookingItemId} className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] rounded-lg px-3 py-1.5">
                                  <span>
                                    <strong>{it.title}</strong> · {formatSlotRange(it.startMs, it.endMs)} · {t('v35.msGuestLabel')} #{it.guestIndex + 1}
                                  </span>
                                  <span className="tabular-nums font-medium">{fmt(it.priceSnapshotVnd)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] tabular-nums text-[#64748B]">
                            <span>{t('v35.tlCollected')}: {fmt(sub.allocatedCollectedVnd)}</span>
                            <span>· {t('v35.tlOutstanding')}: {fmt(sub.allocatedOutstandingVnd)}</span>
                            <span>· {t('v35.tlRefunded')}: {fmt(sub.allocatedRefundedVnd)}</span>
                          </div>

                          {sub.confirmationStatus !== 'CANCELLED' &&
                            sub.confirmationStatus !== 'REJECTED' &&
                            sub.confirmationStatus !== 'COMPLETED' && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {(sub.confirmationStatus === 'PENDING_APPROVAL' || sub.confirmationStatus === 'REQUESTED') && (
                                  <button
                                    data-testid="tl-accept-suborder-btn"
                                    type="button"
                                    onClick={() => handleAction(providerAcceptSubOrder(order.masterOrderId, sub.subOrderId), 'CONFIRMED')}
                                    className="rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-3 py-1.5 text-xs font-semibold"
                                  >
                                    {t('v35.tlAcceptBtn')}
                                  </button>
                                )}
                                <button
                                  data-testid="tl-reject-suborder-btn"
                                  type="button"
                                  onClick={() => handleAction(providerRejectSubOrder(order.masterOrderId, sub.subOrderId), 'REJECTED')}
                                  className="rounded-lg border border-[#DC2626] text-[#DC2626] hover:bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold"
                                >
                                  {t('v35.tlRejectBtn')}
                                </button>
                                {sub.confirmationStatus === 'CONFIRMED' && (
                                  <button
                                    data-testid="tl-complete-suborder-btn"
                                    type="button"
                                    onClick={() => handleAction(completeSubOrder(order.masterOrderId, sub.subOrderId), 'COMPLETED')}
                                    className="rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white px-3 py-1.5 text-xs font-semibold"
                                  >
                                    {t('v35.tlCompleteBtn')}
                                  </button>
                                )}
                                <button
                                  data-testid="tl-cancel-suborder-btn"
                                  type="button"
                                  onClick={() => handleAction(cancelSubOrder(order.masterOrderId, sub.subOrderId), 'CANCELLED')}
                                  className="rounded-lg border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold"
                                >
                                  {t('v35.tlCancelBtn')}
                                </button>
                              </div>
                            )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {entries.length === 0 && structuredOrders.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-4">
          <Compass className="h-10 w-10 text-[#0066FF] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#10233F]">PUBLIC_DEMO</h2>
            <p className="text-xs text-[#64748B]">{t('v35.partnerNoIncoming')}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to={lp('/today')} className="rounded-xl bg-[#0066FF] text-white px-5 py-2.5 text-xs font-semibold">
              NTrip Today
            </Link>
            <Link to={lp('/multi-service')} className="rounded-xl border border-[#E2E8F0] text-[#172B4D] px-5 py-2.5 text-xs font-semibold">
              {t('v35.footerMultiService')}
            </Link>
          </div>
        </div>
      ) : entries.length > 0 ? (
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
      ) : null}
    </div>
  );
}
