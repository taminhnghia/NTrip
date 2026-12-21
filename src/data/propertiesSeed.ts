import type {
  AmenityKey,
  Destination,
  LocalizedText,
  Property,
  PropertyCategory,
  ReviewItem,
  RoomType,
  TravelStyle,
} from '@/types';
import { LANDSCAPE_MEDIA_POOL, MEDIA_ASSETS } from '@/config/media';
import { DESTINATIONS } from './destinations';
import { mulberry32, slugify } from '@/utils/text';

const FICTIONAL_PREFIXES = [
  'Mây Ngàn', 'Gió Biển', 'Nắng Sớm', 'Sương Mai', 'An Nhiên', 'Trầm Lặng',
  'Mộc Lan', 'Bình Minh', 'Hoàng Hôn', 'Xanh Biếc', 'Vườn Đá', 'Lá Thông',
  'Cỏ May', 'Sóng Nhẹ', 'Hải Âu', 'Đồi Thông', 'Nhà Gốm', 'Bến Mơ',
  'Tĩnh Tâm', 'Dã Quỳ', 'Thung Lũng', 'San Hô', 'Dừa Xanh', 'Đất Việt',
];

const FICTIONAL_HOSTS = [
  'Minh Quân (Demo)', 'Lan Anh (Demo)', 'Hoàng Nam (Demo)', 'Thu Hà (Demo)',
  'Quốc Bảo (Demo)', 'Ngọc Diệp (Demo)', 'Gia Huy (Demo)', 'Thanh Thảo (Demo)',
  'Tuấn Kiệt (Demo)', 'Phương Uyên (Demo)', 'Đức Anh (Demo)', 'Khánh Vy (Demo)',
];

const CATEGORY_CYCLE: PropertyCategory[] = [
  'homestay', 'villa', 'hotel', 'resort', 'apartment',
  'bungalow', 'farmstay', 'glamping', 'camping', 'hostel',
];

const CATEGORY_LABEL: Record<PropertyCategory, LocalizedText> = {
  homestay: { vi: 'Homestay', en: 'Homestay', zh: '民宿', ja: 'ホームステイ' },
  villa: { vi: 'Villa', en: 'Villa', zh: '别墅', ja: 'ヴィラ' },
  hotel: { vi: 'Khách sạn', en: 'Hotel', zh: '酒店', ja: 'ホテル' },
  resort: { vi: 'Resort', en: 'Resort', zh: '度假村', ja: 'リゾート' },
  apartment: { vi: 'Căn hộ', en: 'Apartment', zh: '公寓', ja: 'アパート' },
  bungalow: { vi: 'Bungalow', en: 'Bungalow', zh: '木屋', ja: 'バンガロー' },
  farmstay: { vi: 'Farmstay', en: 'Farmstay', zh: '农场民宿', ja: 'ファームステイ' },
  glamping: { vi: 'Glamping', en: 'Glamping', zh: '轻奢露营', ja: 'グランピング' },
  camping: { vi: 'Camping', en: 'Camping', zh: '露营', ja: 'キャンプ' },
  hostel: { vi: 'Hostel', en: 'Hostel', zh: '青旅', ja: 'ホステル' },
};

const ALL_AMENITIES: AmenityKey[] = [
  'wifi', 'pool', 'private_pool', 'bbq', 'kitchen', 'beachfront',
  'pet_friendly', 'accessible', 'parking', 'self_check_in', 'ev_charging',
  'breakfast', 'ac', 'mountain_view', 'sea_view', 'fireplace', 'workspace',
];

const ALL_STYLES: TravelStyle[] = [
  'couples', 'family', 'friends', 'solo', 'workation', 'luxury',
  'healing', 'adventure', 'pet_friendly', 'nature', 'beach', 'mountain',
];

function getBasePriceByCategory(cat: PropertyCategory, rng: () => number): number {
  switch (cat) {
    case 'hostel': return 280000 + Math.floor(rng() * 190000);
    case 'camping': return 380000 + Math.floor(rng() * 260000);
    case 'homestay': return 550000 + Math.floor(rng() * 950000);
    case 'apartment': return 690000 + Math.floor(rng() * 1100000);
    case 'bungalow': return 890000 + Math.floor(rng() * 1200000);
    case 'farmstay': return 780000 + Math.floor(rng() * 1100000);
    case 'glamping': return 1150000 + Math.floor(rng() * 1450000);
    case 'hotel': return 950000 + Math.floor(rng() * 2200000);
    case 'resort': return 2300000 + Math.floor(rng() * 3800000);
    case 'villa': return 2600000 + Math.floor(rng() * 4400000);
  }
}

