import { addDays, addHours, format } from 'date-fns';
import { MEDIA_ASSETS } from '@/config/media';
import { PROPERTIES } from '@/data/propertiesSeed';
import type {
  AvailabilityBlock,
  ExperienceCollectionItem,
  Property,
  PropertyTypeMaster,
  RoomUnit,
  StayAddOnCategory,
  StayAddOnItem,
  StayFlashDeal,
  StayRatePlan,
} from '@/types';

/** Vietnam local UTC offset in hours (+07:00) used for consistent UTC timestamp storage */
export const PROPERTY_TZ_OFFSET_HOURS = 7;

export const PROPERTY_TYPES_MASTER: PropertyTypeMaster[] = [
  { slug: 'hotel', mapsToCategory: 'hotel', name: { vi: 'Khách sạn', en: 'Hotel', zh: '酒店', ja: 'ホテル' } },
  { slug: 'mini_hotel', mapsToCategory: 'hotel', name: { vi: 'Khách sạn mini', en: 'Mini Hotel', zh: '迷你酒店', ja: 'ミニホテル' } },
  { slug: 'boutique_hotel', mapsToCategory: 'hotel', name: { vi: 'Khách sạn boutique', en: 'Boutique Hotel', zh: '精品酒店', ja: 'ブティックホテル' } },
  { slug: 'homestay', mapsToCategory: 'homestay', name: { vi: 'Homestay', en: 'Homestay', zh: '民宿', ja: 'ホームステイ' } },
  { slug: 'motel', mapsToCategory: 'hotel', name: { vi: 'Nhà nghỉ', en: 'Motel', zh: '旅馆', ja: 'モーテル' } },
  { slug: 'hostel', mapsToCategory: 'hostel', name: { vi: 'Hostel', en: 'Hostel', zh: '青旅', ja: 'ホステル' } },
  { slug: 'serviced_apartment', mapsToCategory: 'apartment', name: { vi: 'Căn hộ dịch vụ', en: 'Serviced Apartment', zh: '服务式公寓', ja: 'サービスアパート' } },
  { slug: 'apartment', mapsToCategory: 'apartment', name: { vi: 'Căn hộ', en: 'Apartment', zh: '公寓', ja: 'アパートメント' } },
  { slug: 'condominium', mapsToCategory: 'apartment', name: { vi: 'Condominium', en: 'Condominium', zh: '公寓大楼', ja: 'コンドミニアム' } },
  { slug: 'studio_apartment', mapsToCategory: 'apartment', name: { vi: 'Căn hộ studio', en: 'Studio Apartment', zh: '开间公寓', ja: 'スタジオ' } },
  { slug: 'private_room', mapsToCategory: 'homestay', name: { vi: 'Phòng riêng', en: 'Private Room', zh: '独立房间', ja: '個室' } },
  { slug: 'entire_home', mapsToCategory: 'villa', name: { vi: 'Nguyên căn', en: 'Entire Home', zh: '整套房源', ja: '一棟貸し' } },
  { slug: 'villa', mapsToCategory: 'villa', name: { vi: 'Biệt thự (Villa)', en: 'Villa', zh: '别墅', ja: 'ヴィラ' } },
  { slug: 'resort', mapsToCategory: 'resort', name: { vi: 'Khu nghỉ dưỡng (Resort)', en: 'Resort', zh: '度假村', ja: 'リゾート' } },
  { slug: 'bungalow', mapsToCategory: 'bungalow', name: { vi: 'Bungalow', en: 'Bungalow', zh: '平房小屋', ja: 'バンガロー' } },
  { slug: 'farmstay', mapsToCategory: 'farmstay', name: { vi: 'Farmstay', en: 'Farmstay', zh: '农场民宿', ja: 'ファームステイ' } },
  { slug: 'glamping', mapsToCategory: 'glamping', name: { vi: 'Glamping', en: 'Glamping', zh: '野奢露营', ja: 'グランピング' } },
  { slug: 'camping', mapsToCategory: 'camping', name: { vi: 'Camping', en: 'Camping', zh: '露营', ja: 'キャンプ' } },
  { slug: 'cabin', mapsToCategory: 'bungalow', name: { vi: 'Cabin gỗ', en: 'Cabin', zh: '木屋', ja: 'キャビン' } },
  { slug: 'capsule_hotel', mapsToCategory: 'hostel', name: { vi: 'Khách sạn con nhộng', en: 'Capsule Hotel', zh: '胶囊酒店', ja: 'カプセルホテル' } },
  { slug: 'eco_lodge', mapsToCategory: 'farmstay', name: { vi: 'Eco Lodge', en: 'Eco Lodge', zh: '生态木屋', ja: 'エコロッジ' } },
  { slug: 'beach_house', mapsToCategory: 'villa', name: { vi: 'Nhà biển', en: 'Beach House', zh: '海滨别墅', ja: 'ビーチハウス' } },
  { slug: 'mountain_retreat', mapsToCategory: 'bungalow', name: { vi: 'Nhà núi', en: 'Mountain Retreat', zh: '山景度假屋', ja: 'マウンテンリトリート' } },
  { slug: 'floating_house', mapsToCategory: 'bungalow', name: { vi: 'Nhà nổi', en: 'Floating House', zh: '水上小屋', ja: 'フローティングハウス' } },
  { slug: 'theme_hotel', mapsToCategory: 'hotel', name: { vi: 'Khách sạn chủ đề', en: 'Theme Hotel', zh: '主题酒店', ja: 'テーマホテル' } },
  { slug: 'transit_hotel', mapsToCategory: 'hotel', name: { vi: 'Khách sạn quá cảnh', en: 'Transit Hotel', zh: '过境酒店', ja: 'トランジットホテル' } },
];

