/**
 * NTrip V2.0 Domain Types (Phase 04C.1, 04D, 04E, 04F, 04G, 05, 06)
 * Unified, non-competing types extending existing NTrip models.
 */

import type { Locale, LocalizedText } from './index';
import type { RefundStatus } from './smartStay';

// ========================
// 04C.1 SHARED RESOURCE AVAILABILITY
// ========================
export type ResourceKind =
  | 'room'
  | 'vehicle'
  | 'table'
  | 'spa_bed'
  | 'staff'
  | 'workshop_seat'
  | 'tour_seat'
  | 'ticket_quota'
  | 'transfer_seat'
  | 'equipment';

export interface ResourceBlock {
  id: string;
  resourceId: string;
  resourceKind: ResourceKind;
  startMs: number;
  endMs: number;
  bufferMinutes: number;
  capacityUsed: number;
  refId: string;
  status: 'HOLD' | 'CONFIRMED' | 'MAINTENANCE' | 'CANCELLED' | 'EXPIRED';
  expiresAtMs?: number;
}

export interface SharedResource {
  id: string;
  kind: ResourceKind;
  branchId?: string;
  supplierId: string;
  capacity: number;
  active: boolean;
}

// ========================
// 04D NTRIP MOBILITY
// ========================
export type MobilityRentalMode =
  | 'hourly'
  | 'half_day'
  | 'full_day'
  | 'rolling_24h'
  | 'calendar_day'
  | 'overnight'
  | 'weekly'
  | 'monthly'
  | 'per_km'
  | 'fixed_route'
  | 'per_trip'
  | 'custom_quote';

export type VehicleHandoverStatus =
  | 'REQUESTED'
  | 'AWAITING_CONFIRMATION'
  | 'CONFIRMED'
  | 'READY_FOR_PICKUP'
  | 'DELIVERED'
  | 'IN_USE'
  | 'RETURN_PENDING'
  | 'RETURNED'
  | 'INSPECTION'
  | 'COMPLETED'
  | 'CANCELLED';

export interface VehicleUnit {
  unitId: string;
  listingId: string;
  internalFleetCode: string;
  availabilityStatus: 'AVAILABLE' | 'RESERVED' | 'IN_USE' | 'MAINTENANCE' | 'OUT_OF_SERVICE';
  currentBranchId: string;
  maintenanceStatus: 'OK' | 'SCHEDULED' | 'IN_SERVICE';
  cleaningBufferMinutes: number;
  deliveryBufferMinutes: number;
  mileageKm: number;
  energyLevelPercent: number; // fuel or battery %
  handoverStatus: VehicleHandoverStatus;
}

export interface VehicleInspectionRecord {
  id: string;
  stage: 'HANDOVER' | 'RETURN';
  recordedAtIso: string;
  mileageKm: number;
  energyLevelPercent: number;
  existingDamages: string[];
  photoLabels: string[]; // synthetic demo labels only
  customerConfirmed: boolean;
  notes: string;
  isDemoSynthetic: true;
}

export interface VehicleHandoverRecord {
  id: string;
  reservationId: string;
  vehicleId: string;
  unitId: string;
  vehicleName: string;
  status: VehicleHandoverStatus;
  pickupMethod: 'supplier' | 'hotel_delivery' | 'airport_pickup' | 'custom_delivery';
  returnMethod: 'same_branch' | 'different_branch';
  pickupLocation: string;
  returnLocation: string;
  startIso: string;
  endIso: string;
  depositHeldVnd: number;
  depositSettledVnd: number;
  depositDeductionVnd: number;
  inspections: VehicleInspectionRecord[];
  updatedAt: string;
  isDemoRecord: true;
}

export interface TransferReservationRecord {
  id: string;
  reference: string;
  transferId: string;
  transferTitle: string;
  tripType: 'one_way' | 'round_trip' | 'multi_stop' | 'flexible';
  pickupLocation: string;
  destination: string;
  extraStops: string[];
  pickupDatetimeIso: string;
  returnDatetimeIso?: string;
  flightNumber?: string;
  passengers: number;
  luggage: number;
  childSeats: number;
  estimatedDistanceKm: number;
  estimatedDurationMinutes: number;
  totalPriceVnd: number;
  status: 'CONFIRMED' | 'PENDING_CONFIRMATION' | 'COMPLETED' | 'CANCELLED';
  refundStatus?: RefundStatus;
  contactName: string;
  contactPhone: string;
  specialRequests: string;
  createdAt: string;
  isDemoEstimate: true;
}

