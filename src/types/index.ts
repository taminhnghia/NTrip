export type Locale = 'vi' | 'en' | 'zh' | 'ja';
export type CurrencyCode = 'VND' | 'USD' | 'CNY' | 'JPY';
export type BudgetMode = 'PER_NIGHT' | 'TOTAL_STAY' | 'PER_PERSON';

export type LocalizedText = Record<Locale, string>;

export type PropertyCategory =
  | 'homestay'
  | 'villa'
  | 'hotel'
  | 'resort'
  | 'apartment'
  | 'bungalow'
  | 'farmstay'
  | 'glamping'
  | 'camping'
  | 'hostel';

export type AmenityKey =
  | 'wifi'
  | 'pool'
  | 'private_pool'
  | 'bbq'
  | 'kitchen'
  | 'beachfront'
  | 'pet_friendly'
  | 'accessible'
  | 'parking'
  | 'self_check_in'
  | 'ev_charging'
  | 'breakfast'
  | 'ac'
  | 'mountain_view'
  | 'lake_view'
  | 'city_view'
  | 'sea_view'
  | 'fireplace'
  | 'workspace'
  | 'family_friendly'
  | 'workation_friendly';

export type TravelStyle =
  | 'couples'
  | 'family'
  | 'friends'
  | 'solo'
  | 'workation'
  | 'luxury'
  | 'healing'
  | 'adventure'
  | 'pet_friendly'
  | 'nature'
  | 'beach'
  | 'mountain';

export type UserRole =
  | 'guest'
  | 'traveller'
  | 'creator'
  | 'affiliate'
  | 'partner_applicant'
  | 'support'
  | 'moderator'
  | 'admin'
  | 'super_admin';

export type BookingStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentStatus = 'UNPAID' | 'DEPOSIT_PAID' | 'PAID' | 'PAY_AT_PROPERTY' | 'REFUNDED';

export type PaymentMethod = 'DEMO_FULL' | 'DEMO_DEPOSIT' | 'DEMO_PAY_AT_PROPERTY';

export interface Destination {
  id: string;
  slug: string;
  name: LocalizedText;
  region: 'north' | 'central' | 'highlands' | 'south';
  aliases: string[];
  coverImage: string;
  gallery: string[];
  accentTone: string;
  description: LocalizedText;
  highlights: LocalizedText[];
  attractions: LocalizedText[];
  foodHighlights: LocalizedText[];
  categories: TravelStyle[];
  coordinates: { lat: number; lng: number } | null;
  seoTitle: LocalizedText;
  seoDescription: LocalizedText;
  isFeatured: boolean;
}

export interface OccupancyPolicy {
  maxAdults: number;
  maxChildren: number;
  maxTotalGuests: number;
  freeChildMaxAge: number;
  childMaxAge: number;
  extraBedAvailable: boolean;
  maxExtraBeds: number;
  extraBedFeeVnd: number;
  extraAdultFeeVnd: number;
  extraChildFeeVnd: number;
}

export interface RoomType {
  id: string;
  propertyId: string;
  name: LocalizedText;
  description: LocalizedText;
  maxGuests: number;
  baseGuests: number;
  bedroomCount: number;
  bathroomCount: number;
  bedConfiguration: LocalizedText;
  floorAreaSqm: number;
  basePriceVnd: number;
  weekendPriceVnd: number;
  inventoryCount: number;
  breakfastIncluded: boolean;
  freeCancellation: boolean;
  image: string;
  occupancyPolicy?: OccupancyPolicy;
  minStayNights?: number;
  maxStayNights?: number;
}

export interface InventoryDate {
  date: string; // YYYY-MM-DD (property local timezone)
  physicalCount: number;
  reservedCount: number;
  heldCount: number;
  blockedCount: number;
  maintenanceCount: number;
  closed: boolean;
  minStayNights: number;
  maxStayNights: number;
  availableCount: number;
  rateOverrideVnd?: number;
  seasonalMultiplier?: number;
  promoPercent?: number;
}

export interface RoomInventory {
  propertyId: string;
  roomId: string;
  physicalCount: number;
  dates: Record<string, Omit<InventoryDate, 'availableCount' | 'date'>>;
}

export interface RoomAllocation {
  roomId: string;
  quantity: number;
  roomName?: LocalizedText;
}

export interface BookingAllocation {
  roomId: string;
  roomName: LocalizedText;
  quantity: number;
  nightlyBaseAverageVnd: number;
}