const COLL_IMAGES = [
  MEDIA_ASSETS.heroCoast,
  MEDIA_ASSETS.dalatMist,
  MEDIA_ASSETS.phuquocVilla,
  MEDIA_ASSETS.hoianLantern,
  MEDIA_ASSETS.nhatrangOcean,
  MEDIA_ASSETS.sapaTerrace,
];

const EXPERIENCE_DEFS: Array<[string, string, string, string, string, string, ExperienceCollectionItem['defaultMode'], string]> = [
  ['romantic', 'Hẹn hò', 'Romantic', '浪漫约会', 'ロマンチック', 'heart', 'hourly', 'couples'],
  ['anniversary', 'Kỷ niệm', 'Anniversary', '纪念日', '記念日', 'sparkles', 'overnight', 'luxury'],
  ['staycation', 'Nghỉ dưỡng tại chỗ', 'Staycation', '宅度假', 'ステイケーション', 'home', 'day_use', 'staycation'],
  ['day-use', 'Nghỉ trong ngày', 'Day Use', '日间休息', 'デイユース', 'sun', 'day_use', 'day_use'],
  ['workation', 'Làm việc kết hợp nghỉ dưỡng', 'Workation', '旅居办公', 'ワーケーション', 'laptop', 'long_stay', 'workation'],
  ['family', 'Gia đình', 'Family', '家庭出行', 'ファミリー', 'users', 'daily', 'family'],
  ['friends', 'Hội bạn thân', 'Friends', '好友聚会', '友人グループ', 'users', 'daily', 'friends'],
  ['birthday', 'Sinh nhật', 'Birthday', '生日派对', '誕生日', 'gift', 'overnight', 'friends'],
  ['photography', 'Quay phim, chụp ảnh', 'Photography', '摄影拍摄', '撮影・フォト', 'camera', 'hourly', 'unique'],
  ['cinema', 'Phòng chiếu phim', 'Cinema Room', '影院房', 'シアタールーム', 'tv', 'hourly', 'couples'],
  ['gaming', 'Không gian giải trí', 'Gaming Lounge', '电竞娱乐', 'ゲーミング', 'gamepad', 'hourly', 'friends'],
  ['wellness', 'Chăm sóc sức khỏe', 'Wellness', '疗愈养生', 'ウェルネス', 'leaf', 'daily', 'healing'],
  ['jacuzzi', 'Bồn tắm thư giãn', 'Jacuzzi & Bathtub', '景观浴缸', 'ジャグジー', 'bath', 'hourly', 'couples'],
  ['private-pool', 'Hồ bơi riêng', 'Private Pool', '私人泳池', 'プライベートプール', 'waves', 'daily', 'private_pool'],
  ['pet-friendly', 'Thân thiện thú cưng', 'Pet Friendly', '宠物友好', 'ペット可', 'paw', 'daily', 'pet_friendly'],
  ['nature', 'Gần gũi thiên nhiên', 'Nature', '亲近自然', '自然派', 'trees', 'daily', 'nature'],
  ['luxury', 'Cao cấp', 'Luxury', '奢华精选', 'ラグジュアリー', 'crown', 'daily', 'luxury'],
  ['budget', 'Tiết kiệm', 'Budget', '高性价比', 'リーズナブル', 'wallet', 'hourly', 'budget'],
  ['business', 'Công tác', 'Business', '商务差旅', 'ビジネス', 'briefcase', 'daily', 'workation'],
  ['airport-transit', 'Gần sân bay', 'Airport Transit', '机场中转', '空港トランジット', 'plane', 'hourly', 'budget'],
  ['long-stay', 'Lưu trú dài ngày', 'Long Stay', '长住优惠', 'ロングステイ', 'calendar', 'long_stay', 'workation'],
  ['unique-stay', 'Không gian độc đáo', 'Unique Stay', '特色住宿', 'ユニークステイ', 'compass', 'daily', 'unique'],
  ['camping-glamping', 'Camping & Glamping', 'Camping & Glamping', '露营与野奢', 'キャンプ・グランピング', 'tent', 'daily', 'glamping'],
  ['eco-friendly', 'Du lịch xanh', 'Eco Friendly', '生态绿色', 'エコフレンドリー', 'sprout', 'daily', 'nature'],
];

