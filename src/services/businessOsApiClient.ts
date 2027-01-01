/**
 * NTRIP V8.5 UNIFIED — Client Adapter for Server-Backed Business Local OS API
 * Uses credentials: 'include' + X-Requested-With CSRF guard so HttpOnly session cookies
 * sync cleanly across reloads & devices. Zero client-side price authority.
 */

export type BosBookingStatus =
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'IN_SERVICE'
  | 'COMPLETED'
  | 'RECONCILED'
  | 'CANCELLED';

export type BosServiceKind =
  | 'ROOM'
  | 'TABLE'
  | 'SPA_ROOM'
  | 'STAFF'
  | 'VEHICLE'
  | 'TOUR'
  | 'WORKSHOP'
  | 'MENU_ITEM';

export type BosResourceStatus =
  | 'AVAILABLE'
  | 'CLEAN'
  | 'OCCUPIED'
  | 'DIRTY'
  | 'MAINTENANCE'
  | 'RENTED'
  | 'INACTIVE';

export type BosKitchenStatus = 'NEW' | 'PREPARING' | 'READY' | 'SERVED' | 'VOIDED';
export type BosKitchenChannel = 'DINE_IN' | 'QR_ORDER' | 'TAKEAWAY';
export type BosLedgerSource = 'PMS_FOLIO' | 'POS_ORDER' | 'FLEET_RENTAL' | 'MULTI_BOOKING';

export interface BosBookingRecord {
  id: string;
  booking_ref: string;
  organization_id: string;
  branch_id: string;
  customer_name: string;
  customer_contact?: string | null;
  status: BosBookingStatus;
  total_vnd: number;
  qr_token: string;
  data_provenance: 'SYNTHETIC_EXPERIENCE' | 'LIVE_PILOT' | 'COMMERCIAL';
  created_at: string;
}

export interface BosResourceRecord {
  id: string;
  organization_id: string;
  branch_id: string;
  resource_code: string;
  resource_kind: BosServiceKind;
  display_name: string;
  capacity: number;
  base_price_vnd: number;
  operational_status: BosResourceStatus;
  data_provenance: 'SYNTHETIC_EXPERIENCE' | 'LIVE_PILOT' | 'COMMERCIAL';
  created_at?: string;
}

export interface BosKitchenTicketRecord {
  id: string;
  organization_id: string;
  branch_id: string;
  booking_id?: string | null;
  table_code: string;
  channel: BosKitchenChannel;
  items_summary: string;
  total_vnd: number;
  status: BosKitchenStatus;
  data_provenance: 'SYNTHETIC_EXPERIENCE' | 'LIVE_PILOT' | 'COMMERCIAL';
  created_at: string;
}

export interface BosLedgerEntryRecord {
  id: string;
  organization_id: string;
  branch_id: string;
  booking_id?: string | null;
  source: BosLedgerSource;
  description: string;
  amount_vnd: number;
  data_provenance: 'SYNTHETIC_EXPERIENCE' | 'LIVE_PILOT' | 'COMMERCIAL';
  created_at: string;
}

export interface BosSyncPayload {
  ok: true;
  dataSource: 'supabase_live';
  provenance: 'SYNTHETIC_EXPERIENCE' | 'LIVE_PILOT' | 'COMMERCIAL';
  actorRole: string;
  organizationId: string | null;
  bookings: BosBookingRecord[];
  resources: BosResourceRecord[];
  kitchenTickets: BosKitchenTicketRecord[];
  ledgerEntries: BosLedgerEntryRecord[];
  syncedAt: string;
}

export interface BosApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  errorCode?: string;
  message?: string;
}

const JSON_POST_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'NTrip-Web',
} as const;

async function parseApiResponse<T>(resp: Response): Promise<BosApiResult<T>> {
  const json = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    const errObj = (json.error as Record<string, unknown> | undefined) ?? {};
    return {
      ok: false,
      status: resp.status,
      errorCode: typeof errObj.code === 'string' ? errObj.code : 'REQUEST_FAILED',
      message: typeof errObj.message === 'string' ? errObj.message : `HTTP ${resp.status}`,
    };
  }
  return { ok: true, status: resp.status, data: json as T };
}

async function postBosAction<T>(body: Record<string, unknown>): Promise<BosApiResult<T>> {
  try {
    const resp = await fetch('/api/v8/business-os', {
      method: 'POST',
      credentials: 'include',
      headers: JSON_POST_HEADERS,
      body: JSON.stringify(body),
    });
    return parseApiResponse<T>(resp);
  } catch {
    return { ok: false, status: 0, errorCode: 'NETWORK_ERROR', message: 'Network unavailable.' };
  }
}

export interface BosOccupiedSlot {
  resource_id: string;
  start_at: string;
  end_at: string;
  quantity: number;
}