// ========================
// 04E NTRIP LOCAL & MULTI-SERVICE
// ========================
export type ServiceBookingMethod =
  | 'INSTANT_BOOKING'
  | 'REQUEST_TO_BOOK'
  | 'TABLE_RESERVATION'
  | 'APPOINTMENT'
  | 'TIME_SLOT'
  | 'RESOURCE_RENTAL'
  | 'CAPACITY_BASED'
  | 'MENU_PREORDER'
  | 'PRODUCT_ORDER'
  | 'TICKET_PURCHASE'
  | 'CUSTOM_QUOTE'
  | 'WALK_IN_ONLY'
  | 'INFORMATION_ONLY';

export interface MenuItemModifierOption {
  id: string;
  label: LocalizedText;
  priceDeltaVnd: number;
}

export interface DigitalMenuItem {
  id: string;
  venueId: string;
  category: string;
  name: LocalizedText;
  description: LocalizedText;
  ingredients: string[];
  basePriceVnd: number;
  image: string;
  prepMinutes: number;
  available: boolean;
  dietaryTags: string[];
  allowTempToggle?: boolean;
  sizes?: MenuItemModifierOption[];
  milkOptions?: MenuItemModifierOption[];
  toppings?: MenuItemModifierOption[];
  isDemo: true;
}

export interface FoodOrderLine {
  menuItemId: string;
  name: string;
  quantity: number;
  sizeLabel?: string;
  temperature?: 'hot' | 'iced';
  strength?: 'light' | 'medium' | 'strong';
  sweetness?: '0%' | '30%' | '50%' | '70%' | '100%';
  iceLevel?: 'none' | 'less' | 'normal' | 'extra';
  milkOption?: string;
  toppings: string[];
  branchName?: string;
  localeSnapshot?: Locale;
  note?: string;
  unitTotalVnd: number;
  lineTotalVnd: number;
}

export interface FoodOrderRecord {
  id: string;
  reference: string;
  venueId: string;
  venueSlug: string;
  venueName: string;
  fulfillmentMode: 'dine_in_preorder' | 'pickup' | 'delivery_to_room';
  scheduledDate: string;
  scheduledTime: string;
  lines: FoodOrderLine[];
  subtotalVnd: number;
  serviceFeeVnd: number;
  totalVnd: number;
  status: 'CONFIRMED' | 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED';
  paymentStatus: 'PAID' | 'PAY_AT_VENUE' | 'REFUND_PENDING' | 'REFUNDED';
  linkedBookingId?: string;
  createdAt: string;
  isDemo: true;
}

export interface DiningTableResource {
  tableId: string;
  venueId: string;
  label: string;
  seatingCapacity: number;
  area: string;
  indoor: boolean;
  combinable: boolean;
  minSpendVnd: number;
}

export interface TableReservationRecord {
  id: string;
  reference: string;
  venueId: string;
  venueSlug: string;
  venueName: string;
  tableId: string;
  tableLabel: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  partySize: number;
  customerName: string;
  customerPhone: string;
  notes: string;
  preorderOrderId?: string;
  status: 'CONFIRMED' | 'PENDING_CONFIRMATION' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  isDemo: true;
}

export interface SpaStaffMember {
  staffId: string;
  venueId: string;
  name: string;
  specialties: string[];
  rating: number;
}

export interface SpaTreatment {
  id: string;
  venueId: string;
  name: LocalizedText;
  category: string;
  durationMinutes: number;
  prepMinutes: number;
  cleanupMinutes: number;
  requiredEquipment?: string;
  basePriceVnd: number;
  description: LocalizedText;
}

export interface SpaAppointmentRecord {
  id: string;
  reference: string;
  venueId: string;
  venueSlug: string;
  venueName: string;
  treatmentId: string;
  treatmentName: string;
  staffId: string;
  staffName: string;
  roomId: string;
  date: string;
  startTime: string;
  endTime: string;
  totalBlockMinutes: number;
  priceVnd: number;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  customerName: string;
  customerPhone: string;
  notes: string;
  createdAt: string;
  isDemo: true;
}

export interface WorkshopSession {
  id: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  maxParticipants: number;
  minParticipants: number;
  bookedCount: number;
}

export interface WorkshopItem {
  id: string;
  slug: string;
  category: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  destinationSlug: string;
  supplierId: string;
  partnerSlug?: string;
  venueId?: string;
  images: string[];
  durationMinutes: number;
  pricePerPersonVnd: number;
  languages: Locale[];
  ageRestriction: string;
  materialsIncluded: LocalizedText[];
  meetingPoint: LocalizedText;
  hostName: string;
  maxParticipants: number;
  minParticipants: number;
  defaultTimes: string[];
  cancellationPolicy: 'free_24h' | 'free_48h' | 'non_refundable';
  waitlistEnabled: boolean;
  rating: number;
  reviewCount: number;
  isDemo: true;
}

