/**
 * NTrip Pro Local Demonstration Event Bus & Remote Adapter Guard (Phase 05 — V2.0)
 * Zero nonexistent production calls: remote adapters return explicit NOT_CONFIGURED state.
 */

export type NTripV2EventType =
  | 'SUPPLIER_UPDATED'
  | 'BRANCH_UPDATED'
  | 'SERVICE_PUBLISHED'
  | 'SERVICE_UNPUBLISHED'
  | 'MENU_UPDATED'
  | 'PRICE_UPDATED'
  | 'INVENTORY_UPDATED'
  | 'ROOM_BLOCKED'
  | 'VEHICLE_BLOCKED'
  | 'STAFF_AVAILABILITY_UPDATED'
  | 'HOLD_CREATED'
  | 'HOLD_RELEASED'
  | 'HOLD_EXPIRED'
  | 'ORDER_CREATED'
  | 'BOOKING_REQUESTED'
  | 'BOOKING_CONFIRMED'
  | 'BOOKING_REJECTED'
  | 'BOOKING_CANCELLED'
  | 'PAYMENT_RECEIVED'
  | 'REFUND_REQUESTED'
  | 'REFUND_COMPLETED'
  | 'SERVICE_COMPLETED'
  | 'COMMISSION_CREATED'
  | 'COMMISSION_REVERSED';

export interface NTripV2EventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  eventType: NTripV2EventType;
  schemaVersion: '2.0.0';
  aggregateId: string;
  aggregateVersion: number;
  organizationId: string;
  supplierId?: string;
  timestamp: string;
  correlationId: string;
  idempotencyKey: string;
  payload: TPayload;
}

export interface RemoteAdapterResult<T> {
  status: 'NOT_CONFIGURED' | 'OK' | 'ERROR';
  data?: T;
  message: string;
}

/** Explicit placeholder for unconfigured remote NTrip Pro adapters — NEVER fakes remote success! */
export function createRemoteNotConfiguredResult<T>(adapterName: string): RemoteAdapterResult<T> {
  return {
    status: 'NOT_CONFIGURED',
    message: `${adapterName} remote endpoint is not configured in DEMO mode (VITE_NTRIP_PRO_URL missing).`,
  };
}

export const ALL_V2_EVENT_TYPES: NTripV2EventType[] = [
  'SUPPLIER_UPDATED',
  'BRANCH_UPDATED',
  'SERVICE_PUBLISHED',
  'SERVICE_UNPUBLISHED',
  'MENU_UPDATED',
  'PRICE_UPDATED',
  'INVENTORY_UPDATED',
  'ROOM_BLOCKED',
  'VEHICLE_BLOCKED',
  'STAFF_AVAILABILITY_UPDATED',
  'HOLD_CREATED',
  'HOLD_RELEASED',
  'HOLD_EXPIRED',
  'ORDER_CREATED',
  'BOOKING_REQUESTED',
  'BOOKING_CONFIRMED',
  'BOOKING_REJECTED',
  'BOOKING_CANCELLED',
  'PAYMENT_RECEIVED',
  'REFUND_REQUESTED',
  'REFUND_COMPLETED',
  'SERVICE_COMPLETED',
  'COMMISSION_CREATED',
  'COMMISSION_REVERSED',
];

export function makeV2Event<T = Record<string, unknown>>(params: {
  eventType: NTripV2EventType;
  aggregateId: string;
  aggregateVersion?: number;
  organizationId?: string;
  supplierId?: string;
  correlationId?: string;
  idempotencyKey: string;
  payload: T;
}): NTripV2EventEnvelope<T> {
  return {
    eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    eventType: params.eventType,
    schemaVersion: '2.0.0',
    aggregateId: params.aggregateId,
    aggregateVersion: params.aggregateVersion ?? 1,
    organizationId: params.organizationId ?? 'org-ntrip-demo',
    supplierId: params.supplierId,
    timestamp: new Date().toISOString(),
    correlationId: params.correlationId ?? `cor-${Date.now()}`,
    idempotencyKey: params.idempotencyKey,
    payload: params.payload,
  };
}
