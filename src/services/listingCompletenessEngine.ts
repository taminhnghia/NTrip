/**
 * NTrip V6.5.0 — Listing Completeness & Transaction Eligibility Engine (SMP62)
 * Separates three orthogonal dimensions:
 *   1. `providerVerificationStatus` (synthetic_demo | unverified | pending_review | verified_partner)
 *   2. `publicationStatus` (published | draft | hidden)
 *   3. `listingState` (DISCOVERY_ONLY | PROFILE_INCOMPLETE | TRANSACTION_READY | TEMPORARILY_UNAVAILABLE | SUSPENDED)
 *
 * Security invariants:
 *   - Synthetic demo providers are NEVER reported as verified real businesses.
 *   - `isSimulatedCheckoutPermitted` is true ONLY for published `TRANSACTION_READY` demo listings.
 *   - `isLiveCheckoutPermitted` is strictly `false` unless real commercial mode + verified partner.
 */

import type { BusinessIndustryKey } from '@/config/businessRuleRegistry';
import { validateLatLng } from '@/services/geocodingAdapter';

export type ListingEligibilityState =
  | 'DISCOVERY_ONLY'
  | 'PROFILE_INCOMPLETE'
  | 'TRANSACTION_READY'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'SUSPENDED';

export type ProviderVerificationStatus =
  | 'synthetic_demo'
  | 'unverified'
  | 'pending_review'
  | 'verified_partner';

export type PublicationStatus = 'published' | 'draft' | 'hidden';

export type CoordinatePrecision = 'listing_coordinates' | 'destination_center';

export type AvailabilityOperationalState = 'available' | 'temporarily_unavailable' | 'suspended';

export interface CompletenessCheckInput {
  id: string;
  slug: string;
  industry: BusinessIndustryKey;
  supplierId: string;
  branchId?: string;
  destinationSlug: string;
  commerceMode?: string;
  titleVi: string;
  titleEn: string;
  lat: number;
  lng: number;
  addressVi?: string;
  openingHours?: string;
  image?: string;
  galleryImages?: readonly string[];
  priceVnd: number;
  capacity: number;
  stockCount?: number;
  variantCount?: number;
  hasResourceConfig?: boolean;
  hasBookingPolicy?: boolean;
  fulfillmentModes?: readonly string[];
  hasLegalDisclosure?: boolean;
  hasContactChannel?: boolean;
  availabilityStatus?: AvailabilityOperationalState;
  publicationStatus?: PublicationStatus;
  providerVerificationStatus?: ProviderVerificationStatus;
  isDiscoveryOnlyFlag?: boolean;
  isDemo: boolean;
}

export interface CompletenessChecks {
  providerIdentity: boolean;
  branchIdentity: boolean;
  serviceOrProductIdentity: boolean;
  variants: boolean;
  coordinates: boolean;
  address: boolean;
  openingHours: boolean;
  media: boolean;
  pricing: boolean;
  availability: boolean;
  capacity: boolean;
  resourceConfig: boolean;
  bookingPolicy: boolean;
  fulfillmentConfig: boolean;
  legalDisclosure: boolean;
  contactChannel: boolean;
}

export interface ListingCompletenessResult {
  listingState: ListingEligibilityState;
  providerVerificationStatus: ProviderVerificationStatus;
  publicationStatus: PublicationStatus;
  operationalAvailability: AvailabilityOperationalState;
  completenessScore: number; // 0–100 integer
  checks: CompletenessChecks;
  missingFields: Array<keyof CompletenessChecks>;
  isSimulatedCheckoutPermitted: boolean;
  isLiveCheckoutPermitted: boolean;
  blockedReason?:
    | 'discovery_only'
    | 'profile_incomplete'
    | 'temporarily_unavailable'
    | 'suspended'
    | 'unpublished'
    | 'out_of_stock'
    | 'demo_mode_only';
}

const CHECK_WEIGHTS: Record<keyof CompletenessChecks, number> = {
  providerIdentity: 7,
  branchIdentity: 6,
  serviceOrProductIdentity: 7,
  variants: 6,
  coordinates: 6,
  address: 7,
  openingHours: 6,
  media: 7,
  pricing: 8,
  availability: 7,
  capacity: 6,
  resourceConfig: 6,
  bookingPolicy: 7,
  fulfillmentConfig: 6,
  legalDisclosure: 4,
  contactChannel: 4,
};