function getPreferredMediaForDest(dest: Destination, idx: number): string[] {
  if (dest.slug === 'da-lat' || dest.slug === 'mang-den' || dest.slug === 'bao-loc') {
    return [MEDIA_ASSETS.dalatMist, MEDIA_ASSETS.sapaTerrace, MEDIA_ASSETS.hoianLantern];
  }
  if (dest.slug === 'phu-quoc' || dest.slug === 'vung-tau' || dest.slug === 'ho-tram' || dest.slug === 'mui-ne') {
    return [MEDIA_ASSETS.phuquocVilla, MEDIA_ASSETS.nhatrangOcean, MEDIA_ASSETS.heroCoast];
  }
  if (dest.slug === 'hoi-an' || dest.slug === 'hue' || dest.slug === 'ha-noi' || dest.slug === 'can-tho') {
    return [MEDIA_ASSETS.hoianLantern, MEDIA_ASSETS.nhatrangOcean, MEDIA_ASSETS.dalatMist];
  }
  if (dest.slug === 'nha-trang' || dest.slug === 'tp-hcm') {
    return [MEDIA_ASSETS.nhatrangOcean, MEDIA_ASSETS.phuquocVilla, MEDIA_ASSETS.heroCoast];
  }
  if (dest.slug === 'sa-pa' || dest.slug === 'ha-giang' || dest.slug === 'ninh-binh' || dest.slug === 'mai-chau') {
    return [MEDIA_ASSETS.sapaTerrace, MEDIA_ASSETS.dalatMist, MEDIA_ASSETS.heroCoast];
  }
  const offset = idx % LANDSCAPE_MEDIA_POOL.length;
  return [
    LANDSCAPE_MEDIA_POOL[offset],
    LANDSCAPE_MEDIA_POOL[(offset + 1) % LANDSCAPE_MEDIA_POOL.length],
    LANDSCAPE_MEDIA_POOL[(offset + 2) % LANDSCAPE_MEDIA_POOL.length],
  ];
}

function createRooms(
  propertyId: string,
  basePriceVnd: number,
  category: PropertyCategory,
  images: string[],
  count: number
): RoomType[] {
  const tiers = [
    { key: 'std', vi: 'Phòng Tiêu chuẩn', en: 'Standard Room', zh: '标准房', ja: 'スタンダード', mult: 1, guests: 2, beds: 1, sqm: 28 },
    { key: 'dlx', vi: 'Phòng Deluxe Hướng Đẹp', en: 'Deluxe View Suite', zh: '景观豪华房', ja: 'デラックスビュー', mult: 1.32, guests: 4, beds: 2, sqm: 42 },
    { key: 'fam', vi: 'Căn Gia đình / Nhóm', en: 'Family & Group Residence', zh: '家庭/团队套房', ja: 'ファミリースイート', mult: 1.72, guests: category === 'villa' ? 10 : 6, beds: 3, sqm: 78 },
  ];

  return tiers.slice(0, count).map((t, idx) => {
    const roomPrice = Math.round((basePriceVnd * t.mult) / 10000) * 10000;
    return {
      id: `${propertyId}-room-${idx + 1}`,
      propertyId,
      name: { vi: t.vi, en: t.en, zh: t.zh, ja: t.ja },
      description: {
        vi: 'Không gian sạch thoáng, ánh sáng tự nhiên, thiết kế tinh giản tiện nghi cho kỳ nghỉ ngắn ngày.',
        en: 'Airy sunlit layout with thoughtful amenities tailored for short-term leisure stays.',
        zh: '采光通透、简约舒适，专为短期休闲旅行打造。',
        ja: '自然光あふれる快適な空間で、短期滞在にぴったりの設備を備えています。',
      },
      maxGuests: t.guests,
      baseGuests: Math.max(2, t.guests - (t.guests >= 6 ? 2 : 0)),
      bedroomCount: t.beds,
      bathroomCount: Math.max(1, t.beds - (t.beds >= 3 ? 1 : 0)),
      bedConfiguration: {
        vi: `${t.beds} giường lớn`,
        en: `${t.beds} queen bed(s)`,
        zh: `${t.beds} 张大床`,
        ja: `クイーンベッド ${t.beds} 台`,
      },
      floorAreaSqm: t.sqm,
      basePriceVnd: roomPrice,
      weekendPriceVnd: Math.round((roomPrice * 1.18) / 10000) * 10000,
      inventoryCount: 2 + (idx % 4),
      breakfastIncluded: idx > 0 || category === 'resort' || category === 'hotel',
      freeCancellation: idx !== 0 || category !== 'hostel',
      image: images[idx % images.length],
      minStayNights: category === 'villa' || category === 'resort' ? 2 : 1,
      maxStayNights: 30,
      occupancyPolicy: {
        maxAdults: t.guests,
        maxChildren: Math.max(1, Math.floor(t.guests / 2)),
        maxTotalGuests: t.guests + (t.guests >= 4 ? 1 : 0),
        freeChildMaxAge: 5,
        childMaxAge: 11,
        extraBedAvailable: idx > 0 || category === 'villa' || category === 'resort',
        maxExtraBeds: idx > 0 ? 1 : 0,
        extraBedFeeVnd: 250000,
        extraAdultFeeVnd: category === 'villa' ? 250000 : 180000,
        extraChildFeeVnd: 120000,
      },
    };
  });
}

