import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Layers, Plus, ShoppingBag, WifiOff } from 'lucide-react';
import {
  dateTimeToUtcMs,
  getDefaultFutureDateIso,
  reorderBundleItems,
  scheduleMultiServiceBundle,
  type MultiServiceItemInputV35,
} from '@/services/multiServiceScheduler';
import { MultiServiceScheduler } from '@/components/booking/MultiServiceScheduler';
import { MEDIA_ASSETS } from '@/config/media';
import { DESTINATIONS } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { useI18n } from '@/hooks/useI18n';
import { useOnlineStatus } from '@/hooks/usePWA';
import { useNTripStore } from '@/stores/useNTripStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import type { SharedResource } from '@/types/v2';
import type { StructuredBundleItem } from '@/types/v35';

type PresetId = 'spa_combo' | 'cafe_combo' | 'restaurant_combo' | 'hotel_combo';

interface BuilderItem extends MultiServiceItemInputV35 {
  providerId: string;
  category: StructuredBundleItem['category'];
  confirmationMode: StructuredBundleItem['confirmationMode'];
  offsetMinutesFromBase: number;
}

const LEAD_PROPERTY = PROPERTIES[0];
const LEAD_ROOM_RESOURCE_ID = `res-room-${LEAD_PROPERTY.id}`;

