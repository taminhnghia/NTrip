import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Info } from 'lucide-react';
import { z } from 'zod';
import type { DealItem, DemoBooking, PaymentMethod, PaymentStatus } from '@/types';
import { getPropertyById } from '@/repositories/demoRepository';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DEMO_DEALS } from '@/data/contentData';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { calculateBookingPrice, validateVoucher } from '@/services/pricingService';
import { formatCurrency } from '@/services/currencyService';
import { SmartImage } from '@/components/common/SmartImage';

const travellerSchema = z.object({
  travellerName: z.string().trim().min(2),
  travellerEmail: z.string().trim().email(),
  travellerPhone: z.string().trim().min(7),
});

export function CheckoutPage() {
  const { locale, currency, t, fmtPrice, lp } = useI18n();
  const navigate = useNavigate();
  const draft = useNTripStore((s) => s.checkoutDraft);
  const user = useNTripStore((s) => s.user);
  const addBooking = useNTripStore((s) => s.addBooking);
  const setCheckoutDraft = useNTripStore((s) => s.setCheckoutDraft);
  const search = useNTripStore((s) => s.search);

  const property = (draft && getPropertyById(draft.propertyId)) || PROPERTIES[0];
  const room = property.roomTypes.find((r) => r.id === draft?.roomId) ?? property.roomTypes[0];
  const checkIn = draft?.checkIn || search.checkIn;
  const checkOut = draft?.checkOut || search.checkOut;
  const adults = draft?.adults || search.adults;
  const children = draft?.children || search.children;
  const rooms = draft?.rooms || search.rooms;

  const [travellerName, setTravellerName] = useState(user.name.replace(' (Demo)', ''));
  const [travellerEmail, setTravellerEmail] = useState(user.email);
  const [travellerPhone, setTravellerPhone] = useState('0900123456');
  const [specialRequests, setSpecialRequests] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<DealItem | null>(null);
  const [voucherFeedback, setVoucherFeedback] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('DEMO_FULL');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<DemoBooking | null>(null);

  const breakdown = calculateBookingPrice({
    property,
    room,
    checkIn,
    checkOut,
    adults,
    children,
    rooms,
    voucher: appliedVoucher,
  });

  const handleApplyVoucher = () => {
    const check = validateVoucher(voucherCode, DEMO_DEALS, breakdown.nightlyBaseSumVnd, property.destinationSlug);
    if (check.valid && check.deal) {
      setAppliedVoucher(check.deal);
      setVoucherFeedback(t('booking.voucherApplied', { code: check.deal.code }));
    } else {
      setAppliedVoucher(null);
      setVoucherFeedback(t('booking.voucherInvalid'));
    }
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const parsed = travellerSchema.safeParse({ travellerName, travellerEmail, travellerPhone });
    if (!parsed.success) {
      setFormError(t('booking.validationError'));
      return;
    }
    setFormError(null);
    setSubmitting(true);

    const paymentStatus: PaymentStatus =
      paymentMethod === 'DEMO_FULL'
        ? 'PAID'
        : paymentMethod === 'DEMO_DEPOSIT'
          ? 'DEPOSIT_PAID'
          : 'PAY_AT_PROPERTY';

    const ref = `NT${Date.now().toString().slice(-6)}`;
    const booking: DemoBooking = {
      id: `bkg-${Date.now()}`,
      reference: ref,
      propertyId: property.id,
      propertySlug: property.slug,
      propertyName: property.name,
      propertyImage: property.images[0],
      destinationSlug: property.destinationSlug,
      roomId: room.id,
      roomName: room.name,
      checkIn,
      checkOut,
      adults,
      children,
      rooms,
      travellerName: parsed.data.travellerName,
      travellerEmail: parsed.data.travellerEmail,
      travellerPhone: parsed.data.travellerPhone,
      specialRequests,
      voucherCode: appliedVoucher?.code,
      paymentMethod,
      bookingStatus: 'CONFIRMED',
      paymentStatus,
      breakdown,
      createdAt: new Date().toISOString(),
      isDemoTransaction: true,
    };

    addBooking(booking);
    setCheckoutDraft(null);
    setConfirmed(booking);
    setSubmitting(false);
  };

  if (confirmed) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-[#16A34A] mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#10233F] mb-2">{t('booking.confirmedTitle')}</h1>
          <p className="text-sm text-[#64748B] mb-6">{t('booking.demoBanner')}</p>
          <div className="bg-[#F6F8FC] rounded-2xl p-5 text-left text-sm space-y-2 mb-6 tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#64748B]">{t('booking.bookingRef')}</span>
              <span className="font-bold text-[#0066FF]">{confirmed.reference}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">{t('nav.stays')}</span>
              <span className="font-semibold text-[#172B4D]">{confirmed.propertyName[locale]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">{t('booking.totalAmount')}</span>
              <span className="font-bold text-[#10233F]">{formatCurrency(confirmed.breakdown.totalVnd, 'VND', locale)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              type="button"
              onClick={() => navigate(lp('/trips'))}
              className="rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white"
            >
              {t('booking.goToTrips')}
            </button>
            <Link to={lp('/')} className="rounded-xl border border-[#E2E8F0] px-6 py-2.5 text-sm font-semibold text-[#172B4D]">
              {t('common.backHome')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="rounded-2xl bg-[#E8EFFA] border border-[#0066FF]/20 p-4 mb-6 flex items-start gap-3 text-xs text-[#10233F]">
        <Info className="h-4 w-4 text-[#0066FF] shrink-0 mt-0.5" />
        <p>{t('booking.demoBanner')}</p>
      </div>

      <h1 className="text-2xl font-bold text-[#10233F] mb-6">{t('booking.checkoutTitle')}</h1>

      <form onSubmit={handleConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
            <h2 className="text-base font-bold text-[#10233F]">{t('booking.stepInfo')}</h2>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('booking.travellerName')}</label>
              <input
                type="text"
                required
                value={travellerName}
                onChange={(e) => setTravellerName(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('booking.travellerEmail')}</label>
                <input
                  type="email"
                  required
                  value={travellerEmail}
                  onChange={(e) => setTravellerEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('booking.travellerPhone')}</label>
                <input
                  type="tel"
                  required
                  value={travellerPhone}
                  onChange={(e) => setTravellerPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('booking.specialRequests')}</label>
              <textarea
                rows={2}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-3">
            <h2 className="text-base font-bold text-[#10233F]">{t('booking.voucherLabel')}</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                placeholder={t('booking.voucherPlaceholder')}
                className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3.5 py-2.5 text-sm uppercase"
              />
              <button
                type="button"
                onClick={handleApplyVoucher}
                className="rounded-xl bg-[#10233F] text-white px-5 py-2.5 text-xs font-semibold whitespace-nowrap"
              >
                {t('booking.applyVoucher')}
              </button>
            </div>
            {voucherFeedback && (
              <p className={`text-xs font-medium ${appliedVoucher ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                {voucherFeedback}
              </p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-3">
            <h2 className="text-base font-bold text-[#10233F]">{t('booking.paymentMethodLabel')}</h2>
            {([
              ['DEMO_FULL', 'booking.payFull'],
              ['DEMO_DEPOSIT', 'booking.payDeposit'],
              ['DEMO_PAY_AT_PROPERTY', 'booking.payAtProperty'],
            ] as const).map(([val, labelKey]) => (
              <label key={val} className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] p-3.5 cursor-pointer hover:bg-[#F6F8FC]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === val}
                  onChange={() => setPaymentMethod(val)}
                  className="accent-[#0066FF]"
                />
                <span className="text-sm font-medium text-[#172B4D]">{t(labelKey)}</span>
              </label>
            ))}
            <p className="text-xs text-[#64748B]">{t('booking.settlementNote')}</p>
          </div>

          {formError && <p className="text-sm font-medium text-[#DC2626]">{formError}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold transition-colors"
          >
            {t('booking.confirmCta')}
          </button>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
          <div className="flex gap-3 pb-4 border-b border-[#E2E8F0]">
            <div className="w-24 h-20 rounded-xl overflow-hidden shrink-0">
              <SmartImage src={property.images[0]} alt={property.name[locale]} />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-[#10233F] line-clamp-2">{property.name[locale]}</h3>
              <p className="text-xs text-[#64748B] mt-1">{room.name[locale]}</p>
              <p className="text-xs text-[#64748B] tabular-nums mt-0.5">{checkIn} → {checkOut}</p>
            </div>
          </div>

          <h2 className="text-sm font-bold text-[#10233F]">{t('booking.priceBreakdown')}</h2>
          <div className="space-y-2 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#64748B]">{t('booking.roomSubtotal', { nights: breakdown.nights, rooms: breakdown.rooms })}</span>
              <span>{fmtPrice(breakdown.nightlyBaseSumVnd)}</span>
            </div>
            {breakdown.extraGuestFeeVnd > 0 && (
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t('booking.extraGuestFee', { count: breakdown.extraGuests })}</span>
                <span>{fmtPrice(breakdown.extraGuestFeeVnd)}</span>
              </div>
            )}
            {breakdown.cleaningFeeVnd > 0 && (
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t('booking.cleaningFee')}</span>
                <span>{fmtPrice(breakdown.cleaningFeeVnd)}</span>
              </div>
            )}
            {breakdown.promoDiscountVnd > 0 && (
              <div className="flex justify-between text-[#16A34A]">
                <span>{t('booking.promoDiscount')}</span>
                <span>-{fmtPrice(breakdown.promoDiscountVnd)}</span>
              </div>
            )}
            {breakdown.voucherDiscountVnd > 0 && (
              <div className="flex justify-between text-[#16A34A]">
                <span>{t('booking.voucherDiscount')}</span>
                <span>-{fmtPrice(breakdown.voucherDiscountVnd)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#64748B]">{t('booking.taxes', { rate: property.taxRatePercent })}</span>
              <span>{fmtPrice(breakdown.taxVnd)}</span>
            </div>
            <div className="pt-3 border-t border-[#E2E8F0] flex justify-between text-base font-bold text-[#10233F]">
              <span>{t('booking.totalAmount')}</span>
              <span>{fmtPrice(breakdown.totalVnd)}</span>
            </div>
            {currency !== 'VND' && (
              <div className="text-[11px] text-[#64748B] text-right">
                Demo settlement (VND): {formatCurrency(breakdown.totalVnd, 'VND', locale)}
              </div>
            )}
            {paymentMethod === 'DEMO_DEPOSIT' && (
              <div className="pt-2 border-t border-[#F1F5F9] space-y-1">
                <div className="flex justify-between font-semibold text-[#0066FF]">
                  <span>{t('booking.depositDue')}</span>
                  <span>{fmtPrice(breakdown.depositVnd)}</span>
                </div>
                <div className="flex justify-between text-[#64748B]">
                  <span>{t('booking.remainingDue')}</span>
                  <span>{fmtPrice(breakdown.remainingBalanceVnd)}</span>
                </div>
              </div>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}
