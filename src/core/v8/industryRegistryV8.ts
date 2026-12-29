/**
 * NTRIP V8.0 UNIFIED — 50 Configurable Industry Categories & 100 Reusable Business Templates
 * Uses ONE shared domain engine with industry-specific adapters (no 50 unrelated booking engines).
 */

export type IndustryClusterId =
  | 'accommodation'
  | 'food_beverage'
  | 'wellness_beauty'
  | 'sports_fitness'
  | 'mobility_transport'
  | 'tours_attractions'
  | 'workshops_events'
  | 'retail_lifestyle'
  | 'coworking_corporate';

export type BookingMethodV8 =
  | 'instant_booking'
  | 'request_booking'
  | 'appointment'
  | 'table_reservation'
  | 'room_reservation'
  | 'date_range_rental'
  | 'hourly_rental'
  | 'capacity_reservation'
  | 'staff_based_reservation'
  | 'seat_reservation'
  | 'event_registration'
  | 'tour_booking'
  | 'workshop_registration'
  | 'group_booking'
  | 'recurring_booking'
  | 'multi_service_booking'
  | 'package_booking'
  | 'waitlist'
  | 'walk_in'
  | 'quote_request';

export interface IndustryCategoryV8 {
  code: string; // IND-01 .. IND-50
  slug: string;
  cluster: IndustryClusterId;
  nameVi: string;
  nameEn: string;
  storefrontLayout: 'hospitality_pms' | 'menu_qr' | 'appointment_slots' | 'fleet_calendar' | 'ticket_events' | 'retail_catalog' | 'workspace_hourly';
  bookingMethods: readonly BookingMethodV8[];
  resourceTypes: readonly string[];
  pricingMethods: readonly string[];
  dashboardModules: readonly string[];
  complianceTags: readonly string[];
}

export interface BusinessTemplateV8 {
  id: string; // TPL-001 .. TPL-100
  industryCode: string;
  cluster: IndustryClusterId;
  tier: 'starter' | 'growth';
  nameEn: string;
  nameVi: string;
  profileFields: readonly string[];
  storefrontLayout: IndustryCategoryV8['storefrontLayout'];
  productServiceTypes: readonly string[];
  bookingMethod: BookingMethodV8;
  resourceType: string;
  pricingMethod: string;
  operatingSchedule: string;
  staffRequirements: readonly string[];
  fulfillmentWorkflow: string;
  cancellationPolicy: 'flexible_24h' | 'moderate_48h' | 'strict_7d' | 'non_refundable';
  paymentPolicy: 'deposit_30' | 'full_prepay' | 'pay_at_venue' | 'quote_invoice';
  dashboardModules: readonly string[];
  reportingDimensions: readonly string[];
  complianceRequirements: readonly string[];
}

type SeedSpec = [string, string, IndustryClusterId, string, string, IndustryCategoryV8['storefrontLayout'], BookingMethodV8[], string[], string[]];

