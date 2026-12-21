import type { LocalizedText } from './index';
import type { StayBookingMode } from './stay';

/** All 9 Smart Stay modes supported in Phase 04C (V1.5) */
export type SmartStayMode =
  | 'instant'
  | 'hourly'
  | 'day_use'
  | 'overnight'
  | 'daily'
  | 'full_24h'
  | 'weekly'
  | 'monthly'
  | 'custom';

export type MonthlyPolicyType = 'calendar_month' | 'fixed_30' | 'fixed_28' | 'custom_days';

export type FeePricingType =
  | 'free'
  | 'fixed'
  | 'per_hour'
  | 'percent_daily'
  | 'half_day'
  | 'full_day';

export interface EarlyLatePricingRule {
  enabled: boolean;
  pricingType: FeePricingType;
  value: number; // VND integer for fixed/per_hour, or percentage (0-100) for percent_daily
  maxHours: number;
  requiresApproval: boolean;
}

export interface StayPolicy {
  policyId: string;
  policyVersion: string;
  timezone: string; // IANA timezone, default 'Asia/Ho_Chi_Minh'
  supportedModes: SmartStayMode[];
  incrementMinutes: 15 | 30 | 60;
  hourlyMinHours: number;
  hourlyMaxHours: number;
  hourlyDurations: number[];
  dayUseStart: string; // HH:mm
  dayUseEnd: string;   // HH:mm
  overnightStart: string; // HH:mm
  overnightEnd: string;   // HH:mm (next day)
  dailyCheckIn: string;   // HH:mm
  dailyCheckOut: string;  // HH:mm (next day)
  minAdvanceMinutes: number;
  maxAdvanceDays: number;
  cleaningBufferMinutes: number;
  openingHours: { open: string; close: string; is24h: boolean };
  receptionHours: { open: string; close: string; is24h: boolean };
  monthlyPolicy: MonthlyPolicyType;
  monthlyCustomDays?: number;
  blackoutDates: string[]; // YYYY-MM-DD
  lateArrivalPolicy: LocalizedText;
  noShowPolicy: LocalizedText;
  earlyCheckInPolicy: EarlyLatePricingRule;
  lateCheckoutPolicy: EarlyLatePricingRule;
  cancellationPolicy: 'flexible' | 'moderate' | 'strict' | 'non_refundable';
}

export type InstantAvailabilityCode =
  | 'AVAILABLE_NOW'
  | 'READY_15M'
  | 'READY_30M'
  | 'READY_60M'
  | 'CLEANING'
  | 'AVAILABLE_SOON'
  | 'SOLD_OUT'
  | 'OUT_OF_SERVICE';

export interface InstantAvailabilityInfo {
  code: InstantAvailabilityCode;
  available: boolean;
  earliestCheckInUtcMs: number | null;
  earliestCheckInLocalIso: string | null;
  waitMinutes: number | null;
  freeUnitCount: number;
  assignedUnitId: string | null;
}

/* =========================================================================
 * Dynamic Pricing & Best Price Recommendation
 * ========================================================================= */
export type PricingRuleKind =
  | 'hourly_first'
  | 'hourly_extra'
  | 'package_fixed'
  | 'day_use'
  | 'overnight'
  | 'full_24h'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'weekend'
  | 'holiday'
  | 'seasonal'
  | 'peak_hour'
  | 'last_minute'
  | 'early_bird'
  | 'long_stay'
  | 'occupancy'
  | 'member'
  | 'promo'
  | 'extra_adult'
  | 'extra_child'
  | 'extra_bed';

