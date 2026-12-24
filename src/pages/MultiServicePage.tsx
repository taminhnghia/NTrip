import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarClock, CheckCircle2, Layers, Plus, ShoppingBag, Sparkles, Tag, WifiOff } from 'lucide-react';
import {
  dateTimeToUtcMs,
  getDefaultFutureDateIso,
  reorderBundleItems,
  scheduleMultiServiceBundle,
  type MultiServiceItemInputV35,
} from '@/services/multiServiceScheduler';
import { MultiServiceScheduler } from '@/components/booking/MultiServiceScheduler';
import { SMART_COMBO_TEMPLATES_V40, resolveSmartCombo } from '@/services/v40SmartComboService';
import { runNaviConciergeV40 } from '@/services/v40NaviService';
import { evaluatePromotion } from '@/services/v40PromotionsService';
import { DESTINATIONS } from '@/data/destinations';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useOnlineStatus } from '@/hooks/usePWA';
import { useNTripStore } from '@/stores/useNTripStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import type { SharedResource } from '@/types/v2';
import type { StructuredBundleItem } from '@/types/v35';
import type { UnifiedCatalogService } from '@/types/v40';

interface BuilderItem extends MultiServiceItemInputV35 {
  providerId: string;
  branchId: string;
  variantId: string;
  cancellationPolicy: UnifiedCatalogService['cancellationPolicy'];
  category: StructuredBundleItem['category'];
  confirmationMode: StructuredBundleItem['confirmationMode'];
  offsetMinutesFromBase: number;
  catalogServiceId: string;
}

function mapCatalogCategoryToBundle(cat: UnifiedCatalogService['category']): StructuredBundleItem['category'] {
  if (cat === 'accommodation') return 'stay';
  if (cat === 'entertainment' || cat === 'attraction' || cat === 'event') return 'ticket';
  if (cat === 'retail' || cat === 'other') return 'shopping';
  return cat;
}

function catalogToBuilderItem(
  svc: UnifiedCatalogService,
  locale: 'vi' | 'en' | 'zh' | 'ja',
  itemId: string,
  startMs: number,
  baseMs: number,
  guestIndex = 0
): BuilderItem {
  return {
    itemId,
    catalogServiceId: svc.serviceId,
    serviceId: svc.serviceId,
    variantId: svc.variantId,
    providerId: svc.providerId,
    branchId: svc.branchId,
    cancellationPolicy: svc.cancellationPolicy,
    venueId: svc.venueId,
    category: mapCatalogCategoryToBundle(svc.category),
    confirmationMode: svc.confirmationMode,
    title: svc.name[locale] || svc.name.en,
    offsetMinutesFromBase: Math.round((startMs - baseMs) / 60000),
    preferredStartMs: startMs,
    durationMinutes: svc.resourceOccupancyMinutes,
    prepMinutes: svc.prepMinutes,
    transitionMinutes: svc.cleanupMinutes,
    openingHourStart: svc.openingHourStart,
    openingHourEnd: svc.openingHourEnd,
    guestIndex,
    blocksGuest: svc.blocksGuest,
    executionMode: svc.blocksGuest ? 'sequential' : 'parallel',
    flexibleStart: svc.blocksGuest,
    priceVnd: svc.priceVnd,
    resources: svc.requiredResources,
  };
}

