import type { LocalizedText, Locale } from './index';

export type MarketplaceServiceType =
  | 'ACCOMMODATION'
  | 'TOUR'
  | 'ATTRACTION_TICKET'
  | 'MOTORBIKE_RENTAL'
  | 'CAR_RENTAL'
  | 'TRANSFER'
  | 'RESTAURANT'
  | 'COFFEE_VOUCHER'
  | 'WELLNESS'
  | 'LOCAL_EXPERIENCE'
  | 'LOCAL_PRODUCT'
  | 'PACKAGE';

export type SearchServiceTab =
  | 'accommodation'
  | 'tour'
  | 'ticket'
  | 'rental'
  | 'transfer'
  | 'dining'
  | 'package';

export type ConfirmationMode = 'INSTANT' | 'SUPPLIER_CONFIRMATION';

export type ChildReservationStatus =
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'COMPLETED';

export type ChildPaymentStatus =
  | 'UNPAID'
  | 'DEPOSIT_PAID'
  | 'PAID'
  | 'PAY_AT_VENUE'
  | 'REFUND_PENDING'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type ChildFulfillmentStatus =
  | 'NOT_ISSUED'
  | 'VOUCHER_ISSUED'
  | 'PENDING_DISPATCH'
  | 'ACTIVE'
  | 'USED'
  | 'CANCELLED';

export type CancellationPolicyType = 'free_24h' | 'free_48h' | 'partial_50' | 'non_refundable';

export interface ServiceReviewSummary {
  rating: number;
  count: number;
  highlights: LocalizedText[];
}

export interface PartnerSupplier {
  id: string;
  slug: string;
  name: string;
  tagline: LocalizedText;
  description: LocalizedText;
  destinationSlugs: string[];
  serviceTypes: MarketplaceServiceType[];
  avatar: string;
  coverImage: string;
  rating: number;
  reviewCount: number;
  responseTimeLabel: LocalizedText;
  languages: Locale[];
  licenseNote: LocalizedText;
  policies: LocalizedText;
  isDemoPartner: true;
  verifiedPartnership: false;
}

export type TourCategory =
  | 'city_tour'
  | 'island_tour'
  | 'boat_trip'
  | 'snorkeling'
  | 'diving'
  | 'trekking'
  | 'mountain_tour'
  | 'food_tour'
  | 'coffee_tour'
  | 'night_tour'
  | 'cultural_tour'
  | 'sunset_tour'
  | 'sunrise_tour'
  | 'private_tour'
  | 'group_tour'
  | 'eco_tour'
  | 'workshop';

export interface TourDepartureSlot {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  capacity: number;
  booked: number;
  closed?: boolean;
}

export interface TourItem {
  id: string;
  slug: string;
  serviceType: 'TOUR' | 'LOCAL_EXPERIENCE';
  category: TourCategory;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  destinationSlug: string;
  supplierId: string;
  images: string[];
  hasVideoPreview: boolean;
  durationHours: number;
  adultPriceVnd: number;
  childPriceVnd: number;
  infantPriceVnd: number;
  rating: number;
  reviewCount: number;
  guideLanguages: Locale[];
  pickupIncluded: boolean;
  pickupInfo: LocalizedText;
  meetingPoint: LocalizedText;
  returnInfo: LocalizedText;
  restrictions: LocalizedText;
  inclusions: LocalizedText[];
  exclusions: LocalizedText[];
  whatToBring: LocalizedText[];
  schedule: Array<{ time: string; activity: LocalizedText }>;
  cancellationPolicy: CancellationPolicyType;
  confirmationMode: ConfirmationMode;
  minParticipants: number;
  maxGroupSize: number;
  depositPercent: number;
  rainyDayFriendly: boolean;
  familyFriendly: boolean;
  coupleFriendly: boolean;
  tier: 'budget' | 'standard' | 'premium';
  baseSlotCapacity: number;
  baseSlotTimes: string[];
  isDemo: true;
}

