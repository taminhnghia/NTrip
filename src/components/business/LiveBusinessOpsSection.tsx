import { useMemo, useState, type FormEvent } from 'react';
import { Download, Plus, RefreshCw } from 'lucide-react';
import { BUSINESS_OS_LIVE_COPY } from '@/core/v8/businessOsLiveI18n';
import { formatCurrencyV8, type CurrencyV8 } from '@/core/v8/currencyV8';
import type { UnifiedLocaleCode } from '@/core/v8/i18nV8';
import {
  advanceServerKitchenTicket,
  createServerKitchenTicket,
  createServerResource,
  postServerLedger,
  updateServerResourceStatus,
  type BosBookingRecord,
  type BosKitchenChannel,
  type BosKitchenStatus,
  type BosKitchenTicketRecord,
  type BosLedgerEntryRecord,
  type BosLedgerSource,
  type BosResourceRecord,
  type BosResourceStatus,
  type BosServiceKind,
} from '@/services/businessOsApiClient';
import {
  clearPendingIdempotencyKey,
  getOrCreatePendingIdempotencyKey,
} from '@/utils/bookingIdempotency';
import { sanitizeCsvCell } from '@/utils/csv';

export type LiveOpsModule = 'overview' | 'pms' | 'kitchen' | 'spa' | 'fleet' | 'workshops' | 'finance';

interface LiveBusinessOpsSectionProps {
  module: LiveOpsModule;
  v8Locale: UnifiedLocaleCode;
  currency: CurrencyV8;
  organizationId: string | null;
  branchId: string | null;
  actorRole: string | null;
  backendState: 'idle' | 'live' | 'unconfigured' | 'unauthorized';
  syncing: boolean;
  bookings: BosBookingRecord[];
  resources: BosResourceRecord[];
  kitchenTickets: BosKitchenTicketRecord[];
  ledgerEntries: BosLedgerEntryRecord[];
  onSyncNow: (orgId?: string, branchId?: string) => void;
  onNotify: (msg: string) => void;
}

const NEXT_KITCHEN: Partial<Record<BosKitchenStatus, BosKitchenStatus>> = {
  NEW: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
};

const MODULE_KINDS: Record<Exclude<LiveOpsModule, 'overview' | 'kitchen' | 'finance'>, BosServiceKind[]> = {
  pms: ['ROOM'],
  spa: ['SPA_ROOM', 'STAFF'],
  fleet: ['VEHICLE'],
  workshops: ['WORKSHOP', 'TOUR'],
};

const STATUS_CHOICES: BosResourceStatus[] = ['AVAILABLE', 'CLEAN', 'OCCUPIED', 'DIRTY', 'RENTED', 'MAINTENANCE', 'INACTIVE'];

function isUuid(val: string | null | undefined): val is string {
  return typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());
}