const INDUSTRY_SPECS: readonly SeedSpec[] = [
  ['IND-01', 'hotels', 'accommodation', 'Khách sạn', 'Hotels', 'hospitality_pms', ['room_reservation', 'instant_booking', 'group_booking'], ['room_type', 'room'], ['nightly', 'seasonal', 'weekend']],
  ['IND-02', 'resorts', 'accommodation', 'Khu nghỉ dưỡng', 'Resorts', 'hospitality_pms', ['room_reservation', 'package_booking', 'request_booking'], ['villa', 'room_type'], ['nightly', 'package', 'seasonal']],
  ['IND-03', 'homestays', 'accommodation', 'Homestay', 'Homestays', 'hospitality_pms', ['room_reservation', 'instant_booking'], ['room', 'whole_home'], ['nightly', 'weekend']],
  ['IND-04', 'hostels', 'accommodation', 'Nhà nghỉ / Hostel', 'Hostels', 'hospitality_pms', ['seat_reservation', 'room_reservation'], ['bed', 'dorm'], ['nightly', 'weekly']],
  ['IND-05', 'serviced-apartments', 'accommodation', 'Căn hộ dịch vụ', 'Serviced apartments', 'hospitality_pms', ['date_range_rental', 'recurring_booking'], ['apartment'], ['nightly', 'monthly']],
  ['IND-06', 'villas', 'accommodation', 'Biệt thự nghỉ dưỡng', 'Villas', 'hospitality_pms', ['date_range_rental', 'group_booking'], ['villa'], ['nightly', 'seasonal']],
  ['IND-07', 'camping', 'accommodation', 'Cắm trại', 'Camping', 'hospitality_pms', ['capacity_reservation', 'date_range_rental'], ['pitch', 'tent'], ['nightly', 'per_person']],
  ['IND-08', 'glamping', 'accommodation', 'Glamping', 'Glamping', 'hospitality_pms', ['room_reservation', 'package_booking'], ['luxury_tent'], ['nightly', 'package']],
  ['IND-09', 'long-stay', 'accommodation', 'Lưu trú dài hạn', 'Long-stay accommodation', 'hospitality_pms', ['date_range_rental', 'quote_request'], ['apartment', 'studio'], ['monthly', 'deposit']],
  ['IND-10', 'retreat-centers', 'accommodation', 'Trung tâm Retreat', 'Retreat centers', 'hospitality_pms', ['package_booking', 'group_booking'], ['room', 'hall'], ['package', 'per_person']],

  ['IND-11', 'restaurants', 'food_beverage', 'Nhà hàng', 'Restaurants', 'menu_qr', ['table_reservation', 'walk_in', 'multi_service_booking'], ['table', 'private_room'], ['menu', 'set_menu', 'deposit']],
  ['IND-12', 'cafes', 'food_beverage', 'Quán cà phê', 'Cafés', 'menu_qr', ['table_reservation', 'instant_booking', 'walk_in'], ['table', 'seat'], ['menu', 'combo']],
  ['IND-13', 'bakeries', 'food_beverage', 'Tiệm bánh', 'Bakeries', 'menu_qr', ['instant_booking', 'request_booking'], ['pickup_slot', 'sku'], ['unit', 'gift_box']],
  ['IND-14', 'tea-shops', 'food_beverage', 'Tiệm trà', 'Tea shops', 'menu_qr', ['table_reservation', 'instant_booking'], ['table', 'sku'], ['menu', 'combo']],
  ['IND-15', 'dessert-shops', 'food_beverage', 'Tiệm tráng miệng', 'Dessert shops', 'menu_qr', ['instant_booking', 'walk_in'], ['table', 'pickup_slot'], ['menu', 'unit']],
  ['IND-16', 'bars-lounges', 'food_beverage', 'Bar & Lounge', 'Bars and lounges', 'menu_qr', ['table_reservation', 'waitlist', 'event_registration'], ['table', 'vip_booth'], ['minimum_spend', 'menu']],
  ['IND-17', 'food-courts', 'food_beverage', 'Khu ẩm thực', 'Food courts', 'menu_qr', ['instant_booking', 'walk_in'], ['stall', 'table'], ['menu', 'voucher']],
  ['IND-18', 'catering', 'food_beverage', 'Tiệc & Catering', 'Catering', 'menu_qr', ['quote_request', 'group_booking'], ['kitchen_capacity', 'staff'], ['per_guest', 'custom_quote']],

  ['IND-19', 'spas', 'wellness_beauty', 'Spa & Trị liệu', 'Spas', 'appointment_slots', ['appointment', 'staff_based_reservation', 'package_booking'], ['treatment_room', 'therapist'], ['time_slot', 'package']],
  ['IND-20', 'wellness-centers', 'wellness_beauty', 'Trung tâm sức khỏe', 'Wellness centers', 'appointment_slots', ['appointment', 'recurring_booking'], ['studio', 'specialist'], ['session', 'membership']],
  ['IND-21', 'hair-salons', 'wellness_beauty', 'Salon tóc', 'Hair salons', 'appointment_slots', ['appointment', 'staff_based_reservation'], ['chair', 'stylist'], ['service', 'tiered_stylist']],
  ['IND-22', 'nail-salons', 'wellness_beauty', 'Tiệm Nail', 'Nail salons', 'appointment_slots', ['appointment', 'walk_in'], ['station', 'technician'], ['service', 'add_on']],
  ['IND-23', 'beauty-studios', 'wellness_beauty', 'Beauty Studio', 'Beauty studios', 'appointment_slots', ['appointment', 'package_booking'], ['room', 'artist'], ['service', 'package']],
  ['IND-24', 'massage', 'wellness_beauty', 'Dịch vụ massage', 'Massage services', 'appointment_slots', ['appointment', 'multi_service_booking'], ['bed', 'therapist'], ['duration', 'combo']],

  ['IND-25', 'fitness-centers', 'sports_fitness', 'Phòng tập thể hình', 'Fitness centers', 'workspace_hourly', ['recurring_booking', 'walk_in'], ['facility_access', 'trainer'], ['membership', 'day_pass']],
  ['IND-26', 'yoga-studios', 'sports_fitness', 'Studio Yoga', 'Yoga studios', 'appointment_slots', ['capacity_reservation', 'recurring_booking'], ['mat_slot', 'instructor'], ['drop_in', 'class_pack']],
  ['IND-27', 'sports-facilities', 'sports_fitness', 'Sân thể thao', 'Sports facilities', 'workspace_hourly', ['hourly_rental', 'recurring_booking'], ['court', 'field'], ['hourly', 'peak_offpeak']],
  ['IND-28', 'pickleball-courts', 'sports_fitness', 'Sân Pickleball', 'Pickleball courts', 'workspace_hourly', ['hourly_rental', 'waitlist'], ['court', 'paddle_kit'], ['hourly', 'peak_offpeak']],
  ['IND-29', 'golf-facilities', 'sports_fitness', 'Sân Golf & Tập Golf', 'Golf facilities', 'workspace_hourly', ['seat_reservation', 'package_booking'], ['tee_time', 'bay'], ['tee_slot', 'membership']],
  ['IND-30', 'swimming-facilities', 'sports_fitness', 'Hồ bơi', 'Swimming facilities', 'workspace_hourly', ['capacity_reservation', 'recurring_booking'], ['lane', 'day_pass'], ['session', 'monthly']],

  ['IND-31', 'car-rental', 'mobility_transport', 'Thuê ô tô', 'Car rental', 'fleet_calendar', ['date_range_rental', 'hourly_rental'], ['vehicle', 'driver'], ['daily', 'hourly', 'deposit']],
  ['IND-32', 'motorcycle-rental', 'mobility_transport', 'Thuê xe máy', 'Motorcycle rental', 'fleet_calendar', ['date_range_rental', 'hourly_rental'], ['motorbike'], ['daily', 'deposit']],
  ['IND-33', 'bicycle-rental', 'mobility_transport', 'Thuê xe đạp', 'Bicycle rental', 'fleet_calendar', ['hourly_rental', 'date_range_rental'], ['bicycle'], ['hourly', 'daily']],
  ['IND-34', 'airport-transfers', 'mobility_transport', 'Đưa đón sân bay', 'Airport transfers', 'fleet_calendar', ['instant_booking', 'multi_service_booking'], ['vehicle', 'driver'], ['route_fixed', 'surcharge']],
  ['IND-35', 'private-transport', 'mobility_transport', 'Xe riêng & Tài xế', 'Private transportation', 'fleet_calendar', ['request_booking', 'quote_request'], ['vehicle', 'driver'], ['route', 'daily_charter']],
  ['IND-36', 'boat-rental', 'mobility_transport', 'Thuê tàu & Thuyền', 'Boat rental', 'fleet_calendar', ['hourly_rental', 'group_booking'], ['vessel', 'captain'], ['charter', 'per_person']],

  ['IND-37', 'tour-operators', 'tours_attractions', 'Công ty du lịch / Tour', 'Tour operators', 'ticket_events', ['tour_booking', 'group_booking'], ['departure', 'guide'], ['per_person', 'group_tier']],
  ['IND-38', 'local-guides', 'tours_attractions', 'Hướng dẫn viên địa phương', 'Local guides', 'appointment_slots', ['staff_based_reservation', 'tour_booking'], ['guide'], ['half_day', 'full_day']],
  ['IND-39', 'attractions', 'tours_attractions', 'Điểm tham quan', 'Attractions', 'ticket_events', ['capacity_reservation', 'instant_booking'], ['time_slot', 'ticket'], ['per_person', 'age_tier']],
  ['IND-40', 'museums', 'tours_attractions', 'Bảo tàng', 'Museums', 'ticket_events', ['capacity_reservation', 'group_booking'], ['entry_slot'], ['ticket', 'audio_guide']],
  ['IND-41', 'theme-parks', 'tours_attractions', 'Công viên giải trí', 'Theme parks', 'ticket_events', ['instant_booking', 'package_booking'], ['ticket_tier'], ['day_pass', 'family_pack']],

  ['IND-42', 'workshops', 'workshops_events', 'Workshop thủ công', 'Workshops', 'ticket_events', ['workshop_registration', 'group_booking'], ['seat', 'instructor'], ['per_seat', 'material_fee']],
  ['IND-43', 'experience-classes', 'workshops_events', 'Lớp học trải nghiệm', 'Experience classes', 'ticket_events', ['workshop_registration', 'recurring_booking'], ['seat', 'station'], ['session', 'bundle']],
  ['IND-44', 'events', 'workshops_events', 'Sự kiện & Lễ hội', 'Events', 'ticket_events', ['event_registration', 'seat_reservation'], ['ticket_quota', 'seat'], ['early_bird', 'tier']],
  ['IND-45', 'entertainment', 'workshops_events', 'Giải trí & Biểu diễn', 'Entertainment', 'ticket_events', ['seat_reservation', 'instant_booking'], ['seat', 'booth'], ['zone_tier', 'vip']],
  ['IND-46', 'photography', 'workshops_events', 'Chụp ảnh & Studio', 'Photography', 'appointment_slots', ['appointment', 'package_booking'], ['photographer', 'studio'], ['session', 'package']],

  ['IND-47', 'souvenir-shops', 'retail_lifestyle', 'Quà lưu niệm', 'Souvenir shops', 'retail_catalog', ['instant_booking', 'walk_in'], ['sku'], ['unit', 'gift_set']],
  ['IND-48', 'local-retail', 'retail_lifestyle', 'Bán lẻ đặc sản địa phương', 'Local retail', 'retail_catalog', ['instant_booking', 'group_booking'], ['sku', 'pickup_slot'], ['unit', 'quantity_tier']],

  ['IND-49', 'coworking', 'coworking_corporate', 'Không gian làm việc chung', 'Coworking', 'workspace_hourly', ['hourly_rental', 'recurring_booking'], ['desk', 'meeting_room'], ['hourly', 'daily', 'monthly']],
  ['IND-50', 'corporate-conference', 'coworking_corporate', 'Hội nghị & Doanh nghiệp', 'Conference and corporate services', 'workspace_hourly', ['quote_request', 'group_booking'], ['hall', 'av_equipment'], ['half_day', 'custom_quote']],
] as const;