export type TicketCategory =
  | 'theme_park'
  | 'cable_car'
  | 'museum'
  | 'landmark'
  | 'water_park'
  | 'show'
  | 'boat_cruise'
  | 'zoo_aquarium'
  | 'national_park'
  | 'observation_deck'
  | 'cultural_village'
  | 'combo_pass';

export type TicketValidityType = 'TIMED_ENTRY' | 'DATE_SPECIFIC' | 'OPEN_DATE';

export interface TicketOption {
  id: string;
  label: LocalizedText;
  audience: 'adult' | 'child' | 'family' | 'combo';
  priceVnd: number;
  maxPerOrder: number;
  description: LocalizedText;
}

export interface TicketItem {
  id: string;
  slug: string;
  category: TicketCategory;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  destinationSlug: string;
  supplierId: string;
  images: string[];
  validityType: TicketValidityType;
  validDaysAfterPurchase: number;
  timeSlots: string[];
  options: TicketOption[];
  dailyQuota: number;
  usedTodaySeed: number;
  openingHours: string;
  address: LocalizedText;
  entryInstructions: LocalizedText;
  cancellationPolicy: CancellationPolicyType;
  confirmationMode: ConfirmationMode;
  rating: number;
  reviewCount: number;
  rainyDayFriendly: boolean;
  familyFriendly: boolean;
  coupleFriendly: boolean;
  tier: 'budget' | 'standard' | 'premium';
  isDemo: true;
}

export type VehicleCategory =
  | 'scooter_110'
  | 'scooter_125'
  | 'scooter_150'
  | 'electric_bike'
  | 'manual_bike'
  | 'adventure_bike'
  | 'sedan'
  | 'hatchback'
  | 'suv'
  | 'mpv_7'
  | 'van_16'
  | 'luxury_car';

export type VehicleRentalModel =
  | 'self_drive_motorbike'
  | 'self_drive_car'
  | 'car_with_driver'
  | 'hourly'
  | 'daily'
  | 'weekly';

export interface VehicleMaintenanceBlock {
  startIso: string; // YYYY-MM-DDTHH:mm
  endIso: string;
  reason: string;
}

export interface VehicleItem {
  id: string;
  slug: string;
  kind: 'motorbike' | 'car';
  category: VehicleCategory;
  rentalModels: VehicleRentalModel[];
  name: string;
  brand: string;
  year: number;
  transmission: 'automatic' | 'manual';
  fuel: 'petrol' | 'electric' | 'diesel' | 'hybrid';
  seats: number;
  destinationSlug: string;
  supplierId: string;
  images: string[];
  description: LocalizedText;
  hourlyRateVnd: number;
  dailyRateVnd: number;
  weeklyDiscountPercent: number;
  securityDepositVnd: number;
  mileageLimitKmPerDay: number; // 0 = unlimited
  overMileageFeePerKmVnd: number;
  hotelDeliveryAvailable: boolean;
  hotelDeliveryFeeVnd: number;
  airportPickupAvailable: boolean;
  airportPickupFeeVnd: number;
  differentReturnAllowed: boolean;
  differentReturnFeeVnd: number;
  insuranceIncluded: boolean;
  insuranceUpgradePerDayVnd: number;
  licenseRequired: LocalizedText;
  turnaroundBufferMinutes: number;
  fleetCount: number;
  maintenanceBlocks: VehicleMaintenanceBlock[];
  cancellationPolicy: CancellationPolicyType;
  confirmationMode: ConfirmationMode;
  rating: number;
  reviewCount: number;
  pickupLocations: LocalizedText[];
  isDemo: true;
}

export type TransferCategory =
  | 'airport_pickup'
  | 'airport_dropoff'
  | 'airport_roundtrip'
  | 'private_car'
  | 'intercity'
  | 'hourly_driver'
  | 'hotel_shuttle'
  | 'group_van'
  | 'vip_transfer';