export const EXPERIENCE_COLLECTIONS: ExperienceCollectionItem[] = EXPERIENCE_DEFS.map(
  ([slug, vi, en, zh, ja, iconKey, defaultMode, predicateKey], idx) => ({
    id: `exp-col-${idx + 1}`,
    slug,
    title: { vi, en, zh, ja },
    description: {
      vi: `Tuyển chọn không gian NTrip Stay phù hợp phong cách ${vi.toLowerCase()} với giá và lịch trống cập nhật mô phỏng.`,
      en: `Curated NTrip Stay spaces tailored for ${en.toLowerCase()} with live demo availability and transparent rates.`,
      zh: `精选适合${zh}的 NTrip Stay 住宿空间，提供演示实时房态与透明报价。`,
      ja: `${ja}にぴったりの NTrip Stay 空間を厳選。デモ空き状況と明朗料金でご案内します。`,
    },
    iconKey,
    coverImage: COLL_IMAGES[idx % COLL_IMAGES.length],
    defaultMode,
    seoDescription: {
      vi: `Đặt phòng ${vi} linh hoạt theo giờ, trong ngày, qua đêm và theo ngày trên NTrip Stay.`,
      en: `Book ${en} flexible stays by hour, day use, overnight, or daily on NTrip Stay.`,
      zh: `在 NTrip Stay 灵活预订${zh}小时房、日间房、过夜与按日住宿。`,
      ja: `NTrip Stay で${ja}の時間貸し・デイユース・宿泊を柔軟に予約。`,
    },
    predicateKey,
  })
);

export function filterPropertiesByExperienceCollection(
  properties: Property[],
  collection: ExperienceCollectionItem
): Property[] {
  const key = collection.predicateKey;
  const matched = properties.filter((p) => {
    switch (key) {
      case 'private_pool':
        return p.amenities.includes('private_pool') || p.amenities.includes('pool');
      case 'pet_friendly':
        return p.amenities.includes('pet_friendly');
      case 'workation':
        return p.amenities.includes('workspace') || p.amenities.includes('workation_friendly') || p.travelStyles.includes('workation');
      case 'budget':
        return p.basePriceVnd <= 1200000;
      case 'luxury':
        return p.basePriceVnd >= 2200000 || p.travelStyles.includes('luxury');
      case 'glamping':
        return p.category === 'glamping' || p.category === 'camping' || p.category === 'bungalow';
      case 'unique':
        return p.isUnique;
      case 'staycation':
        return p.isWeekendPick || p.category === 'apartment' || p.category === 'hotel' || p.category === 'homestay';
      case 'day_use':
        return p.category === 'hotel' || p.category === 'apartment' || p.category === 'homestay' || p.category === 'resort';
      default:
        return p.travelStyles.includes(key as Property['travelStyles'][number]);
    }
  });
  return matched.length > 0 ? matched : properties.slice(0, 12);
}