function createReviews(propertyId: string, rating: number, rng: () => number): ReviewItem[] {
  const authors = ['Lan Phương', 'Minh Trí', 'Kenji T.', 'Mei L.'];
  const comments: LocalizedText[] = [
    {
      vi: 'Không gian thực tế sáng và thoáng hơn ảnh xem trước, nhận phòng nhanh và rất yên tĩnh.',
      en: 'Brighter and calmer in person than expected, with smooth check-in and great natural light.',
      zh: '实景比预览图更明亮安静，入住非常顺利。',
      ja: '写真以上に明るく静かで、チェックインもスムーズでした。',
    },
    {
      vi: 'Vị trí thuận tiện đi ăn sáng và cà phê, chủ nhà hỗ trợ nhiệt tình. (Dữ liệu mô phỏng)',
      en: 'Easy access to morning coffee and local food spots. Warm host support. (Demo review)',
      zh: '步行可达早餐与咖啡馆，房东非常友善。（模拟评价）',
      ja: '朝食やカフェ巡りに便利な立地で、ホストの対応も丁寧でした。（デモ評価）',
    },
  ];
  return [0, 1].map((idx) => ({
    id: `${propertyId}-rev-${idx + 1}`,
    propertyId,
    authorName: authors[(Math.floor(rng() * authors.length) + idx) % authors.length],
    authorRole: 'Demo Traveller',
    rating: Math.min(5, Math.max(4.1, Number((rating + (idx === 0 ? 0.1 : -0.1)).toFixed(1)))),
    date: `2026-11-${String(12 + idx * 7).padStart(2, '0')}`,
    comment: comments[idx],
    categories: {
      cleanliness: Number((rating - 0.05).toFixed(1)),
      location: Number((rating + 0.05).toFixed(1)),
      value: Number((rating - 0.1).toFixed(1)),
      service: Number(Math.min(5, rating + 0.1).toFixed(1)),
    },
    isDemo: true,
  }));
}

/**
 * Deterministic generator supporting scalable counts (default 60 properties / 180 room types).
 */
