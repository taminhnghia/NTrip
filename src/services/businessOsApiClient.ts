/**
 * NTRIP V8.5 UNIFIED — Client Adapter for Server-Backed Business Local OS API
 * Uses credentials: 'include' so HttpOnly session cookies sync across reloads & devices.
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

export interface BosBookingRecord {
  id: string;
  booking_ref: string;
  organization_id: string;
  branch_id: string;
  customer_name: string;
  status: BosBookingStatus;
  total_vnd: number;
  qr_token: string;
  data_provenance: 'SYNTHETIC_EXPERIENCE' | 'LIVE_PILOT' | 'COMMERCIAL';
  created_at: string;
}

export interface BosSyncPayload {
  ok: true;
  dataSource: 'supabase_live';
  provenance: 'SYNTHETIC_EXPERIENCE' | 'LIVE_PILOT' | 'COMMERCIAL';
  actorRole: string;
  bookings: BosBookingRecord[];
  resources: Record<string, unknown>[];
  kitchenTickets: Record<string, unknown>[];
  ledgerEntries: Record<string, unknown>[];
  syncedAt: string;
}

export interface BosApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  errorCode?: string;
  message?: string;
}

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

export async function fetchBusinessOsSnapshot(orgId?: string): Promise<BosApiResult<BosSyncPayload>> {
  const qs = orgId ? `?orgId=${encodeURIComponent(orgId)}` : '';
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
  customerContact?: string;
  notes?: string;
  idempotencyKey: string;
  items: Array<{
    resourceId?: string | null;
    serviceKind: BosServiceKind;
    title: string;
    startAt?: string | null;
    endAt?: string | null;
    quantity: number;
    unitPriceVnd: number;
  }>;
}): Promise<BosApiResult<{ ok: true; result: { bookingId: string; bookingRef: string; status: BosBookingStatus; totalVnd: number; qrToken: string; duplicate: boolean } }>> {
  try {
    const resp = await fetch('/api/v8/business-os', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'NTrip-Web' },
      body: JSON.stringify({ action: 'create_booking', ...payload }),
    });
    return parseApiResponse(resp);
  } catch {
    return { ok: false, status: 0, errorCode: 'NETWORK_ERROR', message: 'Network unavailable.' };
  }
}

export async function transitionServerBooking(payload: {
  organizationId: string;
  bookingId: string;
  nextStatus: BosBookingStatus;
  note?: string;
}): Promise<BosApiResult<{ ok: true; result: { bookingId: string; previousStatus: BosBookingStatus; status: BosBookingStatus; totalVnd: number } }>> {
  try {
    const resp = await fetch('/api/v8/business-os', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'NTrip-Web' },
      body: JSON.stringify({ action: 'transition_booking', ...payload }),
    });
    return parseApiResponse(resp);
  } catch {
    return { ok: false, status: 0, errorCode: 'NETWORK_ERROR', message: 'Network unavailable.' };
  }
}
