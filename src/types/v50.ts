/**
 * NTrip V5.0.0 — Super Experience Platform & Cloud-Ready Architecture Types
 * Strictly independent from NTrip Pro. PUBLIC_DEMO default; no real payments/auth/DB required.
 */

import type { CurrencyCode, Locale } from './index';
import type { ResourceBlock, SharedResource } from './v2';
import type { ResourceRequirement } from './v3';
import type {
  AuthoritativeBookingStatus,
  FinancialLedgerEntry,
  StructuredBundleItem,
  StructuredMasterOrder,
} from './v35';
import type {
  AuditLogEntryV40,
  CatalogServiceCategoryV40,
  CommissionAllocationRecord,
  CustomerSupportRequestV40,
  PromotionEvaluationResult,
  RefundRecordV40,
  UnifiedCatalogService,
} from './v40';
import type {
  AuthoritativeHoldRecordV45,
  AuthoritativeQuoteRecordV45,
  DiscountFundingSourceV45,
  LocalReferralAttributionV45,
  LocalReferralLinkV45,
  MaintenanceBlockV45,
  PersonalDayItemV45,
  TravelPreferencesV45,
} from './v45';

export type CommerceModeV50 =
  | 'RESERVE_ONLY'
  | 'PURCHASE_ONLY'
  | 'RESERVE_AND_PURCHASE'
  | 'REQUEST_QUOTE';

export interface DomainCheckoutPolicyV50 {
  isInventoryDependent: boolean;
  requiresQuote: boolean;
  requiresHold: boolean;
  requiresCapacityReservation: boolean;
  requiresProviderApproval: boolean;
  instantConfirmation: boolean;
  commerceMode: CommerceModeV50;
  confirmationMode: UnifiedCatalogService['confirmationMode'];
}

export interface QuoteHoldBindingCheckInputV50 {
  sessionId: string;
  checkoutIntentId: string;
  guestCount: number;
  items: StructuredBundleItem[];
  promoCode?: string;
  quote: AuthoritativeQuoteRecordV45 | undefined;
  hold: AuthoritativeHoldRecordV45 | undefined;
  catalog: UnifiedCatalogService[];
  nowMs?: number;
}

export interface QuoteBindingExtensionV50 {
  checkoutIntentId?: string;
  customerId?: string;
  commerceMode?: CommerceModeV50;
}

export type SeasonTagV50 = 'regular' | 'peak' | 'holiday' | 'low';

export interface PricingPolicyV50 {
  basePriceVnd: number;
  variantPriceVnd?: number;
  weekendMultiplierBps?: number; // e.g., 11500 = 1.15x
  seasonalMultiplierBps?: Record<SeasonTagV50, number>; // e.g., peak: 12500
  holidayMultiplierBps?: number; // e.g., 13000
  timeSlotMultiplierBps?: number; // e.g., off-peak: 9000
  extraGuestPriceVnd?: number;
  includedGuests?: number;
  serviceFeeRateBps?: number; // basis points, e.g., 500 = 5%
  taxRateBps?: number; // basis points, e.g., 800 = 8%
  securityDepositVnd?: number;
  cancellationFeeRateBps?: number; // basis points
}

export interface PricingModifierInputV50 {
  id: string;
  priceDeltaVnd: number;
  quantity: number;
}

export interface AuthoritativePricingBreakdownV50 {
  currency: 'VND';
  unitPriceVnd: number;
  quantity: number;
  guestCount: number;
  extraGuestFeeVnd: number;
  baseSubtotalVnd: number;
  adjustedSubtotalVnd: number;
  modifiersTotalVnd: number;
  serviceFeeVnd: number;
  taxVnd: number;
  discountVnd: number;
  discountFundingSource?: DiscountFundingSourceV45;
  securityDepositVnd: number;
  cancellationFeePreviewVnd: number;
  finalPayableVnd: number;
  appliedMultipliersBps: {
    weekendBps: number;
    seasonBps: number;
    holidayBps: number;
    timeSlotBps: number;
  };
}