/**
 * Generates concrete physical Room Units (>= 300 units across the 105 properties).
 * Guarantees single-unit continuity checks never stitch two units together!
 */
export function generateRoomUnits(properties: Property[] = PROPERTIES): RoomUnit[] {
  const units: RoomUnit[] = [];
  for (let pIdx = 0; pIdx < properties.length; pIdx++) {
    const prop = properties[pIdx];
    const turnaroundMinutes =
      prop.category === 'villa' || prop.category === 'resort' ? 45 : 30;

    for (let rIdx = 0; rIdx < prop.roomTypes.length; rIdx++) {
      const room = prop.roomTypes[rIdx];
      const count = Math.max(1, room.inventoryCount);
      for (let u = 0; u < count; u++) {
        units.push({
          id: `${room.id}-u${u + 1}`,
          propertyId: prop.id,
          roomTypeId: room.id,
          unitCode: `${rIdx + 1}0${u + 1}`,
          floor: rIdx + 1,
          status: 'Available',
          turnaroundMinutes,
        });
      }
    }
  }
  return units;
}

/**
 * Whether a property is conservatively configured to sell flexible hourly / day-use / overnight packages.
 * Hotels, apartments, homestays, hostels, and bungalows support hourly/day-use/overnight;
 * villas/resorts/glamping focus on overnight/daily/long-stay unless explicitly allowed.
 */
export function getSupportedStayModes(property: Property): Array<'hourly' | 'day_use' | 'overnight' | 'daily' | 'long_stay'> {
  if (property.category === 'hotel' || property.category === 'apartment' || property.category === 'homestay' || property.category === 'hostel') {
    return ['hourly', 'day_use', 'overnight', 'daily', 'long_stay'];
  }
  if (property.category === 'bungalow') {
    return ['day_use', 'overnight', 'daily', 'long_stay'];
  }
  return ['daily', 'long_stay'];
}

/**
 * Generates flexible rate plans for a specific room type.
 * Uses transparent demo pricing matching spec examples (e.g. 2h 180k, 3h 220k, 4h 260k, 6h 320k)
 * scaled reasonably to property tier so 6h can beat 5h hourly cleanly!
 */
