import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bookmark, Gift, HelpCircle, Layers, RefreshCw, RotateCcw, Users } from 'lucide-react';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { useNTripStore } from '@/stores/useNTripStore';
import { useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';

export function ExperienceCenterPage() {
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const showToast = useNTripStore((s) => s.showToast);

  const legacyStays = useNTripStore((s) => s.bookings);
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const childReservations = useMarketplaceStore((s) => s.childReservations);
  const foodOrders = useNTripV2Store((s) => s.foodOrders);
  const spaAppointments = useNTripV2Store((s) => s.spaAppointments);
  const transferReservations = useNTripV2Store((s) => s.transferReservations);

  const structuredOrders = useNTripV35Store((s) => s.structuredOrders);
  const unifiedCatalog = useNTripV35Store((s) => s.unifiedCatalog);
  const savedCatalogIds = useNTripV35Store((s) => s.savedCatalogIds);
  const rewardsPointsDemo = useNTripV35Store((s) => s.rewardsPointsDemo);
  const refundRecords = useNTripV35Store((s) => s.refundRecords);
  const giftPasses = useNTripV35Store((s) => s.giftPasses);
  const groupTrips = useNTripV35Store((s) => s.groupTrips);
  const demoCustomer = useNTripV35Store((s) => s.demoCustomer);
  const supportRequests = useNTripV35Store((s) => s.supportRequests);
  const createSupportRequest = useNTripV35Store((s) => s.createSupportRequest);
  const resetPersonalization = useNTripV35Store((s) => s.resetPersonalization);

  const unifiedOrders = useMemo(() => {
    const seen = new Set<string>();
    const rows: Array<{ id: string; kind: string; date: string; status: string; amountVnd: number; to: string }> = [];
    const pushUnique = (row: { id: string; kind: string; date: string; status: string; amountVnd: number; to: string }) => {
      if (seen.has(row.id)) return;
      seen.add(row.id);
      rows.push(row);
    };
    for (const o of structuredOrders) {
      pushUnique({ id: o.masterOrderId, kind: 'Structured Order', date: o.bookingDateIso, status: o.orderStatus, amountVnd: o.totalChargesVnd, to: '/timeline' });
    }
    for (const b of legacyStays) {
      pushUnique({ id: b.id, kind: 'Stay', date: b.checkIn, status: b.bookingStatus, amountVnd: b.priceSnapshot.totalPayableVnd, to: `/bookings/${b.id}` });
    }
    for (const fb of flexBookings) {
      pushUnique({ id: fb.id, kind: 'Flexible Stay', date: fb.startLocalIso.slice(0, 10), status: fb.status, amountVnd: fb.priceSnapshot.totalPayableVnd, to: `/my-bookings/${fb.id}` });
    }
    for (const sb of childReservations) {
      pushUnique({ id: sb.id, kind: sb.serviceType, date: sb.date || sb.createdAt.slice(0, 10), status: sb.bookingStatus, amountVnd: sb.totalVnd, to: `/service-bookings/${sb.id}` });
    }
    for (const fo of foodOrders) {
      pushUnique({ id: fo.id, kind: 'Cafe/Food', date: fo.scheduledDate || fo.createdAt.slice(0, 10), status: fo.status, amountVnd: fo.totalVnd, to: '/my-food-orders' });
    }
    for (const sa of spaAppointments) {
      pushUnique({ id: sa.id, kind: 'Spa', date: sa.date, status: sa.status, amountVnd: sa.priceVnd, to: '/my-appointments' });
    }
    for (const tf of transferReservations) {
      pushUnique({ id: tf.id, kind: 'Transfer', date: tf.pickupDatetimeIso.slice(0, 10), status: tf.status, amountVnd: tf.totalPriceVnd, to: `/my-transfers/${tf.id}` });
    }
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [structuredOrders, legacyStays, flexBookings, childReservations, foodOrders, spaAppointments, transferReservations]);

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const savedItems = unifiedCatalog.filter((c) => savedCatalogIds.includes(c.serviceId));

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    createSupportRequest(subject, message);
    setSubject('');
    setMessage('');
    showToast(t('v40.centerSupportSent'));
  };

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <Layers className="h-4 w-4" />
          {t('v40.centerEyebrow')} · PUBLIC_DEMO
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">{t('v40.centerTitle')}</h1>
        <p className="text-xs text-[#64748B]">
          {demoCustomer ? `${demoCustomer.displayName} (${demoCustomer.email})` : t('v51.demoAccountNotice')}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
            <Award className="h-4 w-4 text-[#00B8A9]" />
            {t('v40.centerRewards')}
          </div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums">{rewardsPointsDemo} pts</div>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
            <Bookmark className="h-4 w-4 text-[#0066FF]" />
            {t('v40.centerSaved')}
          </div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums">{savedItems.length}</div>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
            <RefreshCw className="h-4 w-4 text-[#16A34A]" />
            {t('v40.centerRefunds')}
          </div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums">{refundRecords.length}</div>
        </div>
      </div>

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#10233F]">{t('v40.centerUpcoming')} ({unifiedOrders.length})</h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                resetPersonalization();
                showToast(t('v45.prefsResetToast'));
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#DC2626]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('v45.prefsResetBtn')}
            </button>
            <Link to={lp('/timeline')} className="text-xs font-semibold text-[#0066FF] hover:underline">
              {t('v35.footerTimeline')} →
            </Link>
          </div>
        </div>
        {unifiedOrders.length === 0 ? (
          <p className="text-xs text-[#64748B]">{t('v35.partnerNoIncoming')}</p>
        ) : (
          <div className="space-y-2">
            {unifiedOrders.slice(0, 10).map((o) => (
              <Link key={o.id} to={lp(o.to)} className="rounded-xl bg-[#F6F8FC] hover:bg-[#EFF6FF] p-3 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors">
                <div className="space-y-0.5">
                  <div className="font-bold text-[#10233F]">{o.id} <span className="font-medium text-[#0066FF]">· {o.kind}</span></div>
                  <div className="text-[#64748B] tabular-nums">{o.date} · {o.status}</div>
                </div>
                <span className="font-bold text-[#10233F] tabular-nums">{fmt(o.amountVnd)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#10233F] flex items-center gap-2">
              <Gift className="h-4 w-4 text-[#0066FF]" />
              {t('v51.centerGiftPasses')} ({giftPasses.length})
            </h2>
            <Link to={lp('/pass')} className="text-xs font-semibold text-[#0066FF] hover:underline">
              {t('v51.manageLink')} →
            </Link>
          </div>
          {giftPasses.length === 0 ? (
            <p className="text-xs text-[#64748B]">{t('v51.noGiftPasses')}</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {giftPasses.slice(0, 5).map((gp) => (
                <div key={gp.giftPassId} className="rounded-lg bg-[#F6F8FC] px-3 py-2 flex items-center justify-between">
                  <span className="font-mono font-semibold text-[#10233F]">{gp.code}</span>
                  <span className="text-[#64748B] tabular-nums">{fmt(gp.faceValueVnd)} · {gp.remainingEntitlement}/{gp.totalEntitlement}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#10233F] flex items-center gap-2">
              <Users className="h-4 w-4 text-[#00B8A9]" />
              {t('v51.centerGroupPlans')} ({groupTrips.length})
            </h2>
            <Link to={lp('/group-travel')} className="text-xs font-semibold text-[#0066FF] hover:underline">
              {t('v51.manageLink')} →
            </Link>
          </div>
          {groupTrips.length === 0 ? (
            <p className="text-xs text-[#64748B]">{t('v51.noGroupPlans')}</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {groupTrips.slice(0, 5).map((gt) => (
                <div key={gt.groupId} className="rounded-lg bg-[#F6F8FC] px-3 py-2 flex items-center justify-between">
                  <span className="font-semibold text-[#10233F]">{gt.title}</span>
                  <span className="text-[#64748B] tabular-nums">{gt.participants.length} · {gt.expenses.length}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {savedItems.length > 0 && (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#10233F]">{t('v40.centerSaved')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedItems.map((svc) => (
              <Link key={svc.serviceId} to={lp('/discover')} className="rounded-xl border border-[#E2E8F0] p-3 text-xs hover:border-[#0066FF]">
                <div className="font-bold text-[#10233F]">{svc.name[locale]}</div>
                <div className="text-[#64748B] tabular-nums">{fmt(svc.priceVnd)}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {refundRecords.length > 0 && (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#10233F]">{t('v40.centerRefunds')}</h2>
          <div className="space-y-2 text-xs">
            {refundRecords.map((rf) => (
              <div key={rf.refundId} className="rounded-xl bg-[#F6F8FC] p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#10233F]">{rf.refundId}</span> · {rf.reason} ({rf.simulatedLabel})
                </div>
                <span className="font-semibold text-[#DC2626] tabular-nums">{fmt(rf.completedAmountVnd)} · {rf.status}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F] flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-[#0066FF]" />
          {t('v40.centerSupportTitle')}
        </h2>
        <form onSubmit={handleSupportSubmit} className="space-y-3">
          <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs" />
          <textarea required rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Details..." className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs" />
          <button type="submit" className="rounded-xl bg-[#0066FF] text-white px-4 py-2 text-xs font-semibold">
            {t('v40.centerSupportSubmit')}
          </button>
        </form>
        {supportRequests.length > 0 && (
          <ul className="space-y-1.5 text-xs pt-2">
            {supportRequests.map((sr) => (
              <li key={sr.requestId} className="rounded-lg bg-[#F6F8FC] px-3 py-2 flex justify-between">
                <span><strong>{sr.subject}</strong></span>
                <span className="text-[#64748B]">{sr.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