function buildPresetItems(presetId: PresetId, baseMs: number, specialRequestsNote: string): BuilderItem[] {
  switch (presetId) {
    case 'spa_combo':
      return [
        {
          itemId: 'spa-1',
          serviceId: 'svc-spa-facial',
          providerId: 'sup-serene-spa',
          venueId: 'ven-spa-dl',
          category: 'spa',
          confirmationMode: 'INSTANT',
          title: 'Herbal Facial Treatment (Demo)',
          offsetMinutesFromBase: 0,
          preferredStartMs: baseMs,
          durationMinutes: 45,
          prepMinutes: 5,
          transitionMinutes: 10,
          openingHourStart: 8,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: true,
          executionMode: 'sequential',
          flexibleStart: true,
          priceVnd: 320000,
          resources: [{ resourceId: 'res-spabed-ven-spa-dl', resourceKind: 'spa_bed', quantity: 1, label: 'Treatment Bed #1' }],
        },
        {
          itemId: 'spa-2',
          serviceId: 'svc-spa-hair',
          providerId: 'sup-serene-spa',
          venueId: 'ven-spa-dl',
          category: 'spa',
          confirmationMode: 'PROVIDER_APPROVAL',
          title: 'Nourishing Hair Wash (Demo)',
          offsetMinutesFromBase: 60,
          preferredStartMs: baseMs + 60 * 60000,
          durationMinutes: 45,
          prepMinutes: 5,
          transitionMinutes: 10,
          openingHourStart: 8,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: true,
          executionMode: 'sequential',
          flexibleStart: true,
          priceVnd: 240000,
          resources: [{ resourceId: 'res-staff-ven-spa-dl-linh', resourceKind: 'staff', quantity: 1, label: 'Therapist Linh' }],
        },
        {
          itemId: 'spa-3',
          serviceId: 'svc-spa-foot',
          providerId: 'sup-serene-spa',
          venueId: 'ven-spa-dl',
          category: 'spa',
          confirmationMode: 'INSTANT',
          title: 'Hot Stone Foot Massage (Demo)',
          offsetMinutesFromBase: 120,
          preferredStartMs: baseMs + 120 * 60000,
          durationMinutes: 45,
          prepMinutes: 5,
          transitionMinutes: 5,
          openingHourStart: 8,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: true,
          executionMode: 'sequential',
          flexibleStart: true,
          priceVnd: 220000,
          resources: [{ resourceId: 'res-spabed-ven-spa-dl', resourceKind: 'spa_bed', quantity: 1, label: 'Treatment Bed #1' }],
        },
      ];
    case 'cafe_combo':
      return [
        {
          itemId: 'cafe-1',
          serviceId: 'svc-cafe-table',
          providerId: 'sup-dalat-trails',
          venueId: 'ven-cof-dl',
          category: 'cafe',
          confirmationMode: 'INSTANT',
          title: 'Window Table Hold (2 Guests)',
          offsetMinutesFromBase: 0,
          preferredStartMs: baseMs,
          durationMinutes: 90,
          prepMinutes: 0,
          transitionMinutes: 10,
          openingHourStart: 7,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: true,
          executionMode: 'parallel',
          flexibleStart: false,
          priceVnd: 0,
          resources: [{ resourceId: 'res-table-ven-cof-dl', resourceKind: 'table', quantity: 2, label: 'Window Table' }],
        },
        {
          itemId: 'cafe-2',
          serviceId: 'svc-cafe-drinks',
          providerId: 'sup-dalat-trails',
          venueId: 'ven-cof-dl',
          category: 'cafe',
          confirmationMode: 'INSTANT',
          title: '2 Iced Milk Coffees + Peach Tea (Pre-order)',
          offsetMinutesFromBase: 10,
          preferredStartMs: baseMs + 10 * 60000,
          durationMinutes: 15,
          prepMinutes: 5,
          transitionMinutes: 0,
          openingHourStart: 7,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: false,
          executionMode: 'parallel',
          flexibleStart: false,
          priceVnd: 118000,
          resources: [],
        },
        {
          itemId: 'cafe-3',
          serviceId: 'svc-cafe-cake',
          providerId: 'sup-dalat-trails',
          venueId: 'ven-cof-dl',
          category: 'cafe',
          confirmationMode: 'INSTANT',
          title: 'Tiramisu Slice & Passionfruit Cake',
          offsetMinutesFromBase: 15,
          preferredStartMs: baseMs + 15 * 60000,
          durationMinutes: 10,
          prepMinutes: 0,
          transitionMinutes: 0,
          openingHourStart: 7,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: false,
          executionMode: 'parallel',
          flexibleStart: false,
          priceVnd: 95000,
          resources: [],
        },
      ];
    case 'restaurant_combo':
      return [
        {
          itemId: 'res-1',
          serviceId: 'svc-res-vip',
          providerId: 'sup-coastal-bites',
          venueId: 'ven-rest-dl',
          category: 'restaurant',
          confirmationMode: 'PROVIDER_APPROVAL',
          title: 'Private VIP Dining Room (8 Seats)',
          offsetMinutesFromBase: 0,
          preferredStartMs: baseMs,
          durationMinutes: 120,
          prepMinutes: 15,
          transitionMinutes: 15,
          openingHourStart: 10,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: true,
          executionMode: 'parallel',
          flexibleStart: false,
          priceVnd: 200000,
          resources: [{ resourceId: 'res-private-ven-rest-dl', resourceKind: 'table', quantity: 1, label: 'VIP Room' }],
        },
        {
          itemId: 'res-2',
          serviceId: 'svc-res-setmenu',
          providerId: 'sup-coastal-bites',
          venueId: 'ven-rest-dl',
          category: 'restaurant',
          confirmationMode: 'PROVIDER_APPROVAL',
          title: 'Highland Specialty Set Menu (6–8 Guests)',
          offsetMinutesFromBase: 20,
          preferredStartMs: baseMs + 20 * 60000,
          durationMinutes: 90,
          prepMinutes: 20,
          transitionMinutes: 0,
          openingHourStart: 10,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: false,
          executionMode: 'parallel',
          flexibleStart: false,
          priceVnd: 1650000,
          resources: [],
        },
        {
          itemId: 'res-3',
          serviceId: 'svc-res-decor',
          providerId: 'sup-coastal-bites',
          venueId: 'ven-rest-dl',
          category: 'decoration',
          confirmationMode: 'PROVIDER_APPROVAL',
          title: specialRequestsNote ? `Table Decoration (${specialRequestsNote})` : 'Birthday / Celebration Table Decoration',
          offsetMinutesFromBase: 0,
          preferredStartMs: baseMs,
          durationMinutes: 30,
          prepMinutes: 30,
          transitionMinutes: 0,
          openingHourStart: 10,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: false,
          executionMode: 'parallel',
          flexibleStart: false,
          priceVnd: 350000,
          resources: [],
        },
      ];
    case 'hotel_combo':
      return [
        {
          itemId: 'ht-stay',
          serviceId: `svc-stay-${LEAD_PROPERTY.id}`,
          providerId: LEAD_PROPERTY.id,
          venueId: LEAD_PROPERTY.id,
          category: 'stay',
          confirmationMode: 'INSTANT',
          title: `${LEAD_PROPERTY.name.en} — 1 Night Stay`,
          offsetMinutesFromBase: 0,
          preferredStartMs: baseMs,
          durationMinutes: 180,
          prepMinutes: 15,
          transitionMinutes: 30,
          openingHourStart: 0,
          openingHourEnd: 24,
          guestIndex: 0,
          blocksGuest: false,
          executionMode: 'parallel',
          flexibleStart: false,
          priceVnd: LEAD_PROPERTY.basePriceVnd || 950000,
          resources: [{ resourceId: LEAD_ROOM_RESOURCE_ID, resourceKind: 'room', quantity: 1, label: LEAD_PROPERTY.roomTypes[0]?.name.en || 'Room' }],
        },
        {
          itemId: 'ht-transfer',
          serviceId: 'svc-trf-airport',
          providerId: 'sup-dalat-mobility',
          venueId: 'sup-dalat-mobility',
          category: 'transfer',
          confirmationMode: 'INSTANT',
          title: 'Airport Private Transfer (4-Seat Sedan)',
          offsetMinutesFromBase: 0,
          preferredStartMs: baseMs,
          durationMinutes: 45,
          prepMinutes: 10,
          transitionMinutes: 10,
          openingHourStart: 0,
          openingHourEnd: 24,
          guestIndex: 0,
          blocksGuest: true,
          executionMode: 'sequential',
          flexibleStart: true,
          priceVnd: 290000,
          resources: [{ resourceId: 'res-veh-dalat-transfer', resourceKind: 'vehicle', quantity: 1, label: 'Airport Sedan' }],
        },
        {
          itemId: 'ht-bike',
          serviceId: 'svc-veh-vision',
          providerId: 'sup-dalat-mobility',
          venueId: 'sup-dalat-mobility',
          category: 'mobility',
          confirmationMode: 'INSTANT',
          title: 'Honda Vision 110cc Hotel Delivery (24h)',
          offsetMinutesFromBase: 60,
          preferredStartMs: baseMs + 60 * 60000,
          durationMinutes: 60,
          prepMinutes: 10,
          transitionMinutes: 0,
          openingHourStart: 6,
          openingHourEnd: 22,
          guestIndex: 0,
          blocksGuest: true,
          executionMode: 'sequential',
          flexibleStart: true,
          priceVnd: 150000,
          resources: [{ resourceId: 'res-veh-dalat-vision', resourceKind: 'vehicle', quantity: 1, label: 'Honda Vision' }],
        },
      ];
  }
}