const CLUSTER_MODULES: Record<IndustryClusterId, readonly string[]> = {
  accommodation: ['pms', 'front_desk', 'room_board', 'housekeeping', 'maintenance', 'folios', 'rate_plans', 'reports'],
  food_beverage: ['menu', 'tables', 'qr_order', 'pos', 'kitchen_display', 'split_bill', 'inventory', 'shift_reports'],
  wellness_beauty: ['catalog', 'calendar', 'therapists', 'treatment_rooms', 'packages', 'membership', 'reminders'],
  sports_fitness: ['court_board', 'hourly_slots', 'equipment', 'membership', 'waitlist', 'reports'],
  mobility_transport: ['fleet', 'vehicle_status', 'pickup_return', 'inspection', 'maintenance', 'transfers', 'deposits'],
  tours_attractions: ['departures', 'capacity', 'guide_allocation', 'tickets_qr', 'attendance', 'reports'],
  workshops_events: ['sessions', 'instructors', 'materials', 'seat_quota', 'tickets_qr', 'attendance'],
  retail_lifestyle: ['catalog', 'inventory', 'pos', 'pickup', 'promotions', 'loyalty', 'reports'],
  coworking_corporate: ['room_board', 'hourly_slots', 'quotes', 'contracts', 'billing', 'crm', 'reports'],
};