export interface PricingRule {
  id: string;
  version: string;
  kind: PricingRuleKind;
  label: LocalizedText;
  priority: number; // higher runs later/overrides lower when non-combinable
  combinable: boolean;
  adjustmentType: 'override_base' | 'percent_add' | 'percent_discount' | 'fixed_add' | 'fixed_discount';
  value: number;
  maxDiscountVnd?: number;
  minSellingPriceVnd?: number;
  maxSellingPriceVnd?: number;
  effectiveFromIso?: string;
  effectiveToIso?: string;
  applicableDaysOfWeek?: number[]; // 0=Sun..6=Sat
  applicableHours?: { startHour: number; endHour: number };
  applicableRoomTypeIds?: string[];
  applicableSegments?: Array<'guest' | 'member' | 'vip'>;
  taxIncluded: boolean;
}

export interface PriceRuleApplication {
  ruleId: string;
  kind: PricingRuleKind;
  label: LocalizedText;
  deltaVnd: number; // positive surcharge, negative discount
}

export interface BestPricePackageOption {
  id: string;
  ratePlanId: string;
  mode: SmartStayMode;
  mappedLegacyMode: StayBookingMode;
  label: LocalizedText;
  checkInLocalIso: string;
  checkOutLocalIso: string;
  checkInUtcIso: string;
  checkOutUtcIso: string;
  durationHours: number;
  originalPriceVnd: number;
  recommendedPriceVnd: number;
  savingsVnd: number;
  conditions: LocalizedText;
  cancellationPolicy: 'flexible' | 'moderate' | 'strict' | 'non_refundable';
  eligible: boolean;
}

/* =========================================================================
 * Booking Lifecycle, Payment & Refund State Machines
 * ========================================================================= */
export type BookingLifecycleStatus =
  | 'DRAFT'
  | 'HELD'
  | 'PENDING_CONFIRMATION'
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'IN_HOUSE'
  | 'CHECKED_OUT'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW'
  | 'EXPIRED';

export type BookingPaymentStatus =
  | 'UNPAID'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'PAYMENT_FAILED'
  | 'REFUND_PENDING'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type RefundStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'FAILED';

export interface AuditTransitionEvent {
  id: string;
  bookingId: string;
  category: 'booking' | 'payment' | 'refund' | 'modification' | 'addon' | 'policy';
  fromStatus?: string;
  toStatus?: string;
  actor: string;
  timestamp: string;
  note: string;
}

/* =========================================================================
 * Centralized Financial Ledger (Integer VND Single Source of Truth)
 * ========================================================================= */
export type LedgerEntryType =
  | 'BASE_CHARGE'
  | 'ROOM_UPGRADE'
  | 'EARLY_CHECKIN'
  | 'LATE_CHECKOUT'
  | 'EXTENSION_CHARGE'
  | 'EXTRA_GUEST'
  | 'EXTRA_BED'
  | 'ADD_ON'
  | 'TAX'
  | 'SERVICE_FEE'
  | 'VOUCHER_DISCOUNT'
  | 'LOYALTY_DISCOUNT'
  | 'PROMO_DISCOUNT'
  | 'CANCELLATION_FEE'
  | 'REVERSED_CHARGE'
  | 'PAYMENT'
  | 'REFUND_REQUEST'
  | 'REFUND_COMPLETED'
  | 'SECURITY_DEPOSIT_HOLD'
  | 'SECURITY_DEPOSIT_RELEASE';

export type LedgerEntryStatus = 'POSTED' | 'PENDING' | 'VOIDED' | 'FAILED';

export interface LedgerEntry {
  id: string;
  bookingId: string;
  entryType: LedgerEntryType;
  amountVnd: number; // ALWAYS non-negative integer VND; sign is determined by entryType
  currency: 'VND';
  createdAt: string;
  source: 'checkout' | 'extension' | 'addon' | 'cancellation' | 'payment' | 'refund' | 'early_late' | 'migration';
  referenceId: string;
  idempotencyKey: string;
  description: string;
  status: LedgerEntryStatus;
}

export interface RefundRecord {
  id: string;
  bookingId: string;
  idempotencyKey: string;
  sourceType: 'booking' | 'addon';
  sourceRefId: string;
  requestedAmountVnd: number;
  approvedAmountVnd: number;
  cancellationFeeVnd: number;
  status: RefundStatus;
  method: string;
  estimatedProcessingDays: string;
  reason: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  isDemoSimulation: true;
}