export function evaluateListingCompleteness(input: CompletenessCheckInput): ListingCompletenessResult {
  const providerVerificationStatus: ProviderVerificationStatus =
    input.providerVerificationStatus ?? (input.isDemo ? 'synthetic_demo' : 'unverified');
  const publicationStatus: PublicationStatus = input.publicationStatus ?? 'published';
  const operationalState: AvailabilityOperationalState = input.availabilityStatus ?? 'available';

  const coordsValid = validateLatLng(input.lat, input.lng).valid;
  const inStock =
    input.industry === 'local_retail'
      ? typeof input.stockCount === 'number' && input.stockCount > 0
      : true;

  const zeroPriceAllowed =
    input.commerceMode === 'free_reservation' ||
    input.commerceMode === 'discovery_only' ||
    input.commerceMode === 'quotation_request';
  const validPrice =
    Number.isFinite(input.priceVnd) &&
    Number.isInteger(input.priceVnd) &&
    (zeroPriceAllowed ? input.priceVnd >= 0 : input.priceVnd > 0);
  const validBranch =
    input.branchId !== undefined
      ? input.branchId.trim().length > 0 && input.branchId.includes(input.supplierId)
      : Boolean(input.supplierId && input.destinationSlug);

  const checks: CompletenessChecks = {
    providerIdentity: Boolean(input.supplierId && input.supplierId.trim().length > 0),
    branchIdentity: validBranch,
    serviceOrProductIdentity: Boolean(
      input.id && input.slug && input.titleVi.trim().length > 0 && input.titleEn.trim().length > 0
    ),
    variants: typeof input.variantCount === 'number' ? input.variantCount >= 1 : false,
    coordinates: coordsValid,
    address: Boolean(input.addressVi && input.addressVi.trim().length >= 5),
    openingHours: Boolean(input.openingHours && input.openingHours.includes('-')),
    media: Boolean(input.image && (input.galleryImages?.length ?? 1) >= 2),
    pricing: validPrice,
    availability: operationalState === 'available' && inStock,
    capacity: Number.isInteger(input.capacity) && input.capacity >= 1,
    resourceConfig: Boolean(input.hasResourceConfig),
    bookingPolicy: Boolean(input.hasBookingPolicy),
    fulfillmentConfig: Boolean(input.fulfillmentModes && input.fulfillmentModes.length > 0),
    legalDisclosure: Boolean(input.hasLegalDisclosure),
    contactChannel: Boolean(input.hasContactChannel),
  };

  let score = 0;
  const missingFields: Array<keyof CompletenessChecks> = [];
  for (const key of Object.keys(checks) as Array<keyof CompletenessChecks>) {
    if (checks[key]) {
      score += CHECK_WEIGHTS[key];
    } else {
      missingFields.push(key);
    }
  }

  let listingState: ListingEligibilityState;
  let blockedReason: ListingCompletenessResult['blockedReason'];

  if (operationalState === 'suspended') {
    listingState = 'SUSPENDED';
    blockedReason = 'suspended';
  } else if (operationalState === 'temporarily_unavailable' || !inStock) {
    listingState = 'TEMPORARILY_UNAVAILABLE';
    blockedReason = inStock ? 'temporarily_unavailable' : 'out_of_stock';
  } else if (input.isDiscoveryOnlyFlag) {
    listingState = 'DISCOVERY_ONLY';
    blockedReason = 'discovery_only';
  } else if (missingFields.length > 0) {
    listingState = 'PROFILE_INCOMPLETE';
    blockedReason = 'profile_incomplete';
  } else {
    listingState = 'TRANSACTION_READY';
  }

  const isPublished = publicationStatus === 'published';
  const isSimulatedCheckoutPermitted = listingState === 'TRANSACTION_READY' && isPublished;
  if (!isPublished && !blockedReason) {
    blockedReason = 'unpublished';
  }

  // Live real-money checkout is NEVER permitted from synthetic demo data.
  const isLiveCheckoutPermitted =
    !input.isDemo &&
    providerVerificationStatus === 'verified_partner' &&
    listingState === 'TRANSACTION_READY' &&
    isPublished;

  return {
    listingState,
    providerVerificationStatus,
    publicationStatus,
    operationalAvailability: operationalState,
    completenessScore: Math.max(0, Math.min(100, score)),
    checks,
    missingFields,
    isSimulatedCheckoutPermitted,
    isLiveCheckoutPermitted,
    blockedReason: blockedReason ?? (input.isDemo ? 'demo_mode_only' : undefined),
  };
}

