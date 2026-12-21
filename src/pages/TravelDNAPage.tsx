import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Dna, RotateCcw, Sparkles } from 'lucide-react';
import type {
  DnaActivity,
  DnaBudgetTier,
  DnaCompanion,
  DnaEnvironment,
  DnaTripDuration,
  PropertyCategory,
  TravelDNA,
} from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { getRecommendations } from '@/services/recommendationService';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { PropertyCard } from '@/components/property/PropertyCard';

const COMPANIONS: DnaCompanion[] = ['solo', 'couple', 'family', 'friends', 'workation'];
const ENVIRONMENTS: DnaEnvironment[] = ['beach', 'mountain', 'city', 'nature', 'lake', 'heritage'];
const BUDGET_TIERS: DnaBudgetTier[] = ['value', 'mid', 'upscale', 'luxury'];
const ACTIVITIES: DnaActivity[] = ['relax', 'food', 'coffee', 'culture', 'adventure', 'photography', 'wellness'];
const ACC_STYLES: PropertyCategory[] = ['homestay', 'villa', 'hotel', 'resort', 'apartment', 'bungalow', 'farmstay', 'glamping'];
const DURATIONS: DnaTripDuration[] = ['weekend', 'short_3_4', 'week', 'flexible'];

const TOTAL_STEPS = 6;

