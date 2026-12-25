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
  parseStayNaturalQueryV15,
  straightLineDistanceKm,
  utcMsToLocalParts,
  type StayQueryChip,
} from '@/services/flexibleStayEngine';
import { computeInstantAvailabilityStatus } from '@/services/stayPolicyService';
import { demoSmartLockAdapter, getBookingFinancials, useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { useI18n } from '@/hooks/useI18n';
import { SmartImage } from '@/components/common/SmartImage';
import { DemoMapProvider } from '@/components/maps/MapProvider';
import { RoomTimeline24h } from '@/components/stay/RoomTimeline24h';
import type { SearchResultItem } from '@/repositories/demoRepository';
import type { CancellationQuote, FlexibleStayBooking, FlexibleStayStatus, Property, RefundStatus, StayBookingMode } from '@/types';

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

  const todayIso = useMemo(() => utcMsToLocalParts(Date.now()).date, []);
  const [mode, setMode] = useState<StayBookingMode>(initialMode ?? staySearch.mode ?? 'hourly');
  const [destSlug, setDestSlug] = useState(routeDestSlug || searchParams.get('dest') || staySearch.destination || '');
  const [date, setDate] = useState(() =>
    staySearch.date && staySearch.date >= todayIso ? staySearch.date : todayIso
  );
  const [startTime, setStartTime] = useState(staySearch.startTime || '14:00');
  const [durationHours, setDurationHours] = useState(Number(searchParams.get('dur')) || staySearch.durationHours || 3);
  const [instantOnly, setInstantOnly] = useState(searchParams.get('instant') === '1' || staySearch.instantReadyOnly);
  const [maxBudget, setMaxBudget] = useState<number>(staySearch.maxPriceVnd || 0);
  const [aiQuery, setAiQuery] = useState('');
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiChips, setAiChips] = useState<StayQueryChip[]>([]);
  const [clarifications, setClarifications] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'recommended' | 'lowestTotal' | 'bestValue' | 'earliestAvailable' | 'highestRated'>('recommended');
  const [freeCancelOnly, setFreeCancelOnly] = useState(false);
  const [ready30Only, setReady30Only] = useState(false);
  const [amenityFilter, setAmenityFilter] = useState<string[]>([]);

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

  const handleAiSearch = (override?: string) => {
    const queryStr = (override ?? aiQuery).trim();
    if (!queryStr) return;
    if (override) setAiQuery(override);
    const parsed = parseStayNaturalQueryV15(queryStr);
    setMode(parsed.mode);
    if (parsed.destinationSlug) setDestSlug(parsed.destinationSlug);
    if (parsed.date) setDate(parsed.date);
    if (parsed.startTime) setStartTime(parsed.startTime);
    if (parsed.durationHours) setDurationHours(parsed.durationHours);
    if (parsed.maxBudgetVnd) setMaxBudget(parsed.maxBudgetVnd);
    if (parsed.instantReady || parsed.smartMode === 'instant') setInstantOnly(true);
    if (parsed.amenities.length > 0) setAmenityFilter(parsed.amenities);
    setAiNote(parsed.explanation);
    setAiChips(parsed.chips);
    setClarifications(parsed.needsClarification ? parsed.clarificationOptions : []);
    updateStaySearch({
      mode: parsed.mode,
      destination: parsed.destinationSlug ?? destSlug,
      date: parsed.date ?? date,
      startTime: parsed.startTime ?? startTime,
      durationHours: parsed.durationHours ?? durationHours,
      adults: parsed.adults,
      children: parsed.children,
      maxPriceVnd: parsed.maxBudgetVnd ?? maxBudget,
      instantReadyOnly: Boolean(parsed.instantReady || parsed.smartMode === 'instant'),
    });
  };

  const results = useMemo(() => {
    const baseList = PROPERTIES.filter((p) => {
      if (destSlug && p.destinationSlug !== destSlug) return false;
      if (freeCancelOnly && !p.freeCancellation) return false;
      if (amenityFilter.length > 0) {
        const lowerAm = p.amenities.map((a) => a.toLowerCase());
        if (amenityFilter.includes('pool') && !lowerAm.some((a) => a.includes('pool'))) return false;
        if (amenityFilter.includes('kitchen') && !lowerAm.some((a) => a.includes('kitchen'))) return false;
        if (amenityFilter.includes('pet_friendly') && !lowerAm.some((a) => a.includes('pet'))) return false;
        if (amenityFilter.includes('bathtub') && !lowerAm.some((a) => a.includes('bath') || a.includes('tub') || a.includes('jacuzzi'))) return false;
      }
      if (theme === 'staycation') {
        const isStaycation = p.isWeekendPick || p.category === 'apartment' || p.category === 'hotel' || p.category === 'homestay';
        if (!isStaycation) return false;
      }
      const supported = getSupportedStayModes(p);
      if (!supported.includes(mode)) return false;
      return true;
    });

    const mapped = baseList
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
        const inst = computeInstantAvailabilityStatus({
          propertyId: property.id,
          roomTypeId: primaryRoom.id,
          units: roomUnits,
          allBlocks,
          minDurationHours: mode === 'hourly' ? durationHours : 2,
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
        if (ready30Only && (inst.waitMinutes === null || inst.waitMinutes > 30)) return null;
        if (maxBudget > 0 && quote.totalPayableVnd > maxBudget) return null;
        return { property, primaryRoom, avail, inst, quote };
      })
      .filter(Boolean) as Array<{
      property: Property;
      primaryRoom: Property['roomTypes'][number];
      avail: ReturnType<typeof findContinuouslyAvailableUnits>;
      inst: ReturnType<typeof computeInstantAvailabilityStatus>;
      quote: ReturnType<typeof calculateFlexibleStayQuote>;
    }>;

    return [...mapped].sort((a, b) => {
      if (sortBy === 'lowestTotal') return a.quote.totalPayableVnd - b.quote.totalPayableVnd;
      if (sortBy === 'highestRated') return b.property.rating - a.property.rating;
      if (sortBy === 'earliestAvailable') {
        const aw = a.inst.waitMinutes ?? 9999;
        const bw = b.inst.waitMinutes ?? 9999;
        return aw - bw;
      }
      if (sortBy === 'bestValue') {
        return (b.property.rating * 1000000) / Math.max(1, b.quote.totalPayableVnd) -
          (a.property.rating * 1000000) / Math.max(1, a.quote.totalPayableVnd);
      }
      return (b.avail.available ? 1 : 0) - (a.avail.available ? 1 : 0) || b.property.rating - a.property.rating;
    });
  }, [destSlug, theme, mode, startUtcMs, endUtcMs, roomUnits, allBlocks, staySearch.adults, staySearch.children, instantOnly, ready30Only, freeCancelOnly, amenityFilter, maxBudget, sortBy, durationHours]);

  const handleResetFilters = () => {
    setDestSlug('');
    setDate(todayIso);
    setStartTime('14:00');
    setDurationHours(3);
    setInstantOnly(false);
    setReady30Only(false);
    setFreeCancelOnly(false);
    setAmenityFilter([]);
    setMaxBudget(0);
    setSortBy('recommended');
    setAiChips([]);
    setAiNote(null);
    setClarifications([]);
    updateStaySearch({
      mode,
      destination: '',
      date: todayIso,
      startTime: '14:00',
      durationHours: 3,
      instantReadyOnly: false,
      maxPriceVnd: 0,
    });
  };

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

      {/* AI Stay Natural Query Box (V1.5 editable chips + clarification) */}
      <div className="rounded-2xl border border-[#00B8A9]/30 bg-[#F0FDFA] p-4 space-y-2.5">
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
            onClick={() => handleAiSearch()}
            className="h-10 px-5 rounded-xl bg-[#00B8A9] hover:bg-[#009B8E] text-white text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
          >
            <Search className="h-3.5 w-3.5" />
            {t('stay.aiSearchBtn')}
          </button>
        </div>
        {aiChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {aiChips.map((chip, idx) => (
              <button
                key={`${chip.key}-${idx}`}
                type="button"
                onClick={() => {
                  setAiChips((prev) => prev.filter((_, i) => i !== idx));
                  if (chip.key === 'budget') setMaxBudget(0);
                  if (chip.key === 'destination' || chip.key === 'district') setDestSlug('');
                  if (chip.key === 'instant') setInstantOnly(false);
                  if (chip.key === 'amenity') setAmenityFilter((prev) => prev.filter((a) => a !== chip.value));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#00B8A9]/40 bg-white px-2.5 py-1 text-[11px] font-medium text-[#115E59]"
                title={t('v15.removeFilterChip')}
              >
                <span className="text-[#64748B]">{chip.label}:</span>
                <strong>{chip.value}</strong>
                <span className="text-[#94A3B8]">×</span>
              </button>
            ))}
          </div>
        )}
        {clarifications.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#0F766E]">
            <span>{t('v15.clarifyPrompt')}</span>
            {clarifications.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleAiSearch(`${aiQuery} ${opt}`)}
                className="rounded-lg bg-white border border-[#00B8A9]/50 px-2.5 py-1 font-semibold hover:bg-[#CCFBF1]"
              >
                {opt}
              </button>
            ))}
          </div>
        )}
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
          <input data-testid="stay-date-input" type="date" min={todayIso} value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 tabular-nums" />
        </label>

        {mode === 'hourly' ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[#64748B] font-medium">{t('stay.startTimeLabel')}</span>
              <input data-testid="stay-start-time-input" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="text-[#64748B] font-medium">{t('stay.durationLabel')}</span>
              <select data-testid="stay-duration-select" value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))} className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-2 tabular-nums">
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

        <div className="space-y-1">
          <span className="text-[#64748B] font-medium">{t('v15.sortLabel')}</span>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-2.5">
            <option value="recommended">{t('v15.sortRecommended')}</option>
            <option value="lowestTotal">{t('v15.sortLowestTotal')}</option>
            <option value="bestValue">{t('v15.sortBestValue')}</option>
            <option value="earliestAvailable">{t('v15.sortEarliest')}</option>
            <option value="highestRated">{t('v15.sortHighestRated')}</option>
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-[#F1F5F9]">
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#172B4D] font-medium">
            <input type="checkbox" checked={instantOnly} onChange={(e) => setInstantOnly(e.target.checked)} className="h-4 w-4 accent-[#0066FF]" />
            <span>{t('stay.instantReadyFilter')}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#172B4D] font-medium">
            <input type="checkbox" checked={ready30Only} onChange={(e) => setReady30Only(e.target.checked)} className="h-4 w-4 accent-[#0066FF]" />
            <span>{t('v15.filterReady30')}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#172B4D] font-medium">
            <input type="checkbox" checked={freeCancelOnly} onChange={(e) => setFreeCancelOnly(e.target.checked)} className="h-4 w-4 accent-[#0066FF]" />
            <span>{t('v15.filterFreeCancel')}</span>
          </label>
          {(['bathtub', 'pool', 'kitchen', 'pet_friendly'] as const).map((am) => (
            <label key={am} className="inline-flex items-center gap-1.5 cursor-pointer text-[#475569]">
              <input
                type="checkbox"
                checked={amenityFilter.includes(am)}
                onChange={(e) =>
                  setAmenityFilter((prev) => (e.target.checked ? [...prev, am] : prev.filter((x) => x !== am)))
                }
                className="h-4 w-4 accent-[#00B8A9]"
              />
              <span>{t(`v15.am_${am}`)}</span>
            </label>
          ))}
          <span className="ml-auto text-xs text-[#64748B] tabular-nums">
            {results.length} {t('stay.resultsFoundLabel')}
          </span>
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
        <div data-testid="stay-empty-state" className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-[#10233F]">{t('stay.noMatchesTitle')}</p>
          <p className="text-xs text-[#64748B]">{t('stay.noMatchesDesc')}</p>
          <button
            data-testid="stay-reset-filters-btn"
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center justify-center rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2 text-xs font-semibold text-white transition-colors"
          >
            {t('stay.resetFilters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {results.map(({ property, primaryRoom, avail, inst, quote }) => {
            const dest = getDestinationBySlug(property.destinationSlug);
            const detailHref = lp(
              `/stays/${property.slug}?mode=${mode}&date=${encodeURIComponent(date)}&startTime=${encodeURIComponent(startTime)}&dur=${durationHours}`
            );
            return (
              <Link
                key={property.id}
                data-testid="property-card-link"
                to={detailHref}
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
                    <p className={`text-[11px] font-semibold mt-1.5 tabular-nums ${inst.code === 'AVAILABLE_NOW' ? 'text-[#15803D]' : inst.available ? 'text-[#B45309]' : 'text-[#DC2626]'}`}>
                      {t(`v15.inst_${inst.code}`)} · {avail.available ? `${avail.freeUnits.length} ${t('stay.unitsFreeLabel')}` : t('stay.noUnitAvailable')}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#F1F5F9] flex items-end justify-between gap-2">
                    <div className="tabular-nums">
                      <div className="text-base font-bold text-[#10233F]">{fmtPrice(quote.totalPayableVnd)}</div>
                      <div className="text-[10px] text-[#64748B]">
                        {t(MODE_LABEL_KEY[mode])} · {utcMsToLocalParts(startUtcMs).time}–{utcMsToLocalParts(endUtcMs).time}
                        {quote.crossesMidnight ? ` (${t('stay.nextDayShort')})` : ''} · {t('v15.totalEstBasis')}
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
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'ok' | 'denied' | 'unavailable' | 'timeout'>(userCoords ? 'ok' : 'idle');

  const requestLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('unavailable');
      return;
    }
    setGeoStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoStatus('ok');
      },
      (err) => {
        if (err.code === 1) setGeoStatus('denied');
        else if (err.code === 3) setGeoStatus('timeout');
        else setGeoStatus('unavailable');
      },
      { timeout: 8000, maximumAge: 60000 }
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
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6" data-geo-state={geoStatus}>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('stay.nearMeTitle')}</h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">{t('stay.nearMeDisclaimer')}</p>
        </div>
        <button
          type="button"
          onClick={requestLocation}
          disabled={geoStatus === 'locating'}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
        >
          <LocateFixed className="h-4 w-4" />
          {t('stay.useDeviceLocation')}
        </button>
      </div>

      {(geoStatus === 'denied' || geoStatus === 'timeout' || geoStatus === 'unavailable') && (
        <div
          data-testid="near-me-geo-notice"
          className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex items-start gap-2"
        >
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

      {nearby.length === 0 ? (
        <div
          data-testid="near-me-empty-state"
          className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-3"
        >
          <p className="text-sm font-semibold text-[#10233F]">{t('stay.noMatchesTitle')}</p>
          <p className="text-xs text-[#64748B]">{t('stay.noMatchesDesc')}</p>
          <button
            type="button"
            onClick={() => setRadiusKm(50)}
            className="inline-flex items-center justify-center rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2 text-xs font-semibold text-white"
          >
            {t('stay.resetFilters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {nearby.map(({ property, distanceKm }) => (
            <Link
              key={property.id}
              data-testid="property-card-link"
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
      )}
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
          <Link key={p.id} data-testid="property-card-link" to={lp(`/stays/${p.slug}`)} className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-shadow">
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
  const navigate = useNavigate();
  const showToast = useNTripStore((s) => s.showToast);
  const legacyBookings = useNTripStore((s) => s.bookings);

  const booking: FlexibleStayBooking | undefined = useFlexibleStayStore((s) =>
    s.flexBookings.find((b) => b.id === bookingId)
  );
  const extendFlexibleBookingV15 = useFlexibleStayStore((s) => s.extendFlexibleBookingV15);
  const recordBalancePayment = useFlexibleStayStore((s) => s.recordBalancePayment);
  const applyEarlyCheckInOrLateCheckout = useFlexibleStayStore((s) => s.applyEarlyCheckInOrLateCheckout);
  const previewCancellationQuote = useFlexibleStayStore((s) => s.previewCancellationQuote);
  const requestBookingCancellation = useFlexibleStayStore((s) => s.requestBookingCancellation);
  const advanceRefundStatus = useFlexibleStayStore((s) => s.advanceRefundStatus);
  const cancelSingleAddOn = useFlexibleStayStore((s) => s.cancelSingleAddOn);
  const addAddOnToExistingBooking = useFlexibleStayStore((s) => s.addAddOnToExistingBooking);
  const markBookingCheckedIn = useFlexibleStayStore((s) => s.markBookingCheckedIn);
  const markBookingCompleted = useFlexibleStayStore((s) => s.markBookingCompleted);
  const addSupportRequest = useFlexibleStayStore((s) => s.addSupportRequest);
  const submitVerifiedReview = useFlexibleStayStore((s) => s.submitVerifiedReview);
  const verifiedReviews = useFlexibleStayStore((s) => s.verifiedReviews);

  const [extMinutes, setExtMinutes] = useState(60);
  const [extMsg, setExtMsg] = useState<string | null>(null);
  const [altRoomIds, setAltRoomIds] = useState<string[]>([]);
  const [lockMsg, setLockMsg] = useState<string | null>(null);
  const [supportNote, setSupportNote] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewScore, setReviewScore] = useState(5);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);
  const [cancelQuote, setCancelQuote] = useState<CancellationQuote | null>(null);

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

  const fin = getBookingFinancials(booking);
  const existingReview = verifiedReviews.find((r) => r.bookingId === booking.id);
  const isCompleted = booking.status === 'COMPLETED';
  const canExtend = booking.status === 'CONFIRMED' || booking.status === 'CHECKED_IN';
  const canCancel = booking.status !== 'CANCELLED' && booking.status !== 'COMPLETED' && booking.status !== 'REFUNDING';
  const prop = PROPERTIES.find((p) => p.id === booking.propertyId);

  const handleExtend = () => {
    const res = extendFlexibleBookingV15(booking.id, extMinutes, undefined, legacyBookings);
    if (!res.ok) {
      setAltRoomIds(res.alternativeRoomTypeIds ?? []);
      setExtMsg(res.reason === 'next_booking_conflict' ? t('stay.extendConflictError') : (res.reason || 'Error'));
      return;
    }
    setAltRoomIds([]);
    setExtMsg(`${t('stay.extendSuccess')} ${res.newEndLocalIso?.replace('T', ' ')} (+${fmtPrice(res.extraPriceVnd ?? 0)})`);
    showToast(t('stay.extendSuccess'));
  };

  const handlePayRemaining = () => {
    if (fin.outstandingBalanceVnd <= 0) return;
    const res = recordBalancePayment(
      booking.id,
      fin.outstandingBalanceVnd,
      'DEMO_VIETQR',
      `pay-bal-${booking.id}-${Date.now()}`
    );
    if (res.ok) showToast(t('v15.balancePaidToast'));
  };

  const handleEarlyLate = (kind: 'early_checkin' | 'late_checkout') => {
    const res = applyEarlyCheckInOrLateCheckout(
      booking.id,
      kind,
      1,
      `el-${kind}-${booking.id}-${Date.now()}`,
      legacyBookings
    );
    if (res.ok) {
      showToast(`${t('v15.earlyLateAppliedToast')} (+${fmtPrice(res.feeVnd ?? 0)})`);
    } else {
      showToast(t('stay.extendConflictError'));
    }
  };

  const handleDownloadTxt = () => {
    const text = [
      `NTrip Demo Booking Confirmation`,
      `Ref: ${booking.reference}`,
      `Property: ${booking.propertyName[locale]}`,
      `Check-in: ${booking.startLocalIso.replace('T', ' ')}`,
      `Check-out: ${booking.endLocalIso.replace('T', ' ')}`,
      `Status: ${booking.lifecycleStatus ?? booking.status} / ${booking.paymentLifecycleStatus ?? booking.paymentStatus}`,
      `Booking Total: ${fin.bookingTotalVnd} VND`,
      `Net Paid: ${fin.netPaidVnd} VND`,
      `Outstanding: ${fin.outstandingBalanceVnd} VND`,
      `Refund Pending: ${fin.refundsPendingVnd} VND`,
      `Note: DEMO TRANSACTION — Not valid for real hotel check-in.`,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NTrip-${booking.reference}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadIcs = () => {
    const fmtIcs = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//NTrip//SmartStay V1.5//EN',
      'BEGIN:VEVENT',
      `UID:${booking.id}@ntrip.demo`,
      `DTSTART:${fmtIcs(booking.startUtcIso)}`,
      `DTEND:${fmtIcs(booking.endUtcIso)}`,
      `SUMMARY:NTrip Demo Stay - ${booking.propertyName.en}`,
      `DESCRIPTION:Ref ${booking.reference} (Demo only)`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NTrip-${booking.reference}.ics`;
    a.click();
    URL.revokeObjectURL(url);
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

  const nextRefundStep = (st: RefundStatus): RefundStatus | null => {
    if (st === 'REQUESTED') return 'APPROVED';
    if (st === 'APPROVED') return 'PROCESSING';
    if (st === 'PROCESSING') return 'COMPLETED';
    return null;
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
              #{booking.reference} · {booking.lifecycleStatus ?? booking.status} · {booking.paymentLifecycleStatus ?? booking.paymentStatus}
            </div>
            <h1 className="text-2xl font-bold text-[#10233F]">{booking.propertyName[locale]}</h1>
            <div className="text-xs text-[#64748B] tabular-nums flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {booking.startLocalIso.replace('T', ' ')} → {booking.endLocalIso.replace('T', ' ')} · {t('stay.unitLabel')} {booking.roomUnitIds.join(', ')}
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-xl font-bold text-[#10233F]">{fmtPrice(fin.bookingTotalVnd)}</div>
            <div className="text-[11px] text-[#64748B]">
              {t('stay.paidLabel')}: {fmtPrice(fin.netPaidVnd)} · {t('v15.finOutstanding')}: {fmtPrice(fin.outstandingBalanceVnd)}
            </div>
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

        {/* Lifecycle & Export Actions */}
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
          {fin.outstandingBalanceVnd > 0 && booking.lifecycleStatus !== 'CANCELLED' && (
            <button type="button" onClick={handlePayRemaining} className="rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white">
              {t('v15.payRemainingCta')} ({fmtPrice(fin.outstandingBalanceVnd)})
            </button>
          )}
          <button type="button" onClick={handleRequestLock} className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3.5 py-2 text-xs font-semibold text-[#172B4D]">
            <KeyRound className="h-3.5 w-3.5 text-[#0066FF]" />
            {t('stay.smartLockDemoCta')}
          </button>
          <button type="button" onClick={handleDownloadTxt} className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D]">
            {t('v15.downloadTxtCta')}
          </button>
          <button type="button" onClick={handleDownloadIcs} className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D]">
            {t('v15.addToCalendarCta')}
          </button>
          <button type="button" onClick={() => navigate(lp(`/stays/${booking.propertySlug}`))} className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D]">
            {t('v15.rebookCta')}
          </button>
          {canCancel && (
            <button
              type="button"
              onClick={() => setCancelQuote(previewCancellationQuote(booking.id))}
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-semibold text-[#B91C1C]"
            >
              {t('stay.cancelBookingCta')}
            </button>
          )}
        </div>
        {lockMsg && <p className="text-xs text-[#475569] bg-[#F1F5F9] rounded-lg px-3 py-2">{lockMsg}</p>}
      </div>

      {/* Cancellation Quote Preview Modal */}
      {cancelQuote && (
        <div className="rounded-2xl border-2 border-[#DC2626]/40 bg-[#FEF2F2] p-5 space-y-3 text-xs">
          <div className="font-bold text-sm text-[#991B1B]">{t('v15.cancelPreviewTitle')}</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 tabular-nums text-[#7F1D1D]">
            <div>{t('v15.finNetPaid')}: <strong>{fmtPrice(cancelQuote.amountPaidVnd)}</strong></div>
            <div>{t('v15.cancelFeeLabel')}: <strong>{fmtPrice(cancelQuote.cancellationFeeVnd)}</strong></div>
            <div>{t('v15.estRefundLabel')}: <strong>{fmtPrice(cancelQuote.estimatedRefundVnd)}</strong></div>
            <div>{t('v15.finOutstanding')}: <strong>{fmtPrice(cancelQuote.remainingOutstandingVnd)}</strong></div>
            <div className="col-span-2">{cancelQuote.refundMethod} · {cancelQuote.processingTimeLabel[locale]}</div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                requestBookingCancellation(booking.id);
                setCancelQuote(null);
                showToast(t('stay.cancelledToast'));
              }}
              className="rounded-xl bg-[#DC2626] text-white px-4 py-2 font-semibold"
            >
              {t('v15.confirmCancelCta')}
            </button>
            <button
              type="button"
              onClick={() => setCancelQuote(null)}
              className="rounded-xl border border-[#CBD5E1] bg-white text-[#172B4D] px-4 py-2 font-semibold"
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      )}

      {/* V1.5 Single-Source-of-Truth Financial Ledger Summary */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#10233F]">{t('v15.financialSummaryTitle')}</h2>
          <span className="text-[11px] font-medium text-[#64748B]">{t('v15.demoLedgerNote')}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs tabular-nums">
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[#64748B]">{t('v15.finOriginal')}</div><div className="font-bold text-[#10233F] mt-0.5">{fmtPrice(fin.originalConfirmedChargesVnd)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[#64748B]">{t('v15.finAdditional')}</div><div className="font-bold text-[#10233F] mt-0.5">{fmtPrice(fin.additionalChargesVnd)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[#64748B]">{t('v15.finExtensions')}</div><div className="font-bold text-[#10233F] mt-0.5">{fmtPrice(fin.extensionChargesVnd)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[#64748B]">{t('v15.finDiscounts')}</div><div className="font-bold text-[#15803D] mt-0.5">-{fmtPrice(fin.discountsVnd)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[#64748B]">{t('v15.finReversed')}</div><div className="font-bold text-[#B45309] mt-0.5">-{fmtPrice(fin.reversedChargesVnd)}</div></div>
          <div className="rounded-xl bg-[#EFF6FF] p-3"><div className="text-[#1E40AF]">{t('v15.finTotal')}</div><div className="font-bold text-[#1E3A8A] mt-0.5">{fmtPrice(fin.bookingTotalVnd)}</div></div>
          <div className="rounded-xl bg-[#F0FDF4] p-3"><div className="text-[#166534]">{t('v15.finNetPaid')}</div><div className="font-bold text-[#15803D] mt-0.5">{fmtPrice(fin.netPaidVnd)}</div></div>
          <div className="rounded-xl bg-[#FEF2F2] p-3"><div className="text-[#991B1B]">{t('v15.finOutstanding')}</div><div className="font-bold text-[#B91C1C] mt-0.5">{fmtPrice(fin.outstandingBalanceVnd)}</div></div>
          <div className="rounded-xl bg-[#FFFBEB] p-3"><div className="text-[#92400E]">{t('v15.finRefundPending')}</div><div className="font-bold text-[#B45309] mt-0.5">{fmtPrice(fin.refundsPendingVnd)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[#64748B]">{t('v15.finRefundCompleted')}</div><div className="font-bold text-[#10233F] mt-0.5">{fmtPrice(fin.refundsCompletedVnd)}</div></div>
          <div className="rounded-xl bg-[#F8FAFC] p-3"><div className="text-[#64748B]">{t('v15.finCustomerCredit')}</div><div className="font-bold text-[#0066FF] mt-0.5">{fmtPrice(fin.customerCreditVnd)}</div></div>
          <div className="rounded-xl bg-[#F1F5F9] p-3"><div className="text-[#475569]">{t('v15.finDepositSeparate')}</div><div className="font-bold text-[#334155] mt-0.5">{fmtPrice(fin.securityDepositHeldVnd)}</div></div>
        </div>
      </div>

      {/* Refund Tracker (truthful REQUESTED -> APPROVED -> PROCESSING -> COMPLETED) */}
      {(booking.refunds?.length ?? 0) > 0 && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F]">{t('v15.refundTrackerTitle')}</h2>
          <div className="space-y-2 text-xs">
            {(booking.refunds ?? []).map((rf) => {
              const nextSt = nextRefundStep(rf.status);
              return (
                <div key={rf.id} className="rounded-xl border border-[#E2E8F0] p-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-[#10233F] tabular-nums">
                      {fmtPrice(rf.approvedAmountVnd)} · <span className="text-[#B45309]">{rf.status}</span>
                    </div>
                    <div className="text-[11px] text-[#64748B]">{rf.reason} · {rf.estimatedProcessingDays}</div>
                  </div>
                  {nextSt && (
                    <button
                      type="button"
                      onClick={() => advanceRefundStatus(rf.id, nextSt)}
                      className="rounded-lg bg-[#10233F] text-white px-3 py-1.5 font-semibold"
                    >
                      {t('v15.advanceRefundCta')}: → {nextSt}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Extend Stay & Early/Late Card */}
      {canExtend && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10233F]">{t('stay.extendStayTitle')}</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select value={extMinutes} onChange={(e) => setExtMinutes(Number(e.target.value))} className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3 tabular-nums">
              {[
                { m: 30, label: '+30m' },
                { m: 60, label: '+1h' },
                { m: 120, label: '+2h' },
                { m: 180, label: '+3h' },
                { m: 360, label: '+6h' },
                { m: 720, label: '+12h' },
                { m: 1440, label: '+1d' },
              ].map((opt) => (
                <option key={opt.m} value={opt.m}>{opt.label}</option>
              ))}
            </select>
            <button type="button" onClick={handleExtend} className="h-9 px-4 rounded-xl bg-[#0066FF] text-white font-semibold">
              {t('stay.extendStayCta')}
            </button>
            <button type="button" onClick={() => handleEarlyLate('early_checkin')} className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#172B4D] font-semibold">
              {t('v15.earlyCheckInLabel')} +1h
            </button>
            <button type="button" onClick={() => handleEarlyLate('late_checkout')} className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#172B4D] font-semibold">
              {t('v15.lateCheckoutLabel')} +1h
            </button>
          </div>
          {extMsg && <p className="text-xs text-[#172B4D]">{extMsg}</p>}
          {altRoomIds.length > 0 && prop && (
            <div className="text-xs text-[#64748B]">
              {t('v15.altRoomsAvailable')}:{' '}
              {altRoomIds.map((rid) => prop.roomTypes.find((r) => r.id === rid)?.name[locale] ?? rid).join(', ')}
            </div>
          )}
        </div>
      )}

      {/* Audit History */}
      {(booking.auditHistory?.length ?? 0) > 0 && (
        <details className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
          <summary className="cursor-pointer text-base font-bold text-[#10233F]">
            {t('v15.auditHistoryTitle')} ({booking.auditHistory?.length})
          </summary>
          <div className="mt-3 space-y-2 text-xs">
            {(booking.auditHistory ?? []).map((ev) => (
              <div key={ev.id} className="border-t border-[#F1F5F9] pt-2 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#10233F] uppercase mr-1.5">[{ev.category}]</span>
                  <span>{ev.note}</span>
                </div>
                <span className="text-[11px] text-[#64748B] tabular-nums">{ev.timestamp.slice(0, 16).replace('T', ' ')} · {ev.actor}</span>
              </div>
            ))}
          </div>
        </details>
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