export type StayModeV50 =
  | 'hourly'
  | 'day_use'
  | 'overnight'
  | 'daily'
  | 'multi_night'
  | 'multi_week'
  | 'multi_month';

export interface StayPolicyV50 {
  propertyId: string;
  timezoneOffsetMinutes: number; // e.g., 420 for Asia/Ho_Chi_Minh (UTC+7)
  defaultCheckInHour: number;
  defaultCheckOutHour: number;
  dayUseDefaultHours: number;
  allowEarlyCheckIn: boolean;
  allowLateCheckOut: boolean;
  weekendRateMultiplierBps: number;
  prepMinutes: number;
  cleanupMinutes: number;
}

export interface StayTimelineSlotV50 {
  hour: number; // 0..23
  label: string;
  state: 'available' | 'prep' | 'occupied' | 'cleanup';
}

export interface StayOccupancyResultV50 {
  mode: StayModeV50;
  prepStartMs: number;
  startMs: number;
  endMs: number;
  cleanupEndMs: number;
  occupancyMinutes: number;
  blocksGuest: boolean;
  weekendNights: number;
  weekdayNights: number;
  timeline24h: StayTimelineSlotV50[];
}

export type MobilityModeV50 =
  | 'motorbike_rental'
  | 'car_rental'
  | 'bicycle_rental'
  | 'ev_rental'
  | 'car_with_driver'
  | 'airport_transfer'
  | 'hotel_pickup'
  | 'one_way_transfer'
  | 'round_trip_transfer'
  | 'intercity_transfer';

export type MobilityPackageV50 = 'hourly' | 'half_day' | 'daily' | 'weekly' | 'monthly';

export interface MobilityAddonOptionV50 {
  id: 'helmet' | 'child_seat' | 'insurance_demo' | 'delivery';
  label: Record<Locale, string>;
  priceVnd: number;
  isDemoSimulation: true;
}

export interface MobilityRouteV50 {
  routeId: string;
  label: Record<Locale, string>;
  originBranchId: string;
  destinationBranchId: string;
  estimatedMinutes: number;
  distanceKm: number;
  basePriceVnd: number;
}

export interface MobilityLegV50 {
  legIndex: number;
  direction: 'outbound' | 'return';
  fromBranchId: string;
  toBranchId: string;
  pickupUtcMs: number;
  arrivalUtcMs: number;
  durationMinutes: number;
}

export interface MobilityPlanResultV50 {
  ok: boolean;
  reason?:
    | 'PICKUP_OUTSIDE_OPERATING_HOURS'
    | 'RETURN_OUTSIDE_OPERATING_HOURS'
    | 'CROSS_BRANCH_NOT_ALLOWED'
    | 'INVALID_RETURN_BEFORE_PICKUP'
    | 'UNKNOWN_ROUTE';
  mode: MobilityModeV50;
  legs: MobilityLegV50[];
  occupancyStartMs: number;
  occupancyEndMs: number;
  occupancyMinutes: number;
  blocksGuest: boolean;
  addonsTotalVnd: number;
  refundableDepositVnd: number;
  estimatedTotalVnd: number;
}

export interface ModifierOptionV50 {
  optionId: string;
  label: Record<Locale, string>;
  priceDeltaVnd: number;
  available: boolean;
}

export interface ModifierGroupV50 {
  groupId: string;
  kind: 'size' | 'flavor' | 'sugar' | 'ice' | 'topping' | 'extra' | 'addon';
  label: Record<Locale, string>;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  options: ModifierOptionV50[];
}

export interface ModifierSelectionV50 {
  groupId: string;
  optionIds: string[];
}

export interface ConfiguredOrderItemV50 {
  serviceId: string;
  quantity: number;
  fulfillmentMode: 'on_site' | 'pickup';
  commerceMode: CommerceModeV50;
  scheduledPrepMinutes: number;
  selections: ModifierSelectionV50[];
  modifiersTotalVnd: number;
}