export interface FinancialSummary {
  originalConfirmedChargesVnd: number;
  additionalChargesVnd: number;
  extensionChargesVnd: number;
  cancellationFeesVnd: number;
  discountsVnd: number;
  reversedChargesVnd: number;
  bookingTotalVnd: number;
  paymentsReceivedVnd: number;
  refundsPendingVnd: number;
  refundsCompletedVnd: number;
  netPaidVnd: number;
  outstandingBalanceVnd: number;
  customerCreditVnd: number;
  securityDepositHeldVnd: number;
  currency: 'VND';
}

export interface CancellationPolicyConfig {
  category: 'accommodation' | 'addon' | 'transport' | 'activity' | 'food' | 'spa' | 'other';
  mode: 'free' | 'non_refundable' | 'partial_percent' | 'fixed_fee' | 'time_based';
  freeBeforeHours?: number;
  feePercent?: number;
  feeFixedVnd?: number;
  noShowPercent?: number;
  earlyDepartureFeePercent?: number;
  processingTimeLabel: LocalizedText;
}

export interface CancellationQuote {
  amountPaidVnd: number;
  cancellationFeeVnd: number;
  nonRefundableChargesVnd: number;
  estimatedRefundVnd: number;
  remainingOutstandingVnd: number;
  refundMethod: string;
  processingTimeLabel: LocalizedText;
  isDemoSimulation: true;
}

/* =========================================================================
 * Multi-Service Property Architecture (Phase 04D / 04E Ready)
 * ========================================================================= */
export type PropertyCapabilityId =
  | 'ACCOMMODATION'
  | 'MOTORBIKE_RENTAL'
  | 'CAR_RENTAL'
  | 'BICYCLE_RENTAL'
  | 'ELECTRIC_VEHICLE_RENTAL'
  | 'AIRPORT_TRANSFER'
  | 'PRIVATE_DRIVER'
  | 'CAFE'
  | 'RESTAURANT'
  | 'BREAKFAST'
  | 'SPA'
  | 'MASSAGE'
  | 'LAUNDRY'
  | 'WORKSHOP'
  | 'LOCAL_TOUR'
  | 'ATTRACTION_TICKET'
  | 'LUGGAGE_STORAGE'
  | 'COWORKING'
  | 'EVENT_SPACE'
  | 'OTHER';

export type ServicePricingModel =
  | 'PER_HOUR'
  | 'PER_DAY'
  | 'PER_NIGHT'
  | 'PER_WEEK'
  | 'PER_MONTH'
  | 'PER_PERSON'
  | 'PER_ITEM'
  | 'PER_TRIP'
  | 'PER_SESSION'
  | 'PER_KG'
  | 'FIXED_PRICE'
  | 'CUSTOM_QUOTE';

export interface PropertyServiceCapability {
  serviceId: string;
  propertyId: string;
  supplierId: string;
  branchId?: string;
  category: PropertyCapabilityId;
  name: LocalizedText;
  description: LocalizedText;
  gallery: string[];
  pricingModel: ServicePricingModel;
  unitPriceVnd: number;
  operatingHours: string;
  bookingRequirements: LocalizedText;
  available: boolean;
  cancellationPolicy: 'free_24h' | 'free_48h' | 'non_refundable';
  paymentPolicy: 'pay_now' | 'pay_at_property' | 'deposit_30';
  fulfillmentMode: 'property_owned' | 'affiliated_partner';
  guestEligibility: 'staying_guests_only' | 'all_customers';
  requiresSupplierConfirmation: boolean;
  publicationStatus: 'active' | 'coming_soon' | 'paused';
  linkedAddOnId?: string;
}

export interface TimelineViewOption {
  id: '12h' | '24h' | '48h' | '7d' | 'month';
  hours: number;
  stepMinutes: 30 | 60 | 1440;
}
