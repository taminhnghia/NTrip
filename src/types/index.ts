export type Locale = 'vi' | 'en' | 'zh' | 'ja';
export type CurrencyCode = 'VND' | 'USD' | 'CNY' | 'JPY';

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
  | 'sea_view'
  | 'fireplace'
  | 'workspace';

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
}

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
  distanceToCenterKm: number;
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
}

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
  minPriceVnd: number;
  maxPriceVnd: number;
  minRating: number;
  minBedrooms: number;
  maxDistanceKm: number;
  hasVideoOnly: boolean;
  freeCancellationOnly: boolean;
  instantBookingOnly: boolean;
  sortBy: 'recommended' | 'price_asc' | 'price_desc' | 'rating_desc' | 'reviews_desc' | 'discount_desc';
  viewMode: 'grid' | 'list' | 'map';
}

export interface PriceBreakdown {
  nights: number;
  rooms: number;
  nightlyBaseSumVnd: number;
  extraGuests: number;
  extraGuestFeeVnd: number;
  cleaningFeeVnd: number;
  promoDiscountVnd: number;
  voucherDiscountVnd: number;
  subtotalAfterDiscountsVnd: number;
  taxVnd: number;
  totalVnd: number;
  depositVnd: number;
  remainingBalanceVnd: number;
}

export interface DemoBooking {
  id: string;
  reference: string;
  propertyId: string;
  propertySlug: string;
  propertyName: LocalizedText;
  propertyImage: string;
  destinationSlug: string;
  roomId: string;
  roomName: LocalizedText;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
  travellerName: string;
  travellerEmail: string;
  travellerPhone: string;
  specialRequests: string;
  voucherCode?: string;
  paymentMethod: PaymentMethod;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  breakdown: PriceBreakdown;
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
