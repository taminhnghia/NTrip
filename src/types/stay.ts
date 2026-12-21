import type { LocalizedText, PropertyCategory } from './index';

export type StayBookingMode = 'hourly' | 'day_use' | 'overnight' | 'daily' | 'long_stay';

export type RoomUnitStatus =
  | 'Available'
  | 'Held'
  | 'Reserved'
  | 'Occupied'
  | 'Cleaning'
  | 'Maintenance'
  | 'Blocked'
  | 'Out of Service';

export type PropertyTypeSlug =
  | 'hotel'
  | 'mini_hotel'
  | 'boutique_hotel'
  | 'homestay'
  | 'motel'
  | 'hostel'
  | 'serviced_apartment'
  | 'apartment'
  | 'condominium'
  | 'studio_apartment'
  | 'private_room'
  | 'entire_home'
  | 'villa'
  | 'resort'
  | 'bungalow'
  | 'farmstay'
  | 'glamping'
  | 'camping'
  | 'cabin'
  | 'capsule_hotel'
  | 'eco_lodge'
  | 'beach_house'
  | 'mountain_retreat'
  | 'floating_house'
  | 'theme_hotel'
  | 'transit_hotel';

export interface PropertyTypeMaster {
  slug: PropertyTypeSlug;
  mapsToCategory: PropertyCategory;
  name: LocalizedText;
}

export interface RoomUnit {
  id: string;
  propertyId: string;
  roomTypeId: string;
  unitCode: string;
  floor: number;
  status: RoomUnitStatus;
  turnaroundMinutes: number;
  notes?: string;
}

export interface StayRatePlan {
  id: string;
  propertyId: string;
  roomTypeId: string;
  mode: StayBookingMode;
  code: string;
  label: LocalizedText;
  durationHours?: number;
  fixedStartTime?: string; // HH:mm
  fixedEndTime?: string;   // HH:mm (may cross midnight)
  crossesMidnight?: boolean;
  basePriceVnd: number;
  extraHourPriceVnd?: number;
  minNights?: number;
  maxNights?: number;
  weeklyDiscountPct?: number;
  monthlyDiscountPct?: number;
  instantReadyMinutes?: number;
  cancellationPolicy: 'flexible' | 'moderate' | 'strict';
  stepMinutes: 15 | 30 | 60;
}

export type BlockKind = 'booking' | 'hold' | 'cleaning' | 'maintenance' | 'blocked';

export interface AvailabilityBlock {
  id: string;
  propertyId: string;
  roomTypeId: string;
  roomUnitId: string;
  startUtcMs: number;
  endUtcMs: number;
  turnaroundMinutes: number;
  hasExplicitCleaningBlock?: boolean;
  kind: BlockKind;
  refId?: string;
  note?: string;
}

export interface FlexibleStayHold {
  id: string;
  idempotencyKey: string;
  checkoutIdentity: string;
  propertyId: string;
  roomTypeId: string;
  roomUnitIds: string[];
  ratePlanId: string;
  bookingMode: StayBookingMode;
  startUtcIso: string;
  endUtcIso: string;
  startLocalIso: string;
  endLocalIso: string;
  turnaroundMinutes: number;
  adults: number;
  children: number;
  childAges: number[];
  rooms: number;
  expectedTotalVnd: number;
  quoteExpiresAt: string;
  createdAt: string;
  expiresAt: string;
  status: 'ACTIVE' | 'CONVERTED' | 'EXPIRED' | 'RELEASED';
  sourceReelId?: string;
  sourceReelSlug?: string;
  sourceCreatorId?: string;
}

export interface SmartPackageSuggestion {
  suggestedRatePlanId: string;
  suggestedLabel: LocalizedText;
  addedHours: number;
  suggestedEndLocalIso: string;
  suggestedEndUtcIso: string;
  suggestedTotalVnd: number;
  savingsVnd: number;
}

