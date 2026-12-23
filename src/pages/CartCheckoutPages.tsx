import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Bookmark, CheckCircle2, Trash2 } from 'lucide-react';
import { DEMO_DEALS } from '@/data/contentData';
import {
  calculateCartTotals,
  detectCartTimeConflicts,
  groupCartItems,
} from '@/services/serviceCartService';
import { revalidateCartItems } from '@/services/travelOrderService';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { DemoQrCode } from '@/components/marketplace/DemoQrCode';
import { SmartImage } from '@/components/common/SmartImage';

export function SmartCartPage() {
  const { t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const smartCart = useMarketplaceStore((s) => s.smartCart);
  const savedForLater = useMarketplaceStore((s) => s.savedForLaterCart);
  const voucherCode = useMarketplaceStore((s) => s.cartVoucherCode);
  const setVoucherCode = useMarketplaceStore((s) => s.setCartVoucherCode);
  const removeFromCart = useMarketplaceStore((s) => s.removeFromCart);
  const saveForLater = useMarketplaceStore((s) => s.saveCartItemForLater);
  const moveSavedToCart = useMarketplaceStore((s) => s.moveSavedToCart);
  const removeSaved = useMarketplaceStore((s) => s.removeSavedForLater);
  const clearCart = useMarketplaceStore((s) => s.clearCart);

  const [groupMode, setGroupMode] = useState<'destination' | 'date' | 'supplier'>('destination');

  const groups = useMemo(() => groupCartItems(smartCart, groupMode), [smartCart, groupMode]);
  const totals = useMemo(
    () => calculateCartTotals(smartCart, { voucherCode, deals: DEMO_DEALS, paymentMode: 'DEMO_FULL' }),
    [smartCart, voucherCode]
  );
  const conflicts = useMemo(() => detectCartTimeConflicts(smartCart), [smartCart]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{t('mkt.cartTitle')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{t('mkt.cartSubtitle')}</p>
        </div>
        {smartCart.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={groupMode}
              onChange={(e) => setGroupMode(e.target.value as 'destination' | 'date' | 'supplier')}
              className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              <option value="destination">{t('mkt.groupByDestination')}</option>
              <option value="date">{t('mkt.groupByDate')}</option>
              <option value="supplier">{t('mkt.groupBySupplier')}</option>
            </select>
            <button type="button" onClick={clearCart} className="text-xs font-semibold text-[#991B1B] hover:underline px-2">
              {t('mkt.clearCart')}
            </button>
          </div>
        )}
      </div>

      {conflicts.length > 0 && (
        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 space-y-1 text-xs text-[#92400E]">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" />
            {t('mkt.timeConflictTitle')}
          </div>
          {conflicts.map((c, idx) => (
            <div key={idx}>{c.message}</div>
          ))}
        </div>
      )}

      {smartCart.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-4">
          <p className="text-sm text-[#64748B]">{t('mkt.emptyCart')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link to={lp('/tours')} className="px-4 py-2 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">{t('mkt.toursTitle')}</Link>
            <Link to={lp('/tickets')} className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-sm font-semibold">{t('mkt.ticketsTitle')}</Link>
            <Link to={lp('/rentals')} className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-sm font-semibold">{t('mkt.rentalsTitle')}</Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-5">
            {groups.map((grp) => (
              <div key={grp.key} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
                <div className="px-4 py-2.5 bg-[#F6F8FC] border-b border-[#E2E8F0] flex items-center justify-between text-xs font-semibold text-[#172B4D]">
                  <span>{grp.key}</span>
                  <span className="tabular-nums">{fmt(grp.subtotalVnd)}</span>
                </div>
                <div className="divide-y divide-[#F1F5F9]">
                  {grp.items.map((item) => (
                    <div key={item.id} className="p-4 flex gap-4">
                      <div className="w-24 h-20 rounded-xl overflow-hidden shrink-0 bg-[#F6F8FC]">
                        <SmartImage src={item.image} alt={item.title} className="h-full w-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs text-[#64748B]">{item.serviceType.replace(/_/g, ' ')} · {item.supplierName}</div>
                        <div className="text-sm font-semibold text-[#172B4D] truncate">{item.title}</div>
                        <div className="text-xs text-[#64748B] mt-0.5">{item.subtitle}</div>
                        {item.depositRequiredVnd > 0 && (
                          <div className="text-[11px] text-[#B45309] mt-1 tabular-nums">
                            {t('mkt.refundableDepositSeparate')}: {fmt(item.depositRequiredVnd)}
                          </div>
                        )}
                        <div className="flex items-center gap-3 mt-2 text-xs">
                          <button type="button" onClick={() => saveForLater(item.id)} className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#0066FF]">
                            <Bookmark className="h-3.5 w-3.5" />
                            {t('mkt.saveForLater')}
                          </button>
                          <button type="button" onClick={() => removeFromCart(item.id)} className="inline-flex items-center gap-1 text-[#991B1B] hover:underline">
                            <Trash2 className="h-3.5 w-3.5" />
                            {t('common.delete')}
                          </button>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold text-[#10233F] tabular-nums">
                          {item.totalPriceVnd === 0 ? t('mkt.freeReservation') : fmt(item.totalPriceVnd)}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {item.confirmationMode === 'INSTANT' ? t('mkt.instantConfirm') : t('mkt.supplierConfirmRequired')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">{t('mkt.orderSummary')}</h2>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.voucherCode')}</label>
              <input
                type="text"
                placeholder="NTRIP10"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm uppercase"
              />
              {totals.voucherMessage && <p className="text-[11px] text-[#B45309] mt-1">{totals.voucherMessage}</p>}
            </div>

            <div className="space-y-1.5 text-sm pt-2 border-t border-[#E2E8F0]">
              <div className="flex justify-between text-[#64748B]"><span>{t('mkt.subtotal')}</span><span className="tabular-nums">{fmt(totals.subtotalVnd)}</span></div>
              <div className="flex justify-between text-[#64748B]"><span>{t('mkt.serviceFee')}</span><span className="tabular-nums">{fmt(totals.serviceFeesVnd)}</span></div>
              {totals.discountVnd > 0 && (
                <div className="flex justify-between text-[#0F766E]"><span>{t('mkt.discount')}</span><span className="tabular-nums">-{fmt(totals.discountVnd)}</span></div>
              )}
              <div className="flex justify-between font-bold text-[#10233F] text-base pt-2 border-t border-[#E2E8F0]"><span>{t('mkt.payableNow')}</span><span className="tabular-nums">{fmt(totals.payableNowVnd)}</span></div>
              {totals.refundableDepositsVnd > 0 && (
                <div className="flex justify-between text-xs text-[#B45309]"><span>{t('mkt.refundableDepositSeparate')}</span><span className="tabular-nums font-semibold">{fmt(totals.refundableDepositsVnd)}</span></div>
              )}
              <div className="flex justify-between text-xs text-[#64748B]"><span>{t('mkt.costPerTraveller')}</span><span className="tabular-nums">{fmt(totals.costPerTravellerVnd)}</span></div>
            </div>

            <Link
              to={lp('/service-checkout')}
              className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold flex items-center justify-center"
            >
              {t('mkt.proceedToCheckout')}
            </Link>
          </aside>
        </div>
      )}

      {savedForLater.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-[#E2E8F0]">
          <h2 className="text-base font-bold text-[#172B4D]">{t('mkt.savedForLater')} ({savedForLater.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedForLater.map((item) => (
              <div key={item.id} className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{item.title}</div>
                  <div className="text-xs text-[#64748B] tabular-nums">{fmt(item.totalPriceVnd)}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => moveSavedToCart(item.id)} className="text-xs font-semibold text-[#0066FF]">{t('mkt.moveToCart')}</button>
                  <button type="button" onClick={() => removeSaved(item.id)} className="text-xs text-[#991B1B]">{t('common.delete')}</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function ServiceCheckoutPage() {
  const { t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const smartCart = useMarketplaceStore((s) => s.smartCart);
  const voucherCode = useMarketplaceStore((s) => s.cartVoucherCode);
  const tourReservations = useMarketplaceStore((s) => s.tourReservations);
  const vehicleReservations = useMarketplaceStore((s) => s.vehicleReservations);
  const submitTravelOrder = useMarketplaceStore((s) => s.submitTravelOrder);
  const removeFromCart = useMarketplaceStore((s) => s.removeFromCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [name, setName] = useState('Nguyễn Minh Anh');
  const [email, setEmail] = useState('demo@ntrip.vn');
  const [phone, setPhone] = useState('0901234567');
  const [requests, setRequests] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'DEMO_FULL' | 'DEMO_DEPOSIT' | 'DEMO_PAY_AT_VENUE'>('DEMO_FULL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const report = useMemo(
    () => revalidateCartItems({ items: smartCart, tourReservations, vehicleReservations }),
    [smartCart, tourReservations, vehicleReservations]
  );

  const totals = useMemo(
    () => calculateCartTotals(smartCart, { voucherCode, deals: DEMO_DEALS, paymentMode: paymentMethod }),
    [smartCart, voucherCode, paymentMethod]
  );

  if (smartCart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#172B4D]">{t('mkt.emptyCart')}</h1>
        <Link to={lp('/tours')} className="inline-flex px-4 py-2 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">{t('mkt.toursTitle')}</Link>
      </div>
    );
  }

  const handleConfirm = (onlyAvailable = false) => {
    setErrorMsg(null);
    if (!name.trim() || !email.trim() || !phone.trim()) {
      setErrorMsg(t('mkt.contactRequired'));
      return;
    }
    const itemsToSubmit = onlyAvailable ? report.availableItems : smartCart;
    const res = submitTravelOrder({
      items: itemsToSubmit,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      specialRequests: requests,
      paymentMethod,
      voucherCode,
      removeSubmittedFromCart: true,
    });
    if (!res.ok || !res.order) {
      setErrorMsg(t('mkt.revalidationFailed'));
      return;
    }
    showToast(`${t('mkt.orderCreated')}: ${res.order.orderReference}`);
    navigate(lp(`/service-bookings/${res.order.id}`));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs text-[#64748B]">{t('mkt.demoBanner')}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">{t('mkt.checkoutTitle')}</h1>
      </div>

      {/* Explicit partial-failure handling — NEVER silently drop items */}
      {!report.valid && report.failedItems.length > 0 && (
        <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-5 space-y-3 text-sm text-[#991B1B]">
          <div className="font-bold flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            {t('mkt.partialUnavailableTitle')}
          </div>
          <ul className="space-y-2 text-xs">
            {report.failedItems.map(({ item, issue }) => (
              <li key={item.id} className="flex items-center justify-between gap-2 bg-white/80 rounded-lg p-2.5">
                <span><strong>{item.title}</strong> — {issue.detail}</span>
                <button type="button" onClick={() => removeFromCart(item.id)} className="font-semibold underline shrink-0">
                  {t('common.delete')}
                </button>
              </li>
            ))}
          </ul>
          {report.availableItems.length > 0 && (
            <button
              type="button"
              onClick={() => handleConfirm(true)}
              className="px-4 py-2 rounded-xl bg-[#991B1B] text-white text-xs font-semibold"
            >
              {t('mkt.proceedAvailableOnly')} ({report.availableItems.length})
            </button>
          )}
        </div>
      )}

      {errorMsg && <div role="alert" data-testid="service-checkout-error" className="rounded-xl bg-[#FEF2F2] text-[#991B1B] p-3 text-xs font-medium">{errorMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-[#172B4D]">{t('mkt.contactDetails')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
            </div>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
            <textarea value={requests} onChange={(e) => setRequests(e.target.value)} placeholder={t('mkt.specialRequests')} rows={2} className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm" />
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-[#172B4D]">{t('mkt.paymentMode')}</h2>
            <div className="space-y-2 text-sm">
              {(['DEMO_FULL', 'DEMO_DEPOSIT', 'DEMO_PAY_AT_VENUE'] as const).map((m) => (
                <label key={m} className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] p-3 cursor-pointer">
                  <input type="radio" name="paymode" checked={paymentMethod === m} onChange={() => setPaymentMethod(m)} />
                  <span>{m === 'DEMO_FULL' ? t('mkt.payFullDemo') : m === 'DEMO_DEPOSIT' ? t('mkt.payDepositDemo') : t('mkt.payLaterDemo')}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <aside data-testid="service-checkout-summary" className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-[#172B4D]">{t('mkt.orderSummary')} ({smartCart.length})</h2>
          <ul className="space-y-2 text-xs max-h-60 overflow-y-auto">
            {smartCart.map((i) => (
              <li key={i.id} className="flex justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
                <span className="truncate">{i.title}</span>
                <span className="tabular-nums shrink-0 font-semibold">{fmt(i.totalPriceVnd)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[#64748B]"><span>{t('mkt.payableNow')}</span><span className="tabular-nums font-bold text-[#10233F]">{fmt(totals.payableNowVnd)}</span></div>
            <div className="flex justify-between text-[#64748B]"><span>{t('mkt.payableLater')}</span><span className="tabular-nums">{fmt(totals.payableLaterVnd)}</span></div>
            {totals.refundableDepositsVnd > 0 && (
              <div className="flex justify-between text-xs text-[#B45309]"><span>{t('mkt.refundableDepositSeparate')}</span><span className="tabular-nums">{fmt(totals.refundableDepositsVnd)}</span></div>
            )}
          </div>
          <button
            data-testid="service-checkout-confirm-btn"
            type="button"
            disabled={!report.valid}
            onClick={() => handleConfirm(false)}
            className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold disabled:opacity-40"
          >
            {t('mkt.confirmOrderCta')}
          </button>
        </aside>
      </div>
    </div>
  );
}

export function ServiceBookingsPage() {
  const { t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const orders = useMarketplaceStore((s) => s.travelOrders);

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#172B4D]">{t('mkt.serviceBookingsTitle')}</h1>
        <div className="flex gap-3 text-xs font-semibold">
          <Link to={lp('/my-tickets')} className="text-[#0066FF] hover:underline">{t('mkt.myTicketsLink')}</Link>
          <Link to={lp('/my-rentals')} className="text-[#0066FF] hover:underline">{t('mkt.myRentalsLink')}</Link>
          <Link to={lp('/my-activities')} className="text-[#0066FF] hover:underline">{t('mkt.myActivitiesLink')}</Link>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          {t('mkt.noOrdersYet')}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => (
            <Link
              key={ord.id}
              to={lp(`/service-bookings/${ord.id}`)}
              className="block rounded-2xl border border-[#E2E8F0] bg-white p-5 hover:border-[#0066FF] transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-sm font-bold text-[#10233F]">{ord.orderReference}</div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    {ord.childReservationIds.length} reservation(s) · {ord.overallStatus.replace(/_/g, ' ')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-base font-bold text-[#10233F] tabular-nums">{fmt(ord.totalPayableVnd)}</div>
                  <div className="text-[11px] text-[#64748B]">{ord.createdAt.slice(0, 10)}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function ServiceBookingDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const orders = useMarketplaceStore((s) => s.travelOrders);
  const allChildren = useMarketplaceStore((s) => s.childReservations);
  const cancelChild = useMarketplaceStore((s) => s.cancelChildReservation);
  const simConfirm = useMarketplaceStore((s) => s.simulateSupplierConfirm);

  const order = orders.find((o) => o.id === id);
  if (!order) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center">{t('common.notFoundTitle')}</div>;
  }
  const children = allChildren.filter((c) => c.orderId === order.id);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
          <CheckCircle2 className="h-4 w-4" />
          {order.overallStatus.replace(/_/g, ' ')} · DEMO
        </div>
        <h1 className="text-2xl font-bold text-[#172B4D] font-mono">{order.orderReference}</h1>
        <p className="text-xs text-[#64748B]">{order.customerName} · {order.customerEmail} · {order.customerPhone}</p>
        <div className="flex flex-wrap gap-4 pt-3 text-sm border-t border-[#E2E8F0]">
          <span>{t('mkt.total')}: <strong className="tabular-nums">{fmt(order.totalPayableVnd)}</strong></span>
          <span>{t('mkt.payableNow')}: <strong className="tabular-nums">{fmt(order.payableNowVnd)}</strong></span>
          {order.refundableDepositsVnd > 0 && (
            <span className="text-[#B45309]">{t('mkt.refundableDepositSeparate')}: <strong className="tabular-nums">{fmt(order.refundableDepositsVnd)}</strong></span>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {children.map((child) => (
          <div key={child.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[#64748B] font-mono">{child.reference} · {child.kind}</div>
                <div className="text-base font-bold text-[#172B4D]">{child.title}</div>
                <div className="text-xs text-[#64748B]">{child.supplierName} · {child.subtitle}</div>
              </div>
              <div className="text-right text-xs">
                <div className="font-bold text-[#10233F] text-sm tabular-nums">{fmt(child.totalVnd)}</div>
                <div className={child.bookingStatus === 'CONFIRMED' ? 'text-[#0F766E] font-semibold' : child.bookingStatus === 'PENDING_CONFIRMATION' ? 'text-[#B45309] font-semibold' : 'text-[#991B1B] font-semibold'}>
                  {child.bookingStatus.replace(/_/g, ' ')}
                </div>
              </div>
            </div>

            {child.cancellationNote && (
              <div className="text-xs text-[#64748B] bg-[#F6F8FC] rounded-lg p-2.5">
                {child.cancellationNote} · Refund: <strong className="tabular-nums">{fmt(child.refundableAmountVnd)}</strong>
              </div>
            )}

            <div className="flex flex-wrap gap-3 text-xs pt-2 border-t border-[#F1F5F9]">
              {child.voucherId && (
                <Link to={lp('/my-tickets')} className="font-semibold text-[#0066FF] hover:underline">
                  {t('mkt.viewDemoVoucher')}
                </Link>
              )}
              {child.bookingStatus === 'PENDING_CONFIRMATION' && (
                <button type="button" onClick={() => simConfirm(child.id)} className="font-semibold text-[#0F766E] hover:underline">
                  {t('mkt.simulateSupplierApprove')}
                </button>
              )}
              {child.bookingStatus !== 'CANCELLED' && child.bookingStatus !== 'REFUNDED' && (
                <button type="button" onClick={() => cancelChild(child.id)} className="font-semibold text-[#991B1B] hover:underline">
                  {t('mkt.cancelThisItem')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MyTicketsPage() {
  const { t } = useI18n();
  const tickets = useMarketplaceStore((s) => s.attractionTickets);
  const markUsed = useMarketplaceStore((s) => s.markVoucherUsed);

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs font-medium text-[#B45309]">{t('mkt.demoQrWarning')}</p>
        <h1 className="text-2xl font-bold text-[#172B4D] mt-1">{t('mkt.myTicketsLink')}</h1>
      </div>

      {tickets.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">{t('mkt.noTicketsYet')}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {tickets.map((v) => (
            <div key={v.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex flex-col sm:flex-row gap-5 items-center">
              <DemoQrCode payload={v.qrPayload} code={v.voucherCode} size={132} />
              <div className="flex-1 space-y-1.5 text-xs">
                <div className="font-semibold text-[#0F766E]">{v.usageStatus} · {v.validityType}</div>
                <div className="text-sm font-bold text-[#172B4D]">{v.title}</div>
                <div className="text-[#64748B]">{v.supplierName}</div>
                <div className="text-[#64748B] tabular-nums">{v.validDate || v.validUntil} {v.timeSlot ? `· ${v.timeSlot}` : ''}</div>
                <div className="text-[#64748B]">{v.quantitiesSummary}</div>
                <p className="text-[11px] text-[#92400E]">{v.entryInstructions}</p>
                {v.usageStatus === 'ACTIVE' && (
                  <button type="button" onClick={() => markUsed(v.id)} className="mt-1 px-3 py-1 rounded-lg border border-[#E2E8F0] font-semibold text-[#172B4D]">
                    {t('mkt.markDemoUsed')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MyRentalsPage() {
  const { t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const children = useMarketplaceStore((s) =>
    s.childReservations.filter((c) => c.kind === 'VehicleReservation')
  );
  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#172B4D]">{t('mkt.myRentalsLink')}</h1>
      {children.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">{t('mkt.noRentalsYet')}</div>
      ) : (
        <div className="space-y-3">
          {children.map((c) => (
            <Link key={c.id} to={lp(`/service-bookings/${c.orderId}`)} className="block rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#0066FF]">
              <div className="flex justify-between items-center gap-3">
                <div>
                  <div className="font-mono text-xs text-[#64748B]">{c.reference} · {c.bookingStatus}</div>
                  <div className="text-sm font-bold text-[#172B4D]">{c.title}</div>
                  <div className="text-xs text-[#64748B]">{c.subtitle}</div>
                </div>
                <div className="text-right text-sm font-bold tabular-nums">
                  {fmt(c.totalVnd)}
                  {c.refundableDepositVnd > 0 && <div className="text-[11px] font-normal text-[#B45309]">+{fmt(c.refundableDepositVnd)} deposit</div>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function MyActivitiesPage() {
  const { t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const children = useMarketplaceStore((s) =>
    s.childReservations.filter((c) => c.kind !== 'VehicleReservation')
  );
  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#172B4D]">{t('mkt.myActivitiesLink')}</h1>
      {children.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">{t('mkt.noActivitiesYet')}</div>
      ) : (
        <div className="space-y-3">
          {children.map((c) => (
            <Link key={c.id} to={lp(`/service-bookings/${c.orderId}`)} className="block rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#0066FF]">
              <div className="flex justify-between items-center gap-3">
                <div>
                  <div className="font-mono text-xs text-[#64748B]">{c.reference} · {c.kind} · {c.bookingStatus}</div>
                  <div className="text-sm font-bold text-[#172B4D]">{c.title}</div>
                  <div className="text-xs text-[#64748B]">{c.subtitle}</div>
                </div>
                <div className="text-sm font-bold tabular-nums">{fmt(c.totalVnd)}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