export interface TransferItem {
  id: string;
  slug: string;
  category: TransferCategory;
  title: LocalizedText;
  destinationSlug: string;
  supplierId: string;
  images: string[];
  defaultOrigin: LocalizedText;
  defaultDestination: LocalizedText;
  vehicleClass: LocalizedText;
  maxPassengers: number;
  maxLuggage: number;
  durationMinutes: number;
  baseFareVnd: number;
  nightSurchargeVnd: number; // 22:00 - 06:00
  waitingFreeMinutes: number;
  extraWaitingFeePer30mVnd: number;
  flightTrackingIncluded: boolean;
  meetAndGreetIncluded: boolean;
  cancellationPolicy: CancellationPolicyType;
  confirmationMode: ConfirmationMode;
  rating: number;
  reviewCount: number;
  isDemo: true;
}

export type LocalVenueKind = 'restaurant' | 'coffee' | 'wellness';

export interface VenueOption {
  id: string;
  label: LocalizedText;
  type: 'table_reservation' | 'voucher' | 'session';
  priceVnd: number; // 0 for free table reservation hold
  description: LocalizedText;
  durationMinutes?: number;
}

export interface LocalVenueItem {
  id: string;
  slug: string;
  kind: LocalVenueKind;
  subCategory: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  destinationSlug: string;
  supplierId: string;
  images: string[];
  address: LocalizedText;
  openingHours: string;
  priceRangeLabel: string;
  averageSpendVnd: number;
  options: VenueOption[];
  tags: string[];
  rating: number;
  reviewCount: number;
  rainyDayFriendly: boolean;
  familyFriendly: boolean;
  coupleFriendly: boolean;
  confirmationMode: ConfirmationMode;
  cancellationPolicy: CancellationPolicyType;
  isDemo: true;
}

export interface LocalProductItem {
  id: string;
  slug: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  destinationSlug: string;
  supplierId: string;
  images: string[];
  categoryLabel: LocalizedText;
  unitLabel: LocalizedText;
  priceVnd: number;
  stockCount: number;
  pickupInfo: LocalizedText;
  deliveryAvailable: boolean;
  deliveryFeeVnd: number;
  originNote: LocalizedText;
  rating: number;
  reviewCount: number;
  isDemo: true;
}

export interface PackageIncludedItem {
  serviceType: MarketplaceServiceType;
  title: LocalizedText;
  refId: string;
  standaloneValueVnd: number;
}

export interface TravelPackageItem {
  id: string;
  slug: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  destinationSlug: string;
  supplierId: string;
  images: string[];
  durationDays: number;
  durationNights: number;
  minTravellers: number;
  maxTravellers: number;
  includedItems: PackageIncludedItem[];
  standaloneTotalVnd: number;
  packagePricePerPersonVnd: number;
  savingsPercent: number;
  highlights: LocalizedText[];
  cancellationPolicy: CancellationPolicyType;
  confirmationMode: ConfirmationMode;
  rating: number;
  reviewCount: number;
  familyFriendly: boolean;
  coupleFriendly: boolean;
  tier: 'budget' | 'standard' | 'premium';
  isDemo: true;
}

export interface SmartCartItem {
  id: string;
  serviceType: MarketplaceServiceType;
  serviceId: string;
  serviceSlug: string;
  title: string;
  subtitle: string;
  image: string;
  destinationSlug: string;
  supplierId: string;
  supplierName: string;
  date: string; // Primary start date YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  startIso?: string; // For timestamp-based vehicle / transfer checks
  endIso?: string;
  quantity: number;
  travellers: number;
  unitPriceVnd: number;
  baseSubtotalVnd: number;
  serviceFeeVnd: number;
  depositRequiredVnd: number; // Refundable security deposit (separated!)
  payableNowVnd: number;
  payableLaterVnd: number;
  totalPriceVnd: number;
  confirmationMode: ConfirmationMode;
  cancellationPolicy: CancellationPolicyType;
  linkedBookingId?: string;
  metadata: Record<string, string | number | boolean | undefined>;
  addedAt: string;
}

