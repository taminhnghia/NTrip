import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Minus, Plus, Search, Sparkles, Users } from 'lucide-react';
import { DESTINATIONS } from '@/data/destinations';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { matchesSearch } from '@/utils/text';
import { getQuickDateRange, validateDateRange } from '@/utils/date';

interface SearchBarProps {
  compact?: boolean;
  onSearch?: () => void;
}

export function SearchBar({ compact = false, onSearch }: SearchBarProps) {
  const { locale, t, lp } = useI18n();
  const navigate = useNavigate();
  const search = useNTripStore((s) => s.search);
  const updateSearch = useNTripStore((s) => s.updateSearch);

  const [destInput, setDestInput] = useState(search.destination);
  const [showDestMenu, setShowDestMenu] = useState(false);
  const [showGuestMenu, setShowGuestMenu] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDestInput(search.destination);
  }, [search.destination]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDestMenu(false);
        setShowGuestMenu(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = destInput.trim();
    if (!q) return DESTINATIONS.filter((d) => d.isFeatured).slice(0, 6);
    return DESTINATIONS.filter((d) => {
      const target = [d.name.vi, d.name.en, d.name.zh, d.name.ja, ...d.aliases].join(' ');
      return matchesSearch(target, q);
    }).slice(0, 8);
  }, [destInput]);

  const totalGuests = search.adults + search.children;

  const submitSearch = (overrideDest?: string) => {
    const check = validateDateRange(search.checkIn, search.checkOut);
    if (!check.valid) {
      setDateError(t('hero.invalidDates'));
      return;
    }
    setDateError(null);
    const destVal = overrideDest !== undefined ? overrideDest : destInput.trim();
    updateSearch({ destination: destVal });
    setShowDestMenu(false);
    setShowGuestMenu(false);

    if (onSearch) {
      onSearch();
    } else {
      const params = new URLSearchParams();
      if (destVal) params.set('dest', destVal);
      params.set('checkIn', search.checkIn);
      params.set('checkOut', search.checkOut);
      params.set('adults', String(search.adults));
      params.set('children', String(search.children));
      params.set('rooms', String(search.rooms));
      navigate(`${lp('/stays')}?${params.toString()}`);
    }
  };

  const applyQuickDate = (preset: 'today' | 'tomorrow' | 'weekend' | 'next_week' | 'flexible') => {
    const range = getQuickDateRange(preset);
    updateSearch(range);
    setDateError(null);
  };

  const adjustChildren = (delta: number) => {
    const next = Math.max(0, Math.min(8, search.children + delta));
    const ages = [...search.childAges];
    while (ages.length < next) ages.push(6);
    while (ages.length > next) ages.pop();
    updateSearch({ children: next, childAges: ages });
  };

  return (
    <div ref={wrapperRef} className="w-full">
      <div
        className={`bg-white rounded-2xl border border-[#E2E8F0] shadow-lg ${
          compact ? 'p-2.5' : 'p-3 sm:p-4'
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
          {/* Destination */}
          <div className="relative md:col-span-4">
            <label className="block text-[11px] font-semibold text-[#64748B] mb-1 px-1">
              {t('hero.destinationLabel')}
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 h-11 focus-within:border-[#0066FF] focus-within:bg-white transition-colors">
              <MapPin className="h-4 w-4 text-[#0066FF] shrink-0" />
              <input
                type="text"
                value={destInput}
                onFocus={() => setShowDestMenu(true)}
                onChange={(e) => {
                  setDestInput(e.target.value);
                  setShowDestMenu(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitSearch();
                }}
                placeholder={t('hero.destinationPlaceholder')}
                className="w-full bg-transparent text-sm text-[#172B4D] placeholder:text-[#94A3B8] focus:outline-none"
                aria-label={t('hero.destinationLabel')}
              />
            </div>

            {showDestMenu && (
              <div className="absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl py-2 max-h-72 overflow-y-auto">
                {suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-[#64748B]">{t('search.emptyTitle')}</div>
                ) : (
                  suggestions.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDestInput(d.name[locale]);
                        updateSearch({ destination: d.name[locale] });
                        setShowDestMenu(false);
                      }}
                      className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-[#F6F8FC] transition-colors"
                    >
                      <span className="text-sm font-medium text-[#172B4D]">{d.name[locale]}</span>
                      <span className="text-xs text-[#64748B]">{d.name.en}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Dates */}
          <div className="md:col-span-3 grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#64748B] mb-1 px-1">
                {t('hero.checkInLabel')}
              </label>
              <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 h-11 focus-within:border-[#0066FF] focus-within:bg-white">
                <input
                  type="date"
                  value={search.checkIn}
                  onChange={(e) => {
                    updateSearch({ checkIn: e.target.value });
                    setDateError(null);
                  }}
                  className="w-full bg-transparent text-xs font-medium text-[#172B4D] focus:outline-none tabular-nums"
                  aria-label={t('hero.checkInLabel')}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#64748B] mb-1 px-1">
                {t('hero.checkOutLabel')}
              </label>
              <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 h-11 focus-within:border-[#0066FF] focus-within:bg-white">
                <input
                  type="date"
                  value={search.checkOut}
                  min={search.checkIn}
                  onChange={(e) => {
                    updateSearch({ checkOut: e.target.value });
                    setDateError(null);
                  }}
                  className="w-full bg-transparent text-xs font-medium text-[#172B4D] focus:outline-none tabular-nums"
                  aria-label={t('hero.checkOutLabel')}
                />
              </div>
            </div>
          </div>

          {/* Guests */}
          <div className="relative md:col-span-3">
            <label className="block text-[11px] font-semibold text-[#64748B] mb-1 px-1">
              {t('hero.guestsLabel')}
            </label>
            <button
              type="button"
              onClick={() => setShowGuestMenu((v) => !v)}
              className="w-full flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 h-11 text-left text-sm text-[#172B4D] hover:bg-white transition-colors"
            >
              <Users className="h-4 w-4 text-[#0066FF] shrink-0" />
              <span className="truncate tabular-nums">
                {t('hero.guestSummary', { guests: totalGuests, rooms: search.rooms })}
              </span>
            </button>

            {showGuestMenu && (
              <div className="absolute right-0 top-full mt-2 z-40 w-72 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#172B4D]">{t('hero.adults')}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateSearch({ adults: Math.max(1, search.adults - 1) })}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center hover:bg-[#F6F8FC]"
                      aria-label="Decrease adults"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums">{search.adults}</span>
                    <button
                      type="button"
                      onClick={() => updateSearch({ adults: Math.min(20, search.adults + 1) })}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center hover:bg-[#F6F8FC]"
                      aria-label="Increase adults"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#172B4D]">{t('hero.children')}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => adjustChildren(-1)}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center hover:bg-[#F6F8FC]"
                      aria-label="Decrease children"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums">{search.children}</span>
                    <button
                      type="button"
                      onClick={() => adjustChildren(1)}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center hover:bg-[#F6F8FC]"
                      aria-label="Increase children"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {search.children > 0 && (
                  <div className="pt-2 border-t border-[#F1F5F9]">
                    <div className="text-xs font-medium text-[#64748B] mb-2">{t('hero.childAges')}</div>
                    <div className="flex flex-wrap gap-2">
                      {search.childAges.map((age, idx) => (
                        <select
                          key={idx}
                          value={age}
                          onChange={(e) => {
                            const nextAges = [...search.childAges];
                            nextAges[idx] = Number(e.target.value);
                            updateSearch({ childAges: nextAges });
                          }}
                          className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] px-2 py-1 text-xs tabular-nums"
                        >
                          {Array.from({ length: 18 }, (_, a) => (
                            <option key={a} value={a}>{a}</option>
                          ))}
                        </select>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-[#F1F5F9]">
                  <span className="text-sm font-medium text-[#172B4D]">{t('hero.rooms')}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateSearch({ rooms: Math.max(1, search.rooms - 1) })}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center hover:bg-[#F6F8FC]"
                      aria-label="Decrease rooms"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums">{search.rooms}</span>
                    <button
                      type="button"
                      onClick={() => updateSearch({ rooms: Math.min(10, search.rooms + 1) })}
                      className="h-8 w-8 rounded-lg border border-[#E2E8F0] flex items-center justify-center hover:bg-[#F6F8FC]"
                      aria-label="Increase rooms"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Search button */}
          <div className="md:col-span-2 flex gap-2">
            <button
              type="button"
              onClick={() => submitSearch()}
              className="flex-1 h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 px-4 transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="h-4 w-4" />
              <span>{t('hero.searchCta')}</span>
            </button>
          </div>
        </div>

        {dateError && (
          <p className="mt-2 text-xs font-medium text-[#DC2626] px-1" role="alert">
            {dateError}
          </p>
        )}

        {!compact && (
          <div className="mt-3 pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <Calendar className="h-3.5 w-3.5 text-[#64748B] shrink-0 mr-1" />
              {([
                ['today', 'hero.quickToday'],
                ['tomorrow', 'hero.quickTomorrow'],
                ['weekend', 'hero.quickWeekend'],
                ['next_week', 'hero.quickNextWeek'],
                ['flexible', 'hero.quickFlexible'],
              ] as const).map(([key, labelKey]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyQuickDate(key)}
                  className="px-2.5 py-1 rounded-lg bg-[#F6F8FC] hover:bg-[#E8EFFA] text-xs font-medium text-[#172B4D] whitespace-nowrap shrink-0 transition-colors"
                >
                  {t(labelKey)}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate(lp('/ai'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0066FF] hover:bg-[#0066FF]/10 transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('hero.aiCta')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
