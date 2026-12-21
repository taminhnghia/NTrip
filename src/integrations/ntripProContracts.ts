/**
 * NTrip Pro Integration Contracts (Phase 04C — V1.5)
 *
 * Interface-only contracts preparing NTrip (customer-facing) for future
 * server-authoritative integration with NTrip Pro (supplier & ops platform).
 * Does NOT call any external or nonexistent endpoints.
 */

import type { Property } from '@/types';
import type {
  AvailabilityBlock,
  FlexibleStayBooking,
  FlexibleStayHold,
  RoomUnit,
  StayRatePlan,
} from '@/types/stay';
import type {
  PropertyServiceCapability,
  RefundRecord,
} from '@/types/smartStay';

export interface SharedIdentifiers {
  organizationId: string;
  supplierId: string;
  propertyId: string;
  branchId?: string;
  roomTypeId?: string;
  roomUnitId?: string;
  ratePlanId?: string;
  serviceId?: string;
  bookingId?: string;
  customerId?: string;
  orderId?: string;
  paymentId?: string;
  refundId?: string;
}

export interface PropertyRepository {
  getById(propertyId: string): Promise<Property | null>;
  listByDestination(destinationSlug: string): Promise<Property[]>;
}

export interface RoomRepository {
  listUnitsByProperty(propertyId: string): Promise<RoomUnit[]>;
  updateUnitStatus(roomUnitId: string, status: RoomUnit['status'], idempotencyKey: string): Promise<boolean>;
}

export interface RatePlanRepository {
  listByRoomType(propertyId: string, roomTypeId: string): Promise<StayRatePlan[]>;
}

export interface InventoryRepository {
  listBlocks(propertyId: string, fromUtcIso: string, toUtcIso: string): Promise<AvailabilityBlock[]>;
  acquireHoldAtomically(hold: FlexibleStayHold): Promise<{ ok: boolean; holdId?: string; conflictReason?: string }>;
  releaseHold(holdId: string, idempotencyKey: string): Promise<boolean>;
}

export interface BookingRepository {
  getById(bookingId: string): Promise<FlexibleStayBooking | null>;
  listByCustomer(customerId: string): Promise<FlexibleStayBooking[]>;
  save(booking: FlexibleStayBooking, idempotencyKey: string): Promise<{ ok: boolean; version: number }>;
}

export interface PaymentRepository {
  charge(params: {
    bookingId: string;
    amountVnd: number;
    method: string;
    idempotencyKey: string;
  }): Promise<{ ok: boolean; paymentId?: string; errorCode?: string }>;
}

export interface RefundRepository {
  requestRefund(refund: RefundRecord): Promise<{ ok: boolean; refundId?: string }>;
  getRefundStatus(refundId: string): Promise<RefundRecord | null>;
}

export interface ServiceRepository {
  listByProperty(propertyId: string): Promise<PropertyServiceCapability[]>;
}

export interface SupplierRepository {
  getSupplierSummary(supplierId: string): Promise<{ supplierId: string; name: string; verified: boolean } | null>;
}

export interface PartnerRepository {
  listPartnerProperties(partnerId: string): Promise<string[]>;
}

export interface ReviewRepository {
  listByProperty(propertyId: string): Promise<Array<{ id: string; overall: number; comment: string; verifiedStay: boolean }>>;
}

export interface NotificationRepository {
  enqueue(params: { recipientId: string; channel: 'in_app' | 'email' | 'push'; templateId: string; idempotencyKey: string }): Promise<boolean>;
}

export type NTripProEventType =
  | 'PROPERTY_UPDATED'
  | 'ROOM_UPDATED'
  | 'RATE_UPDATED'
  | 'INVENTORY_UPDATED'
  | 'HOLD_CREATED'
  | 'HOLD_EXPIRED'
  | 'BOOKING_CREATED'
  | 'BOOKING_CONFIRMED'
  | 'BOOKING_MODIFIED'
  | 'BOOKING_CANCELLED'
  | 'GUEST_CHECKED_IN'
  | 'GUEST_CHECKED_OUT'
  | 'STAY_EXTENDED'
  | 'PAYMENT_RECEIVED'
  | 'REFUND_REQUESTED'
  | 'REFUND_COMPLETED'
  | 'SERVICE_BOOKED'
  | 'SERVICE_CANCELLED';

export interface NTripProEventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  schemaVersion: '1.5.0';
  eventType: NTripProEventType;
  occurredAtUtcIso: string;
  idempotencyKey: string;
  identifiers: SharedIdentifiers;
  payload: TPayload;
}