export interface IndustryCompletenessRow {
  industry: BusinessIndustryKey;
  total: number;
  transactionReady: number;
  discoveryOnly: number;
  profileIncomplete: number;
  temporarilyUnavailable: number;
  suspended: number;
  avgCompletenessScore: number;
}

export interface CatalogCompletenessSummary {
  totalListings: number;
  byState: Record<ListingEligibilityState, number>;
  byVerification: Record<ProviderVerificationStatus, number>;
  byPublication: Record<PublicationStatus, number>;
  avgCompletenessScore: number;
  byIndustry: IndustryCompletenessRow[];
  liveCheckoutCount: number; // Strictly 0 in PUBLIC_DEMO synthetic catalog
  isDemo: true;
}

export function summarizeCatalogCompleteness(
  items: ReadonlyArray<{ industry: BusinessIndustryKey; completeness: ListingCompletenessResult }>
): CatalogCompletenessSummary {
  const byState: Record<ListingEligibilityState, number> = {
    DISCOVERY_ONLY: 0,
    PROFILE_INCOMPLETE: 0,
    TRANSACTION_READY: 0,
    TEMPORARILY_UNAVAILABLE: 0,
    SUSPENDED: 0,
  };
  const byVerification: Record<ProviderVerificationStatus, number> = {
    synthetic_demo: 0,
    unverified: 0,
    pending_review: 0,
    verified_partner: 0,
  };
  const byPublication: Record<PublicationStatus, number> = {
    published: 0,
    draft: 0,
    hidden: 0,
  };

  const industryMap = new Map<
    BusinessIndustryKey,
    { row: IndustryCompletenessRow; scoreSum: number }
  >();
  let totalScoreSum = 0;
  let liveCheckoutCount = 0;

  for (const it of items) {
    const c = it.completeness;
    byState[c.listingState] += 1;
    byVerification[c.providerVerificationStatus] += 1;
    byPublication[c.publicationStatus] += 1;
    totalScoreSum += c.completenessScore;
    if (c.isLiveCheckoutPermitted) liveCheckoutCount += 1;

    let entry = industryMap.get(it.industry);
    if (!entry) {
      entry = {
        row: {
          industry: it.industry,
          total: 0,
          transactionReady: 0,
          discoveryOnly: 0,
          profileIncomplete: 0,
          temporarilyUnavailable: 0,
          suspended: 0,
          avgCompletenessScore: 0,
        },
        scoreSum: 0,
      };
      industryMap.set(it.industry, entry);
    }
    entry.row.total += 1;
    entry.scoreSum += c.completenessScore;
    if (c.listingState === 'TRANSACTION_READY') entry.row.transactionReady += 1;
    else if (c.listingState === 'DISCOVERY_ONLY') entry.row.discoveryOnly += 1;
    else if (c.listingState === 'PROFILE_INCOMPLETE') entry.row.profileIncomplete += 1;
    else if (c.listingState === 'TEMPORARILY_UNAVAILABLE') entry.row.temporarilyUnavailable += 1;
    else if (c.listingState === 'SUSPENDED') entry.row.suspended += 1;
  }

  const byIndustry: IndustryCompletenessRow[] = Array.from(industryMap.values()).map((entry) => ({
    ...entry.row,
    avgCompletenessScore: entry.row.total > 0 ? Math.round(entry.scoreSum / entry.row.total) : 0,
  }));

  return {
    totalListings: items.length,
    byState,
    byVerification,
    byPublication,
    avgCompletenessScore: items.length > 0 ? Math.round(totalScoreSum / items.length) : 0,
    byIndustry,
    liveCheckoutCount,
    isDemo: true,
  };
}