export interface FlexibleStayQuote {
  valid: boolean;
  errorCode?: string;
  bookingMode: StayBookingMode;
  ratePlanId: string;
  ratePlanLabel: LocalizedText;
  startLocalIso: string;
  endLocalIso: string;
  startUtcIso: string;
  endUtcIso: string;
  crossesMidnight: boolean;
  durationHours: number;
  nightsEquivalent: number;
  rooms: number;
  roomBaseVnd: number;
  extraChargesVnd: number;
  cleaningFeeVnd: number;
  serviceFeeVnd: number;
  discountVnd: number;
  taxVnd: number;
  refundableSecurityDepositVnd: number;
  totalPayableVnd: number;
  payableNowVnd: number;
  payableLaterVnd: number;
  currency: 'VND';
  quoteCreatedAt: string;
  quoteExpiresAt: string;
  smartSuggestion?: SmartPackageSuggestion;
}

export type StayAddOnCategory =
  | 'room_service'
  | 'decoration'
  | 'transport'
  | 'dining'
  | 'wellness'
  | 'experience';

export interface StayAddOnItem {
  id: string;
  supplierId: string;
  supplierName: string;
  category: StayAddOnCategory;
  title: LocalizedText;
  description: LocalizedText;
  priceVnd: number;
  unitLabel: LocalizedText;
  serviceTime?: string;
  prepMinutes: number;
  confirmationMode: 'INSTANT' | 'SUPPLIER_CONFIRMATION';
  cancellationPolicy: 'free_24h' | 'free_48h' | 'non_refundable';
  available: boolean;
  image: string;
}

export interface StayBookingAddOnLine {
  id: string;
  addOnId: string;
  supplierId: string;
  supplierName: string;
  title: LocalizedText;
  serviceTime: string;
  unitLabel: LocalizedText;
  quantity: number;
  unitPriceVnd: number;
  totalVnd: number;
  confirmationMode: 'INSTANT' | 'SUPPLIER_CONFIRMATION';
  bookingStatus: 'CONFIRMED' | 'PENDING_CONFIRMATION' | 'CANCELLED' | 'REFUNDED';
  cancellationPolicy: 'free_24h' | 'free_48h' | 'non_refundable';
  refundableAmountVnd: number;
  sourceRef?: string;
}

export type FlexibleStayStatus =
  | 'PENDING_CONFIRMATION'
  | 'AWAITING_PAYMENT'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REFUNDING';

export interface DigitalCheckInState {
  checkedInOnline: boolean;
  checkedInAt?: string;
  checkedOutOnline: boolean;
  checkedOutAt?: string;
  supportRequests: Array<{ id: string; kind: 'housekeeping' | 'issue' | 'support'; note: string; createdAt: string }>;
}

