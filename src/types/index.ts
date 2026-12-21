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

export interface ReviewItem {
  id: string;
  propertyId: string;
  authorName: string;
  authorRole: string;
  rating: number;
  date: string;
  comment: LocalizedText;
  categories: {
    cleanliness: number;
    location: number;
    value: number;
    service: number;
  };
  isDemo: true;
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
  isFeatured: boolean;
  isUnique: boolean;
  isWeekendPick: boolean;
  promotionExpiresAt?: string;
  remainingDemoInventory: number;
  isDemo: true;
  coordinates: { lat: number; lng: number };
}

export interface ReelItem {
  id: string;
  propertyId: string;
  destinationSlug: string;
  category: 'stay' | 'food' | 'experience';
  title: LocalizedText;
  caption: LocalizedText;
  creator: {
    id: string;
    name: string;
    handle: string;
    followers: number;
  };
  posterImage: string;
  durationSec: number;
  likes: number;
  views: number;
  comments: Array<{ id: string; author: string; text: string; createdAt: string }>;
  isTrending: boolean;
  isImagePreviewOnly: boolean;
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
  voucherCode?: string;
}
