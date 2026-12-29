import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  CalendarClock,
  Car,
  CheckCircle2,
  ChefHat,
  Globe,
  RotateCcw,
  Sparkles,
  Store,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import { useBusinessOSStore } from '@/stores/useBusinessOSStore';
import { NTRIP_PRO_SOURCE_VERSION } from '@/core/v8/ntripOneCore';
import { formatCurrencyV8, type CurrencyV8 } from '@/core/v8/currencyV8';
import { UNIFIED_LOCALES_6, V8_I18N, type UnifiedLocaleCode } from '@/core/v8/i18nV8';

type BusinessTab = 'pms' | 'kitchen' | 'spa' | 'fleet' | 'workshops' | 'navi';

export function BusinessOSPage() {
  const { lp, locale } = useI18n();
  const initialLoc: UnifiedLocaleCode =
    locale === 'vi' ? 'vi-VN' : locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en';

  const [v8Locale, setV8Locale] = useState<UnifiedLocaleCode>(initialLoc);
  const [currency, setCurrency] = useState<CurrencyV8>('VND');
  const [tab, setTab] = useState<BusinessTab>('pms');

  const rooms = useBusinessOSStore((s) => s.rooms);
  const kitchenTickets = useBusinessOSStore((s) => s.kitchenTickets);
  const spaAppointments = useBusinessOSStore((s) => s.spaAppointments);
  const fleet = useBusinessOSStore((s) => s.fleet);
  const workshops = useBusinessOSStore((s) => s.workshops);
  const cycleRoomStatus = useBusinessOSStore((s) => s.cycleRoomStatus);
  const advanceKitchenTicket = useBusinessOSStore((s) => s.advanceKitchenTicket);
  const toggleSpaCheckIn = useBusinessOSStore((s) => s.toggleSpaCheckIn);
  const cycleFleetStatus = useBusinessOSStore((s) => s.cycleFleetStatus);
  const checkInWorkshopSeat = useBusinessOSStore((s) => s.checkInWorkshopSeat);
  const resetSyntheticOps = useBusinessOSStore((s) => s.resetSyntheticOps);

  const str = V8_I18N[v8Locale];
  const isExperience = APP_CONFIG.allowDemoData;

  const tabs: Array<{ id: BusinessTab; label: string; icon: typeof BedDouble }> = [
    { id: 'pms', label: 'PMS / Room Board', icon: BedDouble },
    { id: 'kitchen', label: 'POS / Kitchen Display', icon: ChefHat },
    { id: 'spa', label: 'Spa / Wellness', icon: CalendarClock },
    { id: 'fleet', label: 'Fleet / Mobility', icon: Car },
    { id: 'workshops', label: 'Workshops / QR', icon: Ticket },
    { id: 'navi', label: 'NAVI Business', icon: Sparkles },
  ];

  const cleanRooms = rooms.filter((r) => r.status === 'CLEAN').length;
  const openTickets = kitchenTickets.filter((t) => t.status !== 'SERVED').length;
  const availableVehicles = fleet.filter((f) => f.status === 'AVAILABLE').length;
  const totalCheckedIn = workshops.reduce((acc, w) => acc + w.checkedIn, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
      {/* Header */}
      <div className="rounded-3xl bg-white border border-[#E2E8F0] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-lg bg-[#EFF6FF] text-[#0066FF] px-2.5 py-0.5">
                NTRIP Pro v{NTRIP_PRO_SOURCE_VERSION} → Unified
              </span>
              <span className={`rounded-lg px-2.5 py-0.5 ${isExperience ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
                {isExperience ? str.syntheticBadge : str.liveModeBadge}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[#10233F]">{str.businessTitle}</h1>
            <p className="text-xs sm:text-sm text-[#64748B]">{str.businessSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-2.5 h-9 text-xs">
              <Globe className="h-3.5 w-3.5 text-[#64748B]" />
              <select
                value={v8Locale}
                onChange={(e) => setV8Locale(e.target.value as UnifiedLocaleCode)}
                aria-label="Business OS language"
                className="bg-transparent font-semibold text-[#10233F] focus:outline-none"
              >
                {UNIFIED_LOCALES_6.map((l) => (
                  <option key={l.code} value={l.code}>{l.shortLabel}</option>
                ))}
              </select>
            </div>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyV8)}
              aria-label="Business OS currency"
              className="rounded-xl border border-[#CBD5E1] px-2.5 h-9 text-xs font-semibold text-[#10233F] bg-white"
            >
              <option value="VND">VND</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="JPY">JPY</option>
              <option value="KRW">KRW</option>
            </select>
            {isExperience && (
              <button
                type="button"
                onClick={resetSyntheticOps}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] px-3 h-9 text-xs font-semibold text-[#10233F]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
            <Link
              to={lp('/unified')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10233F] hover:bg-[#172B4D] px-3.5 h-9 text-xs font-semibold text-white"
            >
              <Store className="h-3.5 w-3.5" />
              V8.0 Hub
            </Link>
          </div>
        </div>

        {/* Truthful live empty guard vs synthetic KPI summary */}
        {!isExperience ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm text-[#475569]">
            <div className="font-bold text-[#10233F]">{str.liveModeBadge}</div>
            <p className="text-xs mt-1">{str.payosVndNotice}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="text-[11px] text-[#64748B]">CLEAN Rooms</div>
              <div className="text-xl font-bold text-[#10233F] tabular-nums">{cleanRooms}/{rooms.length}</div>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="text-[11px] text-[#64748B]">Active Kitchen Tickets</div>
              <div className="text-xl font-bold text-[#10233F] tabular-nums">{openTickets}</div>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="text-[11px] text-[#64748B]">Available Fleet</div>
              <div className="text-xl font-bold text-[#10233F] tabular-nums">{availableVehicles}/{fleet.length}</div>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="text-[11px] text-[#64748B]">Workshop QR Check-ins</div>
              <div className="text-xl font-bold text-[#10233F] tabular-nums">{totalCheckedIn}</div>
            </div>
          </div>
        )}

        {/* Module Tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 h-9 text-xs font-semibold transition-colors ${
                tab === id ? 'bg-[#0066FF] text-white' : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {isExperience && tab === 'pms' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {rooms.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-lg font-bold text-[#10233F] tabular-nums">#{r.code}</div>
                <span className="rounded-lg bg-[#EFF6FF] text-[#0066FF] px-2 py-0.5 text-[11px] font-bold">{r.status}</span>
              </div>
              <div className="text-xs text-[#64748B]">{r.type}</div>
              <div className="text-sm font-bold text-[#10233F] tabular-nums">
                {formatCurrencyV8(r.rateVnd, currency, v8Locale).displayFormatted}
              </div>
              <button
                type="button"
                onClick={() => cycleRoomStatus(r.id)}
                className="w-full h-9 rounded-xl bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold transition-colors"
              >
                Cycle Status
              </button>
            </div>
          ))}
        </div>
      )}

      {isExperience && tab === 'kitchen' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {kitchenTickets.map((kt) => (
            <div key={kt.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#10233F]">{kt.table}</span>
                <span className="rounded-lg bg-amber-50 text-amber-800 px-2 py-0.5 text-[11px] font-bold">{kt.status}</span>
              </div>
              <p className="text-xs text-[#475569]">{kt.items}</p>
              <div className="text-sm font-bold text-[#10233F] tabular-nums">
                {formatCurrencyV8(kt.totalVnd, currency, v8Locale).displayFormatted}
              </div>
              <button
                type="button"
                disabled={kt.status === 'SERVED'}
                onClick={() => advanceKitchenTicket(kt.id)}
                className="w-full h-9 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
              >
                {kt.status === 'SERVED' ? 'SERVED' : 'Advance Status'}
              </button>
            </div>
          ))}
        </div>
      )}

      {isExperience && tab === 'spa' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#E2E8F0]">
          {spaAppointments.map((a) => (
            <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#10233F]">{a.time} · {a.service}</div>
                <div className="text-xs text-[#64748B]">{a.client} · {a.therapist} · {a.room}</div>
              </div>
              <button
                type="button"
                onClick={() => toggleSpaCheckIn(a.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 h-9 text-xs font-semibold ${
                  a.checkedIn ? 'bg-emerald-600 text-white' : 'bg-[#F1F5F9] text-[#10233F]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {a.checkedIn ? 'Checked In' : 'Check In'}
              </button>
            </div>
          ))}
        </div>
      )}

      {isExperience && tab === 'fleet' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {fleet.map((v) => (
            <div key={v.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#10233F] font-mono">{v.plate}</span>
                <span className="rounded-lg bg-[#EFF6FF] text-[#0066FF] px-2 py-0.5 text-[11px] font-bold">{v.status}</span>
              </div>
              <div className="text-xs text-[#64748B]">{v.model}</div>
              <div className="text-sm font-bold text-[#10233F] tabular-nums">
                {formatCurrencyV8(v.dailyRateVnd, currency, v8Locale).displayFormatted} / day
              </div>
              <button
                type="button"
                onClick={() => cycleFleetStatus(v.id)}
                className="w-full h-9 rounded-xl bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold"
              >
                Cycle Fleet Status
              </button>
            </div>
          ))}
        </div>
      )}

      {isExperience && tab === 'workshops' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {workshops.map((w) => (
            <div key={w.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
              <div className="text-base font-bold text-[#10233F]">{w.title}</div>
              <div className="text-xs text-[#64748B]">{w.instructor} · Booked {w.booked}/{w.capacity}</div>
              <div className="text-sm font-bold text-emerald-700 tabular-nums">QR Checked-in: {w.checkedIn}/{w.booked}</div>
              <button
                type="button"
                disabled={w.checkedIn >= w.booked}
                onClick={() => checkInWorkshopSeat(w.id)}
                className="h-9 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-xs font-semibold"
              >
                Simulate QR Check-In
              </button>
            </div>
          ))}
        </div>
      )}

      {isExperience && tab === 'navi' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-[#10233F]">
            <TrendingUp className="h-5 w-5 text-[#0066FF]" />
            NAVI Business (Deterministic Rules · Zero Paid AI)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
              <div className="font-bold text-emerald-700">VERIFIED FACT</div>
              <p className="text-[#475569]">{cleanRooms}/{rooms.length} rooms ready; {openTickets} open kitchen tickets.</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
              <div className="font-bold text-[#0066FF]">RECOMMENDATION</div>
              <p className="text-[#475569]">Prioritize housekeeping on DIRTY units before 14:00 check-in peak.</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
              <div className="font-bold text-amber-700">SAFETY GUARD</div>
              <p className="text-[#475569]">Autonomous price changes and payouts remain strictly disabled.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