export type IndustryKindV50 =
  | 'accommodation'
  | 'hotel'
  | 'homestay'
  | 'resort'
  | 'cafe'
  | 'restaurant'
  | 'bakery'
  | 'spa'
  | 'salon'
  | 'nail_studio'
  | 'wellness_center'
  | 'fitness_studio'
  | 'workshop'
  | 'coworking'
  | 'meeting_room'
  | 'vehicle_rental'
  | 'tour_operator'
  | 'ticket_provider'
  | 'event_organizer'
  | 'local_retail'
  | 'gift_shop';

export type StorefrontSectionKeyV50 =
  | 'hero'
  | 'gallery'
  | 'overview'
  | 'services'
  | 'menu'
  | 'packages'
  | 'availability'
  | 'facilities'
  | 'policies'
  | 'location'
  | 'opening_hours'
  | 'reviews'
  | 'local_recommendations'
  | 'related_experiences';

export interface StorefrontConfigV50 {
  industry: IndustryKindV50;
  title: Record<Locale, string>;
  commerceModes: CommerceModeV50[];
  sections: StorefrontSectionKeyV50[];
}

export type SmartPackageKindV50 =
  | 'coffee_workshop'
  | 'spa_afternoon_tea'
  | 'dinner_entertainment'
  | 'hotel_motorbike'
  | 'hotel_airport_transfer'
  | 'weekend_escape'
  | 'family_experience'
  | 'birthday_celebration'
  | 'anniversary'
  | 'business_meeting'
  | 'workation'
  | 'corporate_outing';

export interface SmartPackageTemplateV50 {
  id: string;
  kind: SmartPackageKindV50;
  title: Record<Locale, string>;
  bundleMode: 'fixed' | 'customizable';
  componentServiceIds: string[];
  replaceableCategories: CatalogServiceCategoryV40[];
  bundleDiscountBps: number; // e.g., 800 = 8%
  allowPartialCancellation: boolean;
}

export type DiscoveryModeV50 =
  | 'near_me'
  | 'available_now'
  | 'available_today'
  | 'tonight'
  | 'weekend'
  | 'family_friendly'
  | 'romantic'
  | 'budget_friendly'
  | 'premium'
  | 'indoor'
  | 'outdoor';

export type NaviTierV50 = 'budget' | 'balanced' | 'premium';

export interface NaviPlanOptionV50 {
  tier: NaviTierV50;
  title: Record<Locale, string>;
  estimatedTotalVnd: number;
  totalDurationMinutes: number;
  items: Array<{
    serviceId: string;
    title: Record<Locale, string>;
    category: CatalogServiceCategoryV40;
    priceVnd: number;
    durationMinutes: number;
    estimatedTravelMinutes: number;
  }>;
  requiresUserApproval: true;
  autoPurchased: false;
  provider: 'local_rule_based';
}

export interface NaviAIProviderAdapterV50 {
  id: string;
  status: 'NOT_CONFIGURED_PUBLIC_DEMO' | 'ACTIVE';
  realEnabled: boolean;
  suggestPlan?: (query: string, locale: Locale) => Promise<NaviPlanOptionV50[]>;
}

export type TogetherSplitModeV50 = 'equal' | 'percent' | 'custom';

export interface TogetherAllocationInputV50 {
  participantIds: string[];
  totalAmountVnd: number;
  mode: TogetherSplitModeV50;
  percentagesBps?: Record<string, number>; // must sum to 10000
  customAmountsVnd?: Record<string, number>; // must sum to totalAmountVnd
}

export type GiftPassKindV50 =
  | 'gift_voucher'
  | 'experience_gift'
  | 'cafe_pass'
  | 'spa_pass'
  | 'workshop_pass'
  | 'travel_gift'
  | 'membership_benefit'
  | 'corporate_gift';

