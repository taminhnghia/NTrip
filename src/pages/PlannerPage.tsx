import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Plus,
  Printer,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ItineraryActivity, TripItinerary } from '@/types';
import { DESTINATIONS } from '@/data/destinations';
import { computeTripBudget, generateSmartItinerary } from '@/services/tripBudgetEngine';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { getDefaultStayDates } from '@/utils/date';
import { ItineraryMapView } from '@/components/maps/ItineraryMapView';

const CATEGORY_LABEL_KEYS: Record<string, string> = {
  accommodation: 'plannerCat.accommodation',
  transportation: 'plannerCat.transportation',
  meals: 'plannerCat.meals',
  coffee: 'plannerCat.coffee',
  activities: 'plannerCat.activities',
  tickets: 'plannerCat.tickets',
  shopping: 'plannerCat.shopping',
  additional: 'plannerCat.additional',
  contingency: 'plannerCat.contingency',
};

export function PlannerPage() {
  const { locale, t, fmtPrice } = useI18n();
  const itineraries = useNTripStore((s) => s.itineraries);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const deleteItinerary = useNTripStore((s) => s.deleteItinerary);
  const showToast = useNTripStore((s) => s.showToast);

  const [searchParams] = useSearchParams();
  const destParam = searchParams.get('dest') ?? '';
  const initialDest = DESTINATIONS.some((d) => d.slug === destParam) ? destParam : 'da-lat';

  const [selectedId, setSelectedId] = useState<string>(itineraries[0]?.id ?? '');
  const [viewMode, setViewMode] = useState<'list' | 'timeline' | 'budget' | 'map'>('list');
  const [contingencyPct, setContingencyPct] = useState(10);
  const [showSmartBuilder, setShowSmartBuilder] = useState(false);
  const [smartDest, setSmartDest] = useState(initialDest);
  const [smartDays, setSmartDays] = useState(3);
  const [smartPax, setSmartPax] = useState(2);
  const [smartBudget, setSmartBudget] = useState(6000000);
  const [smartPace, setSmartPace] = useState<'relaxed' | 'balanced' | 'active'>('balanced');

  const [newActTitle, setNewActTitle] = useState('');
  const [newActSlot, setNewActSlot] = useState<ItineraryActivity['slot']>('morning');
  const [newActCost, setNewActCost] = useState(250000);
  const [newActTime, setNewActTime] = useState('10:00');

  const activeTrip = itineraries.find((i) => i.id === selectedId) ?? itineraries[0];

  const budget = useMemo(
    () => (activeTrip ? computeTripBudget(activeTrip, [], contingencyPct) : null),
    [activeTrip, contingencyPct]
  );

  const handleCreateTrip = () => {
    const dates = getDefaultStayDates();
    const trip: TripItinerary = {
      id: `trip-${Date.now()}`,
      title: `${t('planner.newTrip')} ${itineraries.length + 1}`,
      destinationSlug: 'da-lat',
      startDate: dates.checkIn,
      endDate: dates.checkOut,
      travellers: 2,
      budgetVnd: 5000000,
      days: [
        { dayNumber: 1, date: dates.checkIn, activities: [] },
        { dayNumber: 2, date: dates.checkOut, activities: [] },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isSharedDemo: false,
    };
    upsertItinerary(trip);
    setSelectedId(trip.id);
  };

  const handleSmartGenerate = () => {
    const dates = getDefaultStayDates();
    const built = generateSmartItinerary({
      destinationSlug: smartDest,
      startDate: dates.checkIn,
      daysCount: smartDays,
      travellers: smartPax,
      budgetVnd: smartBudget,
      pace: smartPace,
      locale,
    });
    upsertItinerary(built);
    setSelectedId(built.id);
    setShowSmartBuilder(false);
    showToast(t('plannerUi.smartGeneratedToast'));
  };

  const handleDuplicate = (trip: TripItinerary) => {
    const copy: TripItinerary = {
      ...trip,
      id: `trip-${Date.now()}`,
      title: `${trip.title} ${t('plannerUi.copySuffix')}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    upsertItinerary(copy);
    setSelectedId(copy.id);
  };

  const handleDuplicateDay = (dayNumber: number) => {
    if (!activeTrip) return;
    const srcDay = activeTrip.days.find((d) => d.dayNumber === dayNumber);
    if (!srcDay) return;
    const newNum = activeTrip.days.length + 1;
    upsertItinerary({
      ...activeTrip,
      days: [
        ...activeTrip.days,
        {
          dayNumber: newNum,
          date: srcDay.date,
          activities: srcDay.activities.map((a) => ({ ...a, id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` })),
        },
      ],
    });
    showToast(t('plannerUi.dayDuplicatedToast', { src: dayNumber, dst: newNum }));
  };

  const handleExportSummary = () => {
    if (!activeTrip) return;
    const payload = JSON.stringify(
      {
        title: activeTrip.title,
        destination: activeTrip.destinationSlug,
        dates: `${activeTrip.startDate} → ${activeTrip.endDate}`,
        travellers: activeTrip.travellers,
        budgetVnd: activeTrip.budgetVnd,
        estimatedTotalVnd: budget?.estimatedTotalVnd ?? 0,
        days: activeTrip.days,
      },
      null,
      2
    );
    navigator.clipboard?.writeText(payload).catch(() => {});
    showToast(t('plannerUi.exportCopiedToast'));
  };

  const addActivity = (dayNumber: number) => {
    if (!activeTrip || !newActTitle.trim()) return;
    const act: ItineraryActivity = {
      id: `act-${Date.now()}`,
      time: newActTime,
      slot: newActSlot,
      type: 'attraction',
      title: newActTitle.trim(),
      note: '',
      estimatedCostVnd: Math.max(0, Number(newActCost) || 0),
    };
    upsertItinerary({
      ...activeTrip,
      days: activeTrip.days.map((d) =>
        d.dayNumber === dayNumber ? { ...d, activities: [...d.activities, act] } : d
      ),
    });
    setNewActTitle('');
  };

  const removeActivity = (dayNumber: number, actId: string) => {
    if (!activeTrip) return;
    upsertItinerary({
      ...activeTrip,
      days: activeTrip.days.map((d) =>
        d.dayNumber === dayNumber
          ? { ...d, activities: d.activities.filter((a) => a.id !== actId) }
          : d
      ),
    });
  };

  const moveActivity = (dayNumber: number, index: number, direction: -1 | 1) => {
    if (!activeTrip) return;
    upsertItinerary({
      ...activeTrip,
      days: activeTrip.days.map((d) => {
        if (d.dayNumber !== dayNumber) return d;
        const next = [...d.activities];
        const target = index + direction;
        if (target < 0 || target >= next.length) return d;
        [next[index], next[target]] = [next[target], next[index]];
        return { ...d, activities: next };
      }),
    });
  };

  const moveActivityToDay = (fromDay: number, act: ItineraryActivity, toDay: number) => {
    if (!activeTrip || fromDay === toDay) return;
    upsertItinerary({
      ...activeTrip,
      days: activeTrip.days.map((d) => {
        if (d.dayNumber === fromDay) return { ...d, activities: d.activities.filter((a) => a.id !== act.id) };
        if (d.dayNumber === toDay) return { ...d, activities: [...d.activities, act] };
        return d;
      }),
    });
    showToast(t('plannerUi.movedToDayToast', { title: act.title, day: toDay }));
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('planner.title')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{t('planner.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowSmartBuilder((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#10233F] hover:bg-[#172B4D] text-white px-4 text-sm font-semibold whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-[#00E0CE]" />
            {t('plannerUi.smartBuildBtn')}
          </button>
          <button
            type="button"
            onClick={handleCreateTrip}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-4 text-sm font-semibold whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {t('planner.newTrip')}
          </button>
        </div>
      </div>

      {/* Smart Builder Drawer */}
      {showSmartBuilder && (
        <div className="rounded-2xl border border-[#0066FF]/30 bg-[#F0F7FF] p-5 space-y-4 no-print">
          <h2 className="text-sm font-bold text-[#10233F]">{t('plannerUi.smartBuilderTitle')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <select value={smartDest} onChange={(e) => setSmartDest(e.target.value)} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3">
              {DESTINATIONS.slice(0, 12).map((d) => (
                <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
              ))}
            </select>
            <select value={smartDays} onChange={(e) => setSmartDays(Number(e.target.value))} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3">
              {[1, 2, 3, 4, 5, 7].map((n) => (
                <option key={n} value={n}>{n} {t('plannerUi.daysUnit')}</option>
              ))}
            </select>
            <input type="number" min={1} max={20} value={smartPax} onChange={(e) => setSmartPax(Math.max(1, Number(e.target.value) || 1))} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 tabular-nums" placeholder={t('plannerUi.paxPlaceholder')} />
            <input type="number" step={500000} value={smartBudget} onChange={(e) => setSmartBudget(Math.max(500000, Number(e.target.value) || 500000))} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 tabular-nums" placeholder={t('plannerUi.budgetPlaceholder')} />
            <select value={smartPace} onChange={(e) => setSmartPace(e.target.value as 'relaxed' | 'balanced' | 'active')} className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3">
              <option value="relaxed">{t('plannerUi.paceRelaxed')}</option>
              <option value="balanced">{t('plannerUi.paceBalanced')}</option>
              <option value="active">{t('plannerUi.paceActive')}</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowSmartBuilder(false)} className="min-h-[38px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold">
              {t('plannerUi.cancelBtn')}
            </button>
            <button type="button" onClick={handleSmartGenerate} className="min-h-[38px] rounded-xl bg-[#0066FF] px-5 text-xs font-semibold text-white">
              {t('plannerUi.generateNowBtn')}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 space-y-2.5 no-print">
          {itineraries.map((trip) => (
            <button
              key={trip.id}
              type="button"
              onClick={() => setSelectedId(trip.id)}
              className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                activeTrip?.id === trip.id
                  ? 'border-[#0066FF] bg-white shadow-sm'
                  : 'border-[#E2E8F0] bg-white/70 hover:bg-white'
              }`}
            >
              <div className="font-bold text-sm text-[#10233F] line-clamp-1">{trip.title}</div>
              <div className="text-xs text-[#64748B] mt-1 tabular-nums">
                {t('plannerUi.metaSummary', { date: trip.startDate, pax: trip.travellers, days: trip.days.length })}
              </div>
            </button>
          ))}
        </aside>

        {activeTrip && budget && (
          <div className="lg:col-span-9 space-y-5">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('planner.tripTitle')}</label>
                  <input
                    type="text"
                    value={activeTrip.title}
                    onChange={(e) => upsertItinerary({ ...activeTrip, title: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('planner.destination')}</label>
                  <select
                    value={activeTrip.destinationSlug}
                    onChange={(e) => upsertItinerary({ ...activeTrip, destinationSlug: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-sm"
                  >
                    {DESTINATIONS.map((d) => (
                      <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('planner.budget')}</label>
                  <input
                    type="number"
                    step={100000}
                    value={activeTrip.budgetVnd}
                    onChange={(e) => upsertItinerary({ ...activeTrip, budgetVnd: Number(e.target.value) })}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#F1F5F9]">
                <div>
                  <div className="text-[11px] text-[#64748B]">{t('plannerUi.estimatedTotal', { pct: contingencyPct })}</div>
                  <div className="text-lg font-bold text-[#10233F] tabular-nums">{fmtPrice(budget.estimatedTotalVnd)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">{t('plannerUi.perPerson')}</div>
                  <div className="text-lg font-bold text-[#0066FF] tabular-nums">{fmtPrice(budget.perPersonEstimateVnd)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">{t('planner.remainingBudget')}</div>
                  <div className={`text-lg font-bold tabular-nums ${budget.remainingBudgetVnd < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
                    {fmtPrice(budget.remainingBudgetVnd)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5 no-print">
                  <button type="button" onClick={() => handleDuplicate(activeTrip)} className="rounded-lg border border-[#E2E8F0] p-2 hover:bg-[#F6F8FC]" title={t('planner.duplicate')}>
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={handleExportSummary} className="rounded-lg border border-[#E2E8F0] p-2 hover:bg-[#F6F8FC]" title={t('plannerUi.exportJsonTitle')}>
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => window.print()} className="rounded-lg border border-[#E2E8F0] p-2 hover:bg-[#F6F8FC]" title={t('planner.print')}>
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => showToast(t('plannerUi.shareCopiedToast'))} className="rounded-lg border border-[#E2E8F0] p-2 hover:bg-[#F6F8FC]" title={t('planner.shareLink')}>
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                  {itineraries.length > 1 && (
                    <button type="button" onClick={() => deleteItinerary(activeTrip.id)} className="rounded-lg border border-[#E2E8F0] p-2 text-[#DC2626] hover:bg-red-50" title={t('planner.delete')}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* View Tabs */}
              <div className="flex flex-wrap gap-2 border-t border-[#F1F5F9] pt-4 no-print">
                {[
                  { id: 'list' as const, label: t('plannerUi.tabList') },
                  { id: 'timeline' as const, label: t('plannerUi.tabTimeline') },
                  { id: 'map' as const, label: t('v732.tabMap') },
                  { id: 'budget' as const, label: t('plannerUi.tabBudget') },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                      viewMode === tab.id ? 'bg-[#0066FF] text-white' : 'bg-[#F1F5F9] text-[#475569]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {viewMode === 'map' ? (
              <ItineraryMapView trip={activeTrip} />
            ) : viewMode === 'budget' ? (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-[#10233F]">{t('plannerUi.budgetAnalysisTitle')}</h2>
                  <label className="text-xs text-[#475569] inline-flex items-center gap-2">
                    {t('plannerUi.contingencyLabel')}
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={contingencyPct}
                      onChange={(e) => setContingencyPct(Number(e.target.value))}
                    />
                    <span className="font-bold tabular-nums">{contingencyPct}%</span>
                  </label>
                </div>

                {budget.savingsTip && (
                  <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] px-4 py-3 text-xs text-[#9A3412]">
                    {budget.savingsTip}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Object.entries(budget.byCategory).map(([cat, amount]) => (
                    <div key={cat} className="rounded-xl border border-[#E2E8F0] p-3.5 flex items-center justify-between text-xs">
                      <span className="text-[#475569]">{CATEGORY_LABEL_KEYS[cat] ? t(CATEGORY_LABEL_KEYS[cat]) : cat}</span>
                      <span className="font-bold text-[#10233F] tabular-nums">{fmtPrice(amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              activeTrip.days.map((day) => (
                <div key={day.dayNumber} className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#10233F]">
                      {t('plannerUi.dayLabel', { num: day.dayNumber })} · <span className="text-[#64748B] font-normal tabular-nums">{day.date}</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleDuplicateDay(day.dayNumber)}
                      className="text-xs font-semibold text-[#0066FF] hover:underline no-print"
                    >
                      {t('plannerUi.duplicateDay')}
                    </button>
                  </div>

                  <div className={viewMode === 'timeline' ? 'border-l-2 border-[#0066FF]/30 pl-4 space-y-3' : 'space-y-2.5'}>
                    {day.activities.map((act, idx) => (
                      <div key={act.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#F6F8FC] px-4 py-3">
                        <div className="min-w-0">
                          <div className="text-xs text-[#64748B] tabular-nums">
                            {act.time} · {t(`planner.${act.slot}`)}
                          </div>
                          <div className="text-sm font-semibold text-[#172B4D]">{act.title}</div>
                          {act.note && <div className="text-[11px] text-[#64748B]">{act.note}</div>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-semibold text-[#10233F] tabular-nums">
                            {fmtPrice(act.estimatedCostVnd)}
                          </span>
                          {activeTrip.days.length > 1 && (
                            <select
                              aria-label={t('plannerUi.moveDayAria')}
                              value={day.dayNumber}
                              onChange={(e) => moveActivityToDay(day.dayNumber, act, Number(e.target.value))}
                              className="h-7 rounded-lg border border-[#CBD5E1] bg-white px-1.5 text-[11px] no-print"
                            >
                              {activeTrip.days.map((optDay) => (
                                <option key={optDay.dayNumber} value={optDay.dayNumber}>D{optDay.dayNumber}</option>
                              ))}
                            </select>
                          )}
                          <button type="button" onClick={() => moveActivity(day.dayNumber, idx, -1)} className="p-1 text-[#64748B] hover:text-[#172B4D] no-print" aria-label={t('plannerUi.moveUpAria')}>
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => moveActivity(day.dayNumber, idx, 1)} className="p-1 text-[#64748B] hover:text-[#172B4D] no-print" aria-label={t('plannerUi.moveDownAria')}>
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => removeActivity(day.dayNumber, act.id)} className="p-1 text-[#DC2626] no-print" aria-label={t('planner.delete')}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-3 border-t border-[#F1F5F9] no-print">
                    <input type="time" value={newActTime} onChange={(e) => setNewActTime(e.target.value)} className="sm:col-span-2 rounded-xl border border-[#E2E8F0] px-2.5 py-2 text-xs tabular-nums" />
                    <select value={newActSlot} onChange={(e) => setNewActSlot(e.target.value as ItineraryActivity['slot'])} className="sm:col-span-2 rounded-xl border border-[#E2E8F0] px-2.5 py-2 text-xs">
                      <option value="morning">{t('planner.morning')}</option>
                      <option value="afternoon">{t('planner.afternoon')}</option>
                      <option value="evening">{t('planner.evening')}</option>
                    </select>
                    <input type="text" value={newActTitle} onChange={(e) => setNewActTitle(e.target.value)} placeholder={t('planner.addActivity')} className="sm:col-span-4 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs" />
                    <input type="number" step={50000} value={newActCost} onChange={(e) => setNewActCost(Number(e.target.value))} className="sm:col-span-2 rounded-xl border border-[#E2E8F0] px-2.5 py-2 text-xs tabular-nums" />
                    <button type="button" onClick={() => addActivity(day.dayNumber)} className="sm:col-span-2 rounded-xl bg-[#10233F] text-white px-3 py-2 text-xs font-semibold">
                      {t('planner.addActivity')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
