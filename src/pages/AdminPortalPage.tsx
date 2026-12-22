import { useMemo } from 'react';
import { BarChart3, Download, ShieldCheck } from 'lucide-react';
import { useNTripStore } from '@/stores/useNTripStore';
import { useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { summarizeLedger } from '@/services/unifiedBookingEngine';
import { reconcilePlatformFinancials } from '@/services/v45OneCoreService';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';

function sanitizeCsvCell(value: string | number): string {
  const s = String(value);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdminPortalPage() {
  const { t } = useI18n();
  const { format: fmt } = useCurrency();

  const bookings = useNTripStore((s) => s.bookings);
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const childReservations = useMarketplaceStore((s) => s.childReservations);
  const foodOrders = useNTripV2Store((s) => s.foodOrders);
  const spaAppointments = useNTripV2Store((s) => s.spaAppointments);
  const transferReservations = useNTripV2Store((s) => s.transferReservations);

  const structuredOrders = useNTripV35Store((s) => s.structuredOrders);
  const ledgerEntries = useNTripV35Store((s) => s.ledgerEntries);
  const commissionLedger = useNTripV35Store((s) => s.commissionLedger);
  const analyticsEvents = useNTripV35Store((s) => s.analyticsEvents);
  const auditLogs = useNTripV35Store((s) => s.auditLogs);
  const demoPartners = useNTripV35Store((s) => s.demoPartners);
  const referralAttributions = useNTripV35Store((s) => s.referralAttributions);

  const reconciliation = useMemo(
    () =>
      reconcilePlatformFinancials({
        orders: structuredOrders,
        ledgerEntries,
        commissionLedger,
      }),
    [structuredOrders, ledgerEntries, commissionLedger]
  );

  const metrics = useMemo(() => {
    const ledger = summarizeLedger(ledgerEntries);
    const stayGbv = bookings.reduce((s, b) => s + (b.priceSnapshot.totalPayableVnd || 0), 0);
    const flexGbv = flexBookings.reduce((s, b) => s + (b.priceSnapshot.totalPayableVnd || 0), 0);
    const svcGbv = childReservations.reduce((s, b) => s + (b.totalVnd || 0), 0);
    const foodGbv = foodOrders.reduce((s, b) => s + (b.totalVnd || 0), 0);
    const spaGbv = spaAppointments.reduce((s, b) => s + (b.priceVnd || 0), 0);
    const trfGbv = transferReservations.reduce((s, b) => s + (b.totalPriceVnd || 0), 0);

    const totalGbv = ledger.totalChargesVnd + stayGbv + flexGbv + svcGbv + foodGbv + spaGbv + trfGbv;

    const allSubs = structuredOrders.flatMap((o) => o.subOrders);
    const cancelledCount = allSubs.filter((s) => s.confirmationStatus === 'CANCELLED').length;
    const acceptedCount = allSubs.filter((s) => s.confirmationStatus === 'CONFIRMED' || s.confirmationStatus === 'COMPLETED').length;
    const decidedCount = allSubs.filter(
      (s) => s.confirmationStatus === 'CONFIRMED' || s.confirmationStatus === 'COMPLETED' || s.confirmationStatus === 'REJECTED'
    ).length;

    const countEvt = (type: string) => analyticsEvents.filter((e) => e.type === type).length;

    return {
      totalGbv,
      ledger,
      cancelRate: allSubs.length > 0 ? Math.round((cancelledCount / allSubs.length) * 100) : 0,
      acceptRate: decidedCount > 0 ? Math.round((acceptedCount / decidedCount) * 100) : 0,
      funnel: [
        { label: 'Discovery View', count: countEvt('discovery_view') },
        { label: 'Service View', count: countEvt('service_view') },
        { label: 'Availability Check', count: countEvt('availability_check') },
        { label: 'Add to Cart', count: countEvt('add_to_cart') },
        { label: 'Checkout Start', count: countEvt('checkout_start') },
        { label: 'Booking Completed', count: countEvt('booking_completed') },
      ],
      categories: [
        { key: 'Multi-Service Ledger (V4.0)', value: ledger.totalChargesVnd, count: structuredOrders.length },
        { key: 'Stays', value: stayGbv, count: bookings.length },
        { key: 'Flexible Stays', value: flexGbv, count: flexBookings.length },
        { key: 'Marketplace Services', value: svcGbv, count: childReservations.length },
        { key: 'Food / Cafe', value: foodGbv, count: foodOrders.length },
        { key: 'Spa / Wellness', value: spaGbv, count: spaAppointments.length },
        { key: 'Transfers', value: trfGbv, count: transferReservations.length },
      ],
    };
  }, [bookings, flexBookings, childReservations, foodOrders, spaAppointments, transferReservations, structuredOrders, ledgerEntries, analyticsEvents]);

  const handleExportCsv = () => {
    const header = ['entryId', 'masterOrderId', 'subOrderId', 'type', 'direction', 'amountVnd', 'createdAtIso'];
    const rows = ledgerEntries.map((e) =>
      [e.entryId, e.masterOrderId, e.subOrderId || '', e.type, e.direction, e.amountVnd, e.createdAtIso]
        .map(sanitizeCsvCell)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ntrip-demo-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
            <ShieldCheck className="h-4 w-4" />
            PUBLIC_DEMO · V5.0 Financial Control Tower
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">{t('v35.adminTitle')}</h1>
          <p className="text-sm text-[#64748B] max-w-2xl">{t('v35.adminSubtitle')}</p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-xl bg-[#10233F] hover:bg-[#172B4D] text-white px-4 py-2.5 text-xs font-semibold"
        >
          <Download className="h-4 w-4" />
          {t('v35.adminExportCsv')}
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t('v35.adminGbv'), value: fmt(metrics.totalGbv) },
          { label: t('v35.adminCollected'), value: fmt(metrics.ledger.totalCollectedVnd) },
          { label: t('v35.adminOutstanding'), value: fmt(metrics.ledger.outstandingBalanceVnd) },
          { label: t('v40.adminReceivableCancelled'), value: fmt(metrics.ledger.receivableCancelledVnd) },
          { label: t('v35.adminRefunded'), value: fmt(metrics.ledger.totalRefundedVnd) },
          { label: t('v35.adminNetRetained'), value: fmt(metrics.ledger.netRetainedVnd) },
          { label: t('v35.adminNetCommission'), value: fmt(metrics.ledger.netCommissionVnd) },
          { label: `${t('v35.adminCancelRate')} / ${t('v35.adminAcceptRate')}`, value: `${metrics.cancelRate}% / ${metrics.acceptRate}%` },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
            <div className="text-[11px] font-medium text-[#64748B]">{card.label}</div>
            <div className="text-lg font-bold text-[#10233F] tabular-nums">{card.value}</div>
          </div>
        ))}
      </div>

      {/* Authoritative Reconciliation Check (07Q) */}
      <section
        className={`rounded-2xl border p-4 text-xs flex flex-wrap items-center justify-between gap-3 ${
          reconciliation.balanced
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-rose-200 bg-rose-50 text-rose-900'
        }`}
      >
        <div className="font-bold">
          {reconciliation.balanced ? t('v45.reconBalanced') : t('v45.reconDiscrepancy')}
        </div>
        <div className="tabular-nums flex flex-wrap gap-x-4 gap-y-1">
          <span>Sub-orders: {fmt(reconciliation.subOrderChargesSumVnd)}</span>
          <span>Ledger: {fmt(reconciliation.ledgerChargesVnd)}</span>
          <span>Referrals: {referralAttributions.length}</span>
          <span>Comm remaining: {fmt(reconciliation.commissionRemainingVnd)}</span>
        </div>
      </section>

      {/* Measurable Conversion Funnel */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v40.adminFunnelTitle')}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {metrics.funnel.map((step) => (
            <div key={step.label} className="rounded-xl bg-[#F6F8FC] p-3 text-center space-y-1">
              <div className="text-[11px] text-[#64748B]">{step.label}</div>
              <div className="text-lg font-bold text-[#0066FF] tabular-nums">{step.count}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Commission Ledger */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">
          {t('v40.adminCommissionTitle')} ({commissionLedger.length})
        </h2>
        {commissionLedger.length === 0 ? (
          <p className="text-xs text-[#64748B]">0</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Sub-Order</th>
                  <th className="py-2 pr-3 font-semibold">Creator</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold text-right">Original</th>
                  <th className="py-2 pr-3 font-semibold text-right">Reversed</th>
                  <th className="py-2 font-semibold text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
                {commissionLedger.map((c) => (
                  <tr key={c.allocationId}>
                    <td className="py-2 pr-3 font-mono text-[11px]">{c.subOrderId}</td>
                    <td className="py-2 pr-3">{c.creatorId}</td>
                    <td className="py-2 pr-3 font-semibold text-[#0066FF]">{c.status}</td>
                    <td className="py-2 pr-3 text-right">{fmt(c.originalCommissionVnd)}</td>
                    <td className="py-2 pr-3 text-right text-[#DC2626]">{fmt(c.reversedCommissionVnd)}</td>
                    <td className="py-2 text-right font-bold">{fmt(c.remainingCommissionVnd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Category Breakdown */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F] flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#0066FF]" />
          {t('v35.adminCategoryBreakdown')}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-2 pr-4 font-semibold">Category</th>
                <th className="py-2 pr-4 font-semibold text-right">Records</th>
                <th className="py-2 font-semibold text-right">GBV (Demo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
              {metrics.categories.map((row) => (
                <tr key={row.key}>
                  <td className="py-2.5 pr-4 font-medium text-[#172B4D]">{row.key}</td>
                  <td className="py-2.5 pr-4 text-right text-[#64748B]">{row.count}</td>
                  <td className="py-2.5 text-right font-semibold text-[#10233F]">{fmt(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Append-Only Ledger & Partners */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">
          {t('v35.adminPartnersTitle')} ({demoPartners.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {demoPartners.map((p) => (
            <div key={p.partnerId} className="rounded-xl bg-[#F6F8FC] p-3 text-xs space-y-0.5">
              <div className="font-bold text-[#10233F]">{p.businessName}</div>
              <div className="text-[#64748B]">{p.category.toUpperCase()} · {p.destinationSlug}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v35.adminLedgerTitle')} ({ledgerEntries.length})</h2>
        {ledgerEntries.length === 0 ? (
          <p className="text-xs text-[#64748B]">{t('v35.adminNoLedger')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Order</th>
                  <th className="py-2 pr-3 font-semibold">Type</th>
                  <th className="py-2 pr-3 font-semibold">Dir</th>
                  <th className="py-2 pr-3 font-semibold text-right">Amount</th>
                  <th className="py-2 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
                {ledgerEntries.slice(0, 50).map((e) => (
                  <tr key={e.entryId}>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#475569]">{e.masterOrderId}</td>
                    <td className="py-2 pr-3 font-semibold text-[#10233F]">{e.type}</td>
                    <td className="py-2 pr-3 text-[#64748B]">{e.direction}</td>
                    <td className="py-2 pr-3 text-right font-bold text-[#10233F]">{fmt(e.amountVnd)}</td>
                    <td className="py-2 text-[#64748B]">{e.createdAtIso.slice(0, 19).replace('T', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v40.adminAuditTitle')} ({auditLogs.length})</h2>
        <div className="space-y-1.5 text-xs max-h-60 overflow-y-auto">
          {auditLogs.slice(0, 30).map((log) => (
            <div key={log.logId} className="rounded-lg bg-[#F6F8FC] px-3 py-2 flex flex-wrap justify-between gap-2">
              <span><strong>{log.action}</strong> · {log.targetId} — {log.detail}</span>
              <span className="text-[#64748B] tabular-nums">{log.createdAtIso.slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
