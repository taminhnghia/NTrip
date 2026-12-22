/**
 * NTrip V3.5.0 Authoritative Transaction, Ledger, Resource & Marketplace Types
 * Extends V1/V2/V3 contracts without duplicating existing engines.
 */

import type { CurrencyCode, LocalizedText } from './index';
import type { ResourceKind, ResourceBlock } from './v2';
import type { ResourceRequirement, UnifiedConfirmationMode } from './v3';

export type AuthoritativeBookingStatus =
  | 'DRAFT'
  | 'QUOTED'
  | 'HOLD'
  | 'PENDING_APPROVAL'
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'NO_SHOW';

export type IndependentPaymentStatus =
  | 'UNPAID'
  | 'DEPOSIT_PAID'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'PAY_AT_VENUE'
  | 'FAILED';

export type IndependentRefundStatus =
  | 'NONE'
  | 'REQUESTED'
  | 'PENDING'
  | 'PARTIALLY_REFUNDED'
  | 'COMPLETED'
  | 'REJECTED';

export type LedgerEntryType =
  | 'SERVICE_CHARGE'
  | 'DISCOUNT'
  | 'VOUCHER'
  | 'TAX'
  | 'SERVICE_FEE'
  | 'DEPOSIT'
  | 'PAYMENT_COLLECTION'
  | 'ADDITIONAL_CHARGE'
  | 'REFUND_REQUEST'
  | 'REFUND_APPROVED'
  | 'REFUND_COMPLETED'
  | 'REFUND_FAILED'
  | 'RECEIVABLE_CANCELLED'
  | 'SECURITY_DEPOSIT'
  | 'SECURITY_DEPOSIT_RETURN'
  | 'COMMISSION'
  | 'COMMISSION_REVERSAL';

export interface FinancialLedgerEntry {
  entryId: string;
  idempotencyKey: string;
  masterOrderId: string;
  subOrderId?: string;
  bookingItemId?: string;
  type: LedgerEntryType;
  amountVnd: number; // Always non-negative integer VND
  direction: 'DEBIT' | 'CREDIT' | 'MEMO';
  description: string;
  createdAtIso: string;
  isDemo: true;
}

export interface LedgerSummary {
  totalChargesVnd: number;
  discountsVnd: number;
  taxesAndFeesVnd: number;
  totalCollectedVnd: number;
  outstandingBalanceVnd: number;
  refundPendingVnd: number;
  totalRefundedVnd: number;
  securityDepositHeldVnd: number;
  securityDepositReturnedVnd: number;
  netRetainedVnd: number; // totalCollectedVnd - totalRefundedVnd
  commissionAccruedVnd: number;
  commissionReversedVnd: number;
  netCommissionVnd: number;
}

export interface QuoteSnapshot {
  quoteId: string;
  createdAtMs: number;
  expiresAtMs: number;
  subtotalVnd: number;
  totalChargeVnd: number;
  payableNowVnd: number;
  payableLaterVnd: number;
  refundableSecurityDepositVnd: number;
  currency: 'VND';
}

export interface StructuredBundleItem {
  bookingItemId: string;
  providerId: string;
  venueId: string;
  branchId: string;
  serviceId: string;
  variantId: string;
  title: string;
  category:
    | 'stay'
    | 'cafe'
    | 'restaurant'
    | 'spa'
    | 'salon'
    | 'workshop'
    | 'tour'
    | 'ticket'
    | 'mobility'
    | 'transfer'
    | 'decoration'
    | 'laundry'
    | 'shopping';
  guestIndex: number;
  quantity: number;
  startMs: number;
  endMs: number;
  prepStartMs: number;
  cleanupEndMs: number;
  prepMinutes: number;
  cleanupMinutes: number;
  timezone: string;
  blocksGuest: boolean;
  executionMode: 'sequential' | 'parallel';
  flexibleStart: boolean;
  requiredResources: ResourceRequirement[];
  selectedResources: ResourceRequirement[];
  priceSnapshotVnd: number;
  cancellationPolicy: 'free_24h' | 'free_48h' | 'partial_50' | 'non_refundable';
  confirmationMode: UnifiedConfirmationMode;
  status: AuthoritativeBookingStatus;
  dependencies: string[];
  specialRequests: string;
}