export interface GiftPassRecordV50 {
  giftPassId: string;
  kind: GiftPassKindV50;
  code: string;
  title: Record<Locale, string>;
  recipientName: string;
  senderName: string;
  message: string;
  scheduledDateIso: string;
  validUntilIso: string;
  eligibleCategories: CatalogServiceCategoryV40[];
  totalEntitlement: number;
  remainingEntitlement: number;
  faceValueVnd: number; // simulated demo only, NOT a real stored-value liability
  redemptionKeys: string[];
  history: Array<{ key: string; serviceId?: string; redeemedAtIso: string; note: string }>;
  createdAtIso: string;
  isDemo: true;
}

export interface DemoCustomerProfileV50 {
  customerId: string;
  displayName: string;
  email: string;
  phone: string;
  signedInAtIso: string;
  isDemoSynthetic: true;
}

export interface MultiGuestScheduleInputV50 {
  guestCount: number;
  items: Array<{
    itemId: string;
    serviceId: string;
    title: string;
    guestIndices: number[]; // supports shared lunch/room/transport across multiple guests
    startMs: number;
    durationMinutes: number;
    prepMinutes: number;
    cleanupMinutes: number;
    blocksGuest: boolean;
    requiredResources: ResourceRequirement[];
    providerId: string;
  }>;
  resourcesById: Record<string, SharedResource | undefined>;
  existingBlocks: ResourceBlock[];
  maintenanceBlocks: MaintenanceBlockV45[];
}

export interface MultiGuestScheduleResultV50 {
  ok: boolean;
  conflicts: Array<{
    itemId: string;
    reason: string;
    suggestedStartMs?: number;
  }>;
  byGuest: Record<number, Array<{ itemId: string; title: string; startMs: number; endMs: number }>>;
}

export interface CloudRepositorySetV50 {
  customers: {
    getCurrent: () => DemoCustomerProfileV50 | null;
    getPreferences: () => TravelPreferencesV45;
    listSupportRequests: () => CustomerSupportRequestV40[];
  };
  partners: { listCount: () => number };
  branches: { listBranchIds: () => string[] };
  catalog: {
    listPublished: () => UnifiedCatalogService[];
    getById: (serviceId: string) => UnifiedCatalogService | undefined;
  };
  resources: { list: () => SharedResource[] };
  availability: {
    listBlocks: () => ResourceBlock[];
    listMaintenanceBlocks: () => MaintenanceBlockV45[];
  };
  quotes: { list: () => AuthoritativeQuoteRecordV45[] };
  holds: { list: () => AuthoritativeHoldRecordV45[] };
  carts: { itemCount: () => number };
  orders: { list: () => StructuredMasterOrder[]; getStatus: (id: string) => AuthoritativeBookingStatus | undefined };
  bookingItems: { count: () => number };
  payments: { totalCollectedVnd: () => number };
  refunds: { list: () => RefundRecordV40[] };
  ledger: { list: () => FinancialLedgerEntry[] };
  commissions: {
    listCreator: () => CommissionAllocationRecord[];
    listReferrals: () => LocalReferralAttributionV45[];
  };
  promotions: { evaluate: (code: string, subtotalVnd: number) => PromotionEvaluationResult };
  vouchers: { listGiftPasses: () => GiftPassRecordV50[]; listPersonalDay: () => PersonalDayItemV45[] };
  auditEvents: { list: () => AuditLogEntryV40[] };
  referralLinks: { list: () => LocalReferralLinkV45[] };
}

export interface ApiContractV50 {
  domain: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  idempotencyRequired: boolean;
  authRequired: boolean;
  status: 'CONTRACT_ONLY_PUBLIC_DEMO';
}

export interface AuthoritativeSubmitInputV50 {
  idempotencyKey: string;
  sessionId: string;
  checkoutIntentId: string;
  quoteId: string;
  holdId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  displayCurrency: CurrencyCode;
  destinationSlug: string;
  bookingDateIso: string;
  guestCount: number;
  paymentMode: 'FULL' | 'DEPOSIT' | 'PAY_AT_VENUE';
  depositCollectedVnd?: number;
  promoCode?: string;
  creatorId?: string;
  referralCode?: string;
  isOffline?: boolean;
  nowMs?: number;
  items: StructuredBundleItem[];
}
