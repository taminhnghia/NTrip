import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike,
  Building2,
  CalendarClock,
  Coffee,
  Compass,
  Gift,
  Layers,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { StayTimeline24h } from '@/components/v50/StayTimeline24h';
import { IndustryStorefrontView } from '@/components/v50/IndustryStorefrontView';
import {
  DEMO_CAFE_MODIFIER_GROUPS_V50,
  INDUSTRY_STOREFRONTS_V50,
  MOBILITY_ADDONS_V50,
  MOBILITY_ROUTES_V50,
  SMART_PACKAGES_V50,
  allocateTogetherExpenseV50,
  buildNaviPlansV50,
  calculateMobilityPlanV50,
  calculateStayOccupancyV50,
  filterLocalDiscoveryV50,
  validateConfiguredMenuItemV50,
} from '@/services/v50SuperCoreService';
import { UNCONFIGURED_SERVER_ADAPTERS_V50 } from '@/services/v50CloudContracts';
import { dateTimeToUtcMs, getDefaultFutureDateIso } from '@/services/multiServiceScheduler';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import type {
  DiscoveryModeV50,
  IndustryKindV50,
  MobilityAddonOptionV50,
  MobilityModeV50,
  StayModeV50,
  TogetherSplitModeV50,
} from '@/types/v50';

const DISCOVERY_MODES: DiscoveryModeV50[] = [
  'available_today',
  'tonight',
  'weekend',
  'family_friendly',
  'romantic',
  'budget_friendly',
  'premium',
  'indoor',
  'outdoor',
];

