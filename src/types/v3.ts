/**
 * NTrip V3.0 Unified Travel & Local Lifestyle Domain Contracts
 * Extends existing V1/V2/Stay types without duplicating booking engines, carts, or wallets.
 */

import type { LocalizedText } from './index';
import type { ResourceKind } from './v2';

export type UnifiedServiceModel =
  | 'PRODUCT_ORDER'
  | 'MENU_ORDER'
  | 'TABLE_RESERVATION'
  | 'APPOINTMENT'
  | 'ROOM_RESERVATION'
  | 'VEHICLE_RENTAL'
  | 'TRANSFER'
  | 'SESSION_BOOKING'
  | 'TICKET'
  | 'PACKAGE'
  | 'SUBSCRIPTION'
  | 'ADD_ON'
  | 'PRIVATE_EVENT';

export type UnifiedConfirmationMode =
  | 'INSTANT'
  | 'PROVIDER_APPROVAL'
  | 'REQUEST_ONLY'
  | 'WALK_IN_ONLY';

export type UnifiedReservationStatus =
  | 'PENDING_APPROVAL'
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED';

export type UnifiedFulfillmentMethod =
  | 'ON_SITE'
  | 'PICKUP'
  | 'DELIVERY'
  | 'DIGITAL_VOUCHER'
  | 'HOTEL_DELIVERY'
  | 'PRIVATE_TRANSFER';

export interface ResourceRequirement {
  resourceId: string;
  resourceKind: ResourceKind;
  quantity: number;
  label?: string;
}

export interface UnifiedPricingRules {
  basePriceVnd: number;
  taxRatePercent: number;
  serviceFeeVnd: number;
  depositRequiredVnd: number;
  refundableSecurityDepositVnd: number;
  discountVnd: number;
  voucherDiscountVnd: number;
  extraChargesVnd: number;
  paymentMode: 'FULL' | 'DEPOSIT' | 'PARTIAL' | 'PAY_AT_VENUE';
}

export interface UnifiedBookableService {
  organizationId: string;
  providerId: string;
  venueId: string;
  branchId: string;
  serviceId: string;
  serviceVariantId: string;
  model: UnifiedServiceModel;
  title: LocalizedText;
  resourceRequirements: ResourceRequirement[];
  quantity: number;
  capacity: number;
  durationMinutes: number;
  prepMinutes: number;
  cleanupMinutes: number;
  timeIncrementMinutes: number;
  timezone: string; // e.g., 'Asia/Ho_Chi_Minh'
  pricingRules: UnifiedPricingRules;
  cancellationPolicy: 'free_24h' | 'free_48h' | 'partial_50' | 'non_refundable';
  confirmationMode: UnifiedConfirmationMode;
  fulfillmentMethod: UnifiedFulfillmentMethod;
  isDemo: true;
}

export interface MultiServiceItemInput {
  itemId: string;
  serviceId: string;
  venueId: string;
  title: string;
  guestIndex: number; // 0-based guest index for sequential-per-guest check
  durationMinutes: number;
  prepMinutes: number;
  transitionMinutes: number;
  priceVnd: number;
  preferredStartMs: number;
  executionMode: 'sequential' | 'parallel';
  resources: ResourceRequirement[];
  preferredStaffId?: string;
  flexibleStart?: boolean;
}

export interface ScheduledServiceSlot extends MultiServiceItemInput {
  startMs: number;
  endMs: number;
  blockEndMs: number; // includes prep/transition
  valid: boolean;
  conflictReason?: 'guest_overlap' | 'resource_unavailable' | 'invalid_duration' | 'outside_hours';
  conflictDetail?: string;
  suggestedNextStartMs?: number;
}

export interface NTripPassDefinition {
  id: string;
  slug: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  eligibleCategory: 'coffee' | 'wellness' | 'weekend' | 'city' | 'family' | 'workation' | 'dining';
  eligibleVenueIds: string[];
  eligibleServiceIds: string[];
  totalUses: number;
  validityDays: number;
  priceVnd: number;
  retailValueVnd: number;
  activationRule: LocalizedText;
  redemptionRule: LocalizedText;
  exclusions: LocalizedText;
  cancellationPolicy: 'free_24h' | 'partial_50' | 'non_refundable';
  isDemo: true;
}

export interface NTripPassPurchase {
  purchaseId: string;
  passId: string;
  passTitle: string;
  purchasedAtIso: string;
  expiresAtIso: string;
  totalUses: number;
  remainingUses: number;
  status: 'ACTIVE' | 'EXHAUSTED' | 'EXPIRED' | 'CANCELLED';
  redemptionKeys: string[]; // idempotency keys preventing duplicate redemption
  pricePaidVnd: number;
  isDemo: true;
}

export interface TodayCollectionConfig {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  timeWindow: 'morning' | 'midday' | 'afternoon' | 'evening' | 'weekend' | 'any';
  tags: string[];
  categories: Array<'stay' | 'coffee' | 'restaurant' | 'spa' | 'workshop' | 'tour' | 'ticket' | 'mobility'>;
}

export interface DayPlanActivityV3 {
  id: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  durationMinutes: number;
  travelBufferMinutes: number;
  category: 'coffee' | 'workshop' | 'restaurant' | 'spa' | 'shopping' | 'attraction' | 'mobility';
  title: string;
  venueId: string;
  venueSlug: string;
  openingHours: string;
  estimatedCostVnd: number;
  routePath: string;
  isEstimate: true;
}