export interface ElectronicDemoVoucher {
  id: string;
  voucherCode: string;
  orderId: string;
  reservationId: string;
  serviceType: MarketplaceServiceType;
  title: string;
  destinationSlug: string;
  supplierName: string;
  validityType: TicketValidityType;
  validDate?: string;
  timeSlot?: string;
  validUntil: string;
  quantitiesSummary: string;
  entryInstructions: string;
  usageStatus: 'ACTIVE' | 'USED' | 'CANCELLED' | 'EXPIRED';
  qrPayload: string;
  issuedAt: string;
  isDemoInvalidForRealEntry: true;
}

export interface ChildReservation {
  id: string;
  reference: string;
  orderId: string;
  kind:
    | 'AccommodationReservation'
    | 'TourReservation'
    | 'VehicleReservation'
    | 'AttractionTicket'
    | 'TransferReservation'
    | 'ExperienceReservation';
  serviceType: MarketplaceServiceType;
  serviceId: string;
  serviceSlug: string;
  title: string;
  subtitle: string;
  image: string;
  destinationSlug: string;
  supplierId: string;
  supplierName: string;
  date: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  startIso?: string;
  endIso?: string;
  quantity: number;
  travellers: number;
  subtotalVnd: number;
  feeVnd: number;
  refundableDepositVnd: number;
  totalVnd: number;
  payableNowVnd: number;
  payableLaterVnd: number;
  bookingStatus: ChildReservationStatus;
  paymentStatus: ChildPaymentStatus;
  fulfillmentStatus: ChildFulfillmentStatus;
  refundStatus?: 'NONE' | 'REQUESTED' | 'APPROVED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REJECTED';
  supplierConfirmationStatus?: 'NOT_REQUIRED' | 'PENDING' | 'CONFIRMED' | 'REJECTED';
  branchId?: string;
  deliveryFeeVnd?: number;
  taxVnd?: number;
  discountAllocatedVnd?: number;
  netPaidVnd?: number;
  cancellationPolicy: CancellationPolicyType;
  confirmationMode: ConfirmationMode;
  refundableAmountVnd: number;
  cancellationNote?: string;
  voucherId?: string;
  linkedAccommodationBookingId?: string;
  metadata: Record<string, string | number | boolean | undefined>;
  createdAt: string;
  updatedAt: string;
  isDemoTransaction: true;
}

export interface TravelOrder {
  id: string;
  orderReference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  specialRequests: string;
  paymentMethod: 'DEMO_FULL' | 'DEMO_DEPOSIT' | 'DEMO_PAY_AT_VENUE';
  voucherCode?: string;
  discountVnd: number;
  subtotalVnd: number;
  serviceFeesVnd: number;
  refundableDepositsVnd: number;
  totalPayableVnd: number;
  payableNowVnd: number;
  payableLaterVnd: number;
  childReservationIds: string[];
  overallStatus: 'CONFIRMED' | 'PARTIALLY_PENDING' | 'PARTIALLY_CANCELLED' | 'CANCELLED' | 'COMPLETED';
  refundsPendingVnd?: number;
  refundsCompletedVnd?: number;
  netPaidVnd?: number;
  createdAt: string;
  isDemoOrder: true;
}

export interface TourReservationRecord {
  id: string;
  reference: string;
  tourId: string;
  date: string;
  time: string;
  adults: number;
  children: number;
  infants: number;
  status: ChildReservationStatus;
  childReservationId: string;
}

export interface VehicleReservationRecord {
  id: string;
  reference: string;
  vehicleId: string;
  startIso: string; // YYYY-MM-DDTHH:mm
  endIso: string; // YYYY-MM-DDTHH:mm
  turnaroundBufferMinutes: number;
  status: ChildReservationStatus;
  childReservationId: string;
}

export interface ServiceSearchState {
  activeTab: SearchServiceTab;
  destination: string;
  date: string;
  endDate: string;
  startTime: string;
  endTime: string;
  adults: number;
  children: number;
  vehicleType: 'all' | 'motorbike' | 'car';
  pickupLocation: string;
  dropoffLocation: string;
  flightNumber: string;
  luggageCount: number;
  diningTime: string;
}

export interface TimeConflictWarning {
  itemAId: string;
  itemATitle: string;
  itemBId: string;
  itemBTitle: string;
  date: string;
  overlapMinutes: number;
  message: string;
}