export function LiveBusinessOpsSection({
  module,
  v8Locale,
  currency,
  organizationId,
  branchId,
  actorRole,
  backendState,
  syncing,
  bookings,
  resources,
  kitchenTickets,
  ledgerEntries,
  onSyncNow,
  onNotify,
}: LiveBusinessOpsSectionProps) {
  const copy = BUSINESS_OS_LIVE_COPY[v8Locale];
  const isOwnerOrAdmin = actorRole === 'partner_owner' || actorRole === 'admin' || actorRole === 'super_admin';
  const canViewLedger = isOwnerOrAdmin || actorRole === 'finance';
  const canOperate = isOwnerOrAdmin || actorRole === 'partner_staff';

  const [resCode, setResCode] = useState('');
  const [resKind, setResKind] = useState<BosServiceKind>(
    module === 'pms' ? 'ROOM' : module === 'spa' ? 'SPA_ROOM' : module === 'fleet' ? 'VEHICLE' : 'WORKSHOP'
  );
  const [resName, setResName] = useState('');
  const [resCapacity, setResCapacity] = useState('1');
  const [resPrice, setResPrice] = useState('0');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [ticketTable, setTicketTable] = useState('');
  const [ticketChannel, setTicketChannel] = useState<BosKitchenChannel>('DINE_IN');
  const [ticketItems, setTicketItems] = useState('');
  const [ticketTotal, setTicketTotal] = useState('0');

  const [ledgerSource, setLedgerSource] = useState<BosLedgerSource>('POS_ORDER');
  const [ledgerDesc, setLedgerDesc] = useState('');
  const [ledgerAmount, setLedgerAmount] = useState('');

  const effectiveOrg = isUuid(organizationId) ? organizationId : null;
  const effectiveBranch = isUuid(branchId) ? branchId : isUuid(resources[0]?.branch_id) ? resources[0].branch_id : null;

  const filteredResources = useMemo(() => {
    if (module === 'overview' || module === 'kitchen' || module === 'finance') return resources;
    const kinds = MODULE_KINDS[module];
    return resources.filter((r) => kinds.includes(r.resource_kind));
  }, [module, resources]);

  const totalLedgerVnd = useMemo(
    () => ledgerEntries.reduce((sum, entry) => sum + (Number(entry.amount_vnd) || 0), 0),
    [ledgerEntries]
  );

  const openKitchenCount = useMemo(
    () => kitchenTickets.filter((kt) => kt.status !== 'SERVED' && kt.status !== 'VOIDED').length,
    [kitchenTickets]
  );

  const handleCreateResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveOrg || !effectiveBranch) {
      onNotify(`${copy.bookingErrorMsg}: ${copy.orgIdLabel} / ${copy.branchIdLabel}`);
      return;
    }
    setBusyId('create-res');
    const res = await createServerResource({
      organizationId: effectiveOrg,
      branchId: effectiveBranch,
      resourceCode: resCode.trim(),
      resourceKind: resKind,
      displayName: resName.trim(),
      capacity: Math.max(1, Math.round(Number(resCapacity) || 1)),
      basePriceVnd: Math.max(0, Math.round(Number(resPrice) || 0)),
    });
    setBusyId(null);
    if (res.ok) {
      setResCode('');
      setResName('');
      onNotify(copy.resourceCreatedMsg);
      onSyncNow(effectiveOrg, effectiveBranch);
    } else {
      onNotify(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? res.status}`);
    }
  };

  const handleStatusChange = async (resourceId: string, nextStatus: BosResourceStatus) => {
    if (!effectiveOrg) return;
    setBusyId(resourceId);
    const res = await updateServerResourceStatus({
      organizationId: effectiveOrg,
      resourceId,
      operationalStatus: nextStatus,
    });
    setBusyId(null);
    if (res.ok) {
      onNotify(copy.liveOpsStatusUpdated);
      onSyncNow(effectiveOrg, effectiveBranch ?? undefined);
    } else {
      onNotify(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? res.status}`);
    }
  };

  const handleCreateTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveOrg || !effectiveBranch || !ticketTable.trim() || !ticketItems.trim()) return;
    const totalVnd = Math.max(0, Math.round(Number(ticketTotal) || 0));
    const sig = JSON.stringify({ org: effectiveOrg, br: effectiveBranch, table: ticketTable.trim(), items: ticketItems.trim(), totalVnd });
    const { key } = getOrCreatePendingIdempotencyKey(`kds:${effectiveOrg}`, 'kds', sig);
    setBusyId('create-ticket');
    const res = await createServerKitchenTicket({
      organizationId: effectiveOrg,
      branchId: effectiveBranch,
      tableCode: ticketTable.trim(),
      channel: ticketChannel,
      itemsSummary: ticketItems.trim(),
      totalVnd,
      idempotencyKey: key,
    });
    setBusyId(null);
    if (res.ok) {
      clearPendingIdempotencyKey(`kds:${effectiveOrg}`);
      setTicketTable('');
      setTicketItems('');
      setTicketTotal('0');
      onNotify(copy.liveOpsTicketCreated);
      onSyncNow(effectiveOrg, effectiveBranch);
    } else {
      onNotify(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? res.status}`);
    }
  };

  const handleAdvanceTicket = async (ticket: BosKitchenTicketRecord) => {
    const nextStatus = NEXT_KITCHEN[ticket.status];
    if (!nextStatus) return;
    setBusyId(ticket.id);
    const res = await advanceServerKitchenTicket({
      organizationId: ticket.organization_id,
      ticketId: ticket.id,
      nextStatus,
    });
    setBusyId(null);
    if (res.ok) {
      onSyncNow(effectiveOrg ?? ticket.organization_id, effectiveBranch ?? ticket.branch_id);
    } else {
      onNotify(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? res.status}`);
    }
  };

  const handlePostLedger = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveOrg || !effectiveBranch || !ledgerDesc.trim()) return;
    const amountVnd = Math.max(1, Math.round(Number(ledgerAmount) || 0));
    const sig = JSON.stringify({ org: effectiveOrg, br: effectiveBranch, src: ledgerSource, desc: ledgerDesc.trim(), amountVnd });
    const { key } = getOrCreatePendingIdempotencyKey(`ledger:${effectiveOrg}`, 'ldg', sig);
    setBusyId('post-ledger');
    const res = await postServerLedger({
      organizationId: effectiveOrg,
      branchId: effectiveBranch,
      source: ledgerSource,
      description: ledgerDesc.trim(),
      amountVnd,
      idempotencyKey: key,
    });
    setBusyId(null);
    if (res.ok) {
      clearPendingIdempotencyKey(`ledger:${effectiveOrg}`);
      setLedgerDesc('');
      setLedgerAmount('');
      onNotify(copy.liveOpsLedgerPosted);
      onSyncNow(effectiveOrg, effectiveBranch);
    } else {
      onNotify(`${copy.bookingErrorMsg}: ${res.message ?? res.errorCode ?? res.status}`);
    }
  };

  const handleExportCsv = () => {
    const header = 'id,source,description,amount_vnd,provenance,created_at\n';
    const rows = ledgerEntries
      .map((entry) =>
        [entry.id, entry.source, entry.description, entry.amount_vnd, entry.data_provenance, entry.created_at]
          .map((cell) => `"${sanitizeCsvCell(cell).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ntrip-live-ledger.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (backendState !== 'live') {
    return (
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3">
        <div className="text-sm font-semibold text-[#10233F]">
          {backendState === 'unauthorized' ? copy.signInRequiredMsg : copy.backendBadgeUnconfigured}
        </div>
        <button
          type="button"
          onClick={() => onSyncNow()}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? copy.syncingLabel : copy.syncNowBtn}
        </button>
      </div>
    );
  }

  if (module === 'overview') {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
          <div className="text-xs text-[#64748B]">{copy.resourceSelectLabel}</div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums">{resources.length}</div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
          <div className="text-xs text-[#64748B]">{copy.tabMultiBooking}</div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums">{bookings.length}</div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
          <div className="text-xs text-[#64748B]">{copy.kdsLiveTitle}</div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums">{openKitchenCount}</div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-1">
          <div className="text-xs text-[#64748B]">{copy.ledgerLiveTitle}</div>
          <div className="text-lg font-bold text-[#10233F] tabular-nums">
            {canViewLedger ? formatCurrencyV8(totalLedgerVnd, currency, v8Locale).displayFormatted : '—'}
          </div>
        </div>
      </div>
    );
  }

  if (module === 'kitchen') {
    return (
      <div className="space-y-4">
        {canOperate && (
          <form onSubmit={handleCreateTicket} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              value={ticketTable}
              onChange={(e) => setTicketTable(e.target.value)}
              placeholder={copy.resourceCodePlaceholder}
              required
              className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
            />
            <select
              value={ticketChannel}
              onChange={(e) => setTicketChannel(e.target.value as BosKitchenChannel)}
              className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs"
            >
              <option value="DINE_IN">DINE_IN</option>
              <option value="QR_ORDER">QR_ORDER</option>
              <option value="TAKEAWAY">TAKEAWAY</option>
            </select>
            <input
              value={ticketItems}
              onChange={(e) => setTicketItems(e.target.value)}
              placeholder={copy.liveOpsDescriptionPlaceholder}
              required
              className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
            />
            <input
              type="number"
              min={0}
              step={1000}
              value={ticketTotal}
              onChange={(e) => setTicketTotal(e.target.value)}
              aria-label={copy.liveOpsAmountPlaceholder}
              className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs tabular-nums"
            />
            <button
              type="submit"
              disabled={busyId === 'create-ticket'}
              className="h-9 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-semibold disabled:opacity-50"
            >
              {copy.liveOpsCreateTicketBtn}
            </button>
          </form>
        )}
        {kitchenTickets.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-center text-xs text-[#64748B]">
            {copy.emptyKitchenMsg}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {kitchenTickets.map((tk) => (
              <div key={tk.id} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#10233F]">{tk.table_code} · {tk.channel}</span>
                  <span className="font-semibold text-amber-700">{tk.status}</span>
                </div>
                <p className="text-xs text-[#475569]">{tk.items_summary}</p>
                <div className="text-sm font-bold text-[#10233F] tabular-nums">
                  {formatCurrencyV8(tk.total_vnd, currency, v8Locale).displayFormatted}
                </div>
                {canOperate && NEXT_KITCHEN[tk.status] && (
                  <button
                    type="button"
                    disabled={busyId === tk.id}
                    onClick={() => void handleAdvanceTicket(tk)}
                    className="w-full h-9 rounded-lg bg-[#10233F] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {copy.advanceTicketBtn}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (module === 'finance') {
    if (!canViewLedger) {
      return (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-xs text-[#64748B]">
          {copy.liveOpsLedgerRestricted}
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <form onSubmit={handlePostLedger} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={ledgerSource}
            onChange={(e) => setLedgerSource(e.target.value as BosLedgerSource)}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs"
          >
            <option value="PMS_FOLIO">PMS_FOLIO</option>
            <option value="POS_ORDER">POS_ORDER</option>
            <option value="FLEET_RENTAL">FLEET_RENTAL</option>
            <option value="MULTI_BOOKING">MULTI_BOOKING</option>
          </select>
          <input
            value={ledgerDesc}
            onChange={(e) => setLedgerDesc(e.target.value)}
            placeholder={copy.liveOpsDescriptionPlaceholder}
            required
            className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
          />
          <input
            type="number"
            min={1}
            step={1000}
            value={ledgerAmount}
            onChange={(e) => setLedgerAmount(e.target.value)}
            placeholder={copy.liveOpsAmountPlaceholder}
            required
            className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs tabular-nums"
          />
          <button
            type="submit"
            disabled={busyId === 'post-ledger'}
            className="h-9 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-semibold disabled:opacity-50"
          >
            {copy.liveOpsPostLedgerBtn}
          </button>
        </form>
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-base font-bold text-[#10233F] tabular-nums">
              {formatCurrencyV8(totalLedgerVnd, currency, v8Locale).displayFormatted}
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#10233F] text-white text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              {copy.liveOpsExportCsv}
            </button>
          </div>
          {ledgerEntries.length === 0 ? (
            <p className="text-xs text-[#64748B]">{copy.emptyLedgerMsg}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <tbody className="divide-y divide-[#F1F5F9]">
                  {ledgerEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2 pr-3 font-mono text-[#0066FF] whitespace-nowrap">{entry.source}</td>
                      <td className="py-2 pr-3 text-[#10233F]">{entry.description}</td>
                      <td className="py-2 text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrencyV8(entry.amount_vnd, currency, v8Locale).displayFormatted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Resource-backed modules: pms, spa, fleet, workshops
  const allowedKinds = MODULE_KINDS[module];
  return (
    <div className="space-y-4">
      {isOwnerOrAdmin && (
        <form onSubmit={handleCreateResource} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input
            value={resCode}
            onChange={(e) => setResCode(e.target.value)}
            placeholder={copy.resourceCodePlaceholder}
            required
            className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
          />
          <select
            value={allowedKinds.includes(resKind) ? resKind : allowedKinds[0]}
            onChange={(e) => setResKind(e.target.value as BosServiceKind)}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs"
          >
            {allowedKinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <input
            value={resName}
            onChange={(e) => setResName(e.target.value)}
            placeholder={copy.resourceNamePlaceholder}
            required
            className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              min={1}
              value={resCapacity}
              onChange={(e) => setResCapacity(e.target.value)}
              aria-label={copy.resourceCapacityPlaceholder}
              className="h-9 rounded-lg border border-[#CBD5E1] px-2 text-xs tabular-nums"
            />
            <input
              type="number"
              min={0}
              step={1000}
              value={resPrice}
              onChange={(e) => setResPrice(e.target.value)}
              aria-label={copy.resourcePricePlaceholder}
              className="h-9 rounded-lg border border-[#CBD5E1] px-2 text-xs tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={busyId === 'create-res'}
            className="inline-flex items-center justify-center gap-1 h-9 px-3 rounded-lg bg-[#10233F] text-white text-xs font-semibold disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {copy.createResourceBtn}
          </button>
        </form>
      )}

      {filteredResources.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-center text-xs text-[#64748B]">
          {copy.liveOpsEmptyResources}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredResources.map((r) => (
            <div key={r.id} className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#10233F] text-sm">{r.resource_code}</span>
                <span className="text-[11px] font-semibold text-[#0066FF]">{r.resource_kind}</span>
              </div>
              <div className="text-sm font-semibold text-[#10233F]">{r.display_name}</div>
              <div className="text-xs text-[#475569] tabular-nums">
                {formatCurrencyV8(r.base_price_vnd, currency, v8Locale).displayFormatted} · cap {r.capacity}
              </div>
              {canOperate && (
                <select
                  value={r.operational_status}
                  disabled={busyId === r.id}
                  onChange={(e) => void handleStatusChange(r.id, e.target.value as BosResourceStatus)}
                  className="w-full h-9 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs font-medium text-[#10233F]"
                >
                  {STATUS_CHOICES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