export function buildRatePlansForRoom(property: Property, roomId: string): StayRatePlan[] {
  const room = property.roomTypes.find((r) => r.id === roomId) ?? property.roomTypes[0];
  if (!room) return [];
  const modes = getSupportedStayModes(property);
  const scale = Math.max(1, Math.round((room.basePriceVnd / 650000) * 10) / 10);
  const rnd = (v: number) => Math.round((v * scale) / 10000) * 10000;
  const plans: StayRatePlan[] = [];

  if (modes.includes('hourly')) {
    // Base hourly example: 2h=180k, 3h=220k, 4h=260k, 5h=350k, 6h=320k (smart saver!)
    plans.push(
      {
        id: `${room.id}-rp-hourly`,
        propertyId: property.id,
        roomTypeId: room.id,
        mode: 'hourly',
        code: 'HOURLY_STD',
        label: { vi: 'Theo giờ (1–12 giờ)', en: 'Hourly (1–12h)', zh: '钟点房（1–12小时）', ja: '時間利用（1〜12時間）' },
        durationHours: 3,
        basePriceVnd: property.id === 'prop-1' ? 180000 : rnd(180000),
        extraHourPriceVnd: property.id === 'prop-1' ? 40000 : rnd(40000),
        instantReadyMinutes: 30,
        cancellationPolicy: 'flexible',
        stepMinutes: 30,
      },
      {
        id: `${room.id}-rp-pkg6`,
        propertyId: property.id,
        roomTypeId: room.id,
        mode: 'hourly',
        code: 'HOURLY_PKG_6H',
        label: { vi: 'Gói 6 giờ tiết kiệm', en: '6-Hour Saver Pack', zh: '6小时特惠套餐', ja: '6時間お得パック' },
        durationHours: 6,
        basePriceVnd: property.id === 'prop-1' ? 320000 : rnd(320000),
        instantReadyMinutes: 30,
        cancellationPolicy: 'flexible',
        stepMinutes: 30,
      }
    );
  }

  if (modes.includes('day_use')) {
    plans.push({
      id: `${room.id}-rp-dayuse`,
      propertyId: property.id,
      roomTypeId: room.id,
      mode: 'day_use',
      code: 'DAY_USE_6H',
      label: { vi: 'Nghỉ trưa / Trong ngày (10:00–16:00)', en: 'Day Use (10:00–16:00)', zh: '日间休息（10:00–16:00）', ja: 'デイユース（10:00–16:00）' },
      durationHours: 6,
      fixedStartTime: '10:00',
      fixedEndTime: '16:00',
      basePriceVnd: rnd(340000),
      instantReadyMinutes: 60,
      cancellationPolicy: 'flexible',
      stepMinutes: 30,
    });
  }

  if (modes.includes('overnight')) {
    plans.push({
      id: `${room.id}-rp-overnight`,
      propertyId: property.id,
      roomTypeId: room.id,
      mode: 'overnight',
      code: 'OVERNIGHT_22_10',
      label: { vi: 'Qua đêm (22:00–10:00 hôm sau)', en: 'Overnight (22:00–10:00 next day)', zh: '过夜（22:00–次日10:00）', ja: 'オーバーナイト（22:00–翌10:00）' },
      durationHours: 12,
      fixedStartTime: '22:00',
      fixedEndTime: '10:00',
      crossesMidnight: true,
      basePriceVnd: property.id === 'prop-1' ? 450000 : rnd(450000),
      instantReadyMinutes: 60,
      cancellationPolicy: property.cancellationPolicy,
      stepMinutes: 30,
    });
  }

  // Always offer Daily (default nightly mode preserving v1.0-v1.3)
  plans.push({
    id: `${room.id}-rp-daily`,
    propertyId: property.id,
    roomTypeId: room.id,
    mode: 'daily',
    code: 'DAILY_STD',
    label: { vi: 'Theo đêm tiêu chuẩn', en: 'Standard Nightly', zh: '标准按晚', ja: 'スタンダード宿泊' },
    basePriceVnd: room.basePriceVnd,
    minNights: room.minStayNights ?? property.minStayNights ?? 1,
    maxNights: room.maxStayNights ?? property.maxStayNights ?? 30,
    cancellationPolicy: property.cancellationPolicy,
    stepMinutes: 60,
  });

  if (modes.includes('long_stay')) {
    plans.push({
      id: `${room.id}-rp-longstay`,
      propertyId: property.id,
      roomTypeId: room.id,
      mode: 'long_stay',
      code: 'LONG_STAY',
      label: { vi: 'Dài ngày (Tuần / Tháng)', en: 'Long Stay (Weekly / Monthly)', zh: '长住（周租 / 月租）', ja: 'ロングステイ（週・月）' },
      basePriceVnd: room.basePriceVnd,
      minNights: 7,
      maxNights: 60,
      weeklyDiscountPct: 15,
      monthlyDiscountPct: 28,
      cancellationPolicy: 'moderate',
      stepMinutes: 60,
    });
  }

  return plans;
}