export interface AvailabilityRequest {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges?: number[];
  allocations: RoomAllocation[];
  excludeHoldId?: string;
}

export type AvailabilityReasonCode =
  | 'property_not_found'
  | 'property_inactive'
  | 'invalid_dates'
  | 'room_not_found'
  | 'room_mismatch'
  | 'invalid_quantity'
  | 'closed_date'
  | 'sold_out_date'
  | 'insufficient_inventory'
  | 'min_stay_not_met'
  | 'max_stay_exceeded'
  | 'occupancy_exceeded'
  | 'adults_exceeded'
  | 'children_exceeded'
  | 'child_age_invalid';

export interface AvailabilityResult {
  available: boolean;
  nights: number;
  reasons: Array<{
    code: AvailabilityReasonCode;
    date?: string;
    roomId?: string;
    detail?: string | number;
  }>;
  nightlyBreakdown: Array<{
    date: string;
    roomId: string;
    availableCount: number;
    requestedCount: number;
    closed: boolean;
  }>;
  remainingAtBottleneck: number;
  suggestedAlternativeDates?: Array<{ checkIn: string; checkOut: string }>;
}

export interface InventoryHold {
  id: string;
  idempotencyKey: string;
  checkoutIdentity?: string;
  propertyId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges: number[];
  allocations: RoomAllocation[];
  createdAt: string;
  expiresAt: string;
  status: 'ACTIVE' | 'CONVERTED' | 'EXPIRED' | 'RELEASED';
}

export interface InventoryAdjustment {
  id: string;
  bookingId: string;
  propertyId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  quantity: number;
  kind: 'RESERVE' | 'RELEASE';
  appliedAt: string;
}

export type RoomCombinationLabel =
  | 'lowest_price'
  | 'best_value'
  | 'fewest_rooms'
  | 'most_spacious'
  | 'recommended_family';

export interface RoomCombination {
  id: string;
  allocations: RoomAllocation[];
  totalRooms: number;
  totalGuestsCapacity: number;
  totalAreaSqm: number;
  available: boolean;
  labels: RoomCombinationLabel[];
  quote: PriceQuote;
}

export interface NightlyQuoteItem {
  date: string;
  roomId: string;
  quantity: number;
  baseRateVnd: number;
  weekendApplied: boolean;
  seasonalMultiplier: number;
  specialOverrideApplied: boolean;
  effectiveRateVnd: number;
}

export interface PriceQuote {
  valid: boolean;
  errorCode?: string;
  currency: 'VND';
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: number;
  adults: number;
  children: number;
  nightlyBreakdown: NightlyQuoteItem[];
  nightlyBaseSumVnd: number;
  includedCapacity: number;
  extraAdults: number;
  extraChildren: number;
  extraAdultChargesVnd: number;
  extraChildChargesVnd: number;
  extraBedsCount: number;
  extraBedChargesVnd: number;
  cleaningFeeVnd: number;
  serviceFeeVnd: number;
  promoDiscountVnd: number;
  voucherDiscountVnd: number;
  loyaltyDiscountVnd: number;
  stackingPolicyNote: string;
  subtotalAfterDiscountsVnd: number;
  taxVnd: number;
  totalPayableVnd: number;
  depositAmountVnd: number;
  remainingBalanceVnd: number;
  refundableSecurityDepositVnd: number;
  averageNightlyPriceVnd: number;
  averagePricePerTravellerVnd: number;
  quoteCreatedAt: string;
  quoteExpiresAt: string;
  // Backward-compatible aliases used by existing v1.0 components
  extraGuests: number;
  extraGuestFeeVnd: number;
  totalVnd: number;
  depositVnd: number;
}

/** Alias kept for compatibility with v1.0 consumers */
export type PriceBreakdown = PriceQuote;

export type VoucherReasonCode =
  | 'empty'
  | 'not_found'
  | 'expired'
  | 'exhausted'
  | 'destination_mismatch'
  | 'min_spend'
  | 'outperformed_by_property_promo'
  | 'applied'
  | 'applied_replaced_promo'
  | 'applied_stacked';

export interface VoucherEvaluation {
  code: string;
  eligible: boolean;
  applied: boolean;
  reason: VoucherReasonCode;
  deal?: DealItem;
  eligibleSubtotalVnd: number;
  minSpendVnd: number;
  rawDiscountVnd: number;
  propertyPromoBeforeVnd: number;
  propertyPromoAfterVnd: number;
  appliedVoucherDiscountVnd: number;
  stackingDecision: 'none' | 'stacked_with_property_promo' | 'voucher_replaced_property_promo' | 'property_promo_kept_best_discount';
  finalPayableVnd: number;
}

