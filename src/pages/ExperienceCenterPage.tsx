import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bookmark, HelpCircle, Layers, RefreshCw } from 'lucide-react';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { useNTripStore } from '@/stores/useNTripStore';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';

export function ExperienceCenterPage() {
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const showToast = useNTripStore((s) => s.showToast);

  const structuredOrders = useNTripV35Store((s) => s.structuredOrders);
  const unifiedCatalog = useNTripV35Store((s) => s.unifiedCatalog);
  const savedCatalogIds = useNTripV35Store((s) => s.savedCatalogIds);
  const rewardsPointsDemo = useNTripV35Store((s) => s.rewardsPointsDemo);
  const refundRecords = useNTripV35Store((s) => s.refundRecords);
  const supportRequests = useNTripV35Store((s) => s.supportRequests);
  const createSupportRequest = useNTripV35Store((s) => s.createSupportRequest);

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
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#10233F]">{t('v40.centerUpcoming')} ({structuredOrders.length})</h2>
          <Link to={lp('/timeline')} className="text-xs font-semibold text-[#0066FF] hover:underline">
            {t('v35.footerTimeline')} →
          </Link>
        </div>
        {structuredOrders.length === 0 ? (
          <p className="text-xs text-[#64748B]">{t('v35.partnerNoIncoming')}</p>
        ) : (
          <div className="space-y-2">
            {structuredOrders.slice(0, 6).map((o) => (
              <div key={o.masterOrderId} className="rounded-xl bg-[#F6F8FC] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <div className="font-bold text-[#10233F]">{o.masterOrderId}</div>
                  <div className="text-[#64748B] tabular-nums">{o.bookingDateIso} · {o.orderStatus} · {o.paymentStatus}</div>
                </div>
                <span className="font-bold text-[#10233F] tabular-nums">{fmt(o.totalChargesVnd)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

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