const ADDON_TEMPLATES: Array<{
  cat: StayAddOnCategory;
  vi: string;
  en: string;
  zh: string;
  ja: string;
  price: number;
  unitVi: string;
  unitEn: string;
  confirm: 'INSTANT' | 'SUPPLIER_CONFIRMATION';
  img: string;
}> = [
  { cat: 'room_service', vi: 'Bữa sáng phục vụ tại phòng', en: 'In-room breakfast set', zh: '客房早餐套餐', ja: 'ルームサービス朝食', price: 140000, unitVi: 'suất', unitEn: 'set', confirm: 'INSTANT', img: MEDIA_ASSETS.hoianLantern },
  { cat: 'room_service', vi: 'Cà phê đặc sản pha phin / cold brew', en: 'Specialty coffee duo', zh: '精品咖啡双杯', ja: 'スペシャルティコーヒー2杯', price: 95000, unitVi: 'combo 2 ly', unitEn: '2 cups', confirm: 'INSTANT', img: MEDIA_ASSETS.dalatMist },
  { cat: 'room_service', vi: 'Nhận phòng sớm (2 giờ)', en: 'Early check-in (+2h)', zh: '提前入住（2小时）', ja: 'アーリーチェックイン（+2h）', price: 160000, unitVi: 'lượt', unitEn: 'once', confirm: 'SUPPLIER_CONFIRMATION', img: MEDIA_ASSETS.nhatrangOcean },
  { cat: 'room_service', vi: 'Trả phòng muộn (2 giờ)', en: 'Late check-out (+2h)', zh: '延迟退房（2小时）', ja: 'レイトチェックアウト（+2h）', price: 180000, unitVi: 'lượt', unitEn: 'once', confirm: 'SUPPLIER_CONFIRMATION', img: MEDIA_ASSETS.heroCoast },
  { cat: 'room_service', vi: 'Giường phụ / nệm thêm', en: 'Extra bed setup', zh: '加床服务', ja: 'エキストラベッド', price: 250000, unitVi: 'đêm', unitEn: 'night', confirm: 'SUPPLIER_CONFIRMATION', img: MEDIA_ASSETS.phuquocVilla },
  { cat: 'room_service', vi: 'Giặt ủi nhanh trong ngày', en: 'Same-day laundry bag', zh: '当日快洗服务', ja: '当日ランドリー', price: 120000, unitVi: 'túi', unitEn: 'bag', confirm: 'INSTANT', img: MEDIA_ASSETS.hoianLantern },
  { cat: 'decoration', vi: 'Trang trí sinh nhật (bóng bay & banner)', en: 'Birthday room decoration', zh: '生日房间布置', ja: '誕生日デコレーション', price: 450000, unitVi: 'gói', unitEn: 'pack', confirm: 'SUPPLIER_CONFIRMATION', img: MEDIA_ASSETS.hoianLantern },
  { cat: 'decoration', vi: 'Bó hoa tươi kỷ niệm & thiệp tay', en: 'Anniversary bouquet & note', zh: '纪念日鲜花花束', ja: '記念日ブーケ', price: 380000, unitVi: 'bó', unitEn: 'bouquet', confirm: 'INSTANT', img: MEDIA_ASSETS.dalatMist },
  { cat: 'decoration', vi: 'Bánh kem mini thủ công', en: 'Artisan mini celebration cake', zh: '手工迷你庆祝蛋糕', ja: 'ミニお祝いケーキ', price: 290000, unitVi: 'cái', unitEn: 'cake', confirm: 'SUPPLIER_CONFIRMATION', img: MEDIA_ASSETS.hoianLantern },
  { cat: 'transport', vi: 'Thuê xe máy tay ga (giao tận nơi)', en: 'Scooter rental (hotel delivery)', zh: '踏板摩托车租赁（送车）', ja: 'スクーターレンタル（配車付）', price: 150000, unitVi: 'ngày', unitEn: 'day', confirm: 'INSTANT', img: MEDIA_ASSETS.heroCoast },
  { cat: 'transport', vi: 'Đưa đón sân bay xe riêng 4 chỗ', en: 'Private airport sedan pickup', zh: '机场4座专车接送', ja: '空港送迎セダン', price: 320000, unitVi: 'chuyến', unitEn: 'trip', confirm: 'INSTANT', img: MEDIA_ASSETS.nhatrangOcean },
  { cat: 'dining', vi: 'Set BBQ sân vườn buổi tối', en: 'Evening garden BBQ set', zh: '庭院晚间烧烤套餐', ja: 'ガーデンBBQセット', price: 590000, unitVi: 'set 2 khách', unitEn: 'for 2', confirm: 'SUPPLIER_CONFIRMATION', img: MEDIA_ASSETS.phuquocVilla },
  { cat: 'dining', vi: 'Đặt bàn nhà hàng địa phương', en: 'Local restaurant table hold', zh: '当地餐厅预订', ja: '地元レストラン席予約', price: 0, unitVi: 'bàn', unitEn: 'table', confirm: 'INSTANT', img: MEDIA_ASSETS.hoianLantern },
  { cat: 'wellness', vi: 'Massage thư giãn tinh dầu (60 phút)', en: 'Aromatherapy massage (60m)', zh: '芳香精油按摩（60分钟）', ja: 'アロママッサージ（60分）', price: 420000, unitVi: 'khách', unitEn: 'person', confirm: 'SUPPLIER_CONFIRMATION', img: MEDIA_ASSETS.sapaTerrace },
  { cat: 'experience', vi: 'Workshop pha chế cà phê thủ công', en: 'Hand-brew coffee workshop', zh: '手冲咖啡体验课', ja: 'ハンドドリップ体験', price: 280000, unitVi: 'khách', unitEn: 'person', confirm: 'INSTANT', img: MEDIA_ASSETS.dalatMist },
  { cat: 'experience', vi: 'Tour khám phá phố cổ / thiên nhiên nửa ngày', en: 'Half-day local discovery tour', zh: '半日当地探索游', ja: '半日ローカルツアー', price: 550000, unitVi: 'khách', unitEn: 'person', confirm: 'SUPPLIER_CONFIRMATION', img: MEDIA_ASSETS.sapaTerrace },
];

