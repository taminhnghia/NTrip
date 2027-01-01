import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  CalendarCheck2,
  CalendarClock,
  Car,
  CheckCircle2,
  ChefHat,
  Coffee,
  Copy,
  Download,
  LayoutDashboard,
  MapPin,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  Ticket,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import {
  splitBillExactVnd,
  useBusinessOSStore,
  type BusinessScale,
  type KitchenChannel,
  type KitchenStatus,
  type RoomStatus,
} from '@/stores/useBusinessOSStore';
import { NTRIP_OFFICIAL_DOMAIN, NTRIP_PRO_SOURCE_VERSION } from '@/core/v8/ntripOneCore';
import { NTRIP_INDUSTRIES_50, type IndustryClusterId } from '@/core/v8/industryRegistryV8';
import { CURRENCY_MAP_V8, formatCurrencyV8, type CurrencyV8 } from '@/core/v8/currencyV8';
import {
  CUSTOMER_ZERO_BLUEPRINTS_V85,
  CUSTOMER_ZERO_UI_COPY_V85,
  getCustomerZeroBlueprint,
  type CustomerZeroId,
} from '@/core/v8/customerZeroBlueprints';
import { V8_I18N } from '@/core/v8/i18nV8';
import { BUSINESS_OS_COPY, toUnifiedLocaleCode } from '@/core/v8/businessOsI18n';
import { BUSINESS_OS_LIVE_COPY } from '@/core/v8/businessOsLiveI18n';
import { StandardQrCode } from '@/components/common/DraftQrPreview';
import { LiveBusinessOpsSection, type LiveOpsModule } from '@/components/business/LiveBusinessOpsSection';
import { MultiServiceBookingPanel } from '@/components/business/MultiServiceBookingPanel';
import {
  fetchBusinessOsSnapshot,
  type BosBookingRecord,
  type BosKitchenTicketRecord,
  type BosLedgerEntryRecord,
  type BosResourceRecord,
} from '@/services/businessOsApiClient';
import { WorkspaceSwitcherBar } from '@/components/common/WorkspaceSwitcherBar';
import { getRoleLabelKey } from '@/utils/roleLabel';
import { sanitizeCsvCell } from '@/utils/csv';

type BusinessTab =
  | 'overview'
  | 'customer_zero'
  | 'multi_booking'
  | 'pms'
  | 'kitchen'
  | 'spa'
  | 'fleet'
  | 'workshops'
  | 'finance'
  | 'navi';

const CLUSTER_DEFAULT_TABS: Record<IndustryClusterId, BusinessTab[]> = {
  accommodation: ['pms', 'kitchen', 'finance', 'navi'],
  food_beverage: ['kitchen', 'finance', 'navi'],
  wellness_beauty: ['spa', 'finance', 'navi'],
  sports_fitness: ['workshops', 'finance', 'navi'],
  mobility_transport: ['fleet', 'finance', 'navi'],
  tours_attractions: ['workshops', 'fleet', 'finance', 'navi'],
  workshops_events: ['workshops', 'kitchen', 'finance', 'navi'],
  retail_lifestyle: ['kitchen', 'finance', 'navi'],
  coworking_corporate: ['pms', 'workshops', 'finance', 'navi'],
};

const BRANCH_OPTIONS = [
  { id: 'branch-dalat-main', label: 'Da Lat · Main' },
  { id: 'branch-dalat-lake', label: 'Da Lat · Lakeside' },
  { id: 'branch-hcm-pilot', label: 'HCMC · Pilot' },
] as const;

function CoffeeImageFallback({ title }: { title: string }) {
  return (
    <div className="h-36 w-full bg-[#F1F5F9] flex flex-col items-center justify-center gap-2 text-[#64748B] px-3 text-center">
      <Coffee className="h-7 w-7 text-[#10233F]/50" />
      <span className="text-[11px] font-medium line-clamp-1">{title}</span>
    </div>
  );
}

function MenuThumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <CoffeeImageFallback title={alt} />;
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-36 w-full object-cover bg-[#F1F5F9]"
      loading="lazy"
    />
  );
}

