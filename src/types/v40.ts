/**
 * NTrip V4.0.0 — Mega Sprint 06 Authoritative Marketplace, Catalog, Commission,
 * Promotion, Social Commerce, Analytics & Customer Center Types
 *
 * Extends V1/V2/V3/V3.5 contracts cleanly. NTrip remains fully independent from NTrip Pro.
 */

import type { LocalizedText } from './index';
import type { ResourceRequirement, UnifiedConfirmationMode } from './v3';
import type { AuthoritativeBookingStatus } from './v35';

export type CatalogServiceCategoryV40 =
  | 'accommodation'
  | 'cafe'
  | 'restaurant'
  | 'spa'
  | 'salon'
  | 'mobility'
  | 'tour'
  | 'workshop'
  | 'attraction'
  | 'entertainment'
  | 'event'
  | 'retail'
  | 'other';

export type ServicePriceUnitV40 =
  | 'per_night'
  | 'per_hour'
  | 'per_day'
  | 'per_24h'
  | 'per_session'
  | 'per_guest'
  | 'per_trip'
  | 'per_item'
  | 'per_table'
  | 'per_package';

export interface ServiceModifierOptionV40 {
  id: string;
  label: LocalizedText;
  priceDeltaVnd: number;
}

export interface ServiceModifierGroupV40 {
  id: string;
  label: LocalizedText;
  required: boolean;
  multiSelect: boolean;
  options: ServiceModifierOptionV40[];
}

export interface UnifiedCatalogService {
  serviceId: string;
  variantId: string;
  providerId: string;
  providerName: string;
  branchId: string;
  venueId: string;
  destinationSlug: string;
  category: CatalogServiceCategoryV40;
  name: LocalizedText;
  description: LocalizedText;
  images: string[];
  priceVnd: number;
  priceUnit: ServicePriceUnitV40;
  /** Customer-facing activity duration in minutes (e.g., 45m spa, 15m pickup). */
  activityDurationMinutes: number;
  /** Authoritative physical resource occupancy duration (e.g., 1320m 1-night stay, 1440m 24h motorbike). */
  resourceOccupancyMinutes: number;
  /** True when the service actively occupies the customer's itinerary (false for hotel stay & 24h vehicle rental & passive drink prep). */
  blocksGuest: boolean;
  prepMinutes: number;
  cleanupMinutes: number;
  minQty: number;
  maxQty: number;
  maxGuests: number;
  allowChildren: boolean;
  requiredResources: ResourceRequirement[];
  optionalResources: ResourceRequirement[];
  openingHourStart: number; // e.g., 6..22 for pickup/operating hours (separate from continuous rental occupancy)
  openingHourEnd: number;
  confirmationMode: UnifiedConfirmationMode;
  cancellationPolicy: 'free_24h' | 'free_48h' | 'partial_50' | 'non_refundable';
  modifiers: ServiceModifierGroupV40[];
  addOns: Array<{ id: string; label: LocalizedText; priceVnd: number }>;
  publicationStatus: 'PUBLISHED' | 'PAUSED' | 'DRAFT';
  tags: string[];
  district: string;
  distanceKmEstimate: number;
  ratingDemo?: number; // clearly labeled seeded demo metric
  catalogRevision?: number; // V4.5 revision guard for quotes/checkout
  isArchived?: boolean; // V4.5 archive-instead-of-delete flag
  isDemo: true;
}

export type CommissionStatusV40 =
  | 'ESTIMATED'
  | 'PENDING'
  | 'ELIGIBLE'
  | 'PARTIALLY_REVERSED'
  | 'REVERSED'
  | 'SETTLED_DEMO';

export interface CommissionAllocationRecord {
  allocationId: string;
  masterOrderId: string;
  subOrderId: string;
  creatorId: string;
  referralCode: string;
  sourceChannel: 'reel' | 'referral_link' | 'venue_qr' | 'partner_referral' | 'creator_referral';
  commissionRatePercent: number;
  grossEligibleVnd: number;
  originalCommissionVnd: number;
  reversedCommissionVnd: number;
  remainingCommissionVnd: number;
  eligibleCommissionVnd: number;
  settledDemoVnd: number;
  status: CommissionStatusV40;
  reversedKeys: string[]; // idempotency keys preventing duplicate reversals
  createdAtIso: string;
  updatedAtIso: string;
  isDemo: true;
}

export type RefundLifecycleStatusV40 = 'REQUESTED' | 'APPROVED' | 'COMPLETED' | 'FAILED';