export function SuperPlatformV5Page() {
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const unifiedCatalog = useNTripV35Store((s) => s.unifiedCatalog);

  const tomorrowIso = useMemo(() => getDefaultFutureDateIso(1), []);
  const dayAfterIso = useMemo(() => getDefaultFutureDateIso(2), []);

  // Stay 3.0 state
  const [stayMode, setStayMode] = useState<StayModeV50>('hourly');
  const [stayHours, setStayHours] = useState<number>(4);
  const [earlyHours, setEarlyHours] = useState<number>(0);
  const [lateHours, setLateHours] = useState<number>(0);

  const stayResult = useMemo(
    () =>
      calculateStayOccupancyV50({
        mode: stayMode,
        checkInUtcMs: dateTimeToUtcMs(tomorrowIso, stayMode === 'hourly' ? '10:00' : '14:00'),
        hours: stayHours,
        nights: 2,
        earlyCheckInHours: earlyHours,
        lateCheckOutHours: lateHours,
        policy: {
          propertyId: 'prop-demo-v5',
          timezoneOffsetMinutes: 420,
          defaultCheckInHour: 14,
          defaultCheckOutHour: 12,
          dayUseDefaultHours: 5,
          allowEarlyCheckIn: true,
          allowLateCheckOut: true,
          weekendRateMultiplierBps: 11500,
          prepMinutes: 30,
          cleanupMinutes: 60,
        },
      }),
    [stayMode, stayHours, earlyHours, lateHours, tomorrowIso]
  );

  // Move 3.0 state
  const [moveMode, setMoveMode] = useState<MobilityModeV50>('round_trip_transfer');
  const [routeId, setRouteId] = useState<string>(MOBILITY_ROUTES_V50[0].routeId);
  const [pickupTime, setPickupTime] = useState<string>('09:00');
  const [returnTime, setReturnTime] = useState<string>('17:00');
  const [addons, setAddons] = useState<Array<MobilityAddonOptionV50['id']>>(['helmet']);

  const moveResult = useMemo(
    () =>
      calculateMobilityPlanV50({
        mode: moveMode,
        routeId,
        pickupUtcMs: dateTimeToUtcMs(tomorrowIso, pickupTime),
        returnUtcMs: dateTimeToUtcMs(dayAfterIso, returnTime),
        pickupBranchId: 'br-dalat-center',
        returnBranchId: 'br-dalat-center',
        pickupOpeningHour: 6,
        pickupClosingHour: 22,
        returnOpeningHour: 6,
        returnClosingHour: 22,
        addonIds: addons,
        refundableDepositVnd: moveMode.includes('rental') ? 500_000 : 0,
      }),
    [moveMode, routeId, tomorrowIso, dayAfterIso, pickupTime, returnTime, addons]
  );

  // Storefront industry selector
  const [industry, setIndustry] = useState<IndustryKindV50>('cafe');

  // Menu configurator state
  const [sizeOpt, setSizeOpt] = useState<string>('l');
  const [sugarOpt, setSugarOpt] = useState<string>('s50');
  const [toppings, setToppings] = useState<string[]>(['foam']);
  const [fulfillment, setFulfillment] = useState<'on_site' | 'pickup'>('on_site');
  const menuCheck = useMemo(
    () =>
      validateConfiguredMenuItemV50({
        serviceId: 'svc-cafe-drinks',
        quantity: 2,
        fulfillmentMode: fulfillment,
        commerceMode: fulfillment === 'pickup' ? 'PURCHASE_ONLY' : 'RESERVE_AND_PURCHASE',
        groups: DEMO_CAFE_MODIFIER_GROUPS_V50,
        selections: [
          { groupId: 'size', optionIds: [sizeOpt] },
          { groupId: 'sugar', optionIds: [sugarOpt] },
          { groupId: 'ice', optionIds: ['less'] },
          { groupId: 'topping', optionIds: toppings },
        ],
      }),
    [fulfillment, sizeOpt, sugarOpt, toppings]
  );

  // Local discovery + Navi 5.0
  const [discMode, setDiscMode] = useState<DiscoveryModeV50>('available_today');
  const discovered = useMemo(
    () => filterLocalDiscoveryV50({ catalog: unifiedCatalog, destinationSlug: 'da-lat', mode: discMode }).slice(0, 6),
    [unifiedCatalog, discMode]
  );
  const naviPlans = useMemo(
    () => buildNaviPlansV50({ catalog: unifiedCatalog, destinationSlug: 'da-lat', guestCount: 2 }),
    [unifiedCatalog]
  );

  // NTrip Together split preview
  const [splitMode, setSplitMode] = useState<TogetherSplitModeV50>('equal');
  const [splitTotal, setSplitTotal] = useState<number>(1_000_001);
  const splitRes = useMemo(
    () =>
      allocateTogetherExpenseV50({
        participantIds: ['An', 'Binh', 'Chi'],
        totalAmountVnd: splitTotal,
        mode: splitMode,
        percentagesBps: { An: 5000, Binh: 3000, Chi: 2000 },
        customAmountsVnd: { An: 400_001, Binh: 300_000, Chi: 300_000 },
      }),
    [splitMode, splitTotal]
  );

  const toggleAddon = (id: MobilityAddonOptionV50['id']) => {
    setAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleTopping = (id: string) => {
    setToppings((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return prev;
      return [...prev, id];
    });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <ShieldCheck className="h-4 w-4" />
          PUBLIC_DEMO · NTrip v{APP_CONFIG.version}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
          {t('v50.hubTitle')}
        </h1>
        <p className="text-sm text-[#64748B] max-w-3xl">{t('v50.hubSubtitle')}</p>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link to={lp('/multi-service')} className="rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-4 py-2 text-xs font-semibold">
            {t('v50.ctaBuilder')}
          </Link>
          <Link to={lp('/pass')} className="rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#10233F] px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5">
            <Gift className="h-3.5 w-3.5 text-[#0066FF]" />
            {t('v50.ctaGiftPass')}
          </Link>
          <Link to={lp('/admin')} className="rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#10233F] px-4 py-2 text-xs font-semibold">
            {t('v50.ctaControlTower')}
          </Link>
        </div>
      </header>

      {/* Flexible Stay 3.0 */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#0066FF]" />
            {t('v50.stayTitle')}
          </h2>
          <div className="text-xs text-[#64748B] tabular-nums">
            {stayResult.occupancyMinutes} min · {stayResult.weekdayNights} wkday / {stayResult.weekendNights} wkend
          </div>
        </div>
        <div className="flex flex-wrap gap-2 items-center text-xs">
          {(['hourly', 'day_use', 'overnight', 'multi_night', 'multi_week', 'multi_month'] as StayModeV50[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setStayMode(m)}
              className={`rounded-lg px-3 py-1.5 font-semibold border transition-colors ${
                stayMode === m ? 'bg-[#10233F] text-white border-[#10233F]' : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]'
              }`}
            >
              {m.replace(/_/g, ' ')}
            </button>
          ))}
          {stayMode === 'hourly' && (
            <label className="inline-flex items-center gap-1 ml-2 text-[#475569]">
              h:
              <input
                type="number"
                min={1}
                max={12}
                value={stayHours}
                onChange={(e) => setStayHours(Math.max(1, Math.min(12, Number(e.target.value) || 3)))}
                className="w-14 rounded-lg border border-[#CBD5E1] px-2 py-1 tabular-nums"
              />
            </label>
          )}
          <label className="inline-flex items-center gap-1 text-[#475569]">
            early:
            <input
              type="number"
              min={0}
              max={4}
              value={earlyHours}
              onChange={(e) => setEarlyHours(Math.max(0, Math.min(4, Number(e.target.value) || 0)))}
              className="w-12 rounded-lg border border-[#CBD5E1] px-2 py-1 tabular-nums"
            />
          </label>
          <label className="inline-flex items-center gap-1 text-[#475569]">
            late:
            <input
              type="number"
              min={0}
              max={4}
              value={lateHours}
              onChange={(e) => setLateHours(Math.max(0, Math.min(4, Number(e.target.value) || 0)))}
              className="w-12 rounded-lg border border-[#CBD5E1] px-2 py-1 tabular-nums"
            />
          </label>
        </div>
        <StayTimeline24h
          slots={stayResult.timeline24h}
          title={t('v50.stayTimelineTitle')}
          legendAvailable={t('v50.slotAvailable')}
          legendPrep={t('v50.slotPrep')}
          legendOccupied={t('v50.slotOccupied')}
          legendCleanup={t('v50.slotCleanup')}
        />
      </section>

      {/* NTrip Move 3.0 */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
          <Bike className="h-4 w-4 text-[#0066FF]" />
          {t('v50.moveTitle')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <select value={moveMode} onChange={(e) => setMoveMode(e.target.value as MobilityModeV50)} className="rounded-xl border border-[#CBD5E1] px-3 py-2 bg-[#F8FAFC]">
            <option value="round_trip_transfer">round_trip_transfer</option>
            <option value="airport_transfer">airport_transfer</option>
            <option value="intercity_transfer">intercity_transfer</option>
            <option value="motorbike_rental">motorbike_rental</option>
            <option value="car_rental">car_rental</option>
            <option value="ev_rental">ev_rental</option>
          </select>
          <select value={routeId} onChange={(e) => setRouteId(e.target.value)} className="rounded-xl border border-[#CBD5E1] px-3 py-2 bg-[#F8FAFC]">
            {MOBILITY_ROUTES_V50.map((r) => (
              <option key={r.routeId} value={r.routeId}>
                {r.label[locale]} ({r.estimatedMinutes}m)
              </option>
            ))}
          </select>
          <input type="time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} className="rounded-xl border border-[#CBD5E1] px-3 py-2 tabular-nums" />
          <input type="time" value={returnTime} onChange={(e) => setReturnTime(e.target.value)} className="rounded-xl border border-[#CBD5E1] px-3 py-2 tabular-nums" />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {MOBILITY_ADDONS_V50.map((ad) => (
            <button
              key={ad.id}
              type="button"
              onClick={() => toggleAddon(ad.id)}
              className={`rounded-lg border px-3 py-1.5 font-medium ${
                addons.includes(ad.id) ? 'border-[#0066FF] bg-blue-50 text-[#0066FF]' : 'border-[#E2E8F0] text-[#475569]'
              }`}
            >
              {ad.label[locale]} (+{fmt(ad.priceVnd)})
            </button>
          ))}
        </div>
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs flex flex-wrap justify-between gap-2 tabular-nums">
          <span>
            {moveResult.ok
              ? `${moveResult.legs.length} leg(s) · ${moveResult.occupancyMinutes} min`
              : `Blocked: ${moveResult.reason}`}
          </span>
          <span className="font-bold text-[#10233F]">{fmt(moveResult.estimatedTotalVnd)}</span>
        </div>
      </section>

      {/* 21 Industry Storefronts & Menu Configurator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0066FF]" />
            {t('v50.storefrontTitle')}
          </h2>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value as IndustryKindV50)}
            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs bg-[#F8FAFC]"
          >
            {INDUSTRY_STOREFRONTS_V50.map((sf) => (
              <option key={sf.industry} value={sf.industry}>
                {sf.title[locale]}
              </option>
            ))}
          </select>
          <IndustryStorefrontView
            industry={industry}
            locale={locale}
            activeLabel={t('v50.storefrontSections')}
            modesLabel={t('v50.commerceModes')}
          />
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
            <Coffee className="h-4 w-4 text-[#0066FF]" />
            {t('v50.configTitle')}
          </h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <button type="button" onClick={() => setFulfillment('on_site')} className={`rounded-lg px-3 py-1.5 border font-semibold ${fulfillment === 'on_site' ? 'bg-[#10233F] text-white border-[#10233F]' : 'border-[#E2E8F0]'}`}>
              On-site (RESERVE_AND_PURCHASE)
            </button>
            <button type="button" onClick={() => setFulfillment('pickup')} className={`rounded-lg px-3 py-1.5 border font-semibold ${fulfillment === 'pickup' ? 'bg-[#10233F] text-white border-[#10233F]' : 'border-[#E2E8F0]'}`}>
              Pickup (PURCHASE_ONLY)
            </button>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {['s', 'l'].map((sz) => (
              <button key={sz} type="button" onClick={() => setSizeOpt(sz)} className={`rounded-lg px-3 py-1 border ${sizeOpt === sz ? 'border-[#0066FF] bg-blue-50 text-[#0066FF] font-semibold' : 'border-[#E2E8F0]'}`}>
                Size {sz.toUpperCase()}
              </button>
            ))}
            {['s0', 's50', 's100'].map((sg) => (
              <button key={sg} type="button" onClick={() => setSugarOpt(sg)} className={`rounded-lg px-3 py-1 border ${sugarOpt === sg ? 'border-[#0066FF] bg-blue-50 text-[#0066FF] font-semibold' : 'border-[#E2E8F0]'}`}>
                Sugar {sg.slice(1)}%
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {['foam', 'pearl', 'shot'].map((tp) => (
              <button key={tp} type="button" onClick={() => toggleTopping(tp)} className={`rounded-lg px-3 py-1 border ${toppings.includes(tp) ? 'border-emerald-600 bg-emerald-50 text-emerald-800 font-semibold' : 'border-[#E2E8F0]'}`}>
                {tp}
              </button>
            ))}
          </div>
          <div className="text-xs rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 tabular-nums flex justify-between">
            <span>{menuCheck.ok ? `OK · qty=${menuCheck.item.quantity}` : menuCheck.reason}</span>
            <span className="font-bold text-[#10233F]">{menuCheck.ok ? `+${fmt(menuCheck.item.modifiersTotalVnd)}` : '-'}</span>
          </div>
        </section>
      </div>

      {/* Smart Packages (12) */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#0066FF]" />
          {t('v50.packagesTitle')} ({SMART_PACKAGES_V50.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {SMART_PACKAGES_V50.map((pk) => (
            <div key={pk.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1">
              <div className="font-bold text-[#10233F]">{pk.title[locale]}</div>
              <div className="text-[#64748B] tabular-nums">
                {pk.bundleMode} · -{Math.round(pk.bundleDiscountBps / 100)}%
              </div>
              <div className="text-[11px] text-[#0066FF]">
                {pk.allowPartialCancellation ? 'Partial cancel allowed' : 'Bundle policy'}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Local City Discovery + Navi 5.0 3-Tier */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#0066FF]" />
            {t('v50.localTitle')}
          </h2>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {DISCOVERY_MODES.map((dm) => (
              <button
                key={dm}
                type="button"
                onClick={() => setDiscMode(dm)}
                className={`rounded-md px-2.5 py-1 border font-medium ${discMode === dm ? 'bg-[#10233F] text-white border-[#10233F]' : 'border-[#E2E8F0] text-[#475569]'}`}
              >
                {dm.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#64748B]">{t('v50.simulatedAvailabilityNote')}</p>
          <ul className="space-y-1.5 text-xs">
            {discovered.map((s) => (
              <li key={s.serviceId} className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 flex justify-between">
                <span className="font-medium text-[#172B4D]">{s.name[locale]}</span>
                <span className="tabular-nums font-semibold text-[#10233F]">{fmt(s.priceVnd)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0066FF]" />
            {t('v50.naviTitle')}
          </h2>
          <div className="grid grid-cols-1 gap-2.5 text-xs">
            {naviPlans.map((plan) => (
              <div key={plan.tier} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-[#10233F]">{plan.title[locale]}</div>
                  <div className="text-[11px] text-[#64748B]">
                    {plan.items.length} items · {plan.totalDurationMinutes}m · {plan.provider}
                  </div>
                </div>
                <div className="font-bold text-[#0066FF] tabular-nums">{fmt(plan.estimatedTotalVnd)}</div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#64748B]">{t('v50.naviDisclaimer')}</p>
        </section>
      </div>

      {/* NTrip Together + Cloud Ready Adapter Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
            <Users className="h-4 w-4 text-[#0066FF]" />
            {t('v50.togetherTitle')}
          </h2>
          <div className="flex flex-wrap gap-2 items-center text-xs">
            {(['equal', 'percent', 'custom'] as TogetherSplitModeV50[]).map((sm) => (
              <button
                key={sm}
                type="button"
                onClick={() => setSplitMode(sm)}
                className={`rounded-lg px-3 py-1.5 border font-semibold ${splitMode === sm ? 'bg-[#10233F] text-white border-[#10233F]' : 'border-[#E2E8F0]'}`}
              >
                {sm}
              </button>
            ))}
            <input
              type="number"
              min={0}
              value={splitTotal}
              onChange={(e) => setSplitTotal(Math.max(0, Math.round(Number(e.target.value) || 0)))}
              className="w-32 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 tabular-nums"
            />
          </div>
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs tabular-nums">
            {splitRes.ok
              ? Object.entries(splitRes.allocations).map(([k, v]) => (
                  <div key={k} className="flex justify-between py-0.5">
                    <span>{k}</span>
                    <span className="font-semibold text-[#10233F]">{fmt(v)}</span>
                  </div>
                ))
              : splitRes.reason}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F] flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0066FF]" />
            {t('v50.cloudStatusTitle')}
          </h2>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {Object.entries(UNCONFIGURED_SERVER_ADAPTERS_V50).map(([k, v]) => (
              <div key={k} className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="font-semibold text-[#172B4D]">{k}</span>
                <span className="text-[#64748B]">{v.realEnabled ? 'LIVE' : 'DEMO'}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