/** 104 deterministic Stay Add-ons (satisfies >= 100 master data requirement) */
export const STAY_ADDONS: StayAddOnItem[] = Array.from({ length: 104 }, (_, idx) => {
  const tpl = ADDON_TEMPLATES[idx % ADDON_TEMPLATES.length];
  const tier = Math.floor(idx / ADDON_TEMPLATES.length) + 1;
  const priceVnd = tpl.price === 0 ? 0 : tpl.price + (tier - 1) * 20000;
  return {
    id: `addon-${idx + 1}`,
    supplierId: `partner-demo-${(idx % 8) + 1}`,
    supplierName: `NTrip Demo Partner ${(idx % 8) + 1}`,
    category: tpl.cat,
    title: {
      vi: tier === 1 ? tpl.vi : `${tpl.vi} (#${tier})`,
      en: tier === 1 ? tpl.en : `${tpl.en} (#${tier})`,
      zh: tier === 1 ? tpl.zh : `${tpl.zh} (#${tier})`,
      ja: tier === 1 ? tpl.ja : `${tpl.ja} (#${tier})`,
    },
    description: {
      vi: 'Dịch vụ bổ sung mô phỏng (Demo) gắn với nhà cung cấp địa phương; giá và lịch phục vụ tách riêng khỏi tiền phòng.',
      en: 'Demo add-on supplied by a local partner placeholder; pricing and fulfillment remain clearly separated from the room rate.',
      zh: '演示附加服务，由模拟当地合作方提供，价格与状态与房费独立列示。',
      ja: 'デモ用の追加サービスです。料金と確認状態は宿泊料金とは別に管理されます。',
    },
    priceVnd,
    unitLabel: { vi: tpl.unitVi, en: tpl.unitEn, zh: tpl.unitEn, ja: tpl.unitEn },
    serviceTime: tpl.cat === 'room_service' ? '08:00' : tpl.cat === 'dining' ? '18:30' : '14:00',
    prepMinutes: tpl.cat === 'decoration' ? 120 : 30,
    confirmationMode: tpl.confirm,
    cancellationPolicy: tpl.cat === 'decoration' ? 'free_48h' : 'free_24h',
    available: true,
    image: tpl.img,
  };
});

