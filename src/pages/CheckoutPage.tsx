import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addDays, parseISO } from 'date-fns';
import { AlertTriangle, CheckCircle2, Clock, Info, RefreshCw } from 'lucide-react';
import { z } from 'zod';
import type {
  BookingAllocation,
  DealItem,
  DemoBooking,
  PaymentMethod,
  PaymentStatus,
} from '@/types';
import { getPropertyById } from '@/repositories/demoRepository';
import { DEMO_DEALS } from '@/data/contentData';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { checkAvailability, isHoldValid } from '@/services/availabilityService';
import { calculatePriceQuote, evaluateVoucher, isPriceQuoteExpired } from '@/services/pricingService';
import { formatCurrency } from '@/services/currencyService';
import { SmartImage } from '@/components/common/SmartImage';
import { CrossSellSection } from '@/components/marketplace/CrossSellSection';

const travellerSchema = z.object({
  travellerName: z.string().trim().min(2),
  travellerEmail: z.string().trim().email(),
  travellerPhone: z.string().trim().min(7),
});

function formatCountdown(remainingMs: number): string {
  const safe = Math.max(0, Math.floor(remainingMs / 1000));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CheckoutPage() {
  const { locale, currency, t, fmtPrice, lp } = useI18n();
  const navigate = useNavigate();
  const draft = useNTripStore((s) => s.checkoutDraft);
  const inventoryMap = useNTripStore((s) => s.inventoryMap);
  const holds = useNTripStore((s) => s.holds);
  const bookings = useNTripStore((s) => s.bookings);
  const user = useNTripStore((s) => s.user);
  const createHold = useNTripStore((s) => s.createHold);
  const pruneHolds = useNTripStore((s) => s.pruneHolds);
  const confirmBookingFromHold = useNTripStore((s) => s.confirmBookingFromHold);
  const ensureInventory = useNTripStore((s) => s.ensureInventory);
  const showToast = useNTripStore((s) => s.showToast);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [quoteAnchorMs, setQuoteAnchorMs] = useState(() => draft?.quoteAnchorMs ?? Date.now());
  const [lastQuoteTotal, setLastQuoteTotal] = useState<number | null>(null);
  const [travellerName, setTravellerName] = useState(user.name.replace(' (Demo)', ''));
  const [travellerEmail, setTravellerEmail] = useState(user.email);
  const [travellerPhone, setTravellerPhone] = useState('0900123456');
  const [specialRequests, setSpecialRequests] = useState('');
  const [voucherCode, setVoucherCode] = useState(draft?.voucherCode ?? '');
  const [appliedVoucher, setAppliedVoucher] = useState<DealItem | null>(null);
  const [voucherFeedback, setVoucherFeedback] = useState<{ text: string; tone: 'success' | 'warn' | 'error' } | null>(null);
  const [applyLoyalty, setApplyLoyalty] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('DEMO_FULL');
  const [formError, setFormError] = useState<string | null>(null);
  const [reviewRequiredTotal, setReviewRequiredTotal] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<DemoBooking | null>(null);

  useEffect(() => {
    ensureInventory();
  }, [ensureInventory]);

  // Countdown tick strictly for UI display & hold pruning — NEVER mutates quoteAnchorMs
  useEffect(() => {
    if (confirmed) return;
    const timer = window.setInterval(() => {
      const tNow = Date.now();
      setNowMs(tNow);
      pruneHolds(tNow);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [confirmed, pruneHolds]);

  // Strict validation — NO silent fallback to PROPERTIES[0] or roomTypes[0]
  const property = draft ? getPropertyById(draft.propertyId) : undefined;
  const activeHold = draft?.holdId ? holds.find((h) => h.id === draft.holdId) : undefined;
  const holdExpired = Boolean(activeHold && !isHoldValid(activeHold, nowMs));
  const holdRemainingMs = activeHold ? Math.max(0, new Date(activeHold.expiresAt).getTime() - nowMs) : 0;

  const validatedAllocations = useMemo(() => {
    if (!draft || !property) return [];
    const rawAllocs = draft.allocations?.length
      ? draft.allocations
      : draft.roomId
        ? [{ roomId: draft.roomId, quantity: Math.max(1, draft.rooms || 1) }]
        : [];
    return rawAllocs.filter((a) => property.roomTypes.some((r) => r.id === a.roomId) && a.quantity > 0);
  }, [draft, property]);

  const rawRequestedCount = draft?.allocations?.length
    ? draft.allocations.length
    : draft?.roomId
      ? 1
      : 0;
  const hasInvalidRoom = Boolean(draft && property && validatedAllocations.length !== rawRequestedCount);

  const availability = useMemo(() => {
    if (!draft || !property || validatedAllocations.length === 0) return null;
    return checkAvailability(
      {
        propertyId: property.id,
        checkIn: draft.checkIn,
        checkOut: draft.checkOut,
        adults: draft.adults,
        children: draft.children,
        childAges: draft.childAges ?? [],
        allocations: validatedAllocations,
        excludeHoldId: draft.holdId,
      },
      [property],
      inventoryMap,
      holds,
      bookings,
      nowMs
    );
  }, [draft, property, validatedAllocations, inventoryMap, holds, bookings, nowMs]);

  // Stable quote snapshot: anchored to quoteAnchorMs, NEVER auto-extended by 1s countdown ticks
  const quote = useMemo(() => {
    if (!draft || !property || validatedAllocations.length === 0) return null;
    return calculatePriceQuote({
      property,
      allocations: validatedAllocations,
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
      adults: draft.adults,
      children: draft.children,
      childAges: draft.childAges ?? [],
      voucher: appliedVoucher,
      loyaltyPointsAvailable: user.rewardsPoints,
      applyLoyaltyDiscount: applyLoyalty,
      inventoryMap,
      nowMs: quoteAnchorMs,
    });
  }, [draft, property, validatedAllocations, appliedVoucher, user.rewardsPoints, applyLoyalty, inventoryMap, quoteAnchorMs]);

  const quoteExpired = Boolean(quote && isPriceQuoteExpired(quote, nowMs));
  const quoteRemainingMs = quote ? Math.max(0, new Date(quote.quoteExpiresAt).getTime() - nowMs) : 0;

  useEffect(() => {
    if (quote?.valid && lastQuoteTotal === null) {
      setLastQuoteTotal(quote.totalPayableVnd);
    }
  }, [quote, lastQuoteTotal]);

  // Confirmation screen takes priority after checkoutDraft is cleared atomically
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
              <span className="text-[#64748B]">{t('hero.checkInLabel')} → {t('hero.checkOutLabel')}</span>
              <span className="font-medium text-[#172B4D]">{confirmed.checkIn} → {confirmed.checkOut}</span>
            </div>
            <div className="flex justify-between text-xs text-[#64748B]">
              <span>{t('errors.idempotencyLabel')}</span>
              <span className="font-mono truncate max-w-[180px]">{confirmed.idempotencyKey}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E2E8F0]">
              <span className="text-[#64748B]">{t('booking.totalAmount')}</span>
              <span className="font-bold text-[#10233F]">{formatCurrency(confirmed.priceSnapshot.totalPayableVnd, 'VND', locale)}</span>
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
            {confirmed.sourceReelSlug && (
              <Link
                to={lp(`/reels/${confirmed.sourceReelSlug}`)}
                className="rounded-xl border border-[#0066FF]/30 bg-[#E8EFFA] px-6 py-2.5 text-sm font-semibold text-[#0066FF]"
              >
                {t('reels.returnToReel')}
              </Link>
            )}
            <Link to={lp('/')} className="rounded-xl border border-[#E2E8F0] px-6 py-2.5 text-sm font-semibold text-[#172B4D]">
              {t('common.backHome')}
            </Link>
          </div>
        </div>
        {(() => {
          const confirmedProp = getPropertyById(confirmed.propertyId);
          if (!confirmedProp) return null;
          return (
            <CrossSellSection
              destinationSlug={confirmedProp.destinationSlug}
              checkIn={confirmed.checkIn}
              checkOut={confirmed.checkOut}
              guests={(confirmed.adults ?? 2) + (confirmed.children ?? 0)}
              linkedBookingId={confirmed.id}
            />
          );
        })()}
      </div>
    );
  }

  // Strict missing/invalid draft state — zero silent fallback
  if (!draft || !property || property.isActive === false || validatedAllocations.length === 0 || hasInvalidRoom) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-8 space-y-4">
          <AlertTriangle className="h-10 w-10 text-[#FF681F] mx-auto" />
          <h1 className="text-xl font-bold text-[#10233F]">
            {hasInvalidRoom ? t('availability.roomMismatch') : t('errors.missingDraftTitle')}
          </h1>
          <p className="text-sm text-[#64748B]">
            {hasInvalidRoom ? t('errors.invalidRoomDesc') : t('errors.missingDraftDesc')}
          </p>
          <Link
            to={lp('/stays')}
            className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white"
          >
            {t('errors.browseStays')}
          </Link>
        </div>
      </div>
    );
  }

  const hasActiveValidHold = Boolean(activeHold && isHoldValid(activeHold, nowMs));

  const handleRefreshQuote = () => {
    if (!property || !draft || validatedAllocations.length === 0) return;
    const prevTotal = quote?.valid ? quote.totalPayableVnd : lastQuoteTotal;
    const refreshNow = Date.now();
    const freshQuote = calculatePriceQuote({
      property,
      allocations: validatedAllocations,
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
      adults: draft.adults,
      children: draft.children,
      childAges: draft.childAges ?? [],
      voucher: appliedVoucher,
      loyaltyPointsAvailable: user.rewardsPoints,
      applyLoyaltyDiscount: applyLoyalty,
      inventoryMap,
      nowMs: refreshNow,
    });
    setQuoteAnchorMs(refreshNow);
    setNowMs(refreshNow);
    setFormError(null);
    if (freshQuote.valid && prevTotal !== null && freshQuote.totalPayableVnd !== prevTotal) {
      setReviewRequiredTotal(freshQuote.totalPayableVnd);
      setLastQuoteTotal(freshQuote.totalPayableVnd);
    } else {
      setReviewRequiredTotal(null);
      if (freshQuote.valid) setLastQuoteTotal(freshQuote.totalPayableVnd);
      showToast(t('quote.refreshedToast'));
    }
  };

  const handleRecheckAndHold = () => {
    const tNow = Date.now();
    const res = createHold({
      propertyId: property.id,
      roomId: validatedAllocations[0].roomId,
      allocations: validatedAllocations,
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
      adults: draft.adults,
      children: draft.children,
      childAges: draft.childAges ?? [],
      rooms: validatedAllocations.reduce((s, a) => s + a.quantity, 0),
      checkoutIdentity: draft.checkoutIdentity ?? user.id,
      sourceReelId: draft.sourceReelId,
      sourceReelSlug: draft.sourceReelSlug,
      sourceCreatorId: draft.sourceCreatorId,
    }, undefined, tNow);
    if (res.ok) {
      setNowMs(tNow);
      setQuoteAnchorMs(tNow);
      setFormError(null);
      setReviewRequiredTotal(null);
      showToast(t('hold.holdCreated'));
    } else {
      setFormError(t('availability.soldOut'));
    }
  };

  const handleApplyVoucher = () => {
    if (!quote?.valid) return;
    const evaluation = evaluateVoucher({
      codeOrDeal: voucherCode,
      deals: DEMO_DEALS,
      property,
      nightlyBaseSumVnd: quote.nightlyBaseSumVnd,
      extraChargesVnd: quote.extraGuestFeeVnd,
      cleaningFeeVnd: quote.cleaningFeeVnd,
      serviceFeeVnd: quote.serviceFeeVnd,
      loyaltyDiscountVnd: quote.loyaltyDiscountVnd,
      nowMs,
    });

    if (evaluation.applied && evaluation.appliedVoucherDiscountVnd > 0 && evaluation.deal) {
      setAppliedVoucher(evaluation.deal);
      setVoucherFeedback({
        text: t('booking.voucherApplied', { code: evaluation.deal.code }),
        tone: 'success',
      });
    } else if (evaluation.reason === 'outperformed_by_property_promo') {
      // Never show voucher success when actual applied discount is 0
      setAppliedVoucher(null);
      setVoucherFeedback({
        text: t('errors.stackingNoteKept'),
        tone: 'warn',
      });
    } else if (evaluation.reason === 'min_spend') {
      setAppliedVoucher(null);
      setVoucherFeedback({
        text: t('voucher.minSpendError', { min: fmtPrice(evaluation.minSpendVnd) }),
        tone: 'error',
      });
    } else if (evaluation.reason === 'expired') {
      setAppliedVoucher(null);
      setVoucherFeedback({
        text: t('voucher.expiredError'),
        tone: 'error',
      });
    } else if (evaluation.reason === 'destination_mismatch') {
      setAppliedVoucher(null);
      setVoucherFeedback({
        text: t('voucher.destinationError'),
        tone: 'error',
      });
    } else {
      setAppliedVoucher(null);
      setVoucherFeedback({
        text: t('booking.voucherInvalid'),
        tone: 'error',
      });
    }
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!hasActiveValidHold || !activeHold) {
      setFormError(holdExpired ? t('hold.expiredTitle') : t('quote.holdRequiredError'));
      return;
    }
    if (quoteExpired) {
      setFormError(t('quote.expiredError'));
      return;
    }
    if (reviewRequiredTotal !== null) {
      setFormError(t('quote.priceChangedError', { price: fmtPrice(reviewRequiredTotal) }));
      return;
    }
    if (!availability?.available || !quote?.valid) {
      setFormError(t('availability.soldOut'));
      return;
    }

    const parsed = travellerSchema.safeParse({ travellerName, travellerEmail, travellerPhone });
    if (!parsed.success) {
      setFormError(t('booking.validationError'));
      return;
    }

    setFormError(null);
    setSubmitting(true);

    const primaryRoom = property.roomTypes.find((r) => r.id === validatedAllocations[0].roomId)!;
    const bookingAllocations: BookingAllocation[] = validatedAllocations.map((alloc) => {
      const r = property.roomTypes.find((rt) => rt.id === alloc.roomId)!;
      const roomNights = quote.nightlyBreakdown.filter((n) => n.roomId === r.id);
      const avg = roomNights.length > 0
        ? Math.round(roomNights.reduce((s, n) => s + n.effectiveRateVnd, 0) / roomNights.length)
        : r.basePriceVnd;
      return { roomId: r.id, roomName: r.name, quantity: alloc.quantity, nightlyBaseAverageVnd: avg };
    });

    const paymentStatus: PaymentStatus =
      paymentMethod === 'DEMO_FULL'
        ? 'PAID'
        : paymentMethod === 'DEMO_DEPOSIT'
          ? 'DEPOSIT_PAID'
          : 'PAY_AT_PROPERTY';

    const checkInDate = parseISO(draft.checkIn);
    const deadlineDaysBefore = property.cancellationPolicy === 'flexible' ? 2 : property.cancellationPolicy === 'moderate' ? 5 : 14;
    const cancellationDeadlineIso = addDays(checkInDate, -deadlineDaysBefore).toISOString();
    const nowIso = new Date().toISOString();
    const effectiveIdentity = draft.checkoutIdentity ?? activeHold.checkoutIdentity ?? user.id;
    const booking: DemoBooking = {
      id: `bkg-${Date.now()}`,
      reference: `NT${Date.now().toString().slice(-6)}`,
      idempotencyKey: activeHold.idempotencyKey,
      checkoutIdentity: effectiveIdentity,
      holdId: activeHold.id,
      propertyId: property.id,
      propertySlug: property.slug,
      propertyName: property.name,
      propertyImage: property.images[0],
      destinationSlug: property.destinationSlug,
      roomId: primaryRoom.id,
      roomName: primaryRoom.name,
      allocations: bookingAllocations,
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
      adults: draft.adults,
      children: draft.children,
      childAges: draft.childAges ?? [],
      rooms: validatedAllocations.reduce((s, a) => s + a.quantity, 0),
      travellerName: parsed.data.travellerName,
      travellerEmail: parsed.data.travellerEmail,
      travellerPhone: parsed.data.travellerPhone,
      specialRequests,
      voucherCode: quote.voucherDiscountVnd > 0 ? appliedVoucher?.code : undefined,
      sourceReelId: draft.sourceReelId,
      sourceReelSlug: draft.sourceReelSlug,
      sourceCreatorId: draft.sourceCreatorId,
      paymentMethod,
      bookingStatus: 'CONFIRMED',
      paymentStatus,
      cancellationPolicy: property.cancellationPolicy,
      cancellationDeadlineIso,
      timeline: [{ timestamp: nowIso, label: 'booking_confirmed', status: 'CONFIRMED' }],
      priceSnapshot: quote,
      breakdown: quote,
      createdAt: nowIso,
      isDemoTransaction: true,
    };

    const result = confirmBookingFromHold(booking, {
      nowMs: Date.now(),
      applyLoyaltyDiscount: applyLoyalty,
      checkoutIdentity: effectiveIdentity,
    });
    setSubmitting(false);

    if (!result.ok || !result.booking) {
      if (result.reason === 'quote_changed' && result.recalculatedQuoteTotalVnd !== undefined) {
        setReviewRequiredTotal(result.recalculatedQuoteTotalVnd);
        setFormError(t('quote.priceChangedError', { price: fmtPrice(result.recalculatedQuoteTotalVnd) }));
      } else if (result.reason === 'quote_expired') {
        setFormError(t('quote.expiredError'));
      } else if (result.reason === 'hold_expired') {
        setFormError(t('hold.expiredTitle'));
      } else if (result.reason === 'hold_required' || result.reason === 'hold_mismatch' || result.reason === 'hold_invalid') {
        setFormError(t('quote.holdRequiredError'));
      } else if (result.reason === 'idempotency_conflict') {
        setFormError(t('quote.idempotencyConflictError'));
      } else {
        setFormError(t('availability.soldOut'));
      }
      return;
    }

    setConfirmed(result.booking);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div className="rounded-2xl bg-[#E8EFFA] border border-[#0066FF]/20 p-4 flex items-start gap-3 text-xs text-[#10233F]">
        <Info className="h-4 w-4 text-[#0066FF] shrink-0 mt-0.5" />
        <p>{t('booking.demoBanner')}</p>
      </div>

      {/* Hold & Quote Timers (strictly separated lifecycles) */}
      {activeHold && !holdExpired && (
        <div className="rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9A3412]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold">
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#FF681F]" />
              <span>{t('hold.bannerTitle')}</span>
              <span className="font-mono font-bold text-[#10233F] tabular-nums bg-white px-2 py-0.5 rounded-md border border-[#FED7AA]">
                {t('hold.expiresIn', { time: formatCountdown(holdRemainingMs) })}
              </span>
            </span>
            {quote && (
              <span className="inline-flex items-center gap-2 text-[#10233F]">
                <span>{t('quote.expiresLabel')}</span>
                <span className={`font-mono font-bold tabular-nums bg-white px-2 py-0.5 rounded-md border ${quoteExpired ? 'border-[#FECACA] text-[#DC2626]' : 'border-[#E2E8F0]'}`}>
                  {formatCountdown(quoteRemainingMs)}
                </span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {draft.sourceReelSlug && (
              <Link
                to={lp(`/reels/${draft.sourceReelSlug}`)}
                className="text-[11px] font-semibold text-[#0066FF] hover:underline"
              >
                {t('reels.returnToReel')}
              </Link>
            )}
            <span className="text-[11px] text-[#9A3412]/80">{t('hold.localSyncNote')}</span>
          </div>
        </div>
      )}

      {quoteExpired && (
        <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]">
          <div>
            <p className="font-bold">{t('quote.expiredError')}</p>
            <p className="mt-0.5">{t('quote.expiredDesc')}</p>
          </div>
          <button
            type="button"
            onClick={handleRefreshQuote}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#10233F] text-white px-4 py-2 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('quote.refreshCta')}
          </button>
        </div>
      )}

      {(holdExpired || !hasActiveValidHold) && (
        <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]">
          <div>
            <p className="font-bold">{holdExpired ? t('hold.expiredTitle') : t('quote.holdRequiredTitle')}</p>
            <p className="mt-0.5">{holdExpired ? t('hold.expiredDesc') : t('quote.holdRequiredError')}</p>
          </div>
          <button
            type="button"
            onClick={handleRecheckAndHold}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] text-white px-4 py-2 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('hold.recheckAndHold')}
          </button>
        </div>
      )}

      {reviewRequiredTotal !== null && (
        <div className="rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9A3412]">
          <p className="font-semibold">{t('quote.priceChangedError', { price: fmtPrice(reviewRequiredTotal) })}</p>
          <button
            type="button"
            onClick={() => { setReviewRequiredTotal(null); setFormError(null); setNowMs(Date.now()); }}
            className="rounded-xl bg-[#10233F] text-white px-3.5 py-1.5 text-xs font-semibold"
          >
            {t('quote.reviewUpdatedQuote')}
          </button>
        </div>
      )}

      <h1 className="text-2xl font-bold text-[#10233F]">{t('booking.checkoutTitle')}</h1>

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
              <p className={`text-xs font-medium ${
                voucherFeedback.tone === 'success'
                  ? 'text-[#16A34A]'
                  : voucherFeedback.tone === 'warn'
                    ? 'text-[#B45309]'
                    : 'text-[#DC2626]'
              }`}>
                {voucherFeedback.text}
              </p>
            )}
            {quote?.stackingPolicyNote === 'voucher_replaced_property_promo' && (
              <p className="text-[11px] text-[#0066FF]">{t('errors.stackingNoteReplaced')}</p>
            )}
            {quote?.stackingPolicyNote === 'property_promo_kept_best_discount' && (
              <p className="text-[11px] text-[#64748B]">{t('errors.stackingNoteKept')}</p>
            )}
            {user.rewardsPoints > 0 && (
              <label className="flex items-center gap-2.5 pt-2 border-t border-[#F1F5F9] cursor-pointer text-xs text-[#172B4D]">
                <input
                  type="checkbox"
                  checked={applyLoyalty}
                  onChange={(e) => setApplyLoyalty(e.target.checked)}
                  className="rounded accent-[#0066FF]"
                />
                <span>{t('errors.loyaltyToggle')} ({user.rewardsPoints} pts)</span>
              </label>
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
            disabled={submitting || !hasActiveValidHold || quoteExpired || !availability?.available || !quote?.valid || reviewRequiredTotal !== null}
            className="w-full h-12 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors"
          >
            {t('booking.confirmCta')}
          </button>
        </div>

        {/* Summary */}
        {quote && (
          <aside className="lg:col-span-5 lg:sticky lg:top-20 bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
            <div className="flex gap-3 pb-4 border-b border-[#E2E8F0]">
              <div className="w-24 h-20 rounded-xl overflow-hidden shrink-0">
                <SmartImage src={property.images[0]} alt={property.name[locale]} />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-[#10233F] line-clamp-2">{property.name[locale]}</h3>
                <p className="text-xs text-[#64748B] mt-1">
                  {validatedAllocations
                    .map((a) => {
                      const rt = property.roomTypes.find((r) => r.id === a.roomId);
                      return `${a.quantity}× ${rt ? rt.name[locale] : a.roomId}`;
                    })
                    .join(' + ')}
                </p>
                <p className="text-xs text-[#64748B] tabular-nums mt-0.5">{draft.checkIn} → {draft.checkOut}</p>
              </div>
            </div>

            <h2 className="text-sm font-bold text-[#10233F]">{t('booking.priceBreakdown')}</h2>
            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t('booking.roomSubtotal', { nights: quote.nights, rooms: quote.rooms })}</span>
                <span>{fmtPrice(quote.nightlyBaseSumVnd)}</span>
              </div>
              {(quote.extraAdultChargesVnd + quote.extraChildChargesVnd) > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t('booking.extraGuestFee', { count: quote.extraAdults + quote.extraChildren })}</span>
                  <span>{fmtPrice(quote.extraAdultChargesVnd + quote.extraChildChargesVnd)}</span>
                </div>
              )}
              {quote.extraBedChargesVnd > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t('errors.extraBedFee', { count: quote.extraBedsCount })}</span>
                  <span>{fmtPrice(quote.extraBedChargesVnd)}</span>
                </div>
              )}
              {quote.cleaningFeeVnd > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t('booking.cleaningFee')}</span>
                  <span>{fmtPrice(quote.cleaningFeeVnd)}</span>
                </div>
              )}
              {quote.serviceFeeVnd > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t('errors.serviceFee')}</span>
                  <span>{fmtPrice(quote.serviceFeeVnd)}</span>
                </div>
              )}
              {quote.promoDiscountVnd > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>{t('booking.promoDiscount')}</span>
                  <span>-{fmtPrice(quote.promoDiscountVnd)}</span>
                </div>
              )}
              {quote.voucherDiscountVnd > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>{t('booking.voucherDiscount')}</span>
                  <span>-{fmtPrice(quote.voucherDiscountVnd)}</span>
                </div>
              )}
              {quote.loyaltyDiscountVnd > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>{t('account.rewardsPoints')}</span>
                  <span>-{fmtPrice(quote.loyaltyDiscountVnd)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t('booking.taxes', { rate: property.taxRatePercent })}</span>
                <span>{fmtPrice(quote.taxVnd)}</span>
              </div>
              <div className="pt-3 border-t border-[#E2E8F0] flex justify-between text-base font-bold text-[#10233F]">
                <span>{t('booking.totalAmount')}</span>
                <span>{fmtPrice(quote.totalPayableVnd)}</span>
              </div>
              {quote.refundableSecurityDepositVnd > 0 && (
                <div className="pt-2 border-t border-[#F1F5F9] flex justify-between text-[11px] text-[#64748B]">
                  <span>{t('errors.securityDepositNote')}</span>
                  <span className="font-semibold text-[#172B4D]">{fmtPrice(quote.refundableSecurityDepositVnd)}</span>
                </div>
              )}
              {currency !== 'VND' && (
                <div className="text-[11px] text-[#64748B] text-right">
                  Demo settlement (VND): {formatCurrency(quote.totalPayableVnd, 'VND', locale)}
                </div>
              )}
              {paymentMethod === 'DEMO_DEPOSIT' && (
                <div className="pt-2 border-t border-[#F1F5F9] space-y-1">
                  <div className="flex justify-between font-semibold text-[#0066FF]">
                    <span>{t('booking.depositDue')}</span>
                    <span>{fmtPrice(quote.depositAmountVnd)}</span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>{t('booking.remainingDue')}</span>
                    <span>{fmtPrice(quote.remainingBalanceVnd)}</span>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </form>
    </div>
  );
}
