import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck, Sparkles } from 'lucide-react';
import { buildRatePlansForRoom, getSupportedStayModes, STAY_ADDONS } from '@/data/stayMasterData';
import {
  buildAllActiveBlocks,
  buildRoomUnit24hTimeline,
  calculateFlexibleStayQuote,
  findContinuouslyAvailableUnits,
  localToUtcMs,
  utcMsToLocalParts,
} from '@/services/flexibleStayEngine';
import { useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { useI18n } from '@/hooks/useI18n';
import { RoomTimeline24h } from './RoomTimeline24h';
import type { FlexibleStayBooking, Property, StayAddOnItem, StayBookingMode } from '@/types';

const MODE_LABEL_KEY: Record<StayBookingMode, string> = {
  hourly: 'stay.modeHourly',
  day_use: 'stay.modeDayUse',
  overnight: 'stay.modeOvernight',
  daily: 'stay.modeDaily',
  long_stay: 'stay.modeLongStay',
};

const START_TIMES = [
  '06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '12:30',
  '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00',
];

export function StayBookingWidget({
  property,
  sourceReelId,
  sourceReelSlug,
  sourceCreatorId,
}: {
  property: Property;
  sourceReelId?: string;
  sourceReelSlug?: string;
  sourceCreatorId?: string;
}) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const navigate = useNavigate();

  const staySearch = useFlexibleStayStore((s) => s.staySearch);
  const roomUnits = useFlexibleStayStore((s) => s.roomUnits);
  const baseBlocks = useFlexibleStayStore((s) => s.baseBlocks);
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const flexHolds = useFlexibleStayStore((s) => s.flexHolds);
  const createFlexibleHold = useFlexibleStayStore((s) => s.createFlexibleHold);
  const confirmFlexibleBooking = useFlexibleStayStore((s) => s.confirmFlexibleBooking);
  const releaseFlexibleHold = useFlexibleStayStore((s) => s.releaseFlexibleHold);

  const legacyBookings = useNTripStore((s) => s.bookings);
  const user = useNTripStore((s) => s.user);
  const showToast = useNTripStore((s) => s.showToast);

  const supportedModes = useMemo(() => getSupportedStayModes(property), [property]);
  const [mode, setMode] = useState<StayBookingMode>(
    supportedModes.includes(staySearch.mode) && staySearch.mode !== 'daily' ? staySearch.mode : supportedModes[0]
  );
  const [roomTypeId, setRoomTypeId] = useState(property.roomTypes[0]?.id ?? '');
  const [date, setDate] = useState(staySearch.date);
  const [startTime, setStartTime] = useState(staySearch.startTime || '14:00');
  const [durationHours, setDurationHours] = useState(staySearch.durationHours || 3);
  const [rooms, setRooms] = useState(staySearch.rooms || 1);
  const [adults, setAdults] = useState(staySearch.adults || 2);
  const [children, setChildren] = useState(staySearch.children || 0);
  const [selectedRatePlanId, setSelectedRatePlanId] = useState<string>('');
  const [selectedAddOns, setSelectedAddOns] = useState<Record<string, number>>({});
  const [showTimeline, setShowTimeline] = useState(true);

  // Hold & simulated checkout state
  const [activeHoldId, setActiveHoldId] = useState<string | null>(null);
  const [travellerName, setTravellerName] = useState(user.name || '');
  const [travellerEmail, setTravellerEmail] = useState(user.email || '');
  const [travellerPhone, setTravellerPhone] = useState('0901234567');
  const [paymentMethod, setPaymentMethod] = useState<FlexibleStayBooking['paymentMethod']>('DEMO_FULL');
  const [simFail, setSimFail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<FlexibleStayBooking | null>(null);

  const ratePlans = useMemo(
    () => buildRatePlansForRoom(property, roomTypeId).filter((rp) => rp.mode === mode),
    [property, roomTypeId, mode]
  );
  const activePlan = ratePlans.find((rp) => rp.id === selectedRatePlanId) ?? ratePlans[0];

  const { startUtcMs, endUtcMs } = useMemo(() => {
    if (mode === 'hourly') {
      const s = localToUtcMs(date, startTime);
      const hrs = activePlan?.code === 'HOURLY_PKG_6H' ? 6 : durationHours;
      return { startUtcMs: s, endUtcMs: s + hrs * 3600000 };
    }
    if (mode === 'day_use') {
      const s = localToUtcMs(date, '10:00');
      return { startUtcMs: s, endUtcMs: s + 6 * 3600000 };
    }
    if (mode === 'overnight') {
      const s = localToUtcMs(date, '22:00');
      return { startUtcMs: s, endUtcMs: s + 12 * 3600000 };
    }
    if (mode === 'long_stay') {
      const s = localToUtcMs(date, '14:00');
      return { startUtcMs: s, endUtcMs: s + 7 * 24 * 3600000 - 2 * 3600000 };
    }
    const s = localToUtcMs(date, property.checkInTime || '14:00');
    return { startUtcMs: s, endUtcMs: s + 22 * 3600000 };
  }, [mode, date, startTime, durationHours, activePlan, property.checkInTime]);

  const allBlocks = useMemo(
    () =>
      buildAllActiveBlocks({
        baseBlocks,
        flexBookings,
        flexHolds,
        legacyBookings,
        units: roomUnits,
        excludeHoldId: activeHoldId ?? undefined,
      }),
    [baseBlocks, flexBookings, flexHolds, legacyBookings, roomUnits, activeHoldId]
  );

  const availability = useMemo(
    () =>
      findContinuouslyAvailableUnits({
        propertyId: property.id,
        roomTypeId,
        startUtcMs,
        endUtcMs,
        requestedCount: rooms,
        units: roomUnits,
        allBlocks,
      }),
    [property.id, roomTypeId, startUtcMs, endUtcMs, rooms, roomUnits, allBlocks]
  );

  const quote = useMemo(
    () =>
      calculateFlexibleStayQuote({
        property,
        roomTypeId,
        mode,
        ratePlan: activePlan,
        startUtcMs,
        endUtcMs,
        rooms,
        adults,
        children,
        units: roomUnits,
        allBlocks,
      }),
    [property, roomTypeId, mode, activePlan, startUtcMs, endUtcMs, rooms, adults, children, roomUnits, allBlocks]
  );

  const firstUnit = useMemo(
    () => roomUnits.find((u) => u.propertyId === property.id && u.roomTypeId === roomTypeId),
    [roomUnits, property.id, roomTypeId]
  );

  const timelineSlots = useMemo(() => {
    if (!firstUnit) return [];
    return buildRoomUnit24hTimeline({
      unit: firstUnit,
      dateIso: date,
      stepMinutes: 30,
      allBlocks,
    });
  }, [firstUnit, date, allBlocks]);

  const addOnChoices: StayAddOnItem[] = useMemo(() => STAY_ADDONS.slice(0, 6), []);
  const addOnSum = addOnChoices.reduce((sum, a) => sum + (selectedAddOns[a.id] ?? 0) * a.priceVnd, 0);

  const endLocal = utcMsToLocalParts(endUtcMs);
  const startLocal = utcMsToLocalParts(startUtcMs);

  const handleHold = () => {
    setErrorMsg(null);
    const res = createFlexibleHold({
      propertyId: property.id,
      roomTypeId,
      mode,
      ratePlanId: activePlan?.id,
      startUtcMs,
      endUtcMs,
      adults,
      children,
      rooms,
      checkoutIdentity: user.id || 'demo-session',
      legacyBookings,
      sourceReelId,
      sourceReelSlug,
      sourceCreatorId,
    });
    if (!res.ok || !res.hold) {
      setErrorMsg(t('stay.noUnitAvailable'));
      return;
    }
    setActiveHoldId(res.hold.id);
    showToast(t('stay.holdCreatedToast'));
  };

  const handleConfirm = () => {
    if (!activeHoldId) return;
    if (travellerName.trim().length < 2 || !travellerEmail.includes('@') || travellerPhone.trim().length < 7) {
      setErrorMsg(t('mkt.contactRequired'));
      return;
    }
    const hold = flexHolds.find((h) => h.id === activeHoldId);
    const addOnsPayload = addOnChoices
      .filter((a) => (selectedAddOns[a.id] ?? 0) > 0)
      .map((item) => ({ item, quantity: selectedAddOns[item.id] }));

    const res = confirmFlexibleBooking({
      holdId: activeHoldId,
      idempotencyKey: hold?.idempotencyKey || `idem-${activeHoldId}`,
      checkoutIdentity: user.id || 'demo-session',
      travellerName,
      travellerEmail,
      travellerPhone,
      paymentMethod,
      simulatePaymentFailure: simFail,
      addOns: addOnsPayload,
      legacyBookings,
    });
    if (!res.ok || !res.booking) {
      setErrorMsg(res.detail || res.reason || 'Error');
      if (res.reason === 'payment_failed') setActiveHoldId(null);
      return;
    }
    setConfirmedBooking(res.booking);
    setActiveHoldId(null);
    showToast(t('stay.bookingConfirmedToast'));
  };

  if (confirmedBooking) {
    return (
      <div className="rounded-2xl border border-[#16A34A]/40 bg-[#F0FDF4] p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#15803D] font-bold">
          <CheckCircle2 className="h-5 w-5" />
          <span>{t('stay.bookingConfirmedToast')}</span>
        </div>
        <div className="text-sm text-[#172B4D] tabular-nums space-y-1">
          <div>{confirmedBooking.reference} · {confirmedBooking.startLocalIso.replace('T', ' ')} → {confirmedBooking.endLocalIso.replace('T', ' ')}</div>
          <div>{t('stay.unitLabel')}: {confirmedBooking.roomUnitIds.join(', ')} · {t('stay.totalLabel')}: <strong>{fmtPrice(confirmedBooking.priceSnapshot.totalPayableVnd + confirmedBooking.estimatedExtrasVnd)}</strong></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate(lp(`/my-bookings/${confirmedBooking.id}`))}
            className="rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white"
          >
            {t('stay.viewMyBooking')}
          </button>
          <button
            type="button"
            onClick={() => setConfirmedBooking(null)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#172B4D]"
          >
            {t('stay.bookAnother')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#10233F]">{t('stay.flexWidgetTitle')}</h2>
          <p className="text-xs text-[#64748B]">{t('stay.flexWidgetSubtitle')}</p>
        </div>
        <Link
          to={lp(`/stays/${property.slug}/rooms/${roomTypeId}`)}
          className="text-xs font-semibold text-[#0066FF] hover:underline whitespace-nowrap"
        >
          {t('stay.viewRoomDetail')}
        </Link>
      </div>

      {/* Mode Tabs (only modes supported by this property) */}
      <div className="flex flex-wrap gap-1.5">
        {supportedModes.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setSelectedRatePlanId('');
              setActiveHoldId(null);
              setErrorMsg(null);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              mode === m
                ? 'bg-[#0066FF] text-white border-[#0066FF]'
                : 'bg-[#F6F8FC] text-[#172B4D] border-[#E2E8F0] hover:border-[#0066FF]'
            }`}
          >
            {t(MODE_LABEL_KEY[m])}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-[#64748B] font-medium">{t('stay.roomTypeLabel')}</span>
          <select
            value={roomTypeId}
            onChange={(e) => {
              setRoomTypeId(e.target.value);
              setSelectedRatePlanId('');
              setActiveHoldId(null);
            }}
            className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 bg-white text-[#172B4D]"
          >
            {property.roomTypes.map((r) => (
              <option key={r.id} value={r.id}>{r.name[locale]}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[#64748B] font-medium">{t('stay.dateLabel')}</span>
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setActiveHoldId(null);
            }}
            className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 tabular-nums"
          />
        </label>

        {mode === 'hourly' && (
          <>
            <label className="space-y-1">
              <span className="text-[#64748B] font-medium">{t('stay.startTimeLabel')}</span>
              <select
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setActiveHoldId(null);
                }}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 bg-white tabular-nums"
              >
                {START_TIMES.map((tm) => (
                  <option key={tm} value={tm}>{tm}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[#64748B] font-medium">{t('stay.durationLabel')}</span>
              <select
                value={durationHours}
                onChange={(e) => {
                  setDurationHours(Number(e.target.value));
                  setSelectedRatePlanId('');
                  setActiveHoldId(null);
                }}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 bg-white tabular-nums"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                  <option key={h} value={h}>{h}h</option>
                ))}
              </select>
            </label>
          </>
        )}

        <label className="space-y-1">
          <span className="text-[#64748B] font-medium">{t('stay.guestsRoomsLabel')}</span>
          <div className="flex gap-1.5">
            <input type="number" min={1} max={12} value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2 tabular-nums" aria-label="Adults" />
            <input type="number" min={0} max={6} value={children} onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2 tabular-nums" aria-label="Children" />
            <input type="number" min={1} max={4} value={rooms} onChange={(e) => setRooms(Math.max(1, Number(e.target.value) || 1))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2 tabular-nums" aria-label="Rooms" />
          </div>
        </label>
      </div>

      {/* Window summary (explicit dates when crossing midnight!) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F8FC] px-4 py-2.5 text-xs tabular-nums">
        <div className="flex items-center gap-2 text-[#172B4D]">
          <Clock className="h-4 w-4 text-[#0066FF]" />
          <span className="font-semibold">
            {startLocal.date} {startLocal.time} → {endLocal.date} {endLocal.time}
          </span>
          {quote.crossesMidnight && (
            <span className="text-[#B45309] font-semibold">· {t('stay.nextDayNotice')}</span>
          )}
        </div>
        <span className={availability.available ? 'text-[#15803D] font-semibold' : 'text-[#DC2626] font-semibold'}>
          {availability.available
            ? `${availability.freeUnits.length} ${t('stay.unitsFreeLabel')}`
            : t('stay.noUnitAvailable')}
        </span>
      </div>

      {/* Smart package suggestion (ONLY shown when extended window is genuinely free!) */}
      {quote.smartSuggestion && (
        <div className="rounded-xl border border-[#00B8A9]/40 bg-[#F0FDFA] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-[#115E59]">
            <Sparkles className="h-4 w-4 shrink-0 mt-0.5 text-[#00B8A9]" />
            <span>
              {t('stay.smartSavingTip')} <strong>+{quote.smartSuggestion.addedHours}h</strong> ·{' '}
              <strong className="tabular-nums">-{fmtPrice(quote.smartSuggestion.savingsVnd)}</strong> ({quote.smartSuggestion.suggestedLabel[locale]})
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDurationHours(6);
              setSelectedRatePlanId(quote.smartSuggestion!.suggestedRatePlanId);
              setActiveHoldId(null);
            }}
            className="rounded-lg bg-[#00B8A9] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            {t('stay.applySmartPack')}
          </button>
        </div>
      )}

      {/* Optional 24h unit timeline */}
      {firstUnit && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowTimeline((v) => !v)}
            className="text-xs font-semibold text-[#0066FF] hover:underline"
          >
            {showTimeline ? t('stay.hideTimeline') : t('stay.showTimeline')}
          </button>
          {showTimeline && (
            <RoomTimeline24h unitCode={firstUnit.unitCode} dateIso={date} slots={timelineSlots} />
          )}
        </div>
      )}

      {/* Optional Stay Add-ons (NEVER preselected!) */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#10233F]">{t('stay.optionalAddOnsTitle')}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {addOnChoices.map((addon) => {
            const qty = selectedAddOns[addon.id] ?? 0;
            return (
              <label key={addon.id} className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs cursor-pointer ${qty > 0 ? 'border-[#0066FF] bg-[#F0F7FF]' : 'border-[#E2E8F0]'}`}>
                <div className="min-w-0">
                  <div className="font-medium text-[#172B4D] truncate">{addon.title[locale]}</div>
                  <div className="text-[11px] text-[#64748B] tabular-nums">{fmtPrice(addon.priceVnd)} / {addon.unitLabel[locale]}</div>
                </div>
                <input
                  type="checkbox"
                  checked={qty > 0}
                  onChange={(e) => setSelectedAddOns((prev) => ({ ...prev, [addon.id]: e.target.checked ? 1 : 0 }))}
                  className="h-4 w-4 accent-[#0066FF] shrink-0"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Price breakdown */}
      <div className="border-t border-[#E2E8F0] pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="text-xs text-[#64748B] space-y-1 tabular-nums">
          <div>{t('stay.roomBaseLabel')}: <span className="text-[#172B4D] font-medium">{fmtPrice(quote.roomBaseVnd)}</span></div>
          {quote.discountVnd > 0 && <div>{t('mkt.discount')}: <span className="text-[#15803D] font-medium">-{fmtPrice(quote.discountVnd)}</span></div>}
          <div>{t('stay.feesAndTaxLabel')}: <span className="text-[#172B4D] font-medium">{fmtPrice(quote.cleaningFeeVnd + quote.serviceFeeVnd + quote.taxVnd)}</span></div>
          {addOnSum > 0 && <div>{t('stay.addOnsLabel')}: <span className="text-[#172B4D] font-medium">{fmtPrice(addOnSum)}</span></div>}
          {quote.refundableSecurityDepositVnd > 0 && (
            <div>{t('mkt.refundableDepositSeparate')}: <span className="text-[#172B4D] font-medium">{fmtPrice(quote.refundableSecurityDepositVnd)}</span></div>
          )}
          <div className="text-base font-bold text-[#10233F] pt-1">
            {t('stay.totalLabel')}: {fmtPrice(quote.totalPayableVnd + addOnSum)}
          </div>
        </div>

        {!activeHoldId ? (
          <button
            type="button"
            disabled={!availability.available || !quote.valid}
            onClick={handleHold}
            className="h-11 px-6 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] text-white text-sm font-semibold whitespace-nowrap"
          >
            {t('stay.holdRoomCta')}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              releaseFlexibleHold(activeHoldId);
              setActiveHoldId(null);
            }}
            className="h-10 px-4 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#64748B]"
          >
            {t('stay.releaseHoldCta')}
          </button>
        )}
      </div>

      {/* Inline checkout after active 10-min hold */}
      {activeHoldId && (
        <div className="rounded-xl border border-[#0066FF]/30 bg-[#F0F7FF] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
            <ShieldCheck className="h-4 w-4" />
            <span>{t('stay.holdActiveBanner')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <input type="text" value={travellerName} onChange={(e) => setTravellerName(e.target.value)} placeholder="Full name" className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3" />
            <input type="email" value={travellerEmail} onChange={(e) => setTravellerEmail(e.target.value)} placeholder="Email" className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3" />
            <input type="tel" value={travellerPhone} onChange={(e) => setTravellerPhone(e.target.value)} placeholder="Phone" className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as FlexibleStayBooking['paymentMethod'])} className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5">
              <option value="DEMO_FULL">{t('mkt.payFullDemo')}</option>
              <option value="DEMO_DEPOSIT">{t('mkt.payDepositDemo')}</option>
              <option value="DEMO_PAY_AT_PROPERTY">{t('mkt.payLaterDemo')}</option>
              <option value="DEMO_VIETQR">VietQR (Demo)</option>
              <option value="DEMO_VNPAY">VNPay (Demo)</option>
              <option value="DEMO_MOMO">MoMo (Demo)</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-[#64748B] cursor-pointer">
              <input type="checkbox" checked={simFail} onChange={(e) => setSimFail(e.target.checked)} className="accent-[#DC2626]" />
              <span>{t('stay.simulatePayFail')}</span>
            </label>
            <button
              type="button"
              onClick={handleConfirm}
              className="h-10 px-5 rounded-xl bg-[#10233F] hover:bg-[#0066FF] text-white font-semibold"
            >
              {t('stay.confirmFlexBookingCta')}
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-[#B91C1C]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </section>
  );
}