const CLUSTER_COMPLIANCE: Record<IndustryClusterId, readonly string[]> = {
  accommodation: ['guest_id_policy', 'fire_safety', 'local_tourism_license'],
  food_beverage: ['food_hygiene_cert', 'vat_invoice', 'allergen_disclosure'],
  wellness_beauty: ['no_medical_claims', 'minimal_health_data', 'hygiene_standard'],
  sports_fitness: ['safety_waiver', 'equipment_inspection'],
  mobility_transport: ['vehicle_registration', 'insurance_policy', 'driver_license_check'],
  tours_attractions: ['tour_operator_license', 'safety_briefing', 'travel_insurance'],
  workshops_events: ['venue_capacity_permit', 'fire_safety'],
  retail_lifestyle: ['origin_disclosure', 'consumer_return_policy'],
  coworking_corporate: ['invoice_contract', 'data_privacy'],
};

export const NTRIP_INDUSTRIES_50: readonly IndustryCategoryV8[] = INDUSTRY_SPECS.map(
  ([code, slug, cluster, nameVi, nameEn, storefrontLayout, bookingMethods, resourceTypes, pricingMethods]) => ({
    code,
    slug,
    cluster,
    nameVi,
    nameEn,
    storefrontLayout,
    bookingMethods,
    resourceTypes,
    pricingMethods,
    dashboardModules: CLUSTER_MODULES[cluster],
    complianceTags: CLUSTER_COMPLIANCE[cluster],
  })
);