const CATALOG_ADDONS: Array<Omit<BuilderItem, 'itemId' | 'preferredStartMs' | 'offsetMinutesFromBase'>> = [
  {
    serviceId: 'svc-spa-shoulder',
    providerId: 'sup-serene-spa',
    venueId: 'ven-spa-dl',
    category: 'spa',
    confirmationMode: 'INSTANT',
    title: 'Neck & Shoulder Therapy (30 min)',
    durationMinutes: 30,
    prepMinutes: 5,
    transitionMinutes: 5,
    openingHourStart: 8,
    openingHourEnd: 22,
    guestIndex: 0,
    blocksGuest: true,
    executionMode: 'sequential',
    flexibleStart: true,
    priceVnd: 190000,
    resources: [{ resourceId: 'res-staff-ven-spa-dl-minh', resourceKind: 'staff', quantity: 1, label: 'Therapist Minh' }],
  },
  {
    serviceId: 'svc-cafe-addon-tea',
    providerId: 'sup-dalat-trails',
    venueId: 'ven-cof-dl',
    category: 'cafe',
    confirmationMode: 'INSTANT',
    title: 'Artichoke Herbal Tea Pot',
    durationMinutes: 10,
    prepMinutes: 5,
    transitionMinutes: 0,
    openingHourStart: 7,
    openingHourEnd: 22,
    guestIndex: 0,
    blocksGuest: false,
    executionMode: 'parallel',
    flexibleStart: false,
    priceVnd: 65000,
    resources: [],
  },
  {
    serviceId: 'svc-res-flowers',
    providerId: 'sup-coastal-bites',
    venueId: 'ven-rest-dl',
    category: 'decoration',
    confirmationMode: 'PROVIDER_APPROVAL',
    title: 'Fresh Highland Flower Centerpiece',
    durationMinutes: 15,
    prepMinutes: 15,
    transitionMinutes: 0,
    openingHourStart: 10,
    openingHourEnd: 22,
    guestIndex: 0,
    blocksGuest: false,
    executionMode: 'parallel',
    flexibleStart: false,
    priceVnd: 220000,
    resources: [],
  },
  {
    serviceId: 'svc-veh-addon-vision',
    providerId: 'sup-dalat-mobility',
    venueId: 'sup-dalat-mobility',
    category: 'mobility',
    confirmationMode: 'INSTANT',
    title: 'Extra Motorbike Rental (Honda Vision)',
    durationMinutes: 60,
    prepMinutes: 10,
    transitionMinutes: 0,
    openingHourStart: 6,
    openingHourEnd: 22,
    guestIndex: 0,
    blocksGuest: true,
    executionMode: 'sequential',
    flexibleStart: true,
    priceVnd: 150000,
    resources: [{ resourceId: 'res-veh-dalat-vision', resourceKind: 'vehicle', quantity: 1, label: 'Honda Vision' }],
  },
];