export function generateSeedProperties(count = 60, seed = 20261220): Property[] {
  const rng = mulberry32(seed);
  const properties: Property[] = [];

  for (let i = 0; i < count; i++) {
    const dest = DESTINATIONS[i % DESTINATIONS.length];
    const category = i === 4
      ? 'villa'
      : i === 6
        ? 'homestay'
        : CATEGORY_CYCLE[i % CATEGORY_CYCLE.length];
    const prefix = FICTIONAL_PREFIXES[i % FICTIONAL_PREFIXES.length];
    const id = `prop-${i + 1}`;
    const catLabel = CATEGORY_LABEL[category];
    const nameVi = `${prefix} ${catLabel.vi} ${dest.name.vi}`;
    const nameEn = `${prefix} ${catLabel.en} ${dest.name.en}`;
    const nameZh = `${prefix} ${dest.name.zh} · ${dest.name.zh}`;
    const nameJa = `${prefix} ${dest.name.ja}・${dest.name.ja}`;
    const slug = `${slugify(`${prefix} ${category} ${dest.slug}`)}-${i + 1}`;

    const rawPrice = i === 6
      ? 680000
      : i === 4
        ? 4400000
        : Math.round(getBasePriceByCategory(category, rng) / 10000) * 10000;
    const discountPercent = i % 3 === 0 ? 12 + (i % 4) * 5 : i % 5 === 0 ? 10 : 0;
    const images = getPreferredMediaForDest(dest, i);
    const roomsCount = 3;
    const roomTypes = createRooms(id, rawPrice, category, images, roomsCount);

    const amenities = new Set<AmenityKey>(['wifi', 'ac', 'parking']);
    if (category === 'villa' || category === 'resort') amenities.add('pool');
    if (i === 4 || (category === 'villa' && i % 2 === 0)) amenities.add('private_pool');
    if (dest.categories.includes('beach') || i === 6) amenities.add('beachfront');
    if (dest.categories.includes('mountain')) amenities.add('mountain_view');
    if (dest.categories.includes('beach')) amenities.add('sea_view');
    if (i % 2 === 0) amenities.add('breakfast');
    if (i % 3 === 0) amenities.add('self_check_in');
    if (i % 4 === 0) amenities.add('kitchen');
    if (i % 5 === 0) amenities.add('bbq');
    if (i % 6 === 0) amenities.add('pet_friendly');
    if (i % 7 === 0) amenities.add('ev_charging');
    if (i % 8 === 0) amenities.add('accessible');
    if (dest.slug === 'da-lat' || dest.slug === 'sa-pa') amenities.add('fireplace');
    if (i % 3 === 1) amenities.add('workspace');
    // Keep TS happy with ALL_AMENITIES reference
    void ALL_AMENITIES;

    const travelStyles = Array.from(
      new Set<TravelStyle>([
        ...dest.categories.slice(0, 2),
        ALL_STYLES[i % ALL_STYLES.length],
      ])
    );

    const guestCap = i === 4 ? 12 : Math.max(...roomTypes.map((r) => r.maxGuests));
    const rating = Number((4.3 + rng() * 0.65).toFixed(1));
    const reviewCount = 28 + Math.floor(rng() * 340);
    const baseLat = dest.coordinates?.lat ?? 14.05;
    const baseLng = dest.coordinates?.lng ?? 108.27;

    properties.push({
      id,
      slug,
      name: { vi: nameVi, en: nameEn, zh: `${prefix} ${dest.name.zh}${catLabel.zh}`, ja: `${prefix} ${dest.name.ja}${catLabel.ja}` },
      category,
      destinationId: dest.id,
      destinationSlug: dest.slug,
      addressDescription: {
        vi: `Khu vực trung tâm ${dest.name.vi}, cách điểm tham quan chính khoảng ${(0.8 + (i % 5) * 0.9).toFixed(1)} km (địa chỉ mẫu Demo).`,
        en: `Quiet central pocket in ${dest.name.en}, approx. ${(0.8 + (i % 5) * 0.9).toFixed(1)} km from key sights (Demo address).`,
        zh: `位于${dest.name.zh}便利片区，距主要景点约 ${(0.8 + (i % 5) * 0.9).toFixed(1)} 公里（演示地址）。`,
        ja: `${dest.name.ja}中心エリア付近、主要スポットまで約 ${(0.8 + (i % 5) * 0.9).toFixed(1)} km（デモ住所）。`,
      },
      images,
      hasVideo: i % 2 === 0,
      videoPreviewId: i % 2 === 0 ? `reel-${(i % 12) + 1}` : undefined,
      roomTypes,
      amenities: Array.from(amenities),
      travelStyles,
      starRating: category === 'hotel' || category === 'resort' ? 4 + (i % 2) : undefined,
      guestCapacity: guestCap,
      bedroomCount: Math.max(...roomTypes.map((r) => r.bedroomCount)),
      bathroomCount: Math.max(...roomTypes.map((r) => r.bathroomCount)),
      bedConfiguration: roomTypes[0].bedConfiguration,
      floorAreaSqm: roomTypes[roomTypes.length - 1].floorAreaSqm,
      basePriceVnd: rawPrice,
      weekendPriceVnd: Math.round((rawPrice * 1.18) / 10000) * 10000,
      seasonalMultiplier: 1,
      discountPercent,
      cancellationPolicy: i % 3 === 0 ? 'flexible' : i % 3 === 1 ? 'moderate' : 'strict',
      freeCancellation: i % 3 !== 2,
      instantBooking: i % 4 !== 3,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      childrenPolicy: {
        vi: 'Trẻ em dưới 6 tuổi miễn phí khi ngủ chung giường cùng bố mẹ.',
        en: 'Children under 6 stay free when sharing existing bedding with parents.',
        zh: '6岁以下儿童与父母同住现有床铺免费。',
        ja: '6歳未満のお子様は添い寝無料です。',
      },
      petPolicy: {
        vi: amenities.has('pet_friendly')
          ? 'Chào đón thú cưng nhỏ dưới 10kg (vui lòng báo trước).'
          : 'Không tiếp nhận thú cưng trong không gian lưu trú này.',
        en: amenities.has('pet_friendly')
          ? 'Small pets under 10kg welcome with prior notice.'
          : 'Pets are not permitted at this property.',
        zh: amenities.has('pet_friendly') ? '提前告知可携带10kg以下小型宠物。' : '暂不支持携带宠物。',
        ja: amenities.has('pet_friendly') ? '事前連絡で10kg以下の小型ペット同伴可。' : 'ペット不可。',
      },
      extraGuestFeeVnd: category === 'villa' ? 250000 : 150000,
      cleaningFeeVnd: category === 'villa' ? 350000 : category === 'hostel' ? 0 : 120000,
      taxRatePercent: 8,
      minStayNights: 1,
      distanceToCenterKm: Number((0.6 + (i % 7) * 0.7).toFixed(1)),
      host: {
        id: `host-${(i % FICTIONAL_HOSTS.length) + 1}`,
        name: FICTIONAL_HOSTS[i % FICTIONAL_HOSTS.length],
        responseRate: 92 + (i % 8),
        yearsHosting: 2 + (i % 6),
        verified: true,
      },
      nearbyAttractions: dest.attractions,
      rating,
      reviewCount,
      reviews: createReviews(id, rating, rng),
      verificationStatus: 'demo_verified',
      isFeatured: i < 12,
      isUnique: category === 'glamping' || category === 'farmstay' || category === 'bungalow' || i % 7 === 0,
      isWeekendPick: ['da-lat', 'vung-tau', 'ho-tram', 'tam-dao', 'ninh-binh', 'hoi-an'].includes(dest.slug),
      promotionExpiresAt: discountPercent > 0 ? new Date(Date.now() + (2 + (i % 10)) * 86400000).toISOString() : undefined,
      remainingDemoInventory: 1 + (i % 5),
      isDemo: true,
      coordinates: {
        lat: Number((baseLat + (rng() - 0.5) * 0.08).toFixed(4)),
        lng: Number((baseLng + (rng() - 0.5) * 0.08).toFixed(4)),
      },
    });
  }

  return properties;
}

export const PROPERTIES: Property[] = generateSeedProperties(60);

/**
 * Scalable seed generator helpers matching project spec (300 stays / 900 rooms / etc.).
 * Available for load testing or extended catalog demos without inflating initial bundle payload.
 */
export function generateExtendedCatalogStats() {
  return {
    loadedProperties: PROPERTIES.length,
    loadedRoomTypes: PROPERTIES.reduce((acc, p) => acc + p.roomTypes.length, 0),
    scalableTargets: {
      properties: 300,
      roomTypes: 900,
      attractions: 500,
      restaurants: 200,
      coffeeShops: 200,
      experiences: 100,
      itineraries: 50,
      promotions: 30,
    },
  };
}