/**
 * Generates 100 reusable business templates (2 templates per industry: Starter & Growth).
 */
export const NTRIP_BUSINESS_TEMPLATES_100: readonly BusinessTemplateV8[] = NTRIP_INDUSTRIES_50.flatMap((ind, idx) => {
  const numBase = idx * 2;
  const starterId = `TPL-${String(numBase + 1).padStart(3, '0')}`;
  const growthId = `TPL-${String(numBase + 2).padStart(3, '0')}`;
  const primaryBooking = ind.bookingMethods[0] ?? 'instant_booking';
  const secondaryBooking = ind.bookingMethods[1] ?? primaryBooking;

  const baseProfileFields = ['brand_name', 'legal_name', 'address', 'coordinates_wgs84', 'phone', 'operating_hours', 'languages'] as const;
  const baseReporting = ['revenue_vnd', 'bookings_count', 'cancellation_rate', 'channel_mix', 'repeat_customers'] as const;

  const starter: BusinessTemplateV8 = {
    id: starterId,
    industryCode: ind.code,
    cluster: ind.cluster,
    tier: 'starter',
    nameEn: `${ind.nameEn} — Starter`,
    nameVi: `${ind.nameVi} — Khởi đầu`,
    profileFields: baseProfileFields,
    storefrontLayout: ind.storefrontLayout,
    productServiceTypes: ind.resourceTypes,
    bookingMethod: primaryBooking,
    resourceType: ind.resourceTypes[0] ?? 'unit',
    pricingMethod: ind.pricingMethods[0] ?? 'unit',
    operatingSchedule: '08:00-22:00 (configurable timezone)',
    staffRequirements: ['owner_manager', 'front_staff'],
    fulfillmentWorkflow: 'confirm -> serve -> complete -> receipt',
    cancellationPolicy: 'flexible_24h',
    paymentPolicy: 'pay_at_venue',
    dashboardModules: ind.dashboardModules.slice(0, 4),
    reportingDimensions: baseReporting,
    complianceRequirements: ind.complianceTags,
  };

  const growth: BusinessTemplateV8 = {
    id: growthId,
    industryCode: ind.code,
    cluster: ind.cluster,
    tier: 'growth',
    nameEn: `${ind.nameEn} — Multi-Branch Pro`,
    nameVi: `${ind.nameVi} — Chuyên nghiệp đa chi nhánh`,
    profileFields: [...baseProfileFields, 'branches', 'tax_code', 'cancellation_rules', 'brand_cover'],
    storefrontLayout: ind.storefrontLayout,
    productServiceTypes: [...ind.resourceTypes, 'bundle_package'],
    bookingMethod: secondaryBooking,
    resourceType: ind.resourceTypes[1] ?? ind.resourceTypes[0] ?? 'unit',
    pricingMethod: ind.pricingMethods[1] ?? ind.pricingMethods[0] ?? 'seasonal',
    operatingSchedule: '24/7 or multi-shift per branch',
    staffRequirements: ['owner_manager', 'branch_manager', 'service_staff', 'finance_staff'],
    fulfillmentWorkflow: 'hold -> confirm -> checkin -> execute -> settle -> audit',
    cancellationPolicy: 'moderate_48h',
    paymentPolicy: 'deposit_30',
    dashboardModules: [...ind.dashboardModules, 'crm', 'staff', 'loyalty', 'distribution'],
    reportingDimensions: [...baseReporting, 'branch_margin', 'staff_utilization', 'affiliate_attribution'],
    complianceRequirements: [...ind.complianceTags, 'verified_business_review'],
  };

  return [starter, growth];
});