export function MultiServicePage() {
  const { locale, currency, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const isOnline = useOnlineStatus();

  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const unifiedCatalog = useNTripV35Store((s) => s.unifiedCatalog);
  const resourceInventory = useNTripV35Store((s) => s.resourceInventory);
  const resourceBlocks = useNTripV35Store((s) => s.resourceBlocks);
  const redeemedPromoCodes = useNTripV35Store((s) => s.redeemedPromoCodes);
  const structuredOrders = useNTripV35Store((s) => s.structuredOrders);
  const submitAuthoritativeOrderV50 = useNTripV35Store((s) => s.submitAuthoritativeOrderV50);
  const issueQuote = useNTripV35Store((s) => s.issueQuote);
  const createHoldForQuote = useNTripV35Store((s) => s.createHoldForQuote);
  const replaceHoldForQuote = useNTripV35Store((s) => s.replaceHoldForQuote);
  const releaseHoldById = useNTripV35Store((s) => s.releaseHoldById);
  const expireStaleHolds = useNTripV35Store((s) => s.expireStaleHolds);
  const trackAnalyticsEvent = useNTripV35Store((s) => s.trackAnalyticsEvent);

  const bookableCatalog = useMemo(
    () => unifiedCatalog.filter((s) => s.publicationStatus === 'PUBLISHED' && s.confirmationMode !== 'WALK_IN_ONLY'),
    [unifiedCatalog]
  );

  const todayIso = useMemo(() => getDefaultFutureDateIso(0), []);
  const [serviceDate, setServiceDate] = useState<string>(() => getDefaultFutureDateIso(1));
  const [startTime, setStartTime] = useState<string>('10:00');
  const [destinationSlug, setDestinationSlug] = useState<string>('da-lat');
  const [guestCount, setGuestCount] = useState<number>(2);
  const [paymentMode, setPaymentMode] = useState<'FULL' | 'DEPOSIT' | 'PAY_AT_VENUE'>('DEPOSIT');
  const [specialRequests, setSpecialRequests] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('Minh Nguyen (Demo)');
  const [customerPhone, setCustomerPhone] = useState<string>('0900000001');
  const [customerEmail, setCustomerEmail] = useState<string>('demo@ntrip.local');
  const [creatorCode, setCreatorCode] = useState<string>('');
  const [promoCode, setPromoCode] = useState<string>('');
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>(() => bookableCatalog[0]?.serviceId || '');
  const [naviQuery, setNaviQuery] = useState<string>('');
  const [naviOutput, setNaviOutput] = useState<ReturnType<typeof runNaviConciergeV40> | null>(null);

  const baseMs = useMemo(() => dateTimeToUtcMs(serviceDate, startTime), [serviceDate, startTime]);
  const [activeComboId, setActiveComboId] = useState<string>(SMART_COMBO_TEMPLATES_V40[0].id);
  const [items, setItems] = useState<BuilderItem[]>(() => {
    const initialBase = dateTimeToUtcMs(getDefaultFutureDateIso(1), '09:00');
    const resolved = resolveSmartCombo(SMART_COMBO_TEMPLATES_V40[0], unifiedCatalog);
    let cursor = initialBase;
    return resolved.items.map((svc, idx) => {
      const start = svc.blocksGuest ? cursor : initialBase;
      if (svc.blocksGuest) cursor += svc.resourceOccupancyMinutes * 60000 + 15 * 60000;
      return catalogToBuilderItem(svc, locale, `ci-${idx}-${svc.serviceId}`, start, initialBase, 0);
    });
  });
  const [draftKey, setDraftKey] = useState<string>(() => `ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  const [activeHoldId, setActiveHoldId] = useState<string | null>(null);
  const [quoteExpiresAtMs, setQuoteExpiresAtMs] = useState<number | null>(null);
  const [holdExpiresAtMs, setHoldExpiresAtMs] = useState<number | null>(null);
  const [lockConflictReason, setLockConflictReason] = useState<string | null>(null);
  const [clockMs, setClockMs] = useState<number>(() => Date.now());

  const activeHoldRef = useRef<string | null>(null);
  const draftKeyRef = useRef<string>(draftKey);
  activeHoldRef.current = activeHoldId;
  draftKeyRef.current = draftKey;

  useEffect(() => {
    if (!activeQuoteId && !activeHoldId) return;
    const id = window.setInterval(() => setClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeQuoteId, activeHoldId]);

  useEffect(() => {
    return () => {
      if (activeHoldRef.current) {
        releaseHoldById(activeHoldRef.current, { sessionId: draftKeyRef.current });
        activeHoldRef.current = null;
      }
    };
  }, [releaseHoldById]);

  const resourcesById = useMemo<Record<string, SharedResource>>(() => {
    const map: Record<string, SharedResource> = {};
    for (const r of resourceInventory) map[r.id] = r;
    return map;
  }, [resourceInventory]);

  const isPastDate = serviceDate < todayIso;

  const invalidateDraftLock = () => {
    const holdToRelease = activeHoldRef.current;
    const sessionToRelease = draftKeyRef.current;
    if (holdToRelease) {
      releaseHoldById(holdToRelease, { sessionId: sessionToRelease });
      activeHoldRef.current = null;
    }
    const nextKey = `ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    draftKeyRef.current = nextKey;
    setActiveQuoteId(null);
    setActiveHoldId(null);
    setQuoteExpiresAtMs(null);
    setHoldExpiresAtMs(null);
    setLockConflictReason(null);
    setDraftKey(nextKey);
  };

  const loadComboTemplate = (comboId: string) => {
    const tpl = SMART_COMBO_TEMPLATES_V40.find((c) => c.id === comboId);
    if (!tpl) return;
    setActiveComboId(comboId);
    setStartTime(tpl.defaultStartTime);
    const nextBase = dateTimeToUtcMs(serviceDate, tpl.defaultStartTime);
    const resolved = resolveSmartCombo(tpl, unifiedCatalog);
    let cursor = nextBase;
    setItems(
      resolved.items.map((svc, idx) => {
        const start = svc.blocksGuest ? cursor : nextBase;
        if (svc.blocksGuest) cursor += svc.resourceOccupancyMinutes * 60000 + 15 * 60000;
        return catalogToBuilderItem(svc, locale, `ci-${Date.now()}-${idx}`, start, nextBase, 0);
      })
    );
    invalidateDraftLock();
  };

  const handleDateOrTimeChange = (nextDate: string, nextTime: string) => {
    setServiceDate(nextDate);
    setStartTime(nextTime);
    const nextBase = dateTimeToUtcMs(nextDate, nextTime);
    if (Number.isFinite(nextBase)) {
      setItems((prev) =>
        prev.map((it) => ({
          ...it,
          preferredStartMs: nextBase + it.offsetMinutesFromBase * 60000,
        }))
      );
    }
    invalidateDraftLock();
  };

  const handleAddFromCatalog = (serviceId?: string) => {
    const id = serviceId || selectedCatalogId || bookableCatalog[0]?.serviceId;
    const svc = bookableCatalog.find((s) => s.serviceId === id);
    if (!svc) return;
    const lastGuestEnd = items
      .filter((i) => i.blocksGuest && i.guestIndex === 0)
      .reduce((m, i) => Math.max(m, i.preferredStartMs + i.durationMinutes * 60000), baseMs);
    const startMs = svc.blocksGuest ? lastGuestEnd : baseMs;
    setItems((prev) => [
      ...prev,
      catalogToBuilderItem(svc, locale, `add-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, startMs, baseMs, 0),
    ]);
    trackAnalyticsEvent({ type: 'availability_check', serviceId: svc.serviceId, category: svc.category, destinationSlug: svc.destinationSlug });
    invalidateDraftLock();
  };

  const handleRunNavi = () => {
    if (!naviQuery.trim()) return;
    setNaviOutput(
      runNaviConciergeV40({
        query: naviQuery,
        catalog: unifiedCatalog,
        resourcesById,
        existingBlocks: resourceBlocks,
        targetStartMs: baseMs,
        maxResults: 4,
      })
    );
  };

  const result = useMemo(
    () =>
      scheduleMultiServiceBundle({
        items,
        resourcesById,
        existingBlocks: resourceBlocks,
      }),
    [items, resourcesById, resourceBlocks]
  );

  const promoEval = useMemo(() => {
    if (!promoCode.trim()) return null;
    return evaluatePromotion({
      code: promoCode,
      subtotalVnd: result.totalPriceVnd,
      categories: items.map((it) => {
        const svc = unifiedCatalog.find((c) => c.serviceId === it.catalogServiceId);
        return svc?.category || 'other';
      }),
      providerIds: items.map((it) => it.providerId),
      guestCount,
      itemCount: items.length,
      isFirstBooking: structuredOrders.length === 0,
      alreadyRedeemedCodes: redeemedPromoCodes,
    });
  }, [promoCode, result.totalPriceVnd, items, unifiedCatalog, guestCount, structuredOrders.length, redeemedPromoCodes]);

  const finalPayableTotalVnd = promoEval?.eligible ? promoEval.finalTotalVnd : result.totalPriceVnd;

  const buildStructuredItems = (): StructuredBundleItem[] =>
    result.slots.map((slot, idx) => {
      const orig = items[idx];
      return {
        bookingItemId: `${draftKey}-${slot.itemId}`,
        providerId: orig.providerId,
        venueId: orig.venueId,
        branchId: orig.branchId,
        serviceId: orig.serviceId,
        variantId: orig.variantId,
        title: slot.title,
        category: orig.category,
        guestIndex: slot.guestIndex,
        quantity: 1,
        startMs: slot.startMs,
        endMs: slot.endMs,
        prepStartMs: slot.prepStartMs,
        cleanupEndMs: slot.blockEndMs,
        prepMinutes: slot.prepMinutes,
        cleanupMinutes: slot.transitionMinutes,
        timezone: 'Asia/Ho_Chi_Minh',
        blocksGuest: slot.blocksGuest,
        executionMode: slot.executionMode,
        flexibleStart: Boolean(slot.flexibleStart),
        requiredResources: slot.resources,
        selectedResources: slot.resources,
        priceSnapshotVnd: Math.max(0, Math.round(slot.priceVnd)),
        cancellationPolicy: orig.cancellationPolicy,
        confirmationMode: orig.confirmationMode,
        status: 'DRAFT',
        dependencies: [],
        specialRequests,
      };
    });

  const formatCountdown = (expiresAt: number | null) => {
    if (!expiresAt) return null;
    const remSec = Math.max(0, Math.floor((expiresAt - clockMs) / 1000));
    const m = String(Math.floor(remSec / 60)).padStart(2, '0');
    const s = String(remSec % 60).padStart(2, '0');
    return { remSec, text: `${m}:${s}`, expired: remSec === 0 };
  };

  const quoteCountdown = formatCountdown(quoteExpiresAtMs);
  const holdCountdown = formatCountdown(holdExpiresAtMs);

  const handleLockQuoteAndHold = () => {
    if (!isOnline) {
      showToast(t('v35.msOfflineNotice'));
      return;
    }
    if (isPastDate || !result.allValid) {
      showToast(isPastDate ? t('v35.msConflictPast') : t('v35.msResolveFirstToast'));
      return;
    }
    setLockConflictReason(null);
    const qRes = issueQuote({
      sessionId: draftKey,
      checkoutIntentId: draftKey,
      items: result.slots.map((slot, idx) => ({
        itemKey: slot.itemId,
        serviceId: items[idx].catalogServiceId,
        quantity: 1,
        guestIndex: slot.guestIndex,
        startMs: slot.startMs,
        endMs: slot.endMs,
        selectedResources: slot.resources,
      })),
      guestCount,
      currency,
      discountTotalVnd: promoEval?.eligible ? promoEval.discountVnd : 0,
      discountFundingSource: promoEval?.eligible ? 'voucher' : undefined,
      promoCode: promoEval?.eligible ? promoEval.code : undefined,
      creatorId: creatorCode.trim() || undefined,
      referralCode: creatorCode.trim() || undefined,
    });
    if (!qRes.ok || !qRes.quote) {
      setLockConflictReason(qRes.reason || 'QUOTE_FAILED');
      showToast(qRes.reason || 'QUOTE_FAILED');
      return;
    }
    // Atomic hold replacement: NEVER release an active valid hold before replacement succeeds
    const hRes = activeHoldId
      ? replaceHoldForQuote({ oldHoldId: activeHoldId, newQuoteId: qRes.quote.quoteId })
      : createHoldForQuote({ quoteId: qRes.quote.quoteId });
    if (!hRes.ok || !hRes.hold) {
      setLockConflictReason(hRes.reason || 'HOLD_FAILED');
      showToast(hRes.reason || 'HOLD_FAILED');
      return;
    }
    setActiveQuoteId(qRes.quote.quoteId);
    setActiveHoldId(hRes.hold.holdId);
    setQuoteExpiresAtMs(qRes.quote.expiresAtMs);
    setHoldExpiresAtMs(hRes.hold.expiresAtMs);
    setClockMs(Date.now());
    showToast(t('v45.quoteLockedToast'));
  };

  const handleConfirmStructuredOrder = () => {
    if (!isOnline) {
      showToast(t('v35.msOfflineNotice'));
      return;
    }
    if (isPastDate) {
      showToast(t('v35.msConflictPast'));
      return;
    }
    if (!result.allValid) {
      showToast(t('v35.msResolveFirstToast'));
      return;
    }
    if (!draftKey.trim()) {
      setLockConflictReason('INVALID_CHECKOUT_INTENT');
      showToast(t('v51.quoteRequiredToast'));
      return;
    }
    // V5.1 strict policy: NEVER silently generate or regenerate expired/missing quotes or holds
    if (!activeQuoteId || !activeHoldId) {
      setLockConflictReason('MISSING_QUOTE_OR_HOLD');
      showToast(t('v51.quoteRequiredToast'));
      return;
    }
    const nowMs = Date.now();
    if ((quoteExpiresAtMs && quoteExpiresAtMs <= nowMs) || (holdExpiresAtMs && holdExpiresAtMs <= nowMs)) {
      expireStaleHolds(nowMs);
      setLockConflictReason('QUOTE_OR_HOLD_EXPIRED');
      showToast(t('v51.quoteExpiredToast'));
      return;
    }

    trackAnalyticsEvent({ type: 'checkout_start', destinationSlug, valueVnd: finalPayableTotalVnd });
    const res = submitAuthoritativeOrderV50({
      idempotencyKey: draftKey,
      sessionId: draftKey,
      checkoutIntentId: draftKey,
      quoteId: activeQuoteId,
      holdId: activeHoldId,
      customerName: customerName.trim() || 'Guest (Demo)',
      customerEmail: customerEmail.trim() || 'demo@ntrip.local',
      customerPhone: customerPhone.trim() || '0900000000',
      displayCurrency: currency,
      destinationSlug,
      bookingDateIso: serviceDate,
      paymentMode,
      guestCount,
      creatorId: creatorCode.trim() || undefined,
      referralCode: creatorCode.trim() || undefined,
      promoCode: promoEval?.eligible ? promoEval.code : undefined,
      isOffline: !isOnline,
      items: buildStructuredItems(),
    });
    if (!res.ok) {
      setLockConflictReason(res.reason || 'CHECKOUT_REJECTED');
      showToast(res.reason || t('v35.msResolveFirstToast'));
      return;
    }
    activeHoldRef.current = null;
    const nextKey = `ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    draftKeyRef.current = nextKey;
    setActiveQuoteId(null);
    setActiveHoldId(null);
    setQuoteExpiresAtMs(null);
    setHoldExpiresAtMs(null);
    setLockConflictReason(null);
    setDraftKey(nextKey);
    setPromoCode('');
    showToast(t('v35.msOrderConfirmedToast'));
    navigate(lp('/timeline'));
  };

  const handleAddBundleToCart = () => {
    if (isPastDate || !result.allValid) {
      showToast(isPastDate ? t('v35.msConflictPast') : t('v35.msResolveFirstToast'));
      return;
    }
    const tpl = SMART_COMBO_TEMPLATES_V40.find((c) => c.id === activeComboId) ?? SMART_COMBO_TEMPLATES_V40[0];
    const depositNow = paymentMode === 'PAY_AT_VENUE' ? 0 : paymentMode === 'DEPOSIT' ? Math.round(finalPayableTotalVnd * 0.2) : finalPayableTotalVnd;
    trackAnalyticsEvent({ type: 'add_to_cart', destinationSlug, valueVnd: finalPayableTotalVnd });
    addToCart({
      serviceType: 'PACKAGE',
      serviceId: `ms-${draftKey}`,
      serviceSlug: `multi-service-${activeComboId}`,
      title: tpl.title[locale],
      subtitle: `${items.length} · ${serviceDate}`,
      image: tpl.image,
      destinationSlug,
      supplierId: 'sup-ntrip-multiservice',
      supplierName: 'NTrip Multi-Service Demo',
      date: serviceDate,
      quantity: 1,
      travellers: guestCount,
      unitPriceVnd: finalPayableTotalVnd,
      baseSubtotalVnd: result.totalPriceVnd,
      serviceFeeVnd: 0,
      depositRequiredVnd: depositNow,
      payableNowVnd: depositNow,
      payableLaterVnd: Math.max(0, finalPayableTotalVnd - depositNow),
      totalPriceVnd: finalPayableTotalVnd,
      confirmationMode: items.some((i) => i.confirmationMode === 'PROVIDER_APPROVAL') ? 'SUPPLIER_CONFIRMATION' : 'INSTANT',
      cancellationPolicy: items[0]?.cancellationPolicy || 'free_24h',
      metadata: {
        source: 'multi_service_v40',
        serviceDate,
        startTime,
        specialRequests,
        itemCount: items.length,
        slotsJson: JSON.stringify(result.slots),
        structuredItemsJson: JSON.stringify(buildStructuredItems()),
      },
    });
    showToast(t('v35.msAddedCartToast'));
    navigate(lp('/cart'));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <Layers className="h-4 w-4" />
          {t('v35.msEyebrow')} · V4.5
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">{t('v35.msTitle')}</h1>
        <p className="text-sm text-[#64748B] max-w-2xl">{t('v35.msSubtitle')}</p>
      </div>

      {!isOnline && (
        <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-4 flex items-center gap-3 text-xs font-semibold text-[#92400E]">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{t('v35.msOfflineNotice')}</span>
        </div>
      )}

      {/* Catalog-Driven Smart Combos */}
      <div className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">{t('v40.comboTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SMART_COMBO_TEMPLATES_V40.map((tpl) => {
            const active = activeComboId === tpl.id;
            const resolved = resolveSmartCombo(tpl, unifiedCatalog);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => loadComboTemplate(tpl.id)}
                className={`text-left rounded-2xl border p-4 transition-all ${
                  active ? 'border-[#0066FF] bg-[#0066FF]/[0.05] shadow-sm' : 'border-[#E2E8F0] bg-white hover:border-[#0066FF]/50'
                }`}
              >
                <div className="text-xs font-bold text-[#10233F] flex items-center justify-between gap-1.5 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5 text-[#0066FF]" />
                    {t('v35.msPresetBadge')}
                  </span>
                  <span className="tabular-nums text-[#0066FF]">{fmt(resolved.finalTotalVnd)}</span>
                </div>
                <div className="text-sm font-semibold text-[#172B4D] leading-snug">{tpl.title[locale]}</div>
                <p className="text-[11px] text-[#64748B] mt-1">{tpl.subtitle[locale]}</p>
                {resolved.estimatedTravelBufferMinutes > 0 && (
                  <p className="text-[10px] text-[#0F766E] mt-1 tabular-nums">
                    {t('v40.comboTravelNote')}: ~{resolved.estimatedTravelBufferMinutes} {t('v40.discoverMinShort')}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Deterministic Navi 4.0 Matcher */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#00B8A9]" />
          <input
            value={naviQuery}
            onChange={(e) => setNaviQuery(e.target.value)}
            placeholder={t('v40.naviQuickAskPlaceholder')}
            className="flex-1 min-w-[220px] rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={handleRunNavi}
            className="rounded-xl bg-[#00B8A9] hover:bg-[#00998C] text-white px-4 py-2 text-xs font-semibold"
          >
            {t('v40.naviAskBtn')}
          </button>
        </div>
        <p className="text-[11px] text-[#64748B]">{t('v40.naviNoInventNotice')}</p>
        {naviOutput && naviOutput.recommendations.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {naviOutput.recommendations.map((rec) => (
              <div key={rec.service.serviceId} className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs space-y-1.5">
                <div className="font-bold text-[#10233F] line-clamp-1">{rec.service.name[locale]}</div>
                <div className="text-[#64748B] tabular-nums">{fmt(rec.service.priceVnd)}</div>
                <button
                  type="button"
                  disabled={!rec.availableForSlot}
                  onClick={() => handleAddFromCatalog(rec.service.serviceId)}
                  className="w-full rounded-lg bg-[#0066FF] disabled:bg-[#CBD5E1] text-white py-1.5 text-[11px] font-semibold"
                >
                  {rec.availableForSlot ? t('v35.msAddServiceBtn') : rec.conflictReason || 'UNAVAILABLE'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Builder Controls */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msDestinationLabel')}</label>
          <select value={destinationSlug} onChange={(e) => { setDestinationSlug(e.target.value); invalidateDraftLock(); }} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs font-medium">
            {DESTINATIONS.map((d) => <option key={d.slug} value={d.slug}>{d.name[locale]}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msDateLabel')}</label>
          <input data-testid="ms-date-input" type="date" min={todayIso} value={serviceDate} onChange={(e) => handleDateOrTimeChange(e.target.value, startTime)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs tabular-nums" />
          {isPastDate && <p className="text-[11px] text-[#DC2626] mt-1">{t('v35.msConflictPast')}</p>}
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msTimeLabel')}</label>
          <input data-testid="ms-time-input" type="time" value={startTime} onChange={(e) => handleDateOrTimeChange(serviceDate, e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs tabular-nums" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msGuestsLabel')}</label>
          <input data-testid="ms-guest-count-input" type="number" min={1} max={12} value={guestCount} onChange={(e) => { setGuestCount(Math.max(1, Number(e.target.value))); invalidateDraftLock(); }} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs tabular-nums" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msPaymentModeLabel')}</label>
          <select value={paymentMode} onChange={(e) => { setPaymentMode(e.target.value as 'FULL' | 'DEPOSIT' | 'PAY_AT_VENUE'); invalidateDraftLock(); }} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs font-medium">
            <option value="DEPOSIT">{t('v35.msPayDeposit')}</option>
            <option value="FULL">{t('v35.msPayFull')}</option>
            <option value="PAY_AT_VENUE">{t('v35.msPayAtVenue')}</option>
          </select>
        </div>
      </div>

      {/* Add Service from Live Unified Catalog */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-[#10233F]">{t('v35.msAddServiceTitle')}:</span>
        <select data-testid="ms-add-service-select" value={selectedCatalogId} onChange={(e) => setSelectedCatalogId(e.target.value)} className="flex-1 min-w-[220px] rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs">
          {bookableCatalog.map((svc) => (
            <option key={svc.serviceId} value={svc.serviceId}>
              [{svc.category.toUpperCase()}] {svc.name[locale]} · {svc.resourceOccupancyMinutes} {t('v40.discoverMinShort')} · {fmt(svc.priceVnd)}
            </option>
          ))}
        </select>
        <button data-testid="ms-add-service-btn" type="button" onClick={() => handleAddFromCatalog()} className="inline-flex items-center gap-1.5 rounded-xl bg-[#10233F] hover:bg-[#172B4D] text-white px-4 py-2 text-xs font-semibold">
          <Plus className="h-3.5 w-3.5" />
          {t('v35.msAddServiceBtn')}
        </button>
      </div>

      <MultiServiceScheduler
        result={result}
        maxGuests={guestCount}
        onMoveItem={(f, to) => { setItems((prev) => reorderBundleItems(prev, f, to)); invalidateDraftLock(); }}
        onRemoveItem={(id) => { setItems((prev) => prev.filter((it) => it.itemId !== id)); invalidateDraftLock(); }}
        onToggleMode={(id) => {
          setItems((prev) =>
            prev.map((it) => (it.itemId === id ? { ...it, executionMode: it.executionMode === 'sequential' ? 'parallel' : 'sequential' } : it))
          );
          invalidateDraftLock();
        }}
        onToggleFlexible={(id) => {
          setItems((prev) => prev.map((it) => (it.itemId === id ? { ...it, flexibleStart: !it.flexibleStart } : it)));
          invalidateDraftLock();
        }}
        onChangeGuest={(id, gi) => { setItems((prev) => prev.map((it) => (it.itemId === id ? { ...it, guestIndex: gi } : it))); invalidateDraftLock(); }}
        onApplySuggestedTime={(id, ms) => {
          setItems((prev) =>
            prev.map((it) => (it.itemId === id ? { ...it, preferredStartMs: ms, offsetMinutesFromBase: Math.round((ms - baseMs) / 60000) } : it))
          );
          invalidateDraftLock();
          showToast(t('v35.msSlotUpdatedToast'));
        }}
      />

      {/* Customer, Promo & Notes */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msCustomerName')}</label>
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msCustomerPhone')}</label>
          <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msCustomerEmail')}</label>
          <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msCreatorCode')}</label>
          <input value={creatorCode} onChange={(e) => setCreatorCode(e.target.value)} placeholder="NAVI10" className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1 flex items-center gap-1">
            <Tag className="h-3 w-3 text-[#0066FF]" />
            {t('v40.promoLabel')}
          </label>
          <input data-testid="ms-promo-input" value={promoCode} onChange={(e) => { setPromoCode(e.target.value); if (activeQuoteId || activeHoldId) invalidateDraftLock(); }} placeholder="COMBO8" className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs uppercase" />
          {promoEval && (
            <p className={`text-[10px] mt-1 font-medium ${promoEval.eligible ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
              {promoEval.eligible ? `-${fmt(promoEval.discountVnd)}` : promoEval.reason}
            </p>
          )}
        </div>
        <div className="sm:col-span-2 lg:col-span-5">
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msSpecialRequest')}</label>
          <input value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs" />
        </div>
      </div>

      {/* Actions */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        {lockConflictReason && (
          <div role="alert" data-testid="ms-lock-conflict" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{t('v51.lockConflictPrefix')}: <strong>{lockConflictReason}</strong></span>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-[#64748B] max-w-xl">{t('v35.msDemoFooter')}</p>
            <p data-testid="ms-subtotal" className="text-sm font-bold text-[#10233F] tabular-nums">{t('v35.msSubtotalDemo')}: {fmt(finalPayableTotalVnd)}</p>
            {activeQuoteId && quoteCountdown && (
              <p data-testid="ms-quote-countdown" className={`text-[11px] font-medium tabular-nums ${quoteCountdown.expired ? 'text-[#DC2626]' : 'text-[#0F766E]'}`}>
                {t('v45.quoteActiveLabel')}: {activeQuoteId} ({quoteCountdown.text})
                {holdCountdown ? ` · ${t('v51.holdCountdownLabel')}: ${holdCountdown.text}` : ''}
              </p>
            )}
            {!activeQuoteId && (
              <p data-testid="ms-lock-hint" className="text-[11px] text-[#64748B]">{t('v51.lockFirstHint')}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button data-testid="ms-lock-quote-btn" type="button" onClick={handleLockQuoteAndHold} disabled={!result.allValid || isPastDate || !isOnline} className="inline-flex items-center gap-2 rounded-xl border border-[#00B8A9] text-[#0F766E] hover:bg-[#CCFBF1]/40 disabled:border-[#CBD5E1] disabled:text-[#94A3B8] px-4 py-3 text-xs font-semibold transition-colors">
              {activeQuoteId ? t('v45.quoteRefreshBtn') : t('v45.quoteLockBtn')}
            </button>
            <button data-testid="ms-add-cart-btn" type="button" onClick={handleAddBundleToCart} disabled={!result.allValid || isPastDate} className="inline-flex items-center gap-2 rounded-xl border border-[#0066FF] text-[#0066FF] hover:bg-[#EFF6FF] disabled:border-[#CBD5E1] disabled:text-[#94A3B8] px-4 py-3 text-sm font-semibold transition-colors">
              <ShoppingBag className="h-4 w-4" />
              {t('v35.msAddToCartBtn')}
            </button>
            <button
              data-testid="ms-confirm-order-btn"
              type="button"
              onClick={handleConfirmStructuredOrder}
              disabled={!result.allValid || isPastDate || !isOnline || !activeQuoteId || !activeHoldId || Boolean(quoteCountdown?.expired) || Boolean(holdCountdown?.expired)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] text-white px-5 py-3 text-sm font-semibold transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              {t('v35.msConfirmOrderBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
