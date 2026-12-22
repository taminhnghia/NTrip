/**
 * NTrip Pro Shared Domain & Integration Contract v3.0.0 (Module 04K)
 * Defines explicit DEMO, FUTURE_API, and FUTURE_SANDBOX adapters.
 * Never calls nonexistent endpoints and keeps remote sync disabled by default.
 */

export const NTRIP_PRO_SCHEMA_VERSION = '3.0.0' as const;

export type NTripProAdapterMode = 'DEMO' | 'FUTURE_API' | 'FUTURE_SANDBOX';

export type NTripProEventTypeV3 =
  | 'availability.updated'
  | 'reservation.created'
  | 'reservation.accepted'
  | 'reservation.rejected'
  | 'reservation.modified'
  | 'reservation.cancelled'
  | 'payment.confirmed'
  | 'refund.completed'
  | 'service.completed';

export const NTRIP_PRO_V3_EVENTS: readonly NTripProEventTypeV3[] = [
  'availability.updated',
  'reservation.created',
  'reservation.accepted',
  'reservation.rejected',
  'reservation.modified',
  'reservation.cancelled',
  'payment.confirmed',
  'refund.completed',
  'service.completed',
] as const;

export const NTRIP_PRO_DOMAIN_ENTITIES = [
  'Organization', 'Provider', 'Venue', 'Branch', 'Service', 'ServiceVariant',
  'Menu', 'MenuItem', 'Modifier', 'RoomType', 'RoomUnit', 'Table',
  'Staff', 'Vehicle', 'Resource', 'Availability', 'RatePlan', 'Reservation',
  'MasterOrder', 'SubOrder', 'PaymentStatus', 'Refund', 'Promotion',
  'Voucher', 'Commission', 'Settlement',
] as const;

export interface NTripProRequestEnvelope<TPayload = Record<string, unknown>> {
  schemaVersion: typeof NTRIP_PRO_SCHEMA_VERSION;
  idempotencyKey: string;
  correlationId: string;
  timestamp: string;
  organizationId: string;
  resourceVersion: number;
  payload: TPayload;
}

export interface NTripProResponseEnvelope<TData = Record<string, unknown>> {
  schemaVersion: typeof NTRIP_PRO_SCHEMA_VERSION;
  status: 'OK' | 'NOT_CONFIGURED' | 'ERROR';
  correlationId: string;
  errorCode?: 'REMOTE_SYNC_DISABLED' | 'INVALID_PAYLOAD' | 'CONFLICT' | 'UNAUTHORIZED';
  message: string;
  data?: TData;
}

export interface NTripProAdapter {
  mode: NTripProAdapterMode;
  remoteSyncEnabled: boolean;
  publishEvent: <T>(eventType: NTripProEventTypeV3, envelope: NTripProRequestEnvelope<T>) => Promise<NTripProResponseEnvelope>;
}

export function createNTripProAdapter(mode: NTripProAdapterMode = 'DEMO'): NTripProAdapter {
  return {
    mode,
    remoteSyncEnabled: false,
    async publishEvent(_eventType, envelope) {
      return {
        schemaVersion: NTRIP_PRO_SCHEMA_VERSION,
        status: mode === 'DEMO' ? 'OK' : 'NOT_CONFIGURED',
        correlationId: envelope.correlationId,
        errorCode: mode === 'DEMO' ? undefined : 'REMOTE_SYNC_DISABLED',
        message:
          mode === 'DEMO'
            ? 'Recorded locally in PUBLIC_DEMO (no outbound network call).'
            : `${mode} NTrip Pro endpoint is not configured; remote sync remains disabled.`,
      };
    },
  };
}