export interface FlexibleStayBooking {
  id: string;
  reference: string;
  idempotencyKey: string;
  checkoutIdentity: string;
  holdId: string;
  propertyId: string;
  propertySlug: string;
  propertyName: LocalizedText;
  propertyImage: string;
  destinationSlug: string;
  roomTypeId: string;
  roomTypeName: LocalizedText;
  roomUnitIds: string[];
  ratePlanId: string;
  bookingMode: StayBookingMode;
  startUtcIso: string;
  endUtcIso: string;
  startLocalIso: string;
  endLocalIso: string;
  turnaroundMinutes: number;
  adults: number;
  children: number;
  childAges: number[];
  rooms: number;
  travellerName: string;
  travellerEmail: string;
  travellerPhone: string;
  specialRequests: string;
  bookingForOther?: boolean;
  paymentMethod: 'DEMO_FULL' | 'DEMO_DEPOSIT' | 'DEMO_PAY_AT_PROPERTY' | 'DEMO_VIETQR' | 'DEMO_VNPAY' | 'DEMO_MOMO';
  paymentStatus: 'PAID' | 'DEPOSIT_PAID' | 'PAY_AT_PROPERTY' | 'UNPAID' | 'REFUNDED';
  status: FlexibleStayStatus;
  priceSnapshot: FlexibleStayQuote;
  addOns: StayBookingAddOnLine[];
  paidAmountVnd: number;
  remainingDueVnd: number;
  refundableDepositVnd: number;
  estimatedExtrasVnd: number;
  sourceReelId?: string;
  sourceReelSlug?: string;
  sourceCreatorId?: string;
  digitalCheckIn: DigitalCheckInState;
  cancellationPolicy: 'flexible' | 'moderate' | 'strict';
  createdAt: string;
  updatedAt: string;
  isDemoTransaction: true;
  // Phase 04C (V1.5) — Single source of truth financial ledger, lifecycle & policy
  ledger?: import('./smartStay').LedgerEntry[];
  lifecycleStatus?: import('./smartStay').BookingLifecycleStatus;
  paymentLifecycleStatus?: import('./smartStay').BookingPaymentStatus;
  refunds?: import('./smartStay').RefundRecord[];
  auditHistory?: import('./smartStay').AuditTransitionEvent[];
  stayPolicySnapshot?: import('./smartStay').StayPolicy;
  monthlyPolicy?: import('./smartStay').MonthlyPolicyType;
  earlyCheckInHours?: number;
  lateCheckoutHours?: number;
}

export interface ExperienceCollectionItem {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  iconKey: string;
  coverImage: string;
  defaultMode: StayBookingMode;
  seoDescription: LocalizedText;
  predicateKey: string;
}

export interface StayFlashDeal {
  id: string;
  propertyId: string;
  roomTypeId: string;
  eligibleMode: StayBookingMode;
  kind: 'flash_hour' | 'tonight' | 'last_minute' | 'happy_hour' | 'early_bird' | 'weekend' | 'long_stay' | 'combo';
  title: LocalizedText;
  startsAtIso: string;
  endsAtIso: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  quota: number;
  remainingQuota: number;
  condition: LocalizedText;
}

export interface StaySearchState {
  mode: StayBookingMode;
  destination: string;
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:mm
  durationHours: number;
  endDate: string;    // YYYY-MM-DD
  endTime: string;    // HH:mm
  longStayUnit: 'weekly' | 'monthly';
  adults: number;
  children: number;
  rooms: number;
  instantReadyOnly: boolean;
  nearMeRadiusKm: number;
  amenities: string[];
  staycationOnly: boolean;
  maxPriceVnd: number;
}

export interface TimelineSlot {
  startUtcMs: number;
  endUtcMs: number;
  label: string; // HH:mm
  status: RoomUnitStatus;
  refId?: string;
}

export interface SmartLockAdapter {
  providerName: string;
  isConnected: boolean;
  requestTemporaryAccess: (bookingId: string, windowStartIso: string, windowEndIso: string) => Promise<{
    ok: boolean;
    maskedLabel: string;
    isDemoSimulation: true;
  }>;
}

export interface PriceAlertRecord {
  id: string;
  propertyId: string;
  propertySlug: string;
  propertyName: LocalizedText;
  targetMode: StayBookingMode;
  maxPriceVnd: number;
  createdAt: string;
  active: boolean;
}

export interface VerifiedStayReview {
  id: string;
  bookingId: string;
  propertyId: string;
  bookingMode: StayBookingMode;
  authorName: string;
  cleanliness: number;
  location: number;
  amenities: number;
  service: number;
  accuracy: number;
  value: number;
  checkInExperience: number;
  privacy: number;
  overall: number;
  comment: string;
  verifiedStay: boolean;
  createdAt: string;
}

export interface AIStayParsedFilter {
  rawQuery: string;
  destinationSlug?: string;
  mode: StayBookingMode;
  date?: string;
  startTime?: string;
  durationHours?: number;
  guests?: number;
  maxBudgetVnd?: number;
  amenities: string[];
  experienceSlug?: string;
  instantReady?: boolean;
  nearMe?: boolean;
  explanation: string;
}