export function MultiServicePage() {
  const { locale, currency, t, lp } = useI18n();
  const navigate = useNavigate();
  const isOnline = useOnlineStatus();

  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);
  const resourceInventory = useNTripV35Store((s) => s.resourceInventory);
  const resourceBlocks = useNTripV35Store((s) => s.resourceBlocks);
  const submitStructuredOrder = useNTripV35Store((s) => s.submitStructuredOrder);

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
  const [addonIndex, setAddonIndex] = useState<number>(0);

  const [presetId, setPresetId] = useState<PresetId>('spa_combo');
  const baseMs = useMemo(() => dateTimeToUtcMs(serviceDate, startTime), [serviceDate, startTime]);
  const [items, setItems] = useState<BuilderItem[]>(() =>
    buildPresetItems('spa_combo', dateTimeToUtcMs(getDefaultFutureDateIso(1), '10:00'), '')
  );
  const [draftKey, setDraftKey] = useState<string>(() => `ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  const resourcesById = useMemo<Record<string, SharedResource>>(() => {
    const map: Record<string, SharedResource> = {};
    for (const r of resourceInventory) {
      map[r.id] = r;
    }
    return map;
  }, [resourceInventory]);

  const isPastDate = serviceDate < todayIso;

  const selectPreset = (id: PresetId) => {
    setPresetId(id);
    const defaultStart = id === 'restaurant_combo' ? '18:00' : '10:00';
    setStartTime(defaultStart);
    const ms = dateTimeToUtcMs(serviceDate, defaultStart);
    setItems(buildPresetItems(id, ms, specialRequests));
    setDraftKey(`ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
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
    setDraftKey(`ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  };

  const handleAddAddon = () => {
    const addon = CATALOG_ADDONS[addonIndex];
    if (!addon) return;
    const itemId = `add-${Date.now()}`;
    const lastEnd = items.length > 0 ? Math.max(...items.map((i) => i.preferredStartMs + i.durationMinutes * 60000)) : baseMs;
    const startMs = addon.blocksGuest ? lastEnd : baseMs;
    setItems((prev) => [
      ...prev,
      {
        ...addon,
        itemId,
        preferredStartMs: startMs,
        offsetMinutesFromBase: Math.round((startMs - baseMs) / 60000),
      },
    ]);
    setDraftKey(`ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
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

  const handleMoveItem = (fromIndex: number, toIndex: number) => {
    setItems((prev) => reorderBundleItems(prev, fromIndex, toIndex));
  };

  const handleRemoveItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.itemId !== itemId));
  };

  const handleToggleMode = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.itemId === itemId ? { ...it, executionMode: it.executionMode === 'sequential' ? 'parallel' : 'sequential' } : it
      )
    );
  };

  const handleToggleFlexible = (itemId: string) => {
    setItems((prev) => prev.map((it) => (it.itemId === itemId ? { ...it, flexibleStart: !it.flexibleStart } : it)));
  };

  const handleChangeGuest = (itemId: string, guestIndex: number) => {
    setItems((prev) => prev.map((it) => (it.itemId === itemId ? { ...it, guestIndex } : it)));
  };

  const handleApplySuggested = (itemId: string, suggestedStartMs: number) => {
    setItems((prev) =>
      prev.map((it) =>
        it.itemId === itemId
          ? {
              ...it,
              preferredStartMs: suggestedStartMs,
              offsetMinutesFromBase: Math.round((suggestedStartMs - baseMs) / 60000),
            }
          : it
      )
    );
    showToast(t('v35.msSlotUpdatedToast'));
  };

  const presetMeta: Record<PresetId, { title: string; subtitle: string; image: string }> = {
    spa_combo: { title: t('v35.msPresetSpa'), subtitle: t('v35.msPresetSpaSub'), image: MEDIA_ASSETS.hoianLantern },
    cafe_combo: { title: t('v35.msPresetCafe'), subtitle: t('v35.msPresetCafeSub'), image: MEDIA_ASSETS.dalatMist },
    restaurant_combo: { title: t('v35.msPresetRestaurant'), subtitle: t('v35.msPresetRestaurantSub'), image: MEDIA_ASSETS.phuquocVilla },
    hotel_combo: { title: t('v35.msPresetHotel'), subtitle: t('v35.msPresetHotelSub'), image: MEDIA_ASSETS.heroCoast },
  };

  const buildStructuredItems = (): StructuredBundleItem[] =>
    result.slots.map((slot, idx) => {
      const orig = items[idx];
      return {
        bookingItemId: `${draftKey}-${slot.itemId}`,
        providerId: orig.providerId,
        venueId: orig.venueId,
        branchId: destinationSlug,
        serviceId: orig.serviceId,
        variantId: orig.serviceId,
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
        cancellationPolicy: 'free_24h',
        confirmationMode: orig.confirmationMode,
        status: 'DRAFT',
        dependencies: [],
        specialRequests,
      };
    });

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

    const res = submitStructuredOrder({
      idempotencyKey: draftKey,
      customerName: customerName.trim() || 'Guest (Demo)',
      customerEmail: customerEmail.trim() || 'demo@ntrip.local',
      customerPhone: customerPhone.trim() || '0900000000',
      displayCurrency: currency,
      destinationSlug,
      bookingDateIso: serviceDate,
      paymentMode,
      creatorId: creatorCode.trim() || undefined,
      referralCode: creatorCode.trim() || undefined,
      items: buildStructuredItems(),
    });

    if (!res.ok) {
      showToast(res.reason || t('v35.msResolveFirstToast'));
      return;
    }
    setDraftKey(`ms-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    showToast(t('v35.msOrderConfirmedToast'));
    navigate(lp('/timeline'));
  };

  const handleAddBundleToCart = () => {
    if (isPastDate) {
      showToast(t('v35.msConflictPast'));
      return;
    }
    if (!result.allValid) {
      showToast(t('v35.msResolveFirstToast'));
      return;
    }
    const preset = presetMeta[presetId];
    const depositNow = paymentMode === 'PAY_AT_VENUE' ? 0 : paymentMode === 'DEPOSIT' ? Math.round(result.totalPriceVnd * 0.2) : result.totalPriceVnd;
    addToCart({
      serviceType: 'PACKAGE',
      serviceId: `ms-${presetId}-${draftKey}`,
      serviceSlug: `multi-service-${presetId}`,
      title: preset.title,
      subtitle: `${items.length} · ${result.totalDurationMinutes} ${t('v35.msMinutesShort')} · ${serviceDate}`,
      image: preset.image,
      destinationSlug,
      supplierId: 'sup-ntrip-multiservice',
      supplierName: 'NTrip Multi-Service Demo',
      date: serviceDate,
      quantity: 1,
      travellers: guestCount,
      unitPriceVnd: result.totalPriceVnd,
      baseSubtotalVnd: result.totalPriceVnd,
      serviceFeeVnd: 0,
      depositRequiredVnd: depositNow,
      payableNowVnd: depositNow,
      payableLaterVnd: Math.max(0, result.totalPriceVnd - depositNow),
      totalPriceVnd: result.totalPriceVnd,
      confirmationMode: items.some((i) => i.confirmationMode === 'PROVIDER_APPROVAL') ? 'SUPPLIER_CONFIRMATION' : 'INSTANT',
      cancellationPolicy: 'free_24h',
      metadata: {
        source: 'multi_service_v35',
        presetId,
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
          {t('v35.msEyebrow')}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
          {t('v35.msTitle')}
        </h1>
        <p className="text-sm text-[#64748B] max-w-2xl">{t('v35.msSubtitle')}</p>
      </div>

      {!isOnline && (
        <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-4 flex items-center gap-3 text-xs font-semibold text-[#92400E]">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{t('v35.msOfflineNotice')}</span>
        </div>
      )}

      {/* Presets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(Object.keys(presetMeta) as PresetId[]).map((id) => {
          const active = presetId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectPreset(id)}
              className={`text-left rounded-2xl border p-4 transition-all ${
                active ? 'border-[#0066FF] bg-[#0066FF]/[0.05] shadow-sm' : 'border-[#E2E8F0] bg-white hover:border-[#0066FF]/50'
              }`}
            >
              <div className="text-xs font-bold text-[#10233F] flex items-center gap-1.5 mb-1">
                <CalendarClock className="h-3.5 w-3.5 text-[#0066FF]" />
                {t('v35.msPresetBadge')}
              </div>
              <div className="text-sm font-semibold text-[#172B4D] leading-snug">{presetMeta[id].title}</div>
              <p className="text-[11px] text-[#64748B] mt-1">{presetMeta[id].subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Builder Controls */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msDestinationLabel')}</label>
          <select
            value={destinationSlug}
            onChange={(e) => setDestinationSlug(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs font-medium"
          >
            {DESTINATIONS.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name[locale]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msDateLabel')}</label>
          <input
            type="date"
            min={todayIso}
            value={serviceDate}
            onChange={(e) => handleDateOrTimeChange(e.target.value, startTime)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs tabular-nums"
          />
          {isPastDate && <p className="text-[11px] text-[#DC2626] mt-1">{t('v35.msConflictPast')}</p>}
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msTimeLabel')}</label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => handleDateOrTimeChange(serviceDate, e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs tabular-nums"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msGuestsLabel')}</label>
          <input
            type="number"
            min={1}
            max={12}
            value={guestCount}
            onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value)))}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs tabular-nums"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msPaymentModeLabel')}</label>
          <select
            value={paymentMode}
            onChange={(e) => setPaymentMode(e.target.value as 'FULL' | 'DEPOSIT' | 'PAY_AT_VENUE')}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs font-medium"
          >
            <option value="DEPOSIT">{t('v35.msPayDeposit')}</option>
            <option value="FULL">{t('v35.msPayFull')}</option>
            <option value="PAY_AT_VENUE">{t('v35.msPayAtVenue')}</option>
          </select>
        </div>
      </div>

      {/* Add Service from Catalog */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-[#10233F]">{t('v35.msAddServiceTitle')}:</span>
        <select
          value={addonIndex}
          onChange={(e) => setAddonIndex(Number(e.target.value))}
          className="flex-1 min-w-[200px] rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
        >
          {CATALOG_ADDONS.map((a, i) => (
            <option key={a.serviceId} value={i}>
              {a.title} · {a.durationMinutes} {t('v35.msMinutesShort')}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleAddAddon}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#10233F] hover:bg-[#172B4D] text-white px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          {t('v35.msAddServiceBtn')}
        </button>
      </div>

      <MultiServiceScheduler
        result={result}
        maxGuests={guestCount}
        onMoveItem={handleMoveItem}
        onRemoveItem={handleRemoveItem}
        onToggleMode={handleToggleMode}
        onToggleFlexible={handleToggleFlexible}
        onChangeGuest={handleChangeGuest}
        onApplySuggestedTime={handleApplySuggested}
      />

      {/* Customer & Notes */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msCustomerName')}</label>
          <input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msCustomerPhone')}</label>
          <input
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msCustomerEmail')}</label>
          <input
            type="email"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msCreatorCode')}</label>
          <input
            value={creatorCode}
            onChange={(e) => setCreatorCode(e.target.value)}
            placeholder="e.g. NAVI10"
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-4">
          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('v35.msSpecialRequest')}</label>
          <input
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <p className="text-xs text-[#64748B] max-w-xl">{t('v35.msDemoFooter')}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleAddBundleToCart}
            disabled={!result.allValid || isPastDate}
            className="inline-flex items-center gap-2 rounded-xl border border-[#0066FF] text-[#0066FF] hover:bg-[#EFF6FF] disabled:border-[#CBD5E1] disabled:text-[#94A3B8] px-4 py-3 text-sm font-semibold transition-colors"
          >
            <ShoppingBag className="h-4 w-4" />
            {t('v35.msAddToCartBtn')}
          </button>
          <button
            type="button"
            onClick={handleConfirmStructuredOrder}
            disabled={!result.allValid || isPastDate || !isOnline}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] text-white px-5 py-3 text-sm font-semibold transition-colors"
          >
            <CheckCircle2 className="h-4 w-4" />
            {t('v35.msConfirmOrderBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