export type ReviewSourceType = 'demo' | 'partner' | 'sponsored_creator' | 'verified_booking';
export type ReviewTravellerType = 'family' | 'couple' | 'solo' | 'group';

export interface ReviewItem {
  id: string;
  propertyId: string;
  authorName: string;
  authorRole: string;
  rating: number;
  date: string;
  comment: LocalizedText;
  originalLanguage: Locale;
  travellerType: ReviewTravellerType;
  sourceType: ReviewSourceType;
  hasPhoto?: boolean;
  hasVideo?: boolean;
  categories: {
    cleanliness: number;
    location: number;
    service: number;
    comfort: number;
    facilities: number;
    value: number;
    accuracy: number;
  };
  isDemo: true;
}

export interface KnowBeforeYouBook {
  roadAccess: 'easy_car' | 'narrow_alley' | 'steep_hill' | 'boat_access';
  parkingRestriction: 'free_onsite' | 'street_only' | 'motorbike_only' | 'limited_paid';
  stairsCount: 'none' | 'few' | 'many';
  elevatorAvailable: boolean;
  poolType: 'none' | 'private' | 'shared';
  quietHours: string;
  partyRestriction: boolean;
  checkInRequirement: LocalizedText;
  securityDepositVnd: number;
  childFriendly: boolean;
  petAllowed: boolean;
  smokingAllowed: boolean;
  constructionNotice?: LocalizedText;
  accessibilityLimit?: LocalizedText;
}

export interface Property {
  id: string;
  slug: string;
  name: LocalizedText;
  category: PropertyCategory;
  destinationId: string;
  destinationSlug: string;
  addressDescription: LocalizedText;
  images: string[];
  hasVideo: boolean;
  videoPreviewId?: string;
  roomTypes: RoomType[];
  amenities: AmenityKey[];
  travelStyles: TravelStyle[];
  starRating?: number;
  guestCapacity: number;
  bedroomCount: number;
  bathroomCount: number;
  bedConfiguration: LocalizedText;
  floorAreaSqm: number;
  basePriceVnd: number;
  weekendPriceVnd: number;
  seasonalMultiplier: number;
  discountPercent: number;
  allowPromotionStacking?: boolean;
  securityDepositVnd?: number;
  serviceFeeRatePercent?: number;
  cancellationPolicy: 'flexible' | 'moderate' | 'strict';
  freeCancellation: boolean;
  instantBooking: boolean;
  checkInTime: string;
  checkOutTime: string;
  childrenPolicy: LocalizedText;
  petPolicy: LocalizedText;
  extraGuestFeeVnd: number;
  cleaningFeeVnd: number;
  taxRatePercent: number;
  minStayNights: number;
  maxStayNights?: number;
  distanceToCenterKm: number;
  isActive?: boolean;
  scenarioTag?: string;
  host: {
    id: string;
    name: string;
    responseRate: number;
    yearsHosting: number;
    verified: boolean;
  };
  nearbyAttractions: LocalizedText[];
  rating: number;
  reviewCount: number;
  reviews: ReviewItem[];
  verificationStatus: 'demo_verified' | 'sample_pending';
  description?: LocalizedText;
  knowBeforeYouBook?: KnowBeforeYouBook;
  isFeatured: boolean;
  isUnique: boolean;
  isWeekendPick: boolean;
  promotionExpiresAt?: string;
  remainingDemoInventory: number;
  isDemo: true;
  coordinates: { lat: number; lng: number };
}

export type ReelMediaType = 'VIDEO' | 'IMAGE_PREVIEW' | 'PHOTO_CAROUSEL';

export type ReelCategory =
  | 'stay'
  | 'villa'
  | 'luxury'
  | 'food'
  | 'coffee'
  | 'experience'
  | 'adventure'
  | 'hidden_gems'
  | 'budget'
  | 'couple'
  | 'family'
  | 'local_life';

export type ModerationStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'HIDDEN'
  | 'ARCHIVED';

export type SponsorshipStatus = 'none' | 'organic' | 'sponsored' | 'partner_hosted' | 'editorial';

export type CreatorType =
  | 'traveller'
  | 'blogger'
  | 'local_expert'
  | 'property_host'
  | 'travel_agency'
  | 'sponsored_creator'
  | 'ntrip_editorial';