export interface WorkshopEnrollmentRecord {
  id: string;
  reference: string;
  workshopId: string;
  workshopSlug: string;
  workshopTitle: string;
  date: string;
  startTime: string;
  participants: number;
  totalPriceVnd: number;
  status: 'CONFIRMED' | 'WAITLISTED' | 'CANCELLED' | 'COMPLETED';
  customerName: string;
  createdAt: string;
  isDemo: true;
}

// ========================
// 04F GROUP TRAVEL
// ========================
export type GroupTripRole = 'owner' | 'co_planner' | 'participant' | 'viewer';

export interface GroupTripMember {
  id: string;
  name: string;
  role: GroupTripRole;
  responsibleFor?: string[];
}

export interface GroupTripVoteItem {
  id: string;
  title: string;
  category: string;
  estimatedCostVnd: number;
  votes: string[]; // member IDs
}

export interface GroupTripExpense {
  id: string;
  title: string;
  paidByMemberId: string;
  amountVnd: number;
  splitMemberIds: string[];
  createdAt: string;
}

export interface GroupTripRecord {
  id: string;
  title: string;
  destinationSlug: string;
  startDate: string;
  endDate: string;
  demoInviteCode: string;
  members: GroupTripMember[];
  voteItems: GroupTripVoteItem[];
  expenses: GroupTripExpense[];
  createdAt: string;
  isDemo: true;
}

// ========================
// 05 NOTIFICATIONS & EVENTS
// ========================
export type NotificationCategory =
  | 'booking'
  | 'supplier'
  | 'payment'
  | 'refund'
  | 'reminder'
  | 'schedule'
  | 'promo'
  | 'price_alert'
  | 'loyalty'
  | 'affiliate';

export interface V2NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  deepLink?: string;
  read: boolean;
  createdAt: string;
  isDemo: true;
}

export interface NotificationPreferences {
  booking: boolean;
  payment: boolean;
  refund: boolean;
  reminder: boolean;
  promo: boolean;
  loyalty: boolean;
  affiliate: boolean;
  emailAdapterEnabled: boolean;
  pushAdapterEnabled: boolean;
  smsAdapterEnabled: boolean;
  zaloAdapterEnabled: boolean;
}

// ========================
// 06 AFFILIATE, REWARDS & VOUCHERS
// ========================
export type AffiliateParticipantType =
  | 'individual'
  | 'creator'
  | 'kol'
  | 'koc'
  | 'blogger'
  | 'tour_guide'
  | 'agency'
  | 'receptionist'
  | 'local_business'
  | 'driver'
  | 'community'
  | 'corporate';

export type AffiliateApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export type CommissionStatus =
  | 'ESTIMATED'
  | 'PENDING'
  | 'ELIGIBLE'
  | 'APPROVED'
  | 'PAYABLE'
  | 'PAID'
  | 'REVERSED'
  | 'REJECTED';

export interface AffiliateProfile {
  affiliateId: string;
  referralCode: string;
  displayName: string;
  participantType: AffiliateParticipantType;
  status: AffiliateApplicationStatus;
  channels: string[];
  appliedAt?: string;
  approvedAt?: string;
  isDemoProfile: true;
}

export interface ReferralLinkRecord {
  id: string;
  referralCode: string;
  campaignId: string;
  source: string;
  medium: string;
  contentId?: string;
  destinationPath: string; // validated internal path only!
  createdAt: string;
  expiresAt?: string;
  clicks: number;
}

export interface AttributionClickRecord {
  id: string;
  referralCode: string;
  campaignId?: string;
  source?: string;
  visitorId: string;
  destinationPath: string;
  clickedAtIso: string;
  expiresAtIso: string;
}

export interface CommissionRecord {
  id: string;
  idempotencyKey: string;
  orderId: string;
  childReservationId: string;
  affiliateCode: string;
  category: string;
  eligibleSaleVnd: number;
  ratePercent: number;
  commissionAmountVnd: number;
  status: CommissionStatus;
  attributionRule: 'first_click' | 'last_click' | 'creator' | 'campaign' | 'direct';
  createdAt: string;
  updatedAt: string;
  isDemo: true;
}

export type RewardTierName = 'Explorer' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';

export interface PointsLedgerEntry {
  id: string;
  idempotencyKey: string;
  kind: 'EARN' | 'PENDING' | 'REDEEM' | 'REVERSE' | 'EXPIRE' | 'BONUS';
  points: number;
  description: string;
  referenceId?: string;
  createdAt: string;
}

export interface WalletVoucher {
  code: string;
  scope: 'platform' | 'supplier' | 'category' | 'new_customer' | 'member' | 'campaign';
  title: LocalizedText;
  description: LocalizedText;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  maxDiscountVnd: number;
  minSpendVnd: number;
  categoryFilter?: string;
  supplierIdFilter?: string;
  combinable: boolean;
  usageLimit: number;
  usedCount: number;
  expiresAtIso: string;
  minTier?: RewardTierName;
}