export interface StructuredSubOrder {
  subOrderId: string;
  masterOrderId: string;
  providerId: string;
  providerName: string;
  venueId: string;
  items: StructuredBundleItem[];
  resourceBlockIds: string[];
  confirmationStatus: AuthoritativeBookingStatus;
  paymentStatus: IndependentPaymentStatus;
  refundStatus: IndependentRefundStatus;
  fulfillmentStatus: 'NOT_STARTED' | 'PREPARING' | 'READY' | 'IN_SERVICE' | 'COMPLETED' | 'CANCELLED';
  cancellationPolicy: 'free_24h' | 'free_48h' | 'partial_50' | 'non_refundable';
  allocatedChargeVnd: number;
  allocatedCollectedVnd: number;
  allocatedRefundedVnd: number;
  allocatedOutstandingVnd: number;
  securityDepositVnd: number;
  dependsOnSubOrderId?: string;
}

export interface StructuredMasterOrder {
  masterOrderId: string;
  idempotencyKey: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  displayCurrency: CurrencyCode;
  accountingCurrency: 'VND';
  bookingGroup: string;
  destinationSlug: string;
  bookingDateIso: string;
  timezone: string;
  subOrders: StructuredSubOrder[];
  totalChargesVnd: number;
  totalCollectedVnd: number;
  outstandingBalanceVnd: number;
  totalRefundedVnd: number;
  refundPendingVnd: number;
  securityDepositHeldVnd: number;
  orderStatus: AuthoritativeBookingStatus;
  paymentStatus: IndependentPaymentStatus;
  refundStatus: IndependentRefundStatus;
  creatorAttributionId?: string;
  createdAtIso: string;
  isDemoOrder: true;
}

export type PartnerCategoryV35 =
  | 'accommodation'
  | 'cafe'
  | 'restaurant'
  | 'spa'
  | 'salon'
  | 'mobility'
  | 'tour'
  | 'workshop'
  | 'attraction'
  | 'event'
  | 'retail'
  | 'other';

export type PartnerRoleV35 = 'Owner' | 'Manager' | 'Reception' | 'Staff' | 'Finance';

export interface DemoPartnerService {
  serviceId: string;
  title: string;
  durationMinutes: number;
  priceVnd: number;
  confirmationMode: UnifiedConfirmationMode;
  active: boolean;
}

export interface DemoPartnerRecord {
  partnerId: string;
  businessName: string;
  category: PartnerCategoryV35;
  destinationSlug: string;
  branchName: string;
  contactEmail: string;
  openingHours: string;
  verificationStatus: 'DEMO_PENDING' | 'DEMO_VERIFIED';
  commissionRatePercent: number;
  services: DemoPartnerService[];
  createdAtIso: string;
  isDemo: true;
}

export interface CreatorAttributionRecord {
  attributionId: string;
  creatorId: string;
  referralCode: string;
  campaignId: string;
  sourceChannel: 'reel' | 'referral_link' | 'venue_qr' | 'partner_referral' | 'creator_referral';
  masterOrderId: string;
  serviceId?: string;
  commissionRatePercent: number;
  grossEligibleVnd: number;
  commissionAmountVnd: number;
  status: 'ESTIMATED' | 'APPROVED' | 'REVERSED';
  createdAtIso: string;
  isDemo: true;
}

export interface GroupParticipantV35 {
  participantId: string;
  name: string;
  isOrganizer: boolean;
  budgetVnd: number;
}

export interface GroupExpenseV35 {
  expenseId: string;
  title: string;
  paidByParticipantId: string;
  totalAmountVnd: number;
  splitMode: 'equal' | 'custom' | 'per_service';
  allocations: Record<string, number>; // participantId -> integer VND (must sum to totalAmountVnd)
  createdAtIso: string;
}

export interface GroupTripV35 {
  groupId: string;
  title: string;
  destinationSlug: string;
  startDateIso: string;
  participants: GroupParticipantV35[];
  sharedBudgetVnd: number;
  activityVotes: Record<string, string[]>; // activityLabel -> participantIds
  expenses: GroupExpenseV35[];
  createdAtIso: string;
  isDemoLocalOnly: true;
}

export interface ExtendedResourceMetadata {
  label: LocalizedText;
  venueId: string;
  branchId: string;
  openingHourStart?: number;
  openingHourEnd?: number;
  shiftStartHour?: number;
  shiftEndHour?: number;
  breakWindows?: Array<{ startHour: number; endHour: number }>;
  closedDatesIso?: string[];
  timezone?: string;
  prepMinutesDefault?: number;
  cleanupMinutesDefault?: number;
}

export interface ResourceAllocationBatchResult {
  ok: boolean;
  createdBlocks: ResourceBlock[];
  failedReason?: string;
  failedResourceId?: string;
}