export type ReportReason =
  | 'misleading_price'
  | 'wrong_property'
  | 'copyright'
  | 'spam'
  | 'inappropriate'
  | 'undisclosed_ad'
  | 'low_quality'
  | 'fake_review';

export interface VideoSource {
  url: string;
  type: 'mp4' | 'webm' | 'hls' | 'indexeddb';
  label?: string;
  quality?: 'auto' | '720p' | '1080p';
}

export interface VttCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface SubtitleTrack {
  lang: Locale;
  label: string;
  vttContent?: string;
  cues?: VttCue[];
  isOriginal?: boolean;
  isDemoSample?: boolean;
}

export interface ReelCommentReply {
  id: string;
  author: string;
  authorId?: string;
  text: string;
  createdAt: string;
  isOwn?: boolean;
}

export interface ReelCommentItem {
  id: string;
  author: string;
  authorId?: string;
  text: string;
  createdAt: string;
  isOwn?: boolean;
  replies?: ReelCommentReply[];
}

export interface CreatorProfile {
  id: string;
  slug: string;
  name: string;
  handle: string;
  creatorType: CreatorType;
  avatarImage: string;
  coverImage: string;
  bio: LocalizedText;
  languages: Locale[];
  interests: ReelCategory[];
  featuredDestinationSlugs: string[];
  linkedPropertyIds: string[];
  seedFollowers: number;
  sponsorshipDisclosure?: LocalizedText;
  verificationStatus: 'editorial_demo' | 'partner_demo' | 'unverified';
  isDemoProfile: true;
}

export interface ReelSeedStats {
  views: number;
  likes: number;
  saves: number;
  shares: number;
  comments: number;
}

export interface ReelItem {
  id: string;
  slug: string;
  creatorId: string;
  creatorType: CreatorType;
  propertyId: string;
  destinationId: string;
  destinationSlug: string;
  relatedPropertyIds: string[];
  relatedExperienceIds: string[];
  category: ReelCategory;
  tags: string[];
  title: LocalizedText;
  caption: LocalizedText;
  localizedTitle: LocalizedText;
  localizedCaption: LocalizedText;
  localizedHashtags: Record<Locale, string[]>;
  creator: {
    id: string;
    slug: string;
    name: string;
    handle: string;
    followers: number;
    creatorType: CreatorType;
    avatarImage?: string;
  };
  mediaType: ReelMediaType;
  videoUrl?: string;
  videoSources?: VideoSource[];
  indexedDbMediaId?: string;
  posterImage: string;
  thumbnailImage: string;
  carouselImages?: string[];
  aspectRatio: '9:16' | '4:5' | '16:9';
  durationSec: number;
  durationSeconds: number;
  subtitleTracks: SubtitleTrack[];
  publishedAt: string;
  updatedAt: string;
  moderationStatus: ModerationStatus;
  sponsorshipStatus: SponsorshipStatus;
  affiliateEligibility: boolean;
  sourceAttribution: string;
  mediaLicense: string;
  verificationStatus: 'editorial_demo' | 'partner_demo' | 'community_demo';
  seedStats: ReelSeedStats;
  likes: number;
  views: number;
  comments: ReelCommentItem[];
  isTrending: boolean;
  isImagePreviewOnly: boolean;
  isDemoContent: true;
  isLocalUpload?: boolean;
  rightsConfirmed?: boolean;
}

export interface ReelReport {
  id: string;
  reelId: string;
  reporterId: string;
  reason: ReportReason;
  note: string;
  createdAt: string;
  status: 'OPEN' | 'REVIEWED' | 'DISMISSED' | 'ACTIONED';
}

export interface ModerationEvent {
  id: string;
  reelId: string;
  fromStatus: ModerationStatus;
  toStatus: ModerationStatus;
  actorName: string;
  actorRole: UserRole;
  note: string;
  createdAt: string;
}

export type AttributionStatus =
  | 'TRACKED'
  | 'BOOKED'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'ELIGIBLE'
  | 'SETTLED';

export interface AttributionRecord {
  id: string;
  dedupeKey: string;
  reelId: string;
  reelSlug: string;
  creatorId: string;
  propertyId: string;
  bookingId?: string;
  bookingReference?: string;
  status: AttributionStatus;
  commissionRatePercent: number;
  bookingValueVnd: number;
  estimatedCommissionVnd: number;
  payableCommissionVnd: number;
  clickedAt: string;
  expiresAt: string;
  updatedAt: string;
  windowDays: number;
  history: Array<{ status: AttributionStatus; at: string; note: string }>;
  isDemoSimulation: true;
}

