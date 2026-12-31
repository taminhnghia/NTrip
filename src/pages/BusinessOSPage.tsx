import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  CalendarClock,
  Car,
  CheckCircle2,
  ChefHat,
  Coffee,
  Download,
  Globe,
  MapPin,
  Plus,
  Receipt,
  RotateCcw,
  Sparkles,
  Store,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import { splitBillExactVnd, useBusinessOSStore } from '@/stores/useBusinessOSStore';
import { NTRIP_OFFICIAL_DOMAIN, NTRIP_PRO_SOURCE_VERSION } from '@/core/v8/ntripOneCore';
import { formatCurrencyV8, type CurrencyV8 } from '@/core/v8/currencyV8';
import { ROAR_COFFEE_PILOT } from '@/core/v8/roarCoffeePilot';
import {
  persistV8Locale,
  readPersistedV8Locale,
  UNIFIED_LOCALES_6,
  V8_I18N,
  type UnifiedLocaleCode,
} from '@/core/v8/i18nV8';

type BusinessTab = 'customer_zero' | 'pms' | 'kitchen' | 'spa' | 'fleet' | 'workshops' | 'finance' | 'navi';

export function BusinessOSPage() {
  const { lp, locale } = useI18n();
  const coreFallback: UnifiedLocaleCode =
    locale === 'vi' ? 'vi-VN' : locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en';

  const [v8Locale, setV8Locale] = useState<UnifiedLocaleCode>(() => readPersistedV8Locale(coreFallback));
  const [currency, setCurrency] = useState<CurrencyV8>('VND');
  const [tab, setTab] = useState<BusinessTab>(APP_CONFIG.allowDemoData ? 'pms' : 'customer_zero');
  const [roarCart, setRoarCart] = useState<Record<string, number>>({});
  const [roarTableGuests, setRoarTableGuests] = useState(2);
  const [roarTableTime, setRoarTableTime] = useState('09:30');
  const [roarOrderNote, setRoarOrderNote] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [splitGuests, setSplitGuests] = useState(3);

  const rooms = useBusinessOSStore((s) => s.rooms);
  const kitchenTickets = useBusinessOSStore((s) => s.kitchenTickets);
  const spaAppointments = useBusinessOSStore((s) => s.spaAppointments);
  const fleet = useBusinessOSStore((s) => s.fleet);
  const workshops = useBusinessOSStore((s) => s.workshops);
  const ledger = useBusinessOSStore((s) => s.ledger);

  const cycleRoomStatus = useBusinessOSStore((s) => s.cycleRoomStatus);
  const postRoomFolioCharge = useBusinessOSStore((s) => s.postRoomFolioCharge);
  const createKitchenOrder = useBusinessOSStore((s) => s.createKitchenOrder);
  const advanceKitchenTicket = useBusinessOSStore((s) => s.advanceKitchenTicket);
  const bookSpaAppointment = useBusinessOSStore((s) => s.bookSpaAppointment);
  const toggleSpaCheckIn = useBusinessOSStore((s) => s.toggleSpaCheckIn);
  const cycleFleetStatus = useBusinessOSStore((s) => s.cycleFleetStatus);
  const checkInWorkshopSeat = useBusinessOSStore((s) => s.checkInWorkshopSeat);
  const resetSyntheticOps = useBusinessOSStore((s) => s.resetSyntheticOps);

  const str = V8_I18N[v8Locale];
  const isExperience = APP_CONFIG.allowDemoData;

  const handleLocaleChange = (next: UnifiedLocaleCode) => {
    setV8Locale(next);
    persistV8Locale(next);
  };

  const tabs: Array<{ id: BusinessTab; label: string; icon: typeof BedDouble }> = [
    { id: 'customer_zero', label: 'ROAR Coffee (Draft)', icon: Coffee },
    { id: 'pms', label: str.tabPms, icon: BedDouble },
    { id: 'kitchen', label: str.tabKitchen, icon: ChefHat },
    { id: 'spa', label: str.tabSpa, icon: CalendarClock },
    { id: 'fleet', label: str.tabFleet, icon: Car },
    { id: 'workshops', label: str.tabWorkshops, icon: Ticket },
    { id: 'finance', label: str.tabFinance, icon: Receipt },
    { id: 'navi', label: str.tabNavi, icon: Sparkles },
  ];

  const cleanRooms = rooms.filter((r) => r.status === 'CLEAN').length;
  const openTickets = kitchenTickets.filter((t) => t.status !== 'SERVED').length;
  const availableVehicles = fleet.filter((f) => f.status === 'AVAILABLE').length;
  const totalCheckedIn = workshops.reduce((acc, w) => acc + w.checkedIn, 0);
  const ledgerTotalVnd = ledger.reduce((acc, e) => acc + e.amountVnd, 0);

  const handleExportCsv = () => {
    const header = 'id,source,description,amount_vnd,provenance,created_at\n';
    const rows = ledger
      .map(
        (e) =>
          `${e.id},${e.source},"${e.description.replace(/"/g, '""')}",${e.amountVnd},${e.provenance},${e.createdAt}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ntrip-business-synthetic-ledger.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleTestSpaBook = (startIso: string, endIso: string, time: string) => {
    const result = bookSpaAppointment({
      client: 'Guest D (Synthetic)',
      service: 'Express Care 60m',
      therapist: 'Staff-01',
      room: 'R-A',
      startIso,
      endIso,
      time,
    });
    setFeedback(result.ok ? str.spaBookedMsg : str.spaConflictMsg);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
      <div className="rounded-3xl bg-white border border-[#E2E8F0] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-lg bg-[#EFF6FF] text-[#0066FF] px-2.5 py-0.5">
                NTrip Pro v{NTRIP_PRO_SOURCE_VERSION} → Unified
              </span>
              <span className={`rounded-lg px-2.5 py-0.5 ${isExperience ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
                {isExperience ? str.syntheticBadge : str.liveModeBadge}
              </span>
              <span className="rounded-lg bg-[#F1F5F9] text-[#475569] px-2.5 py-0.5 font-mono">
                {NTRIP_OFFICIAL_DOMAIN.replace('https://', '')}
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
                onChange={(e) => handleLocaleChange(e.target.value as UnifiedLocaleCode)}
                aria-label="Business OS language"
                className="bg-transparent font-semibold text-[#10233F] focus:outline-none"
              >
                {UNIFIED_LOCALES_6.map((l) => (
                  <option key={l.code} value={l.code}>{l.shortLabel} · {l.nativeName}</option>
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
              <option value="CNY">CNY</option>
              <option value="JPY">JPY</option>
              <option value="KRW">KRW</option>
              <option value="EUR">EUR</option>
              <option value="MXN">MXN</option>
              <option value="BRL">BRL</option>
            </select>
            {isExperience && (
              <button
                type="button"
                onClick={resetSyntheticOps}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] px-3 h-9 text-xs font-semibold text-[#10233F]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {str.btnResetOps}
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

        {!isExperience ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm text-[#475569]">
            <div className="font-bold text-[#10233F]">{str.liveModeBadge}</div>
            <p className="text-xs mt-1">{str.payosVndNotice}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="text-[11px] text-[#64748B]">{str.kpiCleanRooms}</div>
              <div className="text-xl font-bold text-[#10233F] tabular-nums">{cleanRooms}/{rooms.length}</div>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="text-[11px] text-[#64748B]">{str.kpiKitchenTickets}</div>
              <div className="text-xl font-bold text-[#10233F] tabular-nums">{openTickets}</div>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="text-[11px] text-[#64748B]">{str.kpiAvailableFleet}</div>
              <div className="text-xl font-bold text-[#10233F] tabular-nums">{availableVehicles}/{fleet.length}</div>
            </div>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="text-[11px] text-[#64748B]">{str.kpiWorkshopCheckins}</div>
              <div className="text-xl font-bold text-[#10233F] tabular-nums">{totalCheckedIn}</div>
            </div>
          </div>
        )}

        {feedback && (
          <div className="rounded-xl bg-[#10233F] text-white px-4 py-2 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{feedback}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-white/70 hover:text-white">×</button>
          </div>
        )}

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

      {tab === 'customer_zero' && (() => {
        const branch = ROAR_COFFEE_PILOT.branches[0];
        const draftTotalVnd = ROAR_COFFEE_PILOT.menuItems.reduce(
          (sum, item) => sum + (roarCart[item.id] || 0) * item.priceVnd,
          0
        );
        const draftItemCount = Object.values(roarCart).reduce((sum, q) => sum + q, 0);
        return (
          <div className="space-y-5">
            <div className="rounded-3xl bg-white border border-[#E2E8F0] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className="rounded-lg bg-amber-50 text-amber-800 px-2.5 py-0.5">
                      DRAFT · NOT PUBLISHED
                    </span>
                    <span className="rounded-lg bg-slate-100 text-slate-700 px-2.5 py-0.5">
                      PAYMENTS OFF
                    </span>
                    <span className="rounded-lg bg-[#EFF6FF] text-[#0066FF] px-2.5 py-0.5">
                      Customer Zero
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-[#10233F]">{ROAR_COFFEE_PILOT.brandName}</h2>
                  <p className="text-xs text-[#64748B]">{ROAR_COFFEE_PILOT.tagline[v8Locale]}</p>
                  <div className="text-xs text-[#475569] flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    <span>{branch.address}</span>
                    <span className="tabular-nums">{branch.openingHours}</span>
                    <span className="font-mono">{branch.lat.toFixed(4)}, {branch.lng.toFixed(4)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={lp(`/map?focus=${ROAR_COFFEE_PILOT.slug}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] hover:border-[#0066FF] px-3.5 h-9 text-xs font-semibold text-[#10233F]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#0066FF]" />
                    OpenStreetMap
                  </Link>
                </div>
              </div>

              {roarOrderNote && (
                <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-2">
                  <span>{roarOrderNote}</span>
                  <button type="button" onClick={() => setRoarOrderNote(null)} className="text-emerald-700 hover:text-emerald-900">×</button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {ROAR_COFFEE_PILOT.menuItems.map((item) => {
                  const qty = roarCart[item.id] || 0;
                  return (
                    <div key={item.id} className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden flex flex-col">
                      <img src={item.imageUrl} alt={item.name[v8Locale]} className="h-36 w-full object-cover" loading="lazy" />
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-[#10233F]">{item.name[v8Locale]}</h3>
                            <span className="text-xs font-bold text-[#0066FF] tabular-nums shrink-0">
                              {formatCurrencyV8(item.priceVnd, currency, v8Locale).displayFormatted}
                            </span>
                          </div>
                          <p className="text-xs text-[#64748B] leading-relaxed">{item.description[v8Locale]}</p>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-[#64748B]">{item.category}</span>
                          <div className="flex items-center gap-1.5">
                            {qty > 0 && (
                              <button
                                type="button"
                                onClick={() => setRoarCart((prev) => ({ ...prev, [item.id]: Math.max(0, (prev[item.id] || 0) - 1) }))}
                                className="h-8 w-8 rounded-lg border border-[#CBD5E1] text-xs font-bold"
                              >
                                -
                              </button>
                            )}
                            {qty > 0 && <span className="w-5 text-center text-xs font-bold tabular-nums">{qty}</span>}
                            <button
                              type="button"
                              onClick={() => setRoarCart((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 1 }))}
                              className="h-8 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-semibold hover:bg-[#0052CC]"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
                  <h3 className="text-sm font-bold text-[#10233F]">QR Order (Draft · No Charge)</h3>
                  <div className="flex items-center justify-between text-xs text-[#475569] tabular-nums">
                    <span>Items: {draftItemCount}</span>
                    <strong className="text-[#10233F]">{formatCurrencyV8(draftTotalVnd, currency, v8Locale).displayFormatted}</strong>
                  </div>
                  <button
                    type="button"
                    disabled={draftItemCount === 0}
                    onClick={() => {
                      const summary = ROAR_COFFEE_PILOT.menuItems
                        .filter((m) => (roarCart[m.id] || 0) > 0)
                        .map((m) => `${roarCart[m.id]}x ${m.name['vi-VN']}`)
                        .join(', ');
                      if (isExperience) {
                        createKitchenOrder('ROAR-QR', summary, draftTotalVnd);
                      }
                      setRoarOrderNote(`Draft order queued (${draftItemCount} items · ${formatCurrencyV8(draftTotalVnd, currency, v8Locale).displayFormatted}) — no payment executed.`);
                      setRoarCart({});
                    }}
                    className="w-full h-9 rounded-xl bg-[#10233F] hover:bg-[#0066FF] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
                  >
                    Simulate QR Order
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
                  <h3 className="text-sm font-bold text-[#10233F]">Table Booking (Draft)</h3>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={roarTableGuests}
                      onChange={(e) => setRoarTableGuests(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                      className="h-9 rounded-xl border border-[#CBD5E1] px-2.5 tabular-nums"
                    />
                    <input
                      type="time"
                      value={roarTableTime}
                      onChange={(e) => setRoarTableTime(e.target.value)}
                      className="h-9 rounded-xl border border-[#CBD5E1] px-2.5 tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoarOrderNote(`Table reservation draft saved: ${roarTableGuests} guests at ${roarTableTime} (NOT published).`)}
                    className="w-full h-9 rounded-xl border border-[#CBD5E1] hover:border-[#0066FF] text-[#10233F] text-xs font-semibold"
                  >
                    Preview Table Hold
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#10233F]">Onboarding Readiness</h3>
                  <ul className="space-y-1.5 text-xs">
                    {ROAR_COFFEE_PILOT.readinessChecklist.map((item) => (
                      <li key={item.id} className="flex items-start gap-2">
                        <span className={`font-bold ${item.ready ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {item.ready ? '✓' : '○'}
                        </span>
                        <span className="text-[#475569]">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {isExperience && tab === 'pms' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {rooms.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-lg font-bold text-[#10233F] tabular-nums">#{r.code}</div>
                <span className="rounded-lg bg-[#EFF6FF] text-[#0066FF] px-2 py-0.5 text-[11px] font-bold">{r.status}</span>
              </div>
              <div className="text-xs text-[#64748B]">{r.type}</div>
              <div className="text-xs text-[#475569] tabular-nums">
                Folio: <strong>{formatCurrencyV8(r.folioVnd, currency, v8Locale).displayFormatted}</strong>
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => cycleRoomStatus(r.id)}
                  className="w-full h-9 rounded-xl bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold transition-colors"
                >
                  {str.btnCycleStatus}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ok = postRoomFolioCharge(r.id, 150_000, 'Minibar / Laundry', `folio-${r.id}-${r.folioVnd}`);
                    if (ok) setFeedback(str.folioPostedMsg);
                  }}
                  className="w-full h-9 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#10233F] text-xs font-semibold"
                >
                  {str.btnPostFolio}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isExperience && tab === 'kitchen' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-[#E2E8F0] p-4">
            <button
              type="button"
              onClick={() => createKitchenOrder('T09', '1x Cold Brew, 1x Banoffee', 165_000)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10233F] text-white px-4 h-9 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              {str.btnCreateOrder}
            </button>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#64748B] font-semibold">{str.splitBillLabel}:</span>
              <input
                type="number"
                min={1}
                max={12}
                value={splitGuests}
                onChange={(e) => setSplitGuests(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                className="w-16 h-8 rounded-lg border border-[#CBD5E1] px-2 text-center font-bold tabular-nums"
              />
              <span className="font-mono text-[#10233F]">
                [{splitBillExactVnd(265_000, splitGuests).map((v) => v.toLocaleString()).join(' / ')}]
              </span>
            </div>
          </div>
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
                  {kt.status === 'SERVED' ? 'SERVED' : str.btnAdvanceStatus}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {isExperience && tab === 'spa' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleTestSpaBook('2026-12-30T14:30:00Z', '2026-12-30T15:30:00Z', '14:30')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 text-white px-4 h-9 text-xs font-semibold"
            >
              {str.btnBookSpa} (14:30)
            </button>
            <button
              type="button"
              onClick={() => handleTestSpaBook('2026-12-30T17:00:00Z', '2026-12-30T18:00:00Z', '17:00')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] text-white px-4 h-9 text-xs font-semibold"
            >
              {str.btnBookSpa} (17:00)
            </button>
          </div>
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
                  {a.checkedIn ? str.btnCheckedIn : str.btnCheckIn}
                </button>
              </div>
            ))}
          </div>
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
                {formatCurrencyV8(v.dailyRateVnd, currency, v8Locale).displayFormatted}
              </div>
              <button
                type="button"
                onClick={() => cycleFleetStatus(v.id)}
                className="w-full h-9 rounded-xl bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold"
              >
                {str.btnCycleStatus}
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
              <div className="text-xs text-[#64748B]">{w.instructor} · {w.booked}/{w.capacity}</div>
              <div className="text-sm font-bold text-emerald-700 tabular-nums">QR: {w.checkedIn}/{w.booked}</div>
              <button
                type="button"
                disabled={w.checkedIn >= w.booked}
                onClick={() => checkInWorkshopSeat(w.id)}
                className="h-9 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-xs font-semibold"
              >
                {str.btnCheckIn}
              </button>
            </div>
          ))}
        </div>
      )}

      {isExperience && tab === 'finance' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-base font-bold text-[#10233F] tabular-nums">
                {formatCurrencyV8(ledgerTotalVnd, currency, v8Locale).displayFormatted}
              </div>
              <p className="text-[11px] text-[#64748B]">{str.payosVndNotice}</p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10233F] text-white px-4 h-9 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              {str.btnExportCsv}
            </button>
          </div>
          {ledger.length === 0 ? (
            <p className="text-xs text-[#64748B]">{str.ledgerEmptyMsg}</p>
          ) : (
            <div className="divide-y divide-[#F1F5F9] text-xs">
              {ledger.map((e) => (
                <div key={e.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[#0066FF] mr-2">{e.source}</span>
                    <span className="font-semibold text-[#10233F]">{e.description}</span>
                  </div>
                  <div className="font-bold text-[#10233F] tabular-nums">
                    {formatCurrencyV8(e.amountVnd, currency, v8Locale).displayFormatted}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {isExperience && tab === 'navi' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-[#10233F]">
            <TrendingUp className="h-5 w-5 text-[#0066FF]" />
            {str.tabNavi}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
              <div className="font-bold text-emerald-700">VERIFIED FACT</div>
              <p className="text-[#475569]">{cleanRooms}/{rooms.length} · {openTickets} · {formatCurrencyV8(ledgerTotalVnd, currency, v8Locale).displayFormatted}</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
              <div className="font-bold text-[#0066FF]">RECOMMENDATION</div>
              <p className="text-[#475569]">{str.btnCycleStatus} (DIRTY → CLEAN)</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
              <div className="font-bold text-amber-700">SAFETY GUARD</div>
              <p className="text-[#475569]">{str.payosVndNotice}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