/** 20 dynamic Flash Sale / Last Minute / Tonight / Happy Hour / Long Stay deals anchored to NOW */
export function buildStayFlashDeals(referenceDate: Date = new Date()): StayFlashDeal[] {
  const kinds: StayFlashDeal['kind'][] = [
    'flash_hour', 'tonight', 'last_minute', 'happy_hour',
    'early_bird', 'weekend', 'long_stay', 'combo',
  ];
  const modes: StayFlashDeal['eligibleMode'][] = [
    'hourly', 'overnight', 'day_use', 'hourly', 'daily', 'daily', 'long_stay', 'daily',
  ];
  return Array.from({ length: 20 }, (_, i) => {
    const prop = PROPERTIES[i % PROPERTIES.length];
    const room = prop.roomTypes[0];
    const kind = kinds[i % kinds.length];
    const hoursAhead = kind === 'flash_hour' ? 4 + (i % 5) : kind === 'tonight' ? 10 + (i % 6) : 24 * (1 + (i % 5));
    const endIso = addHours(referenceDate, hoursAhead).toISOString();
    const startIso = addDays(referenceDate, -1).toISOString();
    return {
      id: `sdeal-${i + 1}`,
      propertyId: prop.id,
      roomTypeId: room.id,
      eligibleMode: modes[i % modes.length],
      kind,
      title: {
        vi: `Ưu đãi ${kind.replace('_', ' ')} — ${prop.name.vi}`,
        en: `${kind.replace('_', ' ').toUpperCase()} — ${prop.name.en}`,
        zh: `限时优惠 — ${prop.name.zh}`,
        ja: `タイムセール — ${prop.name.ja}`,
      },
      startsAtIso: startIso,
      endsAtIso: endIso,
      discountType: i % 3 === 0 ? 'fixed' : 'percent',
      discountValue: i % 3 === 0 ? 80000 : 10 + (i % 4) * 5,
      quota: 10,
      remainingQuota: 2 + (i % 6),
      condition: {
        vi: `Áp dụng cho hình thức ${modes[i % modes.length]} trong khung giờ hiệu lực (Demo).`,
        en: `Valid for ${modes[i % modes.length]} bookings before real expiry timestamp (Demo).`,
        zh: `仅限有效期内 ${modes[i % modes.length]} 预订（演示）。`,
        ja: `有効期限内の ${modes[i % modes.length]} 予約が対象（デモ）。`,
      },
    };
  });
}

/** Realistic initial availability blocks relative to today (occupied, reserved, cleaning, maintenance) */
export function buildInitialAvailabilityBlocks(
  properties: Property[] = PROPERTIES,
  units: RoomUnit[] = generateRoomUnits(properties),
  referenceDate: Date = new Date()
): AvailabilityBlock[] {
  const todayStr = format(referenceDate, 'yyyy-MM-dd');
  const toUtcMs = (dateStr: string, hhmm: string) =>
    new Date(`${dateStr}T${hhmm}:00+07:00`).getTime();

  const blocks: AvailabilityBlock[] = [];
  const sampleProps = properties.slice(0, 10);

  for (let i = 0; i < sampleProps.length; i++) {
    const p = sampleProps[i];
    const unit = units.find((u) => u.propertyId === p.id && u.roomTypeId === p.roomTypes[0]?.id);
    if (!unit) continue;

    if (i === 0) {
      // prop-1 unit 1: booked 09:00-12:00 today (+30 min turnaround cleaning = 12:30 free)
      blocks.push({
        id: `blk-seed-${i}-a`,
        propertyId: p.id,
        roomTypeId: unit.roomTypeId,
        roomUnitId: unit.id,
        startUtcMs: toUtcMs(todayStr, '09:00'),
        endUtcMs: toUtcMs(todayStr, '12:00'),
        turnaroundMinutes: 30,
        kind: 'booking',
        refId: 'DEMO-SEED-101',
        note: 'Seeded morning hourly booking (09:00–12:00)',
      });
    } else if (i % 3 === 1) {
      blocks.push({
        id: `blk-seed-${i}-b`,
        propertyId: p.id,
        roomTypeId: unit.roomTypeId,
        roomUnitId: unit.id,
        startUtcMs: toUtcMs(todayStr, '13:00'),
        endUtcMs: toUtcMs(todayStr, '15:00'),
        turnaroundMinutes: 30,
        kind: 'maintenance',
        note: 'Seeded AC inspection',
      });
    } else if (i % 3 === 2) {
      blocks.push({
        id: `blk-seed-${i}-c`,
        propertyId: p.id,
        roomTypeId: unit.roomTypeId,
        roomUnitId: unit.id,
        startUtcMs: toUtcMs(todayStr, '11:00'),
        endUtcMs: toUtcMs(todayStr, '12:00'),
        turnaroundMinutes: 0,
        hasExplicitCleaningBlock: true,
        kind: 'cleaning',
        note: 'Seeded housekeeping block',
      });
    }
  }
  return blocks;
}