export function TravelDNAPage() {
  const { t, lp } = useI18n();
  const navigate = useNavigate();
  const savedDna = useNTripStore((s) => s.travelDNA);
  const setTravelDNA = useNTripStore((s) => s.setTravelDNA);
  const resetTravelDNA = useNTripStore((s) => s.resetTravelDNA);
  const inventoryMap = useNTripStore((s) => s.inventoryMap);
  const holds = useNTripStore((s) => s.holds);
  const bookings = useNTripStore((s) => s.bookings);
  const search = useNTripStore((s) => s.search);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const recentlyViewedIds = useNTripStore((s) => s.recentlyViewedIds);
  const showToast = useNTripStore((s) => s.showToast);

  const [step, setStep] = useState(savedDna ? TOTAL_STEPS + 1 : 1);
  const [companion, setCompanion] = useState<DnaCompanion>(savedDna?.companion ?? 'couple');
  const [environments, setEnvironments] = useState<DnaEnvironment[]>(savedDna?.environments ?? ['mountain', 'beach']);
  const [budgetTier, setBudgetTier] = useState<DnaBudgetTier>(savedDna?.budgetTier ?? 'mid');
  const [activities, setActivities] = useState<DnaActivity[]>(savedDna?.activities ?? ['relax', 'food', 'coffee']);
  const [accommodationStyles, setAccommodationStyles] = useState<PropertyCategory[]>(
    savedDna?.accommodationStyles ?? ['homestay', 'villa']
  );
  const [tripDuration, setTripDuration] = useState<DnaTripDuration>(savedDna?.tripDuration ?? 'weekend');

  const draftDna: TravelDNA = {
    companion,
    environments,
    budgetTier,
    activities,
    accommodationStyles,
    tripDuration,
    completedAt: savedDna?.completedAt ?? new Date().toISOString(),
  };

  const previewRecs = useMemo(
    () =>
      getRecommendations({
        properties: PROPERTIES,
        travelDNA: step > TOTAL_STEPS ? (savedDna ?? draftDna) : draftDna,
        checkIn: search.checkIn,
        checkOut: search.checkOut,
        adults: search.adults,
        children: search.children,
        childAges: search.childAges,
        wishlistIds,
        recentlyViewedIds,
        inventoryMap,
        holds,
        bookings,
        limit: 4,
        requireAvailable: true,
      }),
    [step, savedDna, companion, environments, budgetTier, activities, accommodationStyles, tripDuration, search, wishlistIds, recentlyViewedIds, inventoryMap, holds, bookings]
  );

  const toggleItem = <T extends string>(list: T[], setList: (next: T[]) => void, value: T) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleComplete = () => {
    setTravelDNA({
      companion,
      environments,
      budgetTier,
      activities,
      accommodationStyles,
      tripDuration,
      completedAt: new Date().toISOString(),
    });
    setStep(TOTAL_STEPS + 1);
    showToast(t('travelDna.savedToast'));
  };

  const handleReset = () => {
    resetTravelDNA();
    setCompanion('couple');
    setEnvironments(['mountain', 'beach']);
    setBudgetTier('mid');
    setActivities(['relax', 'food', 'coffee']);
    setAccommodationStyles(['homestay', 'villa']);
    setTripDuration('weekend');
    setStep(1);
    showToast(t('travelDna.resetToast'));
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] mb-2">
            <Dna className="h-4 w-4" />
            {t('travelDna.navLabel')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('travelDna.title')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{t('travelDna.subtitle')}</p>
        </div>
        {step <= TOTAL_STEPS && (
          <button
            type="button"
            onClick={() => navigate(lp('/'))}
            className="text-xs font-semibold text-[#64748B] hover:text-[#10233F] self-start sm:self-auto"
          >
            {t('travelDna.skipBtn')}
          </button>
        )}
      </div>

      {step <= TOTAL_STEPS ? (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-8 space-y-6">
          {/* Progress */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold text-[#64748B] tabular-nums">
              <span>{t('travelDna.stepLabel', { step, total: TOTAL_STEPS })}</span>
              <span>{Math.round((step / TOTAL_STEPS) * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#E8EFFA] overflow-hidden">
              <div
                className="h-full bg-[#0066FF] transition-all duration-300"
                style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
              />
            </div>
          </div>

          {/* Step bodies */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#10233F]">{t('travelDna.q1')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {COMPANIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCompanion(c)}
                    className={`rounded-2xl border p-4 text-sm font-semibold transition-colors ${
                      companion === c ? 'border-[#0066FF] bg-[#0066FF]/5 text-[#0066FF]' : 'border-[#E2E8F0] text-[#172B4D] hover:bg-[#F6F8FC]'
                    }`}
                  >
                    {t(`travelDna.companions.${c}`)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#10233F]">{t('travelDna.q2')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {ENVIRONMENTS.map((env) => {
                  const active = environments.includes(env);
                  return (
                    <button
                      key={env}
                      type="button"
                      onClick={() => toggleItem(environments, setEnvironments, env)}
                      className={`rounded-2xl border p-4 text-sm font-semibold flex items-center justify-between transition-colors ${
                        active ? 'border-[#0066FF] bg-[#0066FF]/5 text-[#0066FF]' : 'border-[#E2E8F0] text-[#172B4D] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <span>{t(`travelDna.environments.${env}`)}</span>
                      {active && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#10233F]">{t('travelDna.q3')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {BUDGET_TIERS.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setBudgetTier(tier)}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      budgetTier === tier ? 'border-[#0066FF] bg-[#0066FF]/5 text-[#0066FF]' : 'border-[#E2E8F0] text-[#172B4D] hover:bg-[#F6F8FC]'
                    }`}
                  >
                    <div className="text-sm font-bold">{t(`travelDna.budgets.${tier}`)}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#10233F]">{t('travelDna.q4')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {ACTIVITIES.map((act) => {
                  const active = activities.includes(act);
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => toggleItem(activities, setActivities, act)}
                      className={`rounded-2xl border p-4 text-sm font-semibold flex items-center justify-between transition-colors ${
                        active ? 'border-[#0066FF] bg-[#0066FF]/5 text-[#0066FF]' : 'border-[#E2E8F0] text-[#172B4D] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <span>{t(`travelDna.activities.${act}`)}</span>
                      {active && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#10233F]">{t('travelDna.q5')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {ACC_STYLES.map((cat) => {
                  const active = accommodationStyles.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleItem(accommodationStyles, setAccommodationStyles, cat)}
                      className={`rounded-2xl border p-4 text-sm font-semibold flex items-center justify-between transition-colors ${
                        active ? 'border-[#0066FF] bg-[#0066FF]/5 text-[#0066FF]' : 'border-[#E2E8F0] text-[#172B4D] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <span>{t(`categories.${cat}`)}</span>
                      {active && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#10233F]">{t('travelDna.q6')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {DURATIONS.map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setTripDuration(dur)}
                    className={`rounded-2xl border p-4 text-sm font-semibold transition-colors ${
                      tripDuration === dur ? 'border-[#0066FF] bg-[#0066FF]/5 text-[#0066FF]' : 'border-[#E2E8F0] text-[#172B4D] hover:bg-[#F6F8FC]'
                    }`}
                  >
                    {t(`travelDna.durations.${dur}`)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-xs font-semibold text-[#172B4D] disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('travelDna.prevBtn')}
            </button>
            {step < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-5 py-2.5 text-xs font-semibold"
              >
                {t('travelDna.nextBtn')}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleComplete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-6 py-2.5 text-xs font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                {t('travelDna.finishBtn')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-[#10233F]">{t('travelDna.summaryTitle')}</h2>
              <p className="text-sm text-[#64748B]">
                {t(`travelDna.companions.${companion}`)}
                <span className="mx-2">·</span>
                {t(`travelDna.budgets.${budgetTier}`)}
                <span className="mx-2">·</span>
                {t(`travelDna.durations.${tripDuration}`)}
              </p>
              <p className="text-xs text-[#64748B]">
                {environments.map((e) => t(`travelDna.environments.${e}`)).join(', ')}
                {accommodationStyles.length > 0 && ` · ${accommodationStyles.map((c) => t(`categories.${c}`)).join(', ')}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#172B4D] hover:bg-[#F6F8FC]"
              >
                {t('travelDna.editCta')}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECACA] px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('travelDna.resetBtn')}
              </button>
            </div>
          </div>

          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-xl font-bold text-[#10233F]">{t('homepage.forYouTitle')}</h2>
              <Link to={lp('/stays')} className="text-xs font-semibold text-[#0066FF] hover:underline">{t('sections.viewAll')}</Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {previewRecs.map((rec) => (
                <div key={rec.property.id} className="space-y-1.5">
                  <PropertyCard property={rec.property} />
                  <p className="text-[11px] text-[#64748B] px-1 truncate tabular-nums">
                    {t('homepage.matchScore', { score: rec.matchScore })} · {rec.explanation}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
