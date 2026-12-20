import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Plus, Printer, Share2, Trash2 } from 'lucide-react';
import type { ItineraryActivity, TripItinerary } from '@/types';
import { DESTINATIONS } from '@/data/destinations';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { getDefaultStayDates } from '@/utils/date';

export function PlannerPage() {
  const { locale, t, fmtPrice } = useI18n();
  const itineraries = useNTripStore((s) => s.itineraries);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const deleteItinerary = useNTripStore((s) => s.deleteItinerary);
  const showToast = useNTripStore((s) => s.showToast);

  const [selectedId, setSelectedId] = useState<string>(itineraries[0]?.id ?? '');
  const [newActTitle, setNewActTitle] = useState('');
  const [newActSlot, setNewActSlot] = useState<ItineraryActivity['slot']>('morning');
  const [newActCost, setNewActCost] = useState(250000);
  const [newActTime, setNewActTime] = useState('10:00');

  const activeTrip = itineraries.find((i) => i.id === selectedId) ?? itineraries[0];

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

  const handleDuplicate = (trip: TripItinerary) => {
    const copy: TripItinerary = {
      ...trip,
      id: `trip-${Date.now()}`,
      title: `${trip.title} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    upsertItinerary(copy);
    setSelectedId(copy.id);
  };

  const totalExpense = activeTrip
    ? activeTrip.days.reduce(
        (sum, d) => sum + d.activities.reduce((s, a) => s + a.estimatedCostVnd, 0),
        0
      )
    : 0;

  const remaining = activeTrip ? activeTrip.budgetVnd - totalExpense : 0;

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

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('planner.title')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{t('planner.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={handleCreateTrip}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {t('planner.newTrip')}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Trips List */}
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
                {trip.startDate} · {trip.travellers} pax
              </div>
            </button>
          ))}
        </aside>

        {/* Editor */}
        {activeTrip && (
          <div className="lg:col-span-9 space-y-6">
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
                  <div className="text-[11px] text-[#64748B]">{t('planner.totalExpense')}</div>
                  <div className="text-lg font-bold text-[#10233F] tabular-nums">{fmtPrice(totalExpense)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">{t('planner.remainingBudget')}</div>
                  <div className={`text-lg font-bold tabular-nums ${remaining < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
                    {fmtPrice(remaining)}
                  </div>
                </div>
                <div className="col-span-2 flex flex-wrap items-center justify-end gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => handleDuplicate(activeTrip)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {t('planner.duplicate')}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {t('planner.print')}
                  </button>
                  <button
                    type="button"
                    onClick={() => showToast(t('property.copied'))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {t('planner.shareLink')}
                  </button>
                  {itineraries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteItinerary(activeTrip.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('planner.delete')}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Days */}
            {activeTrip.days.map((day) => (
              <div key={day.dayNumber} className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#10233F]">
                    Day {day.dayNumber} · <span className="text-[#64748B] font-normal tabular-nums">{day.date}</span>
                  </h2>
                </div>

                <div className="space-y-2.5">
                  {day.activities.map((act, idx) => (
                    <div key={act.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#F6F8FC] px-4 py-3">
                      <div className="min-w-0">
                        <div className="text-xs text-[#64748B] tabular-nums">
                          {act.time} · {t(`planner.${act.slot}`)}
                        </div>
                        <div className="text-sm font-semibold text-[#172B4D]">{act.title}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-[#10233F] tabular-nums">
                          {fmtPrice(act.estimatedCostVnd)}
                        </span>
                        <button type="button" onClick={() => moveActivity(day.dayNumber, idx, -1)} className="p-1 text-[#64748B] hover:text-[#172B4D] no-print" aria-label="Move up">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => moveActivity(day.dayNumber, idx, 1)} className="p-1 text-[#64748B] hover:text-[#172B4D] no-print" aria-label="Move down">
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
                  <input
                    type="time"
                    value={newActTime}
                    onChange={(e) => setNewActTime(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-[#E2E8F0] px-2.5 py-2 text-xs tabular-nums"
                  />
                  <select
                    value={newActSlot}
                    onChange={(e) => setNewActSlot(e.target.value as ItineraryActivity['slot'])}
                    className="sm:col-span-2 rounded-xl border border-[#E2E8F0] px-2.5 py-2 text-xs"
                  >
                    <option value="morning">{t('planner.morning')}</option>
                    <option value="afternoon">{t('planner.afternoon')}</option>
                    <option value="evening">{t('planner.evening')}</option>
                  </select>
                  <input
                    type="text"
                    value={newActTitle}
                    onChange={(e) => setNewActTitle(e.target.value)}
                    placeholder={t('planner.addActivity')}
                    className="sm:col-span-4 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    step={50000}
                    value={newActCost}
                    onChange={(e) => setNewActCost(Number(e.target.value))}
                    className="sm:col-span-2 rounded-xl border border-[#E2E8F0] px-2.5 py-2 text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => addActivity(day.dayNumber)}
                    className="sm:col-span-2 rounded-xl bg-[#10233F] text-white px-3 py-2 text-xs font-semibold"
                  >
                    {t('planner.addActivity')}
                  </button>
                </div>
              </div>
            ))}

            <p className="text-xs text-[#64748B] no-print">{t('planner.futureNote')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
