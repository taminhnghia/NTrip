/**
 * NTrip V4.5.0 — One NTrip: Unified Commerce, Intelligence & Local Network Types
 * Extends V4.0 contracts cleanly. NTrip remains completely independent from NTrip Pro.
 */

import type { CurrencyCode } from './index';
import type { ResourceBlock, SharedResource } from './v2';
import type { ResourceRequirement } from './v3';
import type {
  AuthoritativeBookingStatus,
  FinancialLedgerEntry,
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

export type DiscountFundingSourceV45 = 'partner' | 'platform' | 'creator' | 'membership' | 'voucher';

export interface DiscountAllocationLineV45 {
  targetId: string;
  grossVnd: number;
  discountVnd: number;
  netVnd: number;
  fundingSource: DiscountFundingSourceV45;
  promoCode?: string;
}

export type StayOccupancyModeV45 =
  | 'hourly'
  | 'day_use'
  | 'overnight'
  | 'daily'
  | 'multi_night'
  | 'weekly'
  | 'monthly';

export type MobilityOccupancyModeV45 =
  | 'hourly'
  | 'half_day'
  | 'daily'
  | 'multi_day'
  | 'weekly'
  | 'monthly'
  | 'one_way_transfer'
  | 'round_trip_transfer'
  | 'airport_transfer'
  | 'with_driver';

export interface QuoteItemSnapshotV45 {
  itemKey: string;
  serviceId: string;
  variantId: string;
  providerId: string;
  branchId: string;
  venueId: string;
  title: string;
  category: CatalogServiceCategoryV40;
  quantity: number;
  guestIndex: number;
  requiredResources: ResourceRequirement[];
  selectedResources: ResourceRequirement[];
  startMs: number;
  endMs: number;
  prepStartMs: number;
  cleanupEndMs: number;
  prepMinutes: number;
  cleanupMinutes: number;
  blocksGuest: boolean;
  basePriceVnd: number;
  modifiersTotalVnd: number;
  feesVnd: number;
  taxVnd: number;
  discountVnd: number;
  finalPayableVnd: number;
  cancellationPolicy: UnifiedCatalogService['cancellationPolicy'];
  confirmationMode: UnifiedCatalogService['confirmationMode'];
  catalogRevision: number;
}

export interface AuthoritativeQuoteRecordV45 {
  quoteId: string;
  sessionId: string;
  items: QuoteItemSnapshotV45[];
  grossSubtotalVnd: number;
  modifiersTotalVnd: number;
  feesTotalVnd: number;
  taxTotalVnd: number;
  discountTotalVnd: number;
  discountFundingSource?: DiscountFundingSourceV45;
  promoCode?: string;
  guestCount: number;
  finalPayableVnd: number;
  currency: CurrencyCode;
  policySnapshot: string;
  catalogRevisions: Record<string, number>;
  createdAtMs: number;
  expiresAtMs: number;
  status: 'ACTIVE' | 'CONVERTED' | 'EXPIRED' | 'SUPERSEDED';
  creatorId?: string;
  referralCode?: string;
}

export interface AuthoritativeHoldRecordV45 {
  holdId: string;
  quoteId: string;
  sessionId: string;
  resourceBlockIds: string[];
  createdAtMs: number;
  expiresAtMs: number;
  status: 'ACTIVE' | 'RELEASED' | 'EXPIRED' | 'CONVERTED' | 'REPLACED';
}

export interface MaintenanceBlockV45 {
  blockId: string;
  resourceId: string;
  providerId: string;
  startMs: number;
  endMs: number;
  reason: string;
  kind: 'maintenance' | 'blackout' | 'temporary_unavailable';
  createdAtIso: string;
}

export interface LocalReferralLinkV45 {
  referralId: string;
  code: string;
  sourcePartnerId: string;
  sourcePartnerName: string;
  targetServiceId: string;
  targetProviderId: string;
  commissionRatePercent: number;
  clicks: number;
  conversions: number;
  createdAtIso: string;
  isDemo: true;
}

export interface LocalReferralAttributionV45 {
  attributionKey: string;
  referralCode: string;
  sourcePartnerId: string;
  masterOrderId: string;
  subOrderId?: string;
  grossEligibleVnd: number;
  commissionVnd: number;
  status: 'ESTIMATED' | 'REVERSED' | 'SETTLED_DEMO';
  createdAtIso: string;
  isDemo: true;
}

export type PersonalDayBucketV45 = 'today' | 'tomorrow' | 'weekend' | 'custom';
export type PersonalDayStatusV45 = 'booked' | 'planned' | 'suggested';

export interface PersonalDayItemV45 {
  id: string;
  bucket: PersonalDayBucketV45;
  dateIso: string;
  startTime: string;
  durationMinutes: number;
  title: string;
  serviceId?: string;
  category: CatalogServiceCategoryV40;
  status: PersonalDayStatusV45;
  blocksGuest: boolean;
  estimatedTravelMinutes: number;
  estimatedPriceVnd: number;
  orderIndex: number;
}

export interface TravelPreferencesV45 {
  favoriteCategories: CatalogServiceCategoryV40[];
  favoriteDestinations: string[];
  budgetMaxVnd?: number;
  preferredTimeSlot?: 'morning' | 'afternoon' | 'evening' | 'flexible';
  dietaryNote?: string;
}

export interface ReconciliationReportV45 {
  balanced: boolean;
  masterOrderCount: number;
  grossChargesVnd: number;
  subOrderChargesSumVnd: number;
  ledgerChargesVnd: number;
  ledgerCollectedVnd: number;
  allocatedCollectedSumVnd: number;
  ledgerRefundedVnd: number;
  allocatedRefundedSumVnd: number;
  ledgerReceivableCancelledVnd: number;
  ledgerOutstandingVnd: number;
  commissionOriginalVnd: number;
  commissionReversedVnd: number;
  commissionRemainingVnd: number;
  discrepancies: string[];
  checkedAtIso: string;
}

/**
 * Authoritative One NTrip Repository Contracts (07B).
 * Local Zustand adapters implement these interfaces in PUBLIC_DEMO;
 * future server adapters can swap in without changing UI consumers.
 */
export interface CatalogRepository {
  listPublished: () => UnifiedCatalogService[];
  getById: (serviceId: string) => UnifiedCatalogService | undefined;
  upsert: (service: UnifiedCatalogService) => void;
}
export interface PartnerRepository {
  listCount: () => number;
  archiveResource: (resourceId: string) => { ok: boolean; reason?: string };
}
export interface ResourceRepository {
  list: () => SharedResource[];
  getById: (id: string) => SharedResource | undefined;
  updateCapacity: (id: string, capacity: number, active?: boolean) => boolean;
}
export interface AvailabilityRepository {
  listBlocks: () => ResourceBlock[];
  listMaintenanceBlocks: () => MaintenanceBlockV45[];
}
export interface QuoteRepository {
  getById: (quoteId: string) => AuthoritativeQuoteRecordV45 | undefined;
  list: () => AuthoritativeQuoteRecordV45[];
}
export interface HoldRepository {
  getById: (holdId: string) => AuthoritativeHoldRecordV45 | undefined;
  list: () => AuthoritativeHoldRecordV45[];
}
export interface CartRepository {
  itemCount: () => number;
}
export interface BookingRepository {
  listOrders: () => StructuredMasterOrder[];
  getStatus: (masterOrderId: string) => AuthoritativeBookingStatus | undefined;
}
export interface LedgerRepository {
  listEntries: () => FinancialLedgerEntry[];
}
export interface CommissionRepository {
  listAllocations: () => CommissionAllocationRecord[];
}
export interface CustomerRepository {
  listSavedCatalogIds: () => string[];
  listSupportRequests: () => CustomerSupportRequestV40[];
  getPreferences: () => TravelPreferencesV45;
}
export interface PromotionRepository {
  evaluate: (code: string, subtotalVnd: number) => PromotionEvaluationResult;
}
export interface AuditRepository {
  listLogs: () => AuditLogEntryV40[];
}

export interface V45RefundsReadModel {
  refunds: RefundRecordV40[];
}

export interface OneNTripCoreRepositories {
  catalog: CatalogRepository;
  partner: PartnerRepository;
  resource: ResourceRepository;
  availability: AvailabilityRepository;
  quote: QuoteRepository;
  hold: HoldRepository;
  cart: CartRepository;
  booking: BookingRepository;
  ledger: LedgerRepository;
  commission: CommissionRepository;
  customer: CustomerRepository;
  promotion: PromotionRepository;
  audit: AuditRepository;
}

export interface V45PersistedMigrationMeta {
  schemaVersion: number;
  migratedFromVersion?: number;
  migratedAtIso?: string;
}