export interface BosAvailabilityPayload {
  ok: true;
  dataSource: 'supabase_live';
  provenance: 'SYNTHETIC_EXPERIENCE' | 'LIVE_PILOT' | 'COMMERCIAL';
  organizationId: string;
  branchId: string;
  fromAt: string;
  toAt: string;
  resources: BosResourceRecord[];
  occupiedSlots: BosOccupiedSlot[];
  syncedAt: string;
}

export async function fetchBranchAvailability(params: {
  organizationId: string;
  branchId: string;
  fromAt: string;
  toAt: string;
}): Promise<BosApiResult<BosAvailabilityPayload>> {
  const qs = new URLSearchParams({
    mode: 'availability',
    orgId: params.organizationId,
    branchId: params.branchId,
    from: params.fromAt,
    to: params.toAt,
  });
  try {
    const resp = await fetch(`/api/v8/business-os?${qs.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    return parseApiResponse<BosAvailabilityPayload>(resp);
  } catch {
    return { ok: false, status: 0, errorCode: 'NETWORK_ERROR', message: 'Network unavailable.' };
  }
}

export async function fetchBusinessOsSnapshot(orgId?: string, branchId?: string): Promise<BosApiResult<BosSyncPayload>> {
  const params = new URLSearchParams();
  if (orgId) params.set('orgId', orgId);
  if (branchId) params.set('branchId', branchId);
  const qs = params.toString() ? `?${params.toString()}` : '';
  try {
    const resp = await fetch(`/api/v8/business-os${qs}`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    return parseApiResponse<BosSyncPayload>(resp);
  } catch {
    return { ok: false, status: 0, errorCode: 'NETWORK_ERROR', message: 'Network unavailable.' };
  }
}

export async function createServerMultiServiceBooking(payload: {
  organizationId: string;
  branchId: string;
  customerName: string;
  customerContact?: string | null;
  notes?: string | null;
  idempotencyKey: string;
  items: Array<{
    resourceId: string;
    serviceKind: BosServiceKind;
    startAt?: string | null;
    endAt?: string | null;
    quantity: number;
  }>;
}): Promise<
  BosApiResult<{
    ok: true;
    result: {
      bookingId: string;
      bookingRef: string;
      status: BosBookingStatus;
      totalVnd: number;
      qrToken: string;
      duplicate: boolean;
    };
  }>
> {
  return postBosAction({ action: 'create_booking', ...payload });
}

export async function transitionServerBooking(payload: {
  organizationId: string;
  bookingId: string;
  nextStatus: BosBookingStatus;
  note?: string | null;
}): Promise<
  BosApiResult<{
    ok: true;
    result: {
      bookingId: string;
      previousStatus: BosBookingStatus;
      status: BosBookingStatus;
      totalVnd: number;
    };
  }>
> {
  return postBosAction({ action: 'transition_booking', ...payload });
}

export async function createServerResource(payload: {
  organizationId: string;
  branchId: string;
  resourceCode: string;
  resourceKind: BosServiceKind;
  displayName: string;
  capacity: number;
  basePriceVnd: number;
  operationalStatus?: BosResourceStatus;
}): Promise<BosApiResult<{ ok: true; resource: BosResourceRecord }>> {
  return postBosAction({ action: 'create_resource', ...payload });
}

export async function updateServerResourceStatus(payload: {
  organizationId: string;
  resourceId: string;
  operationalStatus: BosResourceStatus;
}): Promise<BosApiResult<{ ok: true; resource: BosResourceRecord | null }>> {
  return postBosAction({ action: 'update_resource_status', ...payload });
}

export async function createServerKitchenTicket(payload: {
  organizationId: string;
  branchId: string;
  bookingId?: string | null;
  tableCode: string;
  channel: BosKitchenChannel;
  itemsSummary: string;
  totalVnd: number;
  idempotencyKey: string;
}): Promise<BosApiResult<{ ok: true; ticket: BosKitchenTicketRecord }>> {
  return postBosAction({ action: 'create_kitchen_ticket', ...payload });
}

export async function advanceServerKitchenTicket(payload: {
  organizationId: string;
  ticketId: string;
  nextStatus: BosKitchenStatus;
}): Promise<BosApiResult<{ ok: true; ticket: BosKitchenTicketRecord | null }>> {
  return postBosAction({ action: 'advance_kitchen_ticket', ...payload });
}

export async function postServerLedger(payload: {
  organizationId: string;
  branchId: string;
  bookingId?: string | null;
  source: BosLedgerSource;
  description: string;
  amountVnd: number;
  idempotencyKey: string;
}): Promise<BosApiResult<{ ok: true; entry: BosLedgerEntryRecord }>> {
  return postBosAction({ action: 'post_ledger', ...payload });
}
