import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  KeyRound,
  LocateFixed,
  MapPin,
  QrCode,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DESTINATIONS, getDestinationBySlug } from '@/data/destinations';
import {
  buildRatePlansForRoom,
  EXPERIENCE_COLLECTIONS,
  filterPropertiesByExperienceCollection,
  getSupportedStayModes,
  STAY_ADDONS,
} from '@/data/stayMasterData';
import {
  buildAllActiveBlocks,
  buildRoomUnit24hTimeline,
  calculateFlexibleStayQuote,
  findContinuouslyAvailableUnits,
  localToUtcMs,
  parseStayNaturalQuery,
  straightLineDistanceKm,
  utcMsToLocalParts,
} from '@/services/flexibleStayEngine';
import { demoSmartLockAdapter, useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { useI18n } from '@/hooks/useI18n';
import { SmartImage } from '@/components/common/SmartImage';
import { DemoMapProvider } from '@/components/maps/MapProvider';
import { RoomTimeline24h } from '@/components/stay/RoomTimeline24h';
import type { SearchResultItem } from '@/repositories/demoRepository';
import type { FlexibleStayBooking, FlexibleStayStatus, Property, StayBookingMode } from '@/types';

const MODE_LABEL_KEY: Record<StayBookingMode, string> = {
  hourly: 'stay.modeHourly',
  day_use: 'stay.modeDayUse',
  overnight: 'stay.modeOvernight',
  daily: 'stay.modeDaily',
  long_stay: 'stay.modeLongStay',
};

const RADIUS_OPTIONS = [0.5, 1, 2, 3, 5, 10, 20, 50];

const BOOKING_TABS: Array<FlexibleStayStatus | 'ALL'> = [
  'ALL',
  'PENDING_CONFIRMATION',
  'AWAITING_PAYMENT',
  'CONFIRMED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
  'REFUNDING',
];

function formatCountdown(targetIso: string, nowMs: number): { expired: boolean; text: string } {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return { expired: true, text: '00:00:00' };
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { expired: false, text: d > 0 ? `${d}d ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}` };
}

function buildWindowForMode(mode: StayBookingMode, date: string, startTime: string, durationHours: number) {
  if (mode === 'hourly') {
    const s = localToUtcMs(date, startTime);
    return { startUtcMs: s, endUtcMs: s + Math.max(1, durationHours) * 3600000 };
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
  const s = localToUtcMs(date, '14:00');
  return { startUtcMs: s, endUtcMs: s + 22 * 3600000 };
}

function toMapItems(properties: Property[]): SearchResultItem[] {
  return properties.map((property) => ({
    property,
    available: true,
    availabilityResult: null,
    bestCombination: null,
    quote: null,
    effectiveComparePrice: property.basePriceVnd,
    suitabilityScore: property.rating * 18,
  }));
}

/* =========================================================================
 * 1. FlexibleStaysPage (hourly / day_use / overnight / long_stay / staycation / destination / search)
 * ========================================================================= */
export function FlexibleStaysPage({
  mode: initialMode,
  theme,
}: {
  mode?: StayBookingMode;
  theme?: 'staycation' | 'search' | 'destination';
}) {
  const { slug: routeDestSlug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const { locale, t, fmtPrice, lp } = useI18n();

  const staySearch = useFlexibleStayStore((s) => s.staySearch);
  const updateStaySearch = useFlexibleStayStore((s) => s.updateStaySearch);
  const roomUnits = useFlexibleStayStore((s) => s.roomUnits);
  const baseBlocks = useFlexibleStayStore((s) => s.baseBlocks);
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const flexHolds = useFlexibleStayStore((s) => s.flexHolds);
  const legacyBookings = useNTripStore((s) => s.bookings);

  const [mode, setMode] = useState<StayBookingMode>(initialMode ?? staySearch.mode ?? 'hourly');
  const [destSlug, setDestSlug] = useState(routeDestSlug || searchParams.get('dest') || staySearch.destination || '');
  const [date, setDate] = useState(staySearch.date);
  const [startTime, setStartTime] = useState(staySearch.startTime || '14:00');
  const [durationHours, setDurationHours] = useState(staySearch.durationHours || 3);
  const [instantOnly, setInstantOnly] = useState(searchParams.get('instant') === '1' || staySearch.instantReadyOnly);
  const [maxBudget, setMaxBudget] = useState<number>(staySearch.maxPriceVnd || 0);
  const [aiQuery, setAiQuery] = useState('');
  const [aiNote, setAiNote] = useState<string | null>(null);

  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (routeDestSlug) setDestSlug(routeDestSlug);
  }, [routeDestSlug]);

  const { startUtcMs, endUtcMs } = useMemo(
    () => buildWindowForMode(mode, date, startTime, durationHours),
    [mode, date, startTime, durationHours]
  );

  const allBlocks = useMemo(
    () =>
      buildAllActiveBlocks({
        baseBlocks,
        flexBookings,
        flexHolds,
        legacyBookings,
        units: roomUnits,
      }),
    [baseBlocks, flexBookings, flexHolds, legacyBookings, roomUnits]
  );

  const handleAiSearch = () => {
    if (!aiQuery.trim()) return;
    const parsed = parseStayNaturalQuery(aiQuery);
    setMode(parsed.mode);
    if (parsed.destinationSlug) setDestSlug(parsed.destinationSlug);
    if (parsed.date) setDate(parsed.date);
    if (parsed.startTime) setStartTime(parsed.startTime);
    if (parsed.durationHours) setDurationHours(parsed.durationHours);
    if (parsed.maxBudgetVnd) setMaxBudget(parsed.maxBudgetVnd);
    if (parsed.instantReady) setInstantOnly(true);
    setAiNote(parsed.explanation);
    updateStaySearch({
      mode: parsed.mode,
      destination: parsed.destinationSlug ?? destSlug,
      date: parsed.date ?? date,
      startTime: parsed.startTime ?? startTime,
      durationHours: parsed.durationHours ?? durationHours,
      maxPriceVnd: parsed.maxBudgetVnd ?? maxBudget,
      instantReadyOnly: Boolean(parsed.instantReady),
    });
  };

  const results = useMemo(() => {
    const baseList = PROPERTIES.filter((p) => {
      if (destSlug && p.destinationSlug !== destSlug) return false;
      if (theme === 'staycation') {
        const isStaycation = p.isWeekendPick || p.category === 'apartment' || p.category === 'hotel' || p.category === 'homestay';
        if (!isStaycation) return false;
      }
      const supported = getSupportedStayModes(p);
      if (!supported.includes(mode)) return false;
      return true;
    });

    return baseList
      .map((property) => {
        const primaryRoom = property.roomTypes[0];
        if (!primaryRoom) return null;
        const avail = findContinuouslyAvailableUnits({
          propertyId: property.id,
          roomTypeId: primaryRoom.id,
          startUtcMs,
          endUtcMs,
          requestedCount: 1,
          units: roomUnits,
          allBlocks,
        });
        const quote = calculateFlexibleStayQuote({
          property,
          roomTypeId: primaryRoom.id,
          mode,
          startUtcMs,
          endUtcMs,
          rooms: 1,
          adults: staySearch.adults || 2,
          children: staySearch.children || 0,
          units: roomUnits,
          allBlocks,
        });
        if (instantOnly && !avail.available) return null;
        if (maxBudget > 0 && quote.totalPayableVnd > maxBudget) return null;
        return { property, primaryRoom, avail, quote };
      })
      .filter(Boolean) as Array<{
      property: Property;
      primaryRoom: Property['roomTypes'][number];
      avail: ReturnType<typeof findContinuouslyAvailableUnits>;
      quote: ReturnType<typeof calculateFlexibleStayQuote>;
    }>;
  }, [destSlug, theme, mode, startUtcMs, endUtcMs, roomUnits, allBlocks, staySearch.adults, staySearch.children, instantOnly, maxBudget]);

  const activeDest = destSlug ? getDestinationBySlug(destSlug) : undefined;
  const pageTitle =
    theme === 'staycation'
      ? t('stay.qaStaycation')
      : activeDest
        ? `${t('stay.hubTitle')} · ${activeDest.name[locale]}`
        : t(MODE_LABEL_KEY[mode]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">{pageTitle}</h1>
            <p className="text-sm text-[#64748B] mt-1">{t('stay.hubSubtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <Link to={lp('/stays/near-me')} className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-[#172B4D] hover:border-[#0066FF]">
              <LocateFixed className="h-3.5 w-3.5 text-[#0066FF]" />
              {t('stay.qaNearMe')}
            </Link>
            <Link to={lp('/stays/deals')} className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-[#172B4D] hover:border-[#FF681F]">
              <Flame className="h-3.5 w-3.5 text-[#FF681F]" />
              {t('stay.qaDeals')}
            </Link>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        {(['hourly', 'day_use', 'overnight', 'daily', 'long_stay'] as StayBookingMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              mode === m
                ? 'bg-[#0066FF] text-white border-[#0066FF]'
                : 'bg-white text-[#172B4D] border-[#E2E8F0] hover:border-[#0066FF]'
            }`}
          >
            {t(MODE_LABEL_KEY[m])}
          </button>
        ))}
      </div>

      {/* AI Stay Natural Query Box */}
      <div className="rounded-2xl border border-[#00B8A9]/30 bg-[#F0FDFA] p-4 space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Sparkles className="h-4 w-4 text-[#00B8A9] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()}
              placeholder={t('stay.aiSearchPlaceholder')}
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] bg-white text-xs sm:text-sm text-[#172B4D]"
            />
          </div>
          <button
            type="button"
            onClick={handleAiSearch}
            className="h-10 px-5 rounded-xl bg-[#00B8A9] hover:bg-[#009B8E] text-white text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
          >
            <Search className="h-3.5 w-3.5" />
            {t('stay.aiSearchBtn')}
          </button>
        </div>
        {aiNote && <p className="text-[11px] text-[#115E59] tabular-nums">{t('stay.aiParsedLabel')}: {aiNote}</p>}
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
        <label className="space-y-1">
          <span className="text-[#64748B] font-medium">{t('stay.destinationLabel')}</span>
          <select value={destSlug} onChange={(e) => setDestSlug(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3">
            <option value="">{t('stay.allDestinations')}</option>
            {DESTINATIONS.map((d) => (
              <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[#64748B] font-medium">{t('stay.dateLabel')}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 tabular-nums" />
        </label>

        {mode === 'hourly' ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[#64748B] font-medium">{t('stay.startTimeLabel')}</span>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="text-[#64748B] font-medium">{t('stay.durationLabel')}</span>
              <select value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))} className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-2 tabular-nums">
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                  <option key={h} value={h}>{h}h</option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <label className="space-y-1">
            <span className="text-[#64748B] font-medium">{t('stay.maxBudgetLabel')}</span>
            <input type="number" min={0} step={100000} value={maxBudget} onChange={(e) => setMaxBudget(Math.max(0, Number(e.target.value) || 0))} placeholder="0" className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 tabular-nums" />
          </label>
        )}

        <label className="inline-flex items-center gap-2 h-10 cursor-pointer text-[#172B4D] font-medium">
          <input type="checkbox" checked={instantOnly} onChange={(e) => setInstantOnly(e.target.checked)} className="h-4 w-4 accent-[#0066FF]" />
          <span>{t('stay.instantReadyFilter')}</span>
        </label>

        <div className="text-right text-xs text-[#64748B] tabular-nums pb-2">
          {results.length} {t('stay.resultsFoundLabel')}
        </div>
      </div>

      {/* Experience Collections Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {EXPERIENCE_COLLECTIONS.slice(0, 12).map((col) => (
          <Link
            key={col.id}
            to={lp(`/stays/collections/${col.slug}`)}
            className="rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] hover:text-[#0066FF] px-3 py-1.5 text-xs font-medium text-[#172B4D] whitespace-nowrap shrink-0 transition-colors"
          >
            {col.title[locale]}
          </Link>
        ))}
      </div>

      {/* Results Grid */}
      {results.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-[#10233F]">{t('stay.noMatchesTitle')}</p>
          <p className="text-xs text-[#64748B]">{t('stay.noMatchesDesc')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {results.map(({ property, primaryRoom, avail, quote }) => {
            const dest = getDestinationBySlug(property.destinationSlug);
            return (
              <Link
                key={property.id}
                to={lp(`/stays/${property.slug}`)}
                className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#E8EFFA]">
                  <SmartImage src={property.images[0]} alt={property.name[locale]} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#64748B] mb-1">
                      <span className="truncate">{dest?.name[locale] ?? property.destinationSlug}</span>
                      <span className="inline-flex items-center gap-0.5 font-semibold text-[#172B4D] tabular-nums shrink-0">
                        <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                        {property.rating.toFixed(1)}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-[#10233F] line-clamp-1 group-hover:text-[#0066FF] transition-colors">
                      {property.name[locale]}
                    </h2>
                    <p className="text-[11px] text-[#64748B] mt-0.5 truncate">{primaryRoom.name[locale]}</p>
                    <p className={`text-[11px] font-semibold mt-1.5 tabular-nums ${avail.available ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                      {avail.available
                        ? `${avail.freeUnits.length} ${t('stay.unitsFreeLabel')}`
                        : t('stay.noUnitAvailable')}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#F1F5F9] flex items-end justify-between gap-2">
                    <div className="tabular-nums">
                      <div className="text-base font-bold text-[#10233F]">{fmtPrice(quote.totalPayableVnd)}</div>
                      <div className="text-[10px] text-[#64748B]">
                        {t(MODE_LABEL_KEY[mode])} · {utcMsToLocalParts(startUtcMs).time}–{utcMsToLocalParts(endUtcMs).time}
                        {quote.crossesMidnight ? ` (${t('stay.nextDayShort')})` : ''}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#0066FF] shrink-0">{t('stay.selectCta')}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
 * 2. NearMePage (Geolocation + radius + straight-line distance disclosure + fallback)
 * ========================================================================= */
export function NearMePage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const userCoords = useFlexibleStayStore((s) => s.userCoords);
  const setUserCoords = useFlexibleStayStore((s) => s.setUserCoords);

  const [radiusKm, setRadiusKm] = useState<number>(10);
  const [fallbackDestSlug, setFallbackDestSlug] = useState<string>('tp-hcm');
  const [geoStatus, setGeoStatus] = useState<'idle' | 'ok' | 'denied'>(userCoords ? 'ok' : 'idle');

  const requestLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('denied');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoStatus('ok');
      },
      () => {
        setGeoStatus('denied');
      }
    );
  };

  const anchor = useMemo(() => {
    if (userCoords && geoStatus === 'ok') return userCoords;
    const dest = getDestinationBySlug(fallbackDestSlug) ?? DESTINATIONS[0];
    return dest.coordinates;
  }, [userCoords, geoStatus, fallbackDestSlug]);

  const nearby = useMemo(() => {
    return PROPERTIES.map((p) => ({
      property: p,
      distanceKm: straightLineDistanceKm(anchor?.lat ?? 10.8231, anchor?.lng ?? 106.6297, p.coordinates.lat, p.coordinates.lng),
    }))
      .filter((x) => x.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [anchor, radiusKm]);

  const mapItems = useMemo(() => toMapItems(nearby.map((n) => n.property)), [nearby]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('stay.nearMeTitle')}</h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">{t('stay.nearMeDisclaimer')}</p>
        </div>
        <button
          type="button"
          onClick={requestLocation}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
        >
          <LocateFixed className="h-4 w-4" />
          {t('stay.useDeviceLocation')}
        </button>
      </div>

      {geoStatus === 'denied' && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{t('stay.geoDeniedFallback')}</span>
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-wrap items-center gap-4 text-xs">
        <label className="flex items-center gap-2">
          <span className="text-[#64748B] font-medium">{t('stay.destinationLabel')}:</span>
          <select
            value={fallbackDestSlug}
            onChange={(e) => {
              setFallbackDestSlug(e.target.value);
              setGeoStatus('idle');
            }}
            className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3"
          >
            {DESTINATIONS.map((d) => (
              <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[#64748B] font-medium">{t('stay.radiusLabel')}:</span>
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRadiusKm(r)}
              className={`px-2.5 py-1 rounded-lg border tabular-nums font-semibold ${
                radiusKm === r
                  ? 'bg-[#10233F] text-white border-[#10233F]'
                  : 'bg-[#F6F8FC] text-[#172B4D] border-[#E2E8F0] hover:border-[#0066FF]'
              }`}
            >
              {r} km
            </button>
          ))}
        </div>

        <span className="ml-auto text-[#64748B] tabular-nums">{nearby.length} {t('stay.resultsFoundLabel')}</span>
      </div>

      {mapItems.length > 0 && <DemoMapProvider items={mapItems} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {nearby.map(({ property, distanceKm }) => (
          <Link
            key={property.id}
            to={lp(`/stays/${property.slug}`)}
            className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-shadow"
          >
            <div className="aspect-[4/3] overflow-hidden">
              <SmartImage src={property.images[0]} alt={property.name[locale]} className="h-full w-full object-cover" />
            </div>
            <div className="p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#0066FF] font-semibold tabular-nums">
                <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{distanceKm.toFixed(2)} km</span>
                <span className="text-[#64748B] font-normal">{t('stay.straightLineLabel')}</span>
              </div>
              <h2 className="text-sm font-bold text-[#10233F] line-clamp-1">{property.name[locale]}</h2>
              <div className="text-sm font-bold text-[#10233F] tabular-nums">{fmtPrice(property.basePriceVnd)}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

/* =========================================================================
 * 3. StayFlashDealsPage (20 dynamic deals with real expiry countdowns)
 * ========================================================================= */
export function StayFlashDealsPage() {
  const { locale, t, lp } = useI18n();
  const flashDeals = useFlexibleStayStore((s) => s.flashDeals);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('stay.dealsTitle')}</h1>
        <p className="text-sm text-[#64748B] mt-1">{t('stay.dealsSubtitle')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {flashDeals.map((deal) => {
          const prop = PROPERTIES.find((p) => p.id === deal.propertyId);
          if (!prop) return null;
          const cd = formatCountdown(deal.endsAtIso, nowMs);
          return (
            <div key={deal.id} className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col">
              <div className="aspect-[16/10] overflow-hidden bg-[#E8EFFA]">
                <SmartImage src={prop.images[0]} alt={prop.name[locale]} className="h-full w-full object-cover" />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-[#FF681F] uppercase">{deal.kind.replace('_', ' ')}</span>
                    <span className={`tabular-nums ${cd.expired ? 'text-[#DC2626]' : 'text-[#10233F]'}`}>
                      {cd.expired ? t('stay.dealExpired') : cd.text}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-[#10233F] line-clamp-2">{deal.title[locale]}</h2>
                  <p className="text-[11px] text-[#64748B]">{deal.condition[locale]}</p>
                </div>
                <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0066FF] tabular-nums">
                    {deal.discountType === 'fixed' ? `-${deal.discountValue.toLocaleString('en-US')}₫` : `-${deal.discountValue}%`}
                  </span>
                  <span className="text-[11px] text-[#64748B] tabular-nums">
                    {deal.remainingQuota}/{deal.quota}
                  </span>
                  <Link
                    to={lp(`/stays/${prop.slug}`)}
                    className={`font-semibold ${cd.expired ? 'text-[#94A3B8] pointer-events-none' : 'text-[#10233F] hover:text-[#0066FF]'}`}
                  >
                    {t('stay.selectCta')}
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* =========================================================================
 * 4. StayCollectionDetailPage (24 Experience Collections)
 * ========================================================================= */
export function StayCollectionDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { locale, t, fmtPrice, lp } = useI18n();
  const collection = EXPERIENCE_COLLECTIONS.find((c) => c.slug === slug);

  if (!collection) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/stays/hourly')} className="inline-flex rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white">
          {t('stay.hubTitle')}
        </Link>
      </div>
    );
  }

  const matched = filterPropertiesByExperienceCollection(PROPERTIES, collection);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="relative rounded-3xl overflow-hidden bg-[#10233F] text-white p-8 sm:p-12">
        <SmartImage src={collection.coverImage} alt={collection.title[locale]} className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="relative z-10 max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-[#00E0CE]">{t('stay.hubTitle')} · {t(MODE_LABEL_KEY[collection.defaultMode])}</p>
          <h1 className="text-3xl font-bold tracking-tight">{collection.title[locale]}</h1>
          <p className="text-sm text-white/85">{collection.description[locale]}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {matched.map((p) => (
          <Link key={p.id} to={lp(`/stays/${p.slug}`)} className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-shadow">
            <div className="aspect-[4/3] overflow-hidden">
              <SmartImage src={p.images[0]} alt={p.name[locale]} className="h-full w-full object-cover" />
            </div>
            <div className="p-4 space-y-1">
              <h2 className="text-sm font-bold text-[#10233F] line-clamp-1">{p.name[locale]}</h2>
              <div className="text-xs text-[#64748B] tabular-nums">{p.rating.toFixed(1)} ★ · {p.roomTypes.length} rooms</div>
              <div className="text-sm font-bold text-[#0066FF] tabular-nums">{fmtPrice(p.basePriceVnd)}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

/* =========================================================================
 * 5. RoomDetailPage (/stays/:slug/rooms/:roomId) + Comparison + Price Alert
 * ========================================================================= */
export function RoomDetailPage() {
  const { slug, roomId } = useParams<{ slug: string; roomId: string }>();
  const { locale, t, fmtPrice, lp } = useI18n();
  const showToast = useNTripStore((s) => s.showToast);

  const roomUnits = useFlexibleStayStore((s) => s.roomUnits);
  const baseBlocks = useFlexibleStayStore((s) => s.baseBlocks);
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const flexHolds = useFlexibleStayStore((s) => s.flexHolds);
  const legacyBookings = useNTripStore((s) => s.bookings);
  const roomCompareIds = useFlexibleStayStore((s) => s.roomCompareIds);
  const toggleRoomCompare = useFlexibleStayStore((s) => s.toggleRoomCompare);
  const clearRoomCompare = useFlexibleStayStore((s) => s.clearRoomCompare);
  const priceAlerts = useFlexibleStayStore((s) => s.priceAlerts);
  const addPriceAlert = useFlexibleStayStore((s) => s.addPriceAlert);
  const removePriceAlert = useFlexibleStayStore((s) => s.removePriceAlert);
  const staySearch = useFlexibleStayStore((s) => s.staySearch);

  const property = PROPERTIES.find((p) => p.slug === slug);
  const room = property?.roomTypes.find((r) => r.id === roomId);

  const [alertPrice, setAlertPrice] = useState<number>(room?.basePriceVnd ? Math.round(room.basePriceVnd * 0.85) : 500000);

  if (!property || !room) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('availability.propertyNotFound')}</h1>
        <Link to={lp('/stays')} className="inline-flex rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white">
          {t('nav.stays')}
        </Link>
      </div>
    );
  }

  const compareKey = `${property.id}::${room.id}`;
  const isCompared = roomCompareIds.includes(compareKey);
  const plans = buildRatePlansForRoom(property, room.id);
  const existingAlert = priceAlerts.find((a) => a.propertyId === property.id);
  const firstUnit = roomUnits.find((u) => u.propertyId === property.id && u.roomTypeId === room.id);
  const allBlocks = buildAllActiveBlocks({ baseBlocks, flexBookings, flexHolds, legacyBookings, units: roomUnits });
  const slots = firstUnit
    ? buildRoomUnit24hTimeline({ unit: firstUnit, dateIso: staySearch.date, stepMinutes: 30, allBlocks })
    : [];

  const comparedRooms = roomCompareIds
    .map((key) => {
      const [pId, rId] = key.split('::');
      const p = PROPERTIES.find((x) => x.id === pId);
      const r = p?.roomTypes.find((x) => x.id === rId);
      return p && r ? { property: p, room: r } : null;
    })
    .filter(Boolean) as Array<{ property: Property; room: Property['roomTypes'][number] }>;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <Link to={lp(`/stays/${property.slug}`)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        {property.name[locale]}
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#E8EFFA]">
            <SmartImage src={room.image} alt={room.name[locale]} className="h-full w-full object-cover" />
          </div>
          {firstUnit && (
            <RoomTimeline24h unitCode={firstUnit.unitCode} dateIso={staySearch.date} slots={slots} />
          )}
        </div>

        <div className="lg:col-span-5 space-y-5 bg-white rounded-2xl border border-[#E2E8F0] p-6">
          <div>
            <p className="text-xs text-[#64748B]">{property.name[locale]}</p>
            <h1 className="text-2xl font-bold text-[#10233F] mt-1">{room.name[locale]}</h1>
            <p className="text-xs text-[#64748B] mt-1 tabular-nums">
              {room.floorAreaSqm} m² · {t('property.guestsCap', { count: room.maxGuests })} · {room.bedConfiguration[locale]}
            </p>
          </div>

          {/* All rate plans */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-[#10233F]">{t('stay.ratePlansTitle')}</h2>
            {plans.map((rp) => (
              <div key={rp.id} className="rounded-xl border border-[#E2E8F0] p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-[#172B4D]">{rp.label[locale]}</div>
                  <div className="text-[11px] text-[#64748B]">{t(MODE_LABEL_KEY[rp.mode])}</div>
                </div>
                <div className="text-right font-bold text-[#0066FF] tabular-nums">{fmtPrice(rp.basePriceVnd)}</div>
              </div>
            ))}
          </div>

          {/* Compare & Price Alert */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                toggleRoomCompare(property.id, room.id);
                showToast(isCompared ? t('stay.removedCompare') : t('stay.addedCompare'));
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                isCompared ? 'bg-[#10233F] text-white border-[#10233F]' : 'bg-[#F6F8FC] text-[#172B4D] border-[#E2E8F0]'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              {isCompared ? t('stay.comparingLabel') : t('stay.compareRoomCta')}
            </button>

            <Link
              to={lp(`/stays/${property.slug}?roomId=${room.id}`)}
              className="inline-flex items-center justify-center rounded-xl bg-[#0066FF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0052CC]"
            >
              {t('stay.bookThisRoomCta')}
            </Link>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] space-y-2 text-xs">
            <div className="font-semibold text-[#10233F] flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-[#00B8A9]" />
              {t('stay.priceAlertTitle')}
            </div>
            {existingAlert ? (
              <div className="flex items-center justify-between rounded-xl bg-[#F0FDFA] border border-[#00B8A9]/30 p-3">
                <span className="text-[#115E59] tabular-nums">{t('stay.priceAlertActive')}: ≤ {fmtPrice(existingAlert.maxPriceVnd)}</span>
                <button type="button" onClick={() => removePriceAlert(existingAlert.id)} className="text-[#DC2626] font-semibold">
                  {t('common.close')}
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="number"
                  step={50000}
                  value={alertPrice}
                  onChange={(e) => setAlertPrice(Math.max(100000, Number(e.target.value) || 100000))}
                  className="flex-1 h-9 rounded-xl border border-[#E2E8F0] px-3 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => {
                    addPriceAlert({
                      propertyId: property.id,
                      propertySlug: property.slug,
                      propertyName: property.name,
                      targetMode: 'daily',
                      maxPriceVnd: alertPrice,
                    });
                    showToast(t('stay.priceAlertSaved'));
                  }}
                  className="h-9 px-3 rounded-xl bg-[#10233F] text-white font-semibold whitespace-nowrap"
                >
                  {t('stay.saveAlertCta')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Room Comparison Table (up to 4 rooms) */}
      {comparedRooms.length > 0 && (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#10233F]">{t('stay.compareTableTitle')} ({comparedRooms.length}/4)</h2>
            <button type="button" onClick={clearRoomCompare} className="text-xs font-semibold text-[#DC2626] hover:underline">
              {t('stay.clearCompare')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                  <th className="py-2 pr-4">{t('stay.roomTypeLabel')}</th>
                  {comparedRooms.map(({ property: p, room: r }) => (
                    <th key={`${p.id}-${r.id}`} className="py-2 px-3 font-bold text-[#10233F]">
                      <div>{r.name[locale]}</div>
                      <div className="text-[11px] font-normal text-[#64748B]">{p.name[locale]}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
                <tr>
                  <td className="py-2.5 pr-4 text-[#64748B]">{t('stay.areaLabel')}</td>
                  {comparedRooms.map(({ room: r }) => <td key={r.id} className="py-2.5 px-3">{r.floorAreaSqm} m²</td>)}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[#64748B]">{t('stay.maxGuestsLabel')}</td>
                  {comparedRooms.map(({ room: r }) => <td key={r.id} className="py-2.5 px-3">{r.maxGuests}</td>)}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[#64748B]">{t('stay.nightlyBaseLabel')}</td>
                  {comparedRooms.map(({ room: r }) => <td key={r.id} className="py-2.5 px-3 font-bold text-[#0066FF]">{fmtPrice(r.basePriceVnd)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/* =========================================================================
 * 6. MyStaysPage (/my-bookings)
 * ========================================================================= */
export function MyStaysPage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const flexBookings = useFlexibleStayStore((s) => s.flexBookings);
  const legacyBookings = useNTripStore((s) => s.bookings);
  const [activeTab, setActiveTab] = useState<FlexibleStayStatus | 'ALL'>('ALL');

  const filteredFlex = useMemo(
    () => (activeTab === 'ALL' ? flexBookings : flexBookings.filter((b) => b.status === activeTab)),
    [flexBookings, activeTab]
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#10233F]">{t('stay.myBookingsTitle')}</h1>
          <p className="text-xs text-[#64748B] mt-0.5">{t('stay.myBookingsSubtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link to={lp('/service-bookings')} className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-[#172B4D] hover:border-[#0066FF]">
            {t('mkt.serviceBookingsTitle')}
          </Link>
          <Link to={lp('/stays/hourly')} className="rounded-xl bg-[#0066FF] px-3 py-1.5 text-white">
            {t('stay.modeHourly')}
          </Link>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {BOOKING_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border ${
              activeTab === tab
                ? 'bg-[#10233F] text-white border-[#10233F]'
                : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#10233F]'
            }`}
          >
            {tab === 'ALL' ? t('common.all') : tab}
          </button>
        ))}
      </div>

      {filteredFlex.length === 0 && legacyBookings.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-4">
          <p className="text-sm text-[#64748B]">{t('stay.emptyBookings')}</p>
          <Link to={lp('/stays/hourly')} className="inline-flex rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white">
            {t('stay.hubTitle')}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredFlex.map((b) => (
            <div key={b.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-24 h-20 rounded-xl overflow-hidden shrink-0">
                  <SmartImage src={b.propertyImage} alt={b.propertyName[locale]} className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                    #{b.reference} · {t(MODE_LABEL_KEY[b.bookingMode])} · {b.status}
                  </div>
                  <Link to={lp(`/my-bookings/${b.id}`)} className="text-base font-bold text-[#10233F] hover:text-[#0066FF] line-clamp-1">
                    {b.propertyName[locale]}
                  </Link>
                  <div className="text-xs text-[#64748B] tabular-nums">
                    {b.startLocalIso.replace('T', ' ')} → {b.endLocalIso.replace('T', ' ')} · {t('stay.unitLabel')} {b.roomUnitIds.join(', ')}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 space-y-1.5">
                <div className="text-base font-bold text-[#10233F] tabular-nums">
                  {fmtPrice(b.priceSnapshot.totalPayableVnd + b.estimatedExtrasVnd)}
                </div>
                <Link to={lp(`/my-bookings/${b.id}`)} className="inline-flex rounded-xl bg-[#F6F8FC] hover:bg-[#0066FF] hover:text-white px-3.5 py-1.5 text-xs font-semibold text-[#10233F] transition-colors">
                  {t('stay.manageBookingCta')}
                </Link>
              </div>
            </div>
          ))}

          {activeTab === 'ALL' && legacyBookings.length > 0 && (
            <div className="pt-4 space-y-3">
              <h2 className="text-sm font-bold text-[#10233F]">{t('stay.legacyBookingsHeading')}</h2>
              {legacyBookings.map((lb) => (
                <div key={lb.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="font-semibold text-[#10233F]">{lb.propertyName[locale]}</div>
                    <div className="text-[#64748B] tabular-nums">#{lb.reference} · {lb.checkIn} → {lb.checkOut} · {lb.bookingStatus}</div>
                  </div>
                  <Link to={lp(`/bookings/${lb.id}`)} className="font-semibold text-[#0066FF] hover:underline shrink-0">
                    {t('stay.manageBookingCta')}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
 * 7. MyStayDetailPage (/my-bookings/:bookingId)
 * ========================================================================= */
export function MyStayDetailPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { locale, t, fmtPrice, lp } = useI18n();
  const showToast = useNTripStore((s) => s.showToast);
  const legacyBookings = useNTripStore((s) => s.bookings);

  const booking: FlexibleStayBooking | undefined = useFlexibleStayStore((s) =>
    s.flexBookings.find((b) => b.id === bookingId)
  );
  const extendFlexibleBooking = useFlexibleStayStore((s) => s.extendFlexibleBooking);
  const cancelFlexibleBooking = useFlexibleStayStore((s) => s.cancelFlexibleBooking);
  const cancelSingleAddOn = useFlexibleStayStore((s) => s.cancelSingleAddOn);
  const addAddOnToExistingBooking = useFlexibleStayStore((s) => s.addAddOnToExistingBooking);
  const markBookingCheckedIn = useFlexibleStayStore((s) => s.markBookingCheckedIn);
  const markBookingCompleted = useFlexibleStayStore((s) => s.markBookingCompleted);
  const addSupportRequest = useFlexibleStayStore((s) => s.addSupportRequest);
  const submitVerifiedReview = useFlexibleStayStore((s) => s.submitVerifiedReview);
  const verifiedReviews = useFlexibleStayStore((s) => s.verifiedReviews);

  const [extHours, setExtHours] = useState(1);
  const [extMsg, setExtMsg] = useState<string | null>(null);
  const [lockMsg, setLockMsg] = useState<string | null>(null);
  const [supportNote, setSupportNote] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewScore, setReviewScore] = useState(5);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  if (!booking) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/my-bookings')} className="inline-flex rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white">
          {t('stay.myBookingsTitle')}
        </Link>
      </div>
    );
  }

  const existingReview = verifiedReviews.find((r) => r.bookingId === booking.id);
  const isCompleted = booking.status === 'COMPLETED';
  const canExtend = booking.status === 'CONFIRMED' || booking.status === 'CHECKED_IN';

  const handleExtend = () => {
    const res = extendFlexibleBooking(booking.id, extHours, legacyBookings);
    if (!res.ok) {
      setExtMsg(res.reason === 'next_booking_conflict' ? t('stay.extendConflictError') : (res.reason || 'Error'));
      return;
    }
    setExtMsg(`${t('stay.extendSuccess')} ${res.newEndLocalIso?.replace('T', ' ')} (+${fmtPrice(res.extraPriceVnd ?? 0)})`);
    showToast(t('stay.extendSuccess'));
  };

  const handleRequestLock = async () => {
    const res = await demoSmartLockAdapter.requestTemporaryAccess(
      booking.id,
      booking.startUtcIso,
      booking.endUtcIso
    );
    setLockMsg(res.maskedLabel);
  };

  const handleSubmitReview = () => {
    if (!isCompleted) {
      setReviewMsg(t('stay.reviewOnlyCompleted'));
      return;
    }
    if (reviewComment.trim().length < 5) return;
    const res = submitVerifiedReview({
      bookingId: booking.id,
      propertyId: booking.propertyId,
      bookingMode: booking.bookingMode,
      authorName: booking.travellerName || 'Guest',
      cleanliness: reviewScore,
      location: reviewScore,
      amenities: reviewScore,
      service: reviewScore,
      accuracy: reviewScore,
      value: reviewScore,
      checkInExperience: reviewScore,
      privacy: reviewScore,
      comment: reviewComment.trim(),
    });
    if (res.ok) {
      setReviewComment('');
      setReviewMsg(t('stay.reviewSubmittedOk'));
      showToast(t('stay.reviewSubmittedOk'));
    } else {
      setReviewMsg(t('stay.reviewOnlyCompleted'));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/my-bookings')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('stay.myBookingsTitle')}
      </Link>

      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#0066FF] tabular-nums">
              #{booking.reference} · {booking.status} · {booking.paymentStatus}
            </div>
            <h1 className="text-2xl font-bold text-[#10233F]">{booking.propertyName[locale]}</h1>
            <div className="text-xs text-[#64748B] tabular-nums flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {booking.startLocalIso.replace('T', ' ')} → {booking.endLocalIso.replace('T', ' ')} · {t('stay.unitLabel')} {booking.roomUnitIds.join(', ')}
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-xl font-bold text-[#10233F]">
              {fmtPrice(booking.priceSnapshot.totalPayableVnd + booking.estimatedExtrasVnd)}
            </div>
            <div className="text-[11px] text-[#64748B]">{t('stay.paidLabel')}: {fmtPrice(booking.paidAmountVnd)}</div>
          </div>
        </div>

        {/* Demo QR Voucher (explicitly stamped invalid for real entry) */}
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="h-16 w-16 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0">
            <QrCode className="h-10 w-10 text-[#10233F]" />
          </div>
          <div className="text-xs space-y-1 text-center sm:text-left">
            <div className="font-bold text-[#10233F]">{t('stay.demoVoucherTitle')} · {booking.reference}</div>
            <div className="text-[#B91C1C] font-semibold inline-flex items-center gap-1">
              <ShieldAlert className="h-3.5 w-3.5" />
              {t('stay.demoQrInvalidNotice')}
            </div>
          </div>
        </div>

        {/* Lifecycle actions (Demo Digital Check-in / Out / Smart Lock) */}
        <div className="flex flex-wrap gap-2 pt-2">
          {booking.status === 'CONFIRMED' && (
            <button type="button" onClick={() => markBookingCheckedIn(booking.id)} className="rounded-xl bg-[#00B8A9] px-4 py-2 text-xs font-semibold text-white">
              {t('stay.digitalCheckInCta')}
            </button>
          )}
          {booking.status === 'CHECKED_IN' && (
            <button type="button" onClick={() => markBookingCompleted(booking.id)} className="rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white">
              {t('stay.digitalCheckOutCta')}
            </button>
          )}
          <button
            type="button"
            onClick={handleRequestLock}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-4 py-2 text-xs font-semibold text-[#172B4D]"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#0066FF]" />
            {t('stay.smartLockDemoCta')}
          </button>
          {booking.status !== 'CANCELLED' && booking.status !== 'COMPLETED' && (
            <button
              type="button"
              onClick={() => {
                cancelFlexibleBooking(booking.id);
                showToast(t('stay.cancelledToast'));
              }}
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-semibold text-[#B91C1C]"
            >
              {t('stay.cancelBookingCta')}
            </button>
          )}
        </div>
        {lockMsg && <p className="text-xs text-[#475569] bg-[#F1F5F9] rounded-lg px-3 py-2">{lockMsg}</p>}
      </div>

      {/* Extend Stay Card */}
      {canExtend && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F]">{t('stay.extendStayTitle')}</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select value={extHours} onChange={(e) => setExtHours(Number(e.target.value))} className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3 tabular-nums">
              {[1, 2, 3, 4, 6].map((h) => (
                <option key={h} value={h}>+{h}h</option>
              ))}
            </select>
            <button type="button" onClick={handleExtend} className="h-9 px-4 rounded-xl bg-[#0066FF] text-white font-semibold">
              {t('stay.extendStayCta')}
            </button>
          </div>
          {extMsg && <p className="text-xs text-[#172B4D]">{extMsg}</p>}
        </div>
      )}

      {/* Stay Add-ons (independent single cancel + post-booking add) */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#10233F]">{t('stay.addOnsLabel')}</h2>
          {canExtend && (
            <button
              type="button"
              onClick={() => {
                addAddOnToExistingBooking(booking.id, STAY_ADDONS[0], 1);
                showToast(t('stay.addOnAddedToast'));
              }}
              className="text-xs font-semibold text-[#0066FF] hover:underline"
            >
              + {STAY_ADDONS[0].title[locale]}
            </button>
          )}
        </div>
        {booking.addOns.length === 0 ? (
          <p className="text-xs text-[#64748B]">{t('stay.noAddOnsYet')}</p>
        ) : (
          <div className="space-y-2">
            {booking.addOns.map((line) => (
              <div key={line.id} className="rounded-xl border border-[#E2E8F0] p-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-[#172B4D]">{line.title[locale]} ×{line.quantity}</div>
                  <div className="text-[11px] text-[#64748B]">
                    {line.supplierName} · {line.bookingStatus} · {line.confirmationMode === 'SUPPLIER_CONFIRMATION' ? t('stay.pendingSupplierNote') : t('stay.instantConfirmNote')}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="font-bold text-[#10233F]">{fmtPrice(line.totalVnd)}</span>
                  {line.bookingStatus !== 'CANCELLED' && line.bookingStatus !== 'REFUNDED' && (
                    <button
                      type="button"
                      onClick={() => cancelSingleAddOn(booking.id, line.id)}
                      className="inline-flex items-center gap-1 text-[#DC2626] font-semibold hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('stay.cancelSingleAddOn')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Housekeeping / Support Requests */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
        <h2 className="text-base font-bold text-[#10233F]">{t('stay.supportTitle')}</h2>
        <div className="flex gap-2">
          <input
            type="text"
            value={supportNote}
            onChange={(e) => setSupportNote(e.target.value)}
            placeholder={t('stay.supportPlaceholder')}
            className="flex-1 h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              if (!supportNote.trim()) return;
              addSupportRequest(booking.id, 'housekeeping', supportNote);
              setSupportNote('');
              showToast(t('stay.supportSentToast'));
            }}
            className="h-9 px-4 rounded-xl bg-[#10233F] text-white text-xs font-semibold"
          >
            {t('stay.sendSupportCta')}
          </button>
        </div>
        {booking.digitalCheckIn.supportRequests.map((req) => (
          <div key={req.id} className="text-xs text-[#64748B] border-t border-[#F1F5F9] pt-2">
            <strong className="text-[#172B4D] uppercase">{req.kind}</strong>: {req.note}
          </div>
        ))}
      </div>

      {/* Verified Stay Review (STRICTLY gated to status === 'COMPLETED') */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
        <h2 className="text-base font-bold text-[#10233F]">{t('stay.verifiedReviewTitle')}</h2>
        {existingReview ? (
          <div className="rounded-xl bg-[#F0FDF4] border border-[#16A34A]/30 p-4 text-xs space-y-1">
            <div className="font-bold text-[#15803D] inline-flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4" />
              {t('stay.verifiedStayBadge')} · {existingReview.overall}/5
            </div>
            <p className="text-[#172B4D]">{existingReview.comment}</p>
          </div>
        ) : isCompleted ? (
          <div className="space-y-3 text-xs">
            <select value={reviewScore} onChange={(e) => setReviewScore(Number(e.target.value))} className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3">
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} / 5 ★</option>
              ))}
            </select>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              rows={3}
              placeholder={t('stay.reviewPlaceholder')}
              className="w-full rounded-xl border border-[#E2E8F0] p-3"
            />
            <button type="button" onClick={handleSubmitReview} className="rounded-xl bg-[#0066FF] px-4 py-2 font-semibold text-white">
              {t('stay.submitReviewCta')}
            </button>
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">{t('stay.reviewOnlyCompleted')}</p>
        )}
        {reviewMsg && <p className="text-xs text-[#15803D]">{reviewMsg}</p>}
      </div>
    </div>
  );
}