export interface RefundRecordV40 {
  refundId: string;
  idempotencyKey: string;
  masterOrderId: string;
  subOrderId?: string;
  requestedAmountVnd: number;
  approvedAmountVnd: number;
  completedAmountVnd: number;
  status: RefundLifecycleStatusV40;
  reason: string;
  simulatedLabel: 'SIMULATED_DEMO_REFUND';
  createdAtIso: string;
  updatedAtIso: string;
}

export type PromotionKindV40 =
  | 'first_booking'
  | 'partner'
  | 'off_peak'
  | 'last_minute'
  | 'group'
  | 'combo'
  | 'returning'
  | 'referral'
  | 'gift_voucher'
  | 'pass';

export interface PromotionRuleV40 {
  code: string;
  kind: PromotionKindV40;
  title: LocalizedText;
  discountType: 'percent' | 'fixed_vnd';
  discountValue: number;
  minSpendVnd: number;
  maxDiscountVnd: number;
  validFromIso: string;
  validUntilIso: string;
  eligibleCategories: CatalogServiceCategoryV40[]; // empty = all
  eligibleProviderIds: string[]; // empty = all
  redemptionLimit: number;
  stackable: boolean;
  requiresReturningCustomer?: boolean;
  requiresFirstBooking?: boolean;
  minGuests?: number;
  minItems?: number;
  active: boolean;
}

export interface PromotionEvaluationResult {
  eligible: boolean;
  code: string;
  discountVnd: number;
  finalTotalVnd: number;
  reason?:
    | 'NOT_FOUND'
    | 'INACTIVE'
    | 'EXPIRED'
    | 'NOT_STARTED'
    | 'ALREADY_REDEEMED'
    | 'REDEMPTION_LIMIT_REACHED'
    | 'MIN_SPEND_NOT_MET'
    | 'CATEGORY_NOT_ELIGIBLE'
    | 'PROVIDER_NOT_ELIGIBLE'
    | 'FIRST_BOOKING_ONLY'
    | 'RETURNING_CUSTOMER_ONLY'
    | 'MIN_GUESTS_NOT_MET'
    | 'MIN_ITEMS_NOT_MET'
    | 'NOT_STACKABLE';
}

export interface SmartComboTemplateV40 {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  tags: string[];
  preferredCategories: CatalogServiceCategoryV40[];
  serviceIds: string[];
  defaultStartTime: string;
  comboDiscountPercent: number; // applied only when all services present and eligible
  image: string;
}

export interface SocialExperiencePostV40 {
  postId: string;
  kind: 'video' | 'photo_story' | 'guide' | 'recommendation' | 'diary' | 'collection' | 'itinerary';
  creatorId: string;
  creatorName: string;
  creatorHandle: string;
  destinationSlug: string;
  title: LocalizedText;
  caption: LocalizedText;
  mediaUrl: string;
  serviceIds: string[];
  isLocalDemo: true;
}

export type AnalyticsEventTypeV40 =
  | 'discovery_view'
  | 'service_view'
  | 'availability_check'
  | 'add_to_cart'
  | 'checkout_start'
  | 'booking_completed'
  | 'booking_cancelled'
  | 'provider_accepted'
  | 'provider_rejected'
  | 'referral_click'
  | 'creator_conversion'
  | 'repeat_booking';

export interface AnalyticsEventV40 {
  eventId: string;
  type: AnalyticsEventTypeV40;
  serviceId?: string;
  category?: CatalogServiceCategoryV40;
  destinationSlug?: string;
  creatorId?: string;
  valueVnd?: number;
  createdAtIso: string;
}

export interface AuditLogEntryV40 {
  logId: string;
  actor: string;
  action: string;
  targetId: string;
  detail: string;
  createdAtIso: string;
}

export interface CustomerSupportRequestV40 {
  requestId: string;
  masterOrderId?: string;
  subject: string;
  message: string;
  status: 'OPEN_DEMO' | 'RESOLVED_DEMO';
  createdAtIso: string;
}

export interface CheckoutValidationContextV40 {
  quoteId?: string;
  holdId?: string;
  requireQuoteAndHold?: boolean;
  enforceCatalogCheck?: boolean;
  quoteExpiresAtMs?: number;
  holdExpiresAtMs?: number;
  nowMs?: number;
  enforceFutureDate?: boolean;
  enforceGuestNonOverlap?: boolean;
  isOffline?: boolean;
  expectedSubtotalVnd?: number;
  expectedGuestCount?: number;
  appliedPromoCode?: string;
}

export interface RewardsLedgerEntryV40 {
  entryId: string;
  deltaPoints: number;
  reason: string;
  masterOrderId?: string;
  createdAtIso: string;
  isDemoZeroLiability: true;
}

export interface BookingSummaryLinkV40 {
  masterOrderId: string;
  status: AuthoritativeBookingStatus;
}