export function BusinessOSPage() {
  const { lp, uiLocale, currency: storeCurrency, t } = useI18n();
  const user = useNTripStore((s) => s.user);
  const v8Locale = toUnifiedLocaleCode(uiLocale);
  const currency: CurrencyV8 = storeCurrency in CURRENCY_MAP_V8 ? (storeCurrency as CurrencyV8) : 'VND';
  const [showAllModules, setShowAllModules] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeCzId, setActiveCzId] = useState<CustomerZeroId>('roar-coffee');
  const [serverOrgId, setServerOrgId] = useState<string | null>(null);
  const [serverActorRole, setServerActorRole] = useState<string | null>(null);
  const [serverBookings, setServerBookings] = useState<BosBookingRecord[]>([]);
  const [serverResources, setServerResources] = useState<BosResourceRecord[]>([]);
  const [serverKitchenTickets, setServerKitchenTickets] = useState<BosKitchenTicketRecord[]>([]);
  const [serverLedgerEntries, setServerLedgerEntries] = useState<BosLedgerEntryRecord[]>([]);
  const [backendState, setBackendState] = useState<'idle' | 'live' | 'unconfigured' | 'unauthorized'>('idle');
  const [syncingBackend, setSyncingBackend] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const selectedBranch = useBusinessOSStore((s) => s.selectedBranch);
  const selectedIndustryCode = useBusinessOSStore((s) => s.selectedIndustryCode);
  const businessScale = useBusinessOSStore((s) => s.businessScale);
  const rooms = useBusinessOSStore((s) => s.rooms);
  const kitchenTickets = useBusinessOSStore((s) => s.kitchenTickets);
  const spaAppointments = useBusinessOSStore((s) => s.spaAppointments);
  const fleet = useBusinessOSStore((s) => s.fleet);
  const workshops = useBusinessOSStore((s) => s.workshops);
  const ledger = useBusinessOSStore((s) => s.ledger);

  const setBranch = useBusinessOSStore((s) => s.setBranch);
  const setIndustryProfile = useBusinessOSStore((s) => s.setIndustryProfile);
  const addRoom = useBusinessOSStore((s) => s.addRoom);
  const cycleRoomStatus = useBusinessOSStore((s) => s.cycleRoomStatus);
  const checkInRoomGuest = useBusinessOSStore((s) => s.checkInRoomGuest);
  const checkOutRoom = useBusinessOSStore((s) => s.checkOutRoom);
  const postRoomFolioCharge = useBusinessOSStore((s) => s.postRoomFolioCharge);
  const createKitchenOrder = useBusinessOSStore((s) => s.createKitchenOrder);
  const advanceKitchenTicket = useBusinessOSStore((s) => s.advanceKitchenTicket);
  const voidKitchenTicket = useBusinessOSStore((s) => s.voidKitchenTicket);
  const bookSpaAppointment = useBusinessOSStore((s) => s.bookSpaAppointment);
  const toggleSpaCheckIn = useBusinessOSStore((s) => s.toggleSpaCheckIn);
  const cancelSpaAppointment = useBusinessOSStore((s) => s.cancelSpaAppointment);
  const addFleetUnit = useBusinessOSStore((s) => s.addFleetUnit);
  const cycleFleetStatus = useBusinessOSStore((s) => s.cycleFleetStatus);
  const rentFleetUnit = useBusinessOSStore((s) => s.rentFleetUnit);
  const returnFleetUnit = useBusinessOSStore((s) => s.returnFleetUnit);
  const addWorkshopSession = useBusinessOSStore((s) => s.addWorkshopSession);
  const bookWorkshopSeat = useBusinessOSStore((s) => s.bookWorkshopSeat);
  const checkInWorkshopSeat = useBusinessOSStore((s) => s.checkInWorkshopSeat);
  const resetSyntheticOps = useBusinessOSStore((s) => s.resetSyntheticOps);

  const isExperience = APP_CONFIG.allowDemoData;
  const isPrivilegedRole =
    isExperience || user.role === 'super_admin' || user.role === 'admin' || user.role === 'partner_applicant';

  const [tab, setTab] = useState<BusinessTab>(isExperience ? 'overview' : 'customer_zero');

  // ROAR Coffee draft state
  const [roarCart, setRoarCart] = useState<Record<string, number>>({});
  const [roarTableGuests, setRoarTableGuests] = useState(2);
  const [roarTableTime, setRoarTableTime] = useState('09:30');
  const [roarOrderNote, setRoarOrderNote] = useState<string | null>(null);

  // Module interactive form states
  const [roomFilter, setRoomFilter] = useState<RoomStatus | 'ALL'>('ALL');
  const [newRoomCode, setNewRoomCode] = useState('');
  const [newRoomType, setNewRoomType] = useState('Deluxe Pine');
  const [newRoomRate, setNewRoomRate] = useState('1450000');
  const [guestDraftByRoom, setGuestDraftByRoom] = useState<Record<string, string>>({});

  const [kitchenFilter, setKitchenFilter] = useState<KitchenStatus | 'ALL'>('ALL');
  const [posTable, setPosTable] = useState('T08');
  const [posChannel, setPosChannel] = useState<KitchenChannel>('QR_ORDER');
  const [posItems, setPosItems] = useState('2x Salted Coffee, 1x Croissant');
  const [posTotal, setPosTotal] = useState('165000');
  const [splitGuests, setSplitGuests] = useState(3);

  const [spaClient, setSpaClient] = useState('');
  const [spaService, setSpaService] = useState('Herbal Therapy 60m');
  const [spaTherapist, setSpaTherapist] = useState('Staff-01');
  const [spaRoom, setSpaRoom] = useState('R-A');
  const [spaTime, setSpaTime] = useState('16:30');
  const [spaDuration, setSpaDuration] = useState('60');

  const [fleetPlate, setFleetPlate] = useState('');
  const [fleetModel, setFleetModel] = useState('Electric Scooter');
  const [fleetRate, setFleetRate] = useState('220000');
  const [fleetDeposit, setFleetDeposit] = useState('500000');
  const [renterDraftByUnit, setRenterDraftByUnit] = useState<Record<string, string>>({});
  const [daysDraftByUnit, setDaysDraftByUnit] = useState<Record<string, number>>({});

  const [wsTitle, setWsTitle] = useState('');
  const [wsInstructor, setWsInstructor] = useState('Mentor-03');
  const [wsCapacity, setWsCapacity] = useState('12');

  const [ledgerFilter, setLedgerFilter] = useState<'ALL' | 'PMS_FOLIO' | 'POS_ORDER' | 'FLEET_RENTAL'>('ALL');

  const str = V8_I18N[v8Locale];
  const copy = BUSINESS_OS_COPY[v8Locale];
  const liveCopy = BUSINESS_OS_LIVE_COPY[v8Locale];
  const czCopy = CUSTOMER_ZERO_UI_COPY_V85[v8Locale];

  const handleSyncBackend = async (orgId?: string, branchId?: string) => {
    if (!user.isSignedIn) {
      setBackendState('unauthorized');
      setFeedback(liveCopy.signInRequiredMsg);
      return;
    }
    setSyncingBackend(true);
    const res = await fetchBusinessOsSnapshot(orgId, branchId);
    setSyncingBackend(false);
    if (res.ok && res.data) {
      setServerOrgId(res.data.organizationId ?? orgId ?? null);
      setServerActorRole(res.data.actorRole ?? null);
      setServerBookings(res.data.bookings);
      setServerResources(res.data.resources);
      setServerKitchenTickets(res.data.kitchenTickets);
      setServerLedgerEntries(res.data.ledgerEntries);
      setBackendState('live');
      setLastSyncedAt(res.data.syncedAt);
      setFeedback(`${liveCopy.backendBadgeLive} (${res.data.bookings.length})`);
    } else if (res.status === 401) {
      setBackendState('unauthorized');
      setFeedback(liveCopy.signInRequiredMsg);
    } else {
      setBackendState('unconfigured');
      setFeedback(res.message ? `${liveCopy.backendBadgeUnconfigured}: ${res.message}` : liveCopy.backendBadgeUnconfigured);
    }
  };

  const selectedIndustry = useMemo(
    () => NTRIP_INDUSTRIES_50.find((ind) => ind.code === selectedIndustryCode) ?? NTRIP_INDUSTRIES_50[11],
    [selectedIndustryCode]
  );

  const allTabs: Array<{ id: BusinessTab; label: string; icon: typeof BedDouble; opsOnly?: boolean }> = [
    { id: 'overview', label: copy.tabOverview, icon: LayoutDashboard, opsOnly: true },
    { id: 'customer_zero', label: copy.tabCustomerZero, icon: Coffee },
    { id: 'multi_booking', label: liveCopy.tabMultiBooking, icon: CalendarCheck2 },
    { id: 'pms', label: str.tabPms, icon: BedDouble, opsOnly: true },
    { id: 'kitchen', label: str.tabKitchen, icon: ChefHat, opsOnly: true },
    { id: 'spa', label: str.tabSpa, icon: CalendarClock, opsOnly: true },
    { id: 'fleet', label: str.tabFleet, icon: Car, opsOnly: true },
    { id: 'workshops', label: str.tabWorkshops, icon: Ticket, opsOnly: true },
    { id: 'finance', label: str.tabFinance, icon: Receipt, opsOnly: true },
    { id: 'navi', label: str.tabNavi, icon: Sparkles, opsOnly: true },
  ];

  const adaptedSet = useMemo(() => {
    const core = CLUSTER_DEFAULT_TABS[selectedIndustry.cluster] ?? ['kitchen', 'finance', 'navi'];
    return new Set<BusinessTab>(['overview', 'customer_zero', 'multi_booking', ...core]);
  }, [selectedIndustry.cluster]);

  const isLiveOperator =
    isPrivilegedRole ||
    serverActorRole === 'partner_owner' ||
    serverActorRole === 'partner_staff' ||
    serverActorRole === 'finance' ||
    serverActorRole === 'admin' ||
    serverActorRole === 'super_admin';

  const visibleTabs = useMemo(() => {
    if (!isLiveOperator) {
      return allTabs.filter((item) => item.id === 'customer_zero' || item.id === 'multi_booking');
    }
    const basePool = isExperience ? allTabs : allTabs.filter((item) => item.id !== 'navi');
    if (showAllModules) return basePool;
    return basePool.filter((item) => adaptedSet.has(item.id));
  }, [adaptedSet, allTabs, isExperience, isLiveOperator, showAllModules]);

  const cleanRooms = rooms.filter((r) => r.status === 'CLEAN').length;
  const dirtyRooms = rooms.filter((r) => r.status === 'DIRTY').length;
  const openTickets = kitchenTickets.filter((kt) => kt.status !== 'SERVED').length;
  const availableVehicles = fleet.filter((f) => f.status === 'AVAILABLE').length;
  const totalCheckedIn = workshops.reduce((acc, w) => acc + w.checkedIn, 0);

  const filteredLedger = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ledger.filter((e) => {
      if (ledgerFilter !== 'ALL' && e.source !== ledgerFilter) return false;
      if (!q) return true;
      return `${e.source} ${e.description}`.toLowerCase().includes(q);
    });
  }, [ledger, ledgerFilter, searchTerm]);

  const ledgerTotalVnd = filteredLedger.reduce((acc, e) => acc + e.amountVnd, 0);
  const ledgerAvgVnd = filteredLedger.length > 0 ? Math.round(ledgerTotalVnd / filteredLedger.length) : 0;

  const filteredRooms = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rooms.filter((r) => {
      if (roomFilter !== 'ALL' && r.status !== roomFilter) return false;
      if (!q) return true;
      return `${r.code} ${r.type} ${r.guest || ''}`.toLowerCase().includes(q);
    });
  }, [rooms, roomFilter, searchTerm]);

  const filteredTickets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return kitchenTickets.filter((kt) => {
      if (kitchenFilter !== 'ALL' && kt.status !== kitchenFilter) return false;
      if (!q) return true;
      return `${kt.table} ${kt.items} ${kt.channel || ''}`.toLowerCase().includes(q);
    });
  }, [kitchenTickets, kitchenFilter, searchTerm]);

  const filteredFleet = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return fleet.filter((v) => !q || `${v.plate} ${v.model} ${v.renter || ''}`.toLowerCase().includes(q));
  }, [fleet, searchTerm]);

  const filteredWorkshops = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return workshops.filter((w) => !q || `${w.title} ${w.instructor}`.toLowerCase().includes(q));
  }, [workshops, searchTerm]);

  const handleExportCsv = () => {
    const header = 'id,source,description,amount_vnd,provenance,created_at\n';
    const rows = filteredLedger
      .map((e) =>
        [e.id, e.source, e.description, e.amountVnd, e.provenance, e.createdAt]
          .map((cell) => `"${sanitizeCsvCell(cell).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ntrip-business-${selectedBranch}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddRoomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const ok = addRoom({ code: newRoomCode, type: newRoomType, rateVnd: Number(newRoomRate) || 0 });
    setFeedback(ok ? copy.pmsRoomAddedToast : copy.pmsRoomInvalidToast);
    if (ok) setNewRoomCode('');
  };

  const handleCreatePosOrder = (e: FormEvent) => {
    e.preventDefault();
    const total = Math.max(0, Math.round(Number(posTotal) || 0));
    if (!posTable.trim() || !posItems.trim() || total <= 0) return;
    createKitchenOrder(posTable.trim(), posItems.trim(), total, posChannel);
    setFeedback(copy.posOrderCreatedToast);
  };

  const handleSpaBookSubmit = (e: FormEvent) => {
    e.preventDefault();
    const [hh, mm] = spaTime.split(':').map((n) => Number(n) || 0);
    const durMin = Math.max(15, Math.min(240, Number(spaDuration) || 60));
    const startDate = new Date(Date.UTC(2026, 11, 30, hh, mm, 0));
    const endDate = new Date(startDate.getTime() + durMin * 60_000);
    const result = bookSpaAppointment({
      client: spaClient.trim() || 'Guest (Synthetic)',
      service: spaService.trim() || 'Treatment 60m',
      therapist: spaTherapist,
      room: spaRoom,
      startIso: startDate.toISOString(),
      endIso: endDate.toISOString(),
      time: spaTime,
    });
    setFeedback(result.ok ? str.spaBookedMsg : str.spaConflictMsg);
    if (result.ok) setSpaClient('');
  };

  const handleAddFleetSubmit = (e: FormEvent) => {
    e.preventDefault();
    const ok = addFleetUnit({
      plate: fleetPlate,
      model: fleetModel,
      dailyRateVnd: Number(fleetRate) || 0,
      depositVnd: Number(fleetDeposit) || 0,
    });
    if (ok) {
      setFleetPlate('');
      setFeedback(copy.fleetAddedToast);
    }
  };

  const handleAddWorkshopSubmit = (e: FormEvent) => {
    e.preventDefault();
    const ok = addWorkshopSession({
      title: wsTitle,
      instructor: wsInstructor,
      capacity: Number(wsCapacity) || 10,
    });
    if (ok) {
      setWsTitle('');
      setFeedback(copy.wsAddedToast);
    }
  };

  const activeIndustryName = v8Locale === 'vi-VN' ? selectedIndustry.nameVi : selectedIndustry.nameEn;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Top Contextual Bar + 4-Workspace Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WorkspaceSwitcherBar active="business" />
        <div className="flex flex-wrap items-center gap-2">
          {isExperience && (
            <button
              type="button"
              onClick={resetSyntheticOps}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] px-3 h-9 text-xs font-medium text-[#10233F] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {str.btnResetOps}
            </button>
          )}
        </div>
      </div>

      {/* Main Header & Adaptive Business Configurator */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span>NTrip Pro v{NTRIP_PRO_SOURCE_VERSION}</span>
              <span aria-hidden="true">·</span>
              <span className={isExperience ? 'text-amber-700 font-medium' : 'text-emerald-700 font-medium'}>
                {isExperience ? str.syntheticBadge : str.liveModeBadge}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{NTRIP_OFFICIAL_DOMAIN.replace('https://', '')}</span>
              <span aria-hidden="true">·</span>
              <span>
                {copy.roleScopeLabel}: <strong className="text-[#10233F]">{t(getRoleLabelKey(user.role))}</strong>
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#10233F]">{str.businessTitle}</h1>
            <p className="text-sm text-[#64748B]">{copy.profileAdaptedHint}</p>
          </div>
          <Link
            to={lp('/unified')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#10233F] hover:bg-[#172B4D] px-4 h-9 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <Store className="h-3.5 w-3.5" />
            V8 Unified
          </Link>
        </div>

        {/* Adaptive Industry / Scale / Branch Bar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-3 border-t border-[#F1F5F9]">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#475569]">{copy.industryLabel}</span>
            <select
              value={selectedIndustryCode}
              onChange={(e) => {
                const nextCode = e.target.value;
                setIndustryProfile(nextCode);
                const nextInd = NTRIP_INDUSTRIES_50.find((i) => i.code === nextCode);
                if (isExperience && nextInd && !showAllModules) {
                  const firstTab = CLUSTER_DEFAULT_TABS[nextInd.cluster]?.[0] ?? 'overview';
                  setTab(firstTab);
                }
              }}
              className="w-full h-10 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-medium text-[#10233F]"
            >
              {NTRIP_INDUSTRIES_50.map((ind) => (
                <option key={ind.code} value={ind.code}>
                  {ind.code} · {v8Locale === 'vi-VN' ? ind.nameVi : ind.nameEn}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#475569]">{copy.scaleLabel}</span>
            <select
              value={businessScale}
              onChange={(e) => setIndustryProfile(selectedIndustryCode, e.target.value as BusinessScale)}
              className="w-full h-10 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-medium text-[#10233F]"
            >
              <option value="starter">{copy.scaleStarter}</option>
              <option value="growth">{copy.scaleGrowth}</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#475569]">{copy.branchLabel}</span>
            <select
              value={selectedBranch}
              onChange={(e) => setBranch(e.target.value)}
              disabled={businessScale === 'starter'}
              className="w-full h-10 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-medium text-[#10233F] disabled:opacity-60"
            >
              {BRANCH_OPTIONS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1 text-xs">
            <span className="font-medium text-[#475569]">{copy.activeModulesLabel}</span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F1F5F9] h-10">
              <button
                type="button"
                onClick={() => setShowAllModules(false)}
                className={`flex-1 h-full rounded-md text-xs font-medium transition-colors ${
                  !showAllModules ? 'bg-white text-[#10233F] shadow-sm font-semibold' : 'text-[#475569]'
                }`}
              >
                {copy.adaptedModulesToggle}
              </button>
              <button
                type="button"
                onClick={() => setShowAllModules(true)}
                className={`flex-1 h-full rounded-md text-xs font-medium transition-colors ${
                  showAllModules ? 'bg-white text-[#10233F] shadow-sm font-semibold' : 'text-[#475569]'
                }`}
              >
                {copy.allModulesToggle}
              </button>
            </div>
          </div>
        </div>

        {!isExperience && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1">
            <div className="font-semibold">{copy.livePilotTitle}</div>
            <p>{copy.livePilotDesc}</p>
          </div>
        )}

        {isExperience && !isPrivilegedRole && (
          <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-xs text-[#475569]">
            {copy.roleReadOnlyNote}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className="rounded-xl bg-[#10233F] text-white px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2"
          >
            <span>{feedback}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-white/70 hover:text-white px-1">
              ×
            </button>
          </div>
        )}
      </section>

      {/* Responsive SaaS Shell: Desktop Sidebar + Mobile Scrollable Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5 items-start">
        <aside className="rounded-2xl bg-white border border-[#E2E8F0] p-2 lg:sticky lg:top-20">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0" aria-label={str.businessTitle}>
            {visibleTabs.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-2.5 rounded-xl px-3 min-h-[42px] text-xs font-medium whitespace-nowrap shrink-0 lg:w-full text-left transition-colors ${
                    active ? 'bg-[#0066FF] text-white font-semibold' : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#10233F]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {isExperience && (
            <div className="hidden lg:block mt-3 pt-3 border-t border-[#F1F5F9] px-2 space-y-1.5 text-xs text-[#64748B]">
              <div className="font-semibold text-[#10233F]">{activeIndustryName}</div>
              <div className="font-mono text-[11px]">{selectedIndustry.storefrontLayout}</div>
              <div className="text-[11px] leading-relaxed">
                {selectedIndustry.dashboardModules.slice(0, businessScale === 'growth' ? 8 : 4).join(' · ')}
              </div>
            </div>
          )}
        </aside>

        {/* Main Workspace Canvas */}
        <div className="space-y-5 min-w-0">
          {isExperience && tab !== 'customer_zero' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#CBD5E1] bg-white text-xs text-[#10233F] focus:outline-none focus:border-[#0066FF]"
                />
              </div>
            </div>
          )}

          {/* OVERVIEW */}
          {isExperience && tab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
                  <div className="text-xs text-[#64748B]">{str.kpiCleanRooms}</div>
                  <div className="text-2xl font-bold text-[#10233F] tabular-nums">
                    {cleanRooms}/{rooms.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
                  <div className="text-xs text-[#64748B]">{str.kpiKitchenTickets}</div>
                  <div className="text-2xl font-bold text-[#10233F] tabular-nums">{openTickets}</div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
                  <div className="text-xs text-[#64748B]">{str.kpiAvailableFleet}</div>
                  <div className="text-2xl font-bold text-[#10233F] tabular-nums">
                    {availableVehicles}/{fleet.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
                  <div className="text-xs text-[#64748B]">{str.kpiWorkshopCheckins}</div>
                  <div className="text-2xl font-bold text-[#10233F] tabular-nums">{totalCheckedIn}</div>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#10233F]">{copy.finRevenueTotal}</h2>
                  <button
                    type="button"
                    onClick={() => setTab('finance')}
                    className="text-xs font-semibold text-[#0066FF] hover:underline"
                  >
                    {str.tabFinance}
                  </button>
                </div>
                <div className="text-2xl font-bold text-[#10233F] tabular-nums">
                  {formatCurrencyV8(ledgerTotalVnd, currency, v8Locale).displayFormatted}
                </div>
                <p className="text-xs text-[#64748B]">{str.payosVndNotice}</p>
                <div className="divide-y divide-[#F1F5F9] text-xs pt-1">
                  {ledger.slice(0, 5).map((e) => (
                    <div key={e.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[#0066FF] mr-2">{e.source}</span>
                        <span className="text-[#10233F]">{e.description}</span>
                      </div>
                      <span className="font-semibold text-[#10233F] tabular-nums shrink-0">
                        {formatCurrencyV8(e.amountVnd, currency, v8Locale).displayFormatted}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CUSTOMER ZERO — 5 ACCEPTANCE BLUEPRINTS */}
          {tab === 'customer_zero' && (() => {
            const blueprint = getCustomerZeroBlueprint(activeCzId);
            const branch = blueprint.branch;
            const draftTotalVnd = blueprint.offerings.reduce(
              (sum, item) => sum + (roarCart[item.id] || 0) * item.priceVnd,
              0
            );
            const draftItemCount = blueprint.offerings.reduce(
              (sum, item) => sum + (roarCart[item.id] || 0),
              0
            );
            const shareUrl = `${NTRIP_OFFICIAL_DOMAIN}${lp(`/business?pilot=${blueprint.slug}`)}`;

            const handleCopyShare = async () => {
              try {
                await navigator.clipboard.writeText(shareUrl);
                setRoarOrderNote(czCopy.copiedLinkMsg);
              } catch {
                setRoarOrderNote(`${czCopy.copyLinkBtn}: ${shareUrl}`);
              }
            };

            return (
              <div className="space-y-5">
                {/* 5 Blueprint Selector Strip */}
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-[#475569]">{czCopy.selectorLabel}</div>
                  <div className="flex flex-wrap gap-2">
                    {CUSTOMER_ZERO_BLUEPRINTS_V85.map((bp) => {
                      const active = bp.id === blueprint.id;
                      return (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={() => {
                            setActiveCzId(bp.id);
                            setRoarCart({});
                            setRoarOrderNote(null);
                          }}
                          className={`px-3.5 h-9 rounded-xl text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#10233F] text-white'
                              : 'bg-[#F1F5F9] text-[#475569] hover:text-[#10233F]'
                          }`}
                        >
                          {bp.brandName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                        <span className="font-semibold text-amber-800">{copy.roarDraftBadge}</span>
                        <span aria-hidden="true">·</span>
                        <span>{copy.roarPaymentsOffBadge}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0066FF] font-medium">{copy.roarCustomerZeroBadge}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{blueprint.industryCode}</span>
                      </div>
                      <h2 className="text-xl font-bold text-[#10233F]">{blueprint.brandName}</h2>
                      <p className="text-xs text-[#475569]">
                        {czCopy.legalEntityLabel}: <strong className="text-[#10233F]">{blueprint.legalEntityNote}</strong>
                      </p>
                      <p className="text-xs text-[#64748B]">{blueprint.tagline[v8Locale]}</p>
                      <p className="text-xs text-[#0066FF] font-medium">{blueprint.workflowSummary[v8Locale]}</p>
                      <div className="text-xs text-[#475569] flex flex-wrap gap-x-4 gap-y-1 pt-1">
                        <span>{branch.address}</span>
                        <span className="tabular-nums">{branch.openingHours}</span>
                        <span>{branch.capacityLabel}</span>
                        <span className="font-mono">
                          {branch.lat.toFixed(4)}, {branch.lng.toFixed(4)}
                        </span>
                      </div>
                    </div>
                    <Link
                      to={lp(`/map?focus=${blueprint.slug}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] hover:border-[#0066FF] px-3.5 h-9 text-xs font-semibold text-[#10233F] whitespace-nowrap"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#0066FF]" />
                      {copy.roarMapBtn}
                    </Link>
                  </div>

                  {roarOrderNote && (
                    <div
                      role="status"
                      className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center justify-between gap-2"
                    >
                      <span className="break-all">{roarOrderNote}</span>
                      <button type="button" onClick={() => setRoarOrderNote(null)} className="text-emerald-700 hover:text-emerald-900">
                        ×
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                  <div className="xl:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {blueprint.offerings.map((item) => {
                      const qty = roarCart[item.id] || 0;
                      return (
                        <div key={item.id} className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden flex flex-col">
                          {item.imageUrl ? (
                            <MenuThumb src={item.imageUrl} alt={item.name[v8Locale]} />
                          ) : (
                            <CoffeeImageFallback title={item.name[v8Locale]} />
                          )}
                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="text-sm font-bold text-[#10233F]">{item.name[v8Locale]}</h3>
                                <span className="text-xs font-semibold text-[#0066FF] tabular-nums shrink-0">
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
                                    onClick={() =>
                                      setRoarCart((prev) => ({
                                        ...prev,
                                        [item.id]: Math.max(0, (prev[item.id] || 0) - 1),
                                      }))
                                    }
                                    className="h-9 w-9 rounded-lg border border-[#CBD5E1] text-xs font-bold"
                                  >
                                    -
                                  </button>
                                )}
                                {qty > 0 && <span className="w-5 text-center text-xs font-bold tabular-nums">{qty}</span>}
                                <button
                                  type="button"
                                  onClick={() => setRoarCart((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 1 }))}
                                  className="h-9 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-semibold hover:bg-[#0052CC]"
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
                    {/* Real Scannable ISO/IEC 18004 QR Code & Share Card */}
                    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
                      <h3 className="text-sm font-bold text-[#10233F]">{czCopy.qrCardTitle}</h3>
                      <div className="flex items-center gap-3">
                        <StandardQrCode
                          value={shareUrl}
                          size={96}
                          label={`${blueprint.brandName} QR`}
                          downloadFileName={`${blueprint.slug}-qr.png`}
                          showDownload
                          downloadLabel={liveCopy.qrDownloadLabel}
                        />
                        <div className="space-y-2 min-w-0 flex-1">
                          <p className="text-[11px] text-[#64748B] leading-relaxed">{czCopy.qrOfflineNote}</p>
                          <button
                            type="button"
                            onClick={handleCopyShare}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#CBD5E1] hover:border-[#0066FF] text-xs font-semibold text-[#10233F]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {czCopy.copyLinkBtn}
                          </button>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-[#F1F5F9] text-xs text-[#475569] flex items-center justify-between gap-2">
                        <span>{czCopy.promoDraftLabel}:</span>
                        <span className="font-mono font-semibold text-[#10233F]">
                          {blueprint.promoDraft.code} ({blueprint.promoDraft.discountLabel})
                        </span>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
                      <h3 className="text-sm font-bold text-[#10233F]">{copy.roarQrOrderTitle}</h3>
                      <div className="flex items-center justify-between text-xs text-[#475569] tabular-nums">
                        <span>
                          {draftItemCount} {copy.itemsUnit}
                        </span>
                        <strong className="text-[#10233F]">
                          {formatCurrencyV8(draftTotalVnd, currency, v8Locale).displayFormatted}
                        </strong>
                      </div>
                      <button
                        type="button"
                        disabled={draftItemCount === 0}
                        onClick={() => {
                          const summary = blueprint.offerings
                            .filter((m) => (roarCart[m.id] || 0) > 0)
                            .map((m) => `${roarCart[m.id]}x ${m.name[v8Locale]}`)
                            .join(', ');
                          if (isExperience) {
                            createKitchenOrder(blueprint.branch.code, summary, draftTotalVnd, 'QR_ORDER');
                          }
                          setRoarOrderNote(
                            `${copy.roarOrderQueuedMsg} (${blueprint.brandName} · ${draftItemCount} · ${formatCurrencyV8(draftTotalVnd, currency, v8Locale).displayFormatted})`
                          );
                          setRoarCart({});
                        }}
                        className="w-full h-10 rounded-lg bg-[#10233F] hover:bg-[#0066FF] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
                      >
                        {copy.roarSimulateOrderBtn}
                      </button>
                    </div>

                    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
                      <h3 className="text-sm font-bold text-[#10233F]">{copy.roarTableBookingTitle}</h3>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={roarTableGuests}
                          onChange={(e) => setRoarTableGuests(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                          className="h-10 rounded-lg border border-[#CBD5E1] px-2.5 tabular-nums"
                        />
                        <input
                          type="time"
                          value={roarTableTime}
                          onChange={(e) => setRoarTableTime(e.target.value)}
                          className="h-10 rounded-lg border border-[#CBD5E1] px-2.5 tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setRoarOrderNote(`${copy.roarTableSavedMsg} (${blueprint.brandName} · ${roarTableGuests} ${copy.guestsUnit} · ${roarTableTime})`)
                        }
                        className="w-full h-10 rounded-lg border border-[#CBD5E1] hover:border-[#0066FF] text-[#10233F] text-xs font-semibold"
                      >
                        {copy.roarPreviewHoldBtn}
                      </button>
                    </div>

                    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2">
                      <h3 className="text-sm font-bold text-[#10233F]">{copy.roarReadinessTitle}</h3>
                      <ul className="space-y-1.5 text-xs">
                        {blueprint.readinessChecklist.map((item) => (
                          <li key={item.id} className="flex items-start gap-2">
                            <span className={`font-bold ${item.ready ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {item.ready ? '✓' : '○'}
                            </span>
                            <span className="text-[#475569]">{item.label[v8Locale]}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* MULTI-SERVICE ATOMIC BOOKING & SERVER SYNC */}
          {tab === 'multi_booking' && (
            <MultiServiceBookingPanel
              v8Locale={v8Locale}
              currency={currency}
              isExperience={isExperience}
              isSignedIn={user.isSignedIn}
              serverOrgId={serverOrgId}
              serverActorRole={serverActorRole}
              serverBookings={serverBookings}
              serverResources={serverResources}
              serverKitchenTickets={serverKitchenTickets}
              serverLedgerEntries={serverLedgerEntries}
              backendState={backendState}
              syncing={syncingBackend}
              lastSyncedAt={lastSyncedAt}
              onSyncNow={(orgId, branchId) => {
                void handleSyncBackend(orgId, branchId);
              }}
              onNotify={(msg) => setFeedback(msg)}
            />
          )}

          {/* LIVE_PILOT SERVER-BACKED OPERATIONAL MODULES (authorized partners/admins) */}
          {!isExperience &&
            isLiveOperator &&
            (['overview', 'pms', 'kitchen', 'spa', 'fleet', 'workshops', 'finance'] as readonly string[]).includes(tab) && (
              <LiveBusinessOpsSection
                module={tab as LiveOpsModule}
                v8Locale={v8Locale}
                currency={currency}
                organizationId={serverOrgId}
                branchId={serverResources[0]?.branch_id ?? null}
                actorRole={serverActorRole ?? user.role}
                backendState={backendState}
                syncing={syncingBackend}
                bookings={serverBookings}
                resources={serverResources}
                kitchenTickets={serverKitchenTickets}
                ledgerEntries={serverLedgerEntries}
                onSyncNow={(orgId, branchId) => {
                  void handleSyncBackend(orgId, branchId);
                }}
                onNotify={(msg) => setFeedback(msg)}
              />
            )}

          {/* PMS & ROOMS */}
          {isExperience && tab === 'pms' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddRoomSubmit}
                className="rounded-2xl bg-white border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
              >
                <input
                  value={newRoomCode}
                  onChange={(e) => setNewRoomCode(e.target.value)}
                  placeholder={copy.pmsRoomCode}
                  className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                />
                <input
                  value={newRoomType}
                  onChange={(e) => setNewRoomType(e.target.value)}
                  placeholder={copy.pmsRoomType}
                  className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                />
                <input
                  type="number"
                  min={100000}
                  step={50000}
                  value={newRoomRate}
                  onChange={(e) => setNewRoomRate(e.target.value)}
                  placeholder={copy.pmsNightlyRate}
                  className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs tabular-nums"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {copy.pmsAddRoom}
                </button>
              </form>

              <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#F1F5F9] w-fit">
                {(['ALL', 'CLEAN', 'OCCUPIED', 'DIRTY', 'MAINTENANCE'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setRoomFilter(status)}
                    className={`px-3 h-8 rounded-md text-xs font-medium transition-colors ${
                      roomFilter === status ? 'bg-white text-[#10233F] shadow-sm font-semibold' : 'text-[#475569]'
                    }`}
                  >
                    {status === 'ALL' ? copy.filterAll : status}
                  </button>
                ))}
              </div>

              {filteredRooms.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-8 text-center text-xs text-[#64748B]">
                  {copy.emptyState}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredRooms.map((r) => (
                    <div key={r.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-lg font-bold text-[#10233F] tabular-nums">#{r.code}</div>
                          <div className="text-xs text-[#64748B]">{r.type}</div>
                        </div>
                        <span className="text-xs font-semibold text-[#0066FF]">{r.status}</span>
                      </div>
                      <div className="text-xs text-[#475569] space-y-0.5 tabular-nums">
                        <div>{formatCurrencyV8(r.rateVnd, currency, v8Locale).displayFormatted}</div>
                        <div>
                          {copy.pmsFolioLabel}:{' '}
                          <strong className="text-[#10233F]">
                            {formatCurrencyV8(r.folioVnd, currency, v8Locale).displayFormatted}
                          </strong>
                        </div>
                        {r.guest && <div className="text-[#10233F] font-medium truncate">{r.guest}</div>}
                      </div>

                      {r.status === 'CLEAN' && (
                        <div className="flex gap-2">
                          <input
                            value={guestDraftByRoom[r.id] || ''}
                            onChange={(e) => setGuestDraftByRoom((prev) => ({ ...prev, [r.id]: e.target.value }))}
                            placeholder={copy.pmsGuestName}
                            className="flex-1 min-w-0 h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const ok = checkInRoomGuest(r.id, guestDraftByRoom[r.id] || 'Guest (Synthetic)');
                              if (ok) {
                                setGuestDraftByRoom((prev) => ({ ...prev, [r.id]: '' }));
                                setFeedback(copy.pmsCheckedInToast);
                              }
                            }}
                            className="h-9 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-semibold whitespace-nowrap"
                          >
                            {copy.pmsCheckIn}
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => cycleRoomStatus(r.id)}
                          className="h-9 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold transition-colors"
                        >
                          {str.btnCycleStatus}
                        </button>
                        {r.status === 'OCCUPIED' ? (
                          <button
                            type="button"
                            onClick={() => {
                              const res = checkOutRoom(r.id);
                              if (res.ok) {
                                setFeedback(
                                  `${copy.pmsCheckedOutToast} (${formatCurrencyV8(res.settledVnd, currency, v8Locale).displayFormatted})`
                                );
                              }
                            }}
                            className="h-9 rounded-lg border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#10233F] text-xs font-semibold"
                          >
                            {copy.pmsCheckOut}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const ok = postRoomFolioCharge(
                                r.id,
                                150_000,
                                'Minibar / Laundry',
                                `folio-${r.id}-${r.folioVnd}`
                              );
                              if (ok) setFeedback(str.folioPostedMsg);
                            }}
                            className="h-9 rounded-lg border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#10233F] text-xs font-semibold"
                          >
                            {str.btnPostFolio}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* POS & KITCHEN / QR */}
          {isExperience && tab === 'kitchen' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreatePosOrder}
                className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3"
              >
                <div className="text-sm font-bold text-[#10233F]">{copy.posQuickOrderTitle}</div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    value={posTable}
                    onChange={(e) => setPosTable(e.target.value)}
                    placeholder={copy.tableLabel}
                    className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                  />
                  <select
                    value={posChannel}
                    onChange={(e) => setPosChannel(e.target.value as KitchenChannel)}
                    className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs"
                  >
                    <option value="DINE_IN">{copy.posChannelDineIn}</option>
                    <option value="QR_ORDER">{copy.posChannelQr}</option>
                    <option value="TAKEAWAY">{copy.posChannelTakeaway}</option>
                  </select>
                  <input
                    value={posItems}
                    onChange={(e) => setPosItems(e.target.value)}
                    placeholder={copy.posOrderItemsPlaceholder}
                    className="sm:col-span-2 h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={posTotal}
                      onChange={(e) => setPosTotal(e.target.value)}
                      placeholder={copy.posOrderTotalPlaceholder}
                      className="flex-1 min-w-0 h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs tabular-nums"
                    />
                    <button
                      type="submit"
                      className="h-10 px-4 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {copy.posSubmitOrder}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9] text-xs">
                  <span className="text-[#64748B] font-medium">{str.splitBillLabel} (265,000 VND):</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={splitGuests}
                    onChange={(e) => setSplitGuests(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                    className="w-14 h-8 rounded-lg border border-[#CBD5E1] px-2 text-center font-semibold tabular-nums"
                  />
                  <span className="font-mono text-[#10233F]">
                    [{splitBillExactVnd(265_000, splitGuests).map((v) => v.toLocaleString()).join(' / ')}]
                  </span>
                </div>
              </form>

              <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#F1F5F9] w-fit">
                {(['ALL', 'NEW', 'PREPARING', 'READY', 'SERVED'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setKitchenFilter(status)}
                    className={`px-3 h-8 rounded-md text-xs font-medium transition-colors ${
                      kitchenFilter === status ? 'bg-white text-[#10233F] shadow-sm font-semibold' : 'text-[#475569]'
                    }`}
                  >
                    {status === 'ALL' ? copy.filterAll : status}
                  </button>
                ))}
              </div>

              {filteredTickets.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-8 text-center text-xs text-[#64748B]">
                  {copy.emptyState}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredTickets.map((kt) => (
                    <div key={kt.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-bold text-[#10233F]">
                          {kt.table}{' '}
                          <span className="text-xs font-normal text-[#64748B]">· {kt.channel || 'DINE_IN'}</span>
                        </div>
                        <span className="text-xs font-semibold text-amber-700">{kt.status}</span>
                      </div>
                      <p className="text-xs text-[#475569]">{kt.items}</p>
                      <div className="text-sm font-bold text-[#10233F] tabular-nums">
                        {formatCurrencyV8(kt.totalVnd, currency, v8Locale).displayFormatted}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={kt.status === 'SERVED'}
                          onClick={() => advanceKitchenTicket(kt.id)}
                          className="flex-1 h-9 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
                        >
                          {kt.status === 'SERVED' ? 'SERVED' : str.btnAdvanceStatus}
                        </button>
                        <button
                          type="button"
                          aria-label={copy.posVoidOrder}
                          onClick={() => {
                            voidKitchenTicket(kt.id);
                            setFeedback(copy.posOrderVoidedToast);
                          }}
                          className="h-9 px-3 rounded-lg border border-[#CBD5E1] hover:bg-rose-50 hover:text-rose-700 text-[#64748B]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SPA & APPOINTMENTS */}
          {isExperience && tab === 'spa' && (
            <div className="space-y-4">
              <form
                onSubmit={handleSpaBookSubmit}
                className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3"
              >
                <div className="text-sm font-bold text-[#10233F]">{copy.spaNewBookingTitle}</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  <input
                    value={spaClient}
                    onChange={(e) => setSpaClient(e.target.value)}
                    placeholder={copy.spaClientPlaceholder}
                    className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                  />
                  <input
                    value={spaService}
                    onChange={(e) => setSpaService(e.target.value)}
                    placeholder={copy.spaServicePlaceholder}
                    className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                  />
                  <select
                    value={spaTherapist}
                    onChange={(e) => setSpaTherapist(e.target.value)}
                    className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs"
                  >
                    <option value="Staff-01">Staff-01</option>
                    <option value="Staff-02">Staff-02</option>
                    <option value="Staff-03">Staff-03</option>
                  </select>
                  <select
                    value={spaRoom}
                    onChange={(e) => setSpaRoom(e.target.value)}
                    className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs"
                  >
                    <option value="R-A">R-A</option>
                    <option value="R-B">R-B</option>
                    <option value="R-C">R-C</option>
                  </select>
                  <input
                    type="time"
                    value={spaTime}
                    onChange={(e) => setSpaTime(e.target.value)}
                    className="h-10 rounded-lg border border-[#CBD5E1] px-2.5 text-xs tabular-nums"
                  />
                  <button
                    type="submit"
                    className="h-10 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold"
                  >
                    {str.btnBookSpa}
                  </button>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#64748B]">
                  <span>{copy.spaDurationLabel}:</span>
                  <select
                    value={spaDuration}
                    onChange={(e) => setSpaDuration(e.target.value)}
                    className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs tabular-nums text-[#10233F]"
                  >
                    <option value="30">30</option>
                    <option value="60">60</option>
                    <option value="90">90</option>
                    <option value="120">120</option>
                  </select>
                </div>
              </form>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
                {spaAppointments.map((a) => (
                  <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#10233F] tabular-nums">
                        {a.time} · {a.service}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {a.client} · {a.therapist} · {a.room}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSpaCheckIn(a.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 h-9 text-xs font-semibold ${
                          a.checkedIn ? 'bg-emerald-600 text-white' : 'bg-[#F1F5F9] text-[#10233F]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {a.checkedIn ? str.btnCheckedIn : str.btnCheckIn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          cancelSpaAppointment(a.id);
                          setFeedback(copy.spaCancelledToast);
                        }}
                        className="h-9 px-3 rounded-lg border border-[#CBD5E1] hover:bg-rose-50 hover:text-rose-700 text-xs font-medium text-[#64748B]"
                      >
                        {copy.spaCancelBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FLEET & MOBILITY */}
          {isExperience && tab === 'fleet' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddFleetSubmit}
                className="rounded-2xl bg-white border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-5 gap-2"
              >
                <input
                  value={fleetPlate}
                  onChange={(e) => setFleetPlate(e.target.value)}
                  placeholder={copy.fleetPlatePlaceholder}
                  className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs font-mono"
                />
                <input
                  value={fleetModel}
                  onChange={(e) => setFleetModel(e.target.value)}
                  placeholder={copy.fleetModelPlaceholder}
                  className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                />
                <input
                  type="number"
                  min={50000}
                  step={10000}
                  value={fleetRate}
                  onChange={(e) => setFleetRate(e.target.value)}
                  className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={fleetDeposit}
                  onChange={(e) => setFleetDeposit(e.target.value)}
                  className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs tabular-nums"
                />
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold"
                >
                  {copy.fleetAddVehicle}
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredFleet.map((v) => (
                  <div key={v.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#10233F] font-mono">{v.plate}</span>
                      <span className="text-xs font-semibold text-[#0066FF]">{v.status}</span>
                    </div>
                    <div className="text-xs text-[#64748B]">{v.model}</div>
                    <div className="text-xs text-[#475569] tabular-nums space-y-0.5">
                      <div className="font-bold text-[#10233F]">
                        {formatCurrencyV8(v.dailyRateVnd, currency, v8Locale).displayFormatted} {copy.perDay}
                      </div>
                      <div>
                        {copy.deposit}: {formatCurrencyV8(v.depositVnd, currency, v8Locale).displayFormatted}
                      </div>
                      {v.renter && <div className="text-[#10233F] font-medium">{v.renter}</div>}
                    </div>

                    {v.status === 'AVAILABLE' && (
                      <div className="flex gap-1.5">
                        <input
                          value={renterDraftByUnit[v.id] || ''}
                          onChange={(e) => setRenterDraftByUnit((prev) => ({ ...prev, [v.id]: e.target.value }))}
                          placeholder={copy.fleetRenterPlaceholder}
                          className="flex-1 min-w-0 h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={daysDraftByUnit[v.id] || 1}
                          onChange={(e) =>
                            setDaysDraftByUnit((prev) => ({ ...prev, [v.id]: Math.max(1, Number(e.target.value) || 1) }))
                          }
                          className="w-12 h-9 rounded-lg border border-[#CBD5E1] px-1.5 text-center text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const ok = rentFleetUnit(
                              v.id,
                              renterDraftByUnit[v.id] || 'Guest (Synthetic)',
                              daysDraftByUnit[v.id] || 1
                            );
                            if (ok) {
                              setRenterDraftByUnit((prev) => ({ ...prev, [v.id]: '' }));
                              setFeedback(copy.fleetRentedToast);
                            }
                          }}
                          className="h-9 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-semibold whitespace-nowrap"
                        >
                          {copy.fleetRentBtn}
                        </button>
                      </div>
                    )}

                    {v.status === 'RENTED' ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            returnFleetUnit(v.id, true);
                            setFeedback(copy.fleetReturnedToast);
                          }}
                          className="h-9 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                        >
                          {copy.fleetReturnClean}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            returnFleetUnit(v.id, false);
                            setFeedback(copy.fleetReturnedToast);
                          }}
                          className="h-9 rounded-lg border border-[#CBD5E1] text-amber-700 text-xs font-semibold"
                        >
                          {copy.fleetReturnIssue}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => cycleFleetStatus(v.id)}
                        className="w-full h-9 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold"
                      >
                        {str.btnCycleStatus}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* WORKSHOPS & EVENTS QR */}
          {isExperience && tab === 'workshops' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddWorkshopSubmit}
                className="rounded-2xl bg-white border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
              >
                <input
                  value={wsTitle}
                  onChange={(e) => setWsTitle(e.target.value)}
                  placeholder={copy.wsSessionPlaceholder}
                  className="sm:col-span-2 h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                />
                <input
                  value={wsInstructor}
                  onChange={(e) => setWsInstructor(e.target.value)}
                  placeholder={copy.wsInstructorPlaceholder}
                  className="h-10 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={wsCapacity}
                    onChange={(e) => setWsCapacity(e.target.value)}
                    placeholder={copy.wsCapacityPlaceholder}
                    className="w-20 h-10 rounded-lg border border-[#CBD5E1] px-2.5 text-xs tabular-nums"
                  />
                  <button
                    type="submit"
                    className="flex-1 h-10 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {copy.addBtn}
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredWorkshops.map((w) => {
                  const pct = w.capacity > 0 ? Math.min(100, Math.round((w.booked / w.capacity) * 100)) : 0;
                  return (
                    <div key={w.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                      <div>
                        <div className="text-base font-bold text-[#10233F]">{w.title}</div>
                        <div className="text-xs text-[#64748B] tabular-nums">
                          {w.instructor} · {w.booked}/{w.capacity} ({pct}%)
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                        <div className="h-full bg-[#0066FF]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-sm font-bold text-emerald-700 tabular-nums">
                        QR: {w.checkedIn}/{w.booked}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={w.booked >= w.capacity}
                          onClick={() => {
                            if (bookWorkshopSeat(w.id)) setFeedback(copy.wsBookedToast);
                          }}
                          className="h-9 px-3.5 rounded-lg border border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-semibold text-[#10233F]"
                        >
                          {w.booked >= w.capacity ? copy.wsBookedFull : copy.wsBookSeatBtn}
                        </button>
                        <button
                          type="button"
                          disabled={w.checkedIn >= w.booked}
                          onClick={() => checkInWorkshopSeat(w.id)}
                          className="h-9 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-xs font-semibold"
                        >
                          {str.btnCheckIn}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* FINANCE LEDGER & CSV */}
          {isExperience && tab === 'finance' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
                  <div className="text-xs text-[#64748B]">{copy.finRevenueTotal}</div>
                  <div className="text-xl font-bold text-[#10233F] tabular-nums">
                    {formatCurrencyV8(ledgerTotalVnd, currency, v8Locale).displayFormatted}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
                  <div className="text-xs text-[#64748B]">{copy.finEntriesCount}</div>
                  <div className="text-xl font-bold text-[#10233F] tabular-nums">{filteredLedger.length}</div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
                  <div className="text-xs text-[#64748B]">{copy.finAvgTicket}</div>
                  <div className="text-xl font-bold text-[#10233F] tabular-nums">
                    {formatCurrencyV8(ledgerAvgVnd, currency, v8Locale).displayFormatted}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#F1F5F9]">
                    {[
                      { id: 'ALL' as const, label: copy.finAllSources },
                      { id: 'PMS_FOLIO' as const, label: copy.finSourcePms },
                      { id: 'POS_ORDER' as const, label: copy.finSourcePos },
                      { id: 'FLEET_RENTAL' as const, label: copy.finSourceFleet },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLedgerFilter(opt.id)}
                        className={`px-3 h-8 rounded-md text-xs font-medium ${
                          ledgerFilter === opt.id ? 'bg-white text-[#10233F] shadow-sm font-semibold' : 'text-[#475569]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#10233F] text-white px-4 h-9 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {str.btnExportCsv}
                  </button>
                </div>
                <p className="text-xs text-[#64748B]">{str.payosVndNotice}</p>
                {filteredLedger.length === 0 ? (
                  <p className="text-xs text-[#64748B]">{str.ledgerEmptyMsg}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                        <tr>
                          <th className="py-2 pr-3 font-medium">{copy.channelLabel}</th>
                          <th className="py-2 pr-3 font-medium">{copy.tableLabel}</th>
                          <th className="py-2 text-right font-medium">{copy.totalLabel}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {filteredLedger.map((e) => (
                          <tr key={e.id} className="hover:bg-[#F8FAFC]">
                            <td className="py-2.5 pr-3 font-mono text-[#0066FF] whitespace-nowrap">{e.source}</td>
                            <td className="py-2.5 pr-3 text-[#10233F]">{e.description}</td>
                            <td className="py-2.5 text-right font-semibold text-[#10233F] tabular-nums whitespace-nowrap">
                              {formatCurrencyV8(e.amountVnd, currency, v8Locale).displayFormatted}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* NAVI BUSINESS BRIEF */}
          {isExperience && tab === 'navi' && (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-[#10233F]">
                <TrendingUp className="h-5 w-5 text-[#0066FF]" />
                {str.tabNavi}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-1.5">
                  <div className="font-semibold text-emerald-700">{copy.naviVerifiedFact}</div>
                  <p className="text-[#475569] tabular-nums leading-relaxed">
                    {copy.naviFactRooms}: {cleanRooms}/{rooms.length} · {str.kpiKitchenTickets}: {openTickets} ·{' '}
                    {formatCurrencyV8(ledgerTotalVnd, currency, v8Locale).displayFormatted}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-1.5">
                  <div className="font-semibold text-[#0066FF]">{copy.naviRecommendation}</div>
                  <p className="text-[#475569] leading-relaxed">
                    {dirtyRooms > 0
                      ? copy.naviRecHousekeeping
                      : openTickets > 0
                        ? copy.naviRecKitchen
                        : copy.naviRecAllClear}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-1.5">
                  <div className="font-semibold text-amber-700">{copy.naviSafetyGuard}</div>
                  <p className="text-[#475569] leading-relaxed">{str.payosVndNotice}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