export type ReelAnalyticsEventType =
  | 'impression'
  | 'view'
  | 'complete'
  | 'like'
  | 'save'
  | 'share'
  | 'comment'
  | 'property_click'
  | 'availability_check'
  | 'booking_start'
  | 'booking_confirmed'
  | 'booking_completed'
  | 'video_to_trip';

export interface ReelAnalyticsEvent {
  id: string;
  reelId: string;
  creatorId: string;
  sessionId: string;
  type: ReelAnalyticsEventType;
  watchDurationSec?: number;
  bookingValueVnd?: number;
  createdAt: string;
  isLocalDemoEvent: true;
}

export interface ReelSearchState {
  query: string;
  category: ReelCategory | 'all';
  destination: string;
  maxBudgetVnd: number;
  availableOnly: boolean;
  hashtag: string;
}

export interface ExperienceItem {
  id: string;
  slug: string;
  destinationSlug: string;
  kind: 'experience' | 'food' | 'coffee' | 'transport';
  title: LocalizedText;
  summary: LocalizedText;
  priceVnd: number;
  durationLabel: LocalizedText;
  rating: number;
  reviewCount: number;
  image: string;
  isDemo: true;
}

export interface DealItem {
  id: string;
  code: string;
  title: LocalizedText;
  description: LocalizedText;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minSpendVnd: number;
  maxDiscountVnd: number;
  expiresAt: string;
  remainingDemoCount: number;
  destinationSlug?: string;
  allowStackWithPropertyPromo?: boolean;
}

export type SortOption =
  | 'recommended'
  | 'price_asc'
  | 'price_desc'
  | 'nightly_asc'
  | 'rating_desc'
  | 'reviews_desc'
  | 'discount_desc'
  | 'distance_asc'
  | 'suitability_desc';

export interface SearchState {
  destination: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges: number[];
  rooms: number;
  categories: PropertyCategory[];
  amenities: AmenityKey[];
  travelStyles: TravelStyle[];
  minPriceVnd: number;
  maxPriceVnd: number;
  budgetMode: BudgetMode;
  minRating: number;
  minBedrooms: number;
  minBathrooms: number;
  maxDistanceKm: number;
  hasVideoOnly: boolean;
  freeCancellationOnly: boolean;
  instantBookingOnly: boolean;
  includeUnavailable: boolean;
  flexDays: 0 | 1 | 3 | 7;
  sortBy: SortOption;
  viewMode: 'grid' | 'list' | 'map';
  page: number;
}

export interface BookingTimelineEvent {
  timestamp: string;
  label: string;
  status: BookingStatus;
}

export interface CancellationPreview {
  originalPaidVnd: number;
  cancellationFeeVnd: number;
  estimatedRefundVnd: number;
  policyLabel: string;
  withinFreeWindow: boolean;
  refundMethodLabel: string;
}

export interface DemoBooking {
  id: string;
  reference: string;
  idempotencyKey: string;
  checkoutIdentity?: string;
  holdId?: string;
  propertyId: string;
  propertySlug: string;
  propertyName: LocalizedText;
  propertyImage: string;
  destinationSlug: string;
  roomId: string;
  roomName: LocalizedText;
  allocations: BookingAllocation[];
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges: number[];
  rooms: number;
  travellerName: string;
  travellerEmail: string;
  travellerPhone: string;
  specialRequests: string;
  voucherCode?: string;
  sourceReelId?: string;
  sourceReelSlug?: string;
  sourceCreatorId?: string;
  paymentMethod: PaymentMethod;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  cancellationPolicy: 'flexible' | 'moderate' | 'strict';
  cancellationDeadlineIso: string;
  cancelledAt?: string;
  inventoryReleased?: boolean;
  timeline: BookingTimelineEvent[];
  priceSnapshot: PriceQuote;
  breakdown: PriceQuote; // backward-compatible alias
  createdAt: string;
  isDemoTransaction: true;
}

export interface ItineraryActivity {
  id: string;
  time: string;
  slot: 'morning' | 'afternoon' | 'evening';
  type: 'stay' | 'food' | 'attraction' | 'coffee' | 'transport' | 'note';
  title: string;
  note: string;
  estimatedCostVnd: number;
  propertySlug?: string;
  linkedPropertyId?: string;
}

export interface ItineraryDay {
  dayNumber: number;
  date: string;
  activities: ItineraryActivity[];
}

export interface TripItinerary {
  id: string;
  title: string;
  destinationSlug: string;
  startDate: string;
  endDate: string;
  travellers: number;
  budgetVnd: number;
  days: ItineraryDay[];
  createdAt: string;
  updatedAt: string;
  isSharedDemo: boolean;
}

export interface NaviMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  parsedIntent?: {
    destinationName?: string;
    budgetVnd?: number;
    guests?: number;
    nights?: number;
    category?: string;
    amenities?: string[];
  };
  recommendedPropertyIds?: string[];
  suggestedDayPlan?: Array<{ day: number; summary: string }>;
}

export interface NotificationItem {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  createdAt: string;
  read: boolean;
  link?: string;
}

export interface PartnerApplication {
  id: string;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  propertyType: PropertyCategory;
  destination: string;
  roomCount: number;
  expectedOpeningDate: string;
  existingSoftware: string;
  notes: string;
  submittedAt: string;
  status: 'demo_received';
}

export interface DemoUserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  travelInterests: TravelStyle[];
  rewardsPoints: number;
  joinedYear: number;
  isSignedIn: boolean;
}

export interface CheckoutDraft {
  propertyId: string;
  roomId: string; // primary room id (backward compatible)
  allocations: RoomAllocation[];
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges: number[];
  rooms: number;
  holdId?: string;
  idempotencyKey?: string;
  checkoutIdentity?: string;
  expectedTotalVnd?: number;
  quoteExpiresAt?: string;
  quoteAnchorMs?: number;
  voucherCode?: string;
  sourceReelId?: string;
  sourceReelSlug?: string;
  sourceCreatorId?: string;
}

export type DnaCompanion = 'solo' | 'couple' | 'family' | 'friends' | 'workation';
export type DnaEnvironment = 'beach' | 'mountain' | 'city' | 'nature' | 'lake' | 'heritage';
export type DnaBudgetTier = 'value' | 'mid' | 'upscale' | 'luxury';
export type DnaActivity = 'relax' | 'food' | 'coffee' | 'culture' | 'adventure' | 'photography' | 'wellness';
export type DnaTripDuration = 'weekend' | 'short_3_4' | 'week' | 'flexible';

export interface TravelDNA {
  companion: DnaCompanion;
  environments: DnaEnvironment[];
  budgetTier: DnaBudgetTier;
  customMaxBudgetVnd?: number;
  activities: DnaActivity[];
  accommodationStyles: PropertyCategory[];
  tripDuration: DnaTripDuration;
  completedAt: string;
}

export interface RecommendationFactor {
  key: string;
  label: string;
  weight: number;
}

export interface RecommendationResult {
  property: Property;
  matchScore: number; // 0-100 deterministic
  matchingFactors: RecommendationFactor[];
  unmatchedFactors: string[];
  explanation: string;
  available: boolean;
  quote: PriceQuote | null;
}

export interface CuratedCollection {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  coverImage: string;
  criteriaSummary: LocalizedText;
  propertyIds: string[];
  featuredDestinationSlugs: string[];
  suggestedItinerary: Array<{ day: number; title: LocalizedText; note: LocalizedText }>;
  relatedCollectionSlugs: string[];
}

export interface WishlistCollection {
  id: string;
  name: string;
  isDefault: boolean;
  propertyIds: string[];
  notes: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface HomepageSectionConfig {
  id: string;
  titleKey: string;
  subtitleKey?: string;
  visible: boolean;
  order: number;
  limit: number;
  background: 'default' | 'white' | 'navy' | 'soft';
  ctaTo?: string;
  ctaKey?: string;
  lazy?: boolean;
}

export interface DestinationDayPlan {
  durationDays: 2 | 3 | 5;
  title: LocalizedText;
  days: Array<{
    day: number;
    morning: LocalizedText;
    afternoon: LocalizedText;
    evening: LocalizedText;
  }>;
}

export interface DestinationGuide {
  destinationSlug: string;
  bestSeason: LocalizedText;
  idealDurations: Array<2 | 3 | 5>;
  coffeeSpots: LocalizedText[];
  experiences: LocalizedText[];
  itineraries: DestinationDayPlan[];
  faqs: Array<{ q: LocalizedText; a: LocalizedText }>;
  relatedSlugs: string[];
}

export * from './marketplace';
export * from './stay';
export * from './smartStay';
export * from './v2';
