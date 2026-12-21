import type { CuratedCollection, Property } from '@/types';
import { MEDIA_ASSETS } from '@/config/media';
import { PROPERTIES } from './propertiesSeed';

interface CollectionDefinition extends Omit<CuratedCollection, 'propertyIds' | 'featuredDestinationSlugs'> {
  predicate: (p: Property) => boolean;
}

const DEFINITIONS: CollectionDefinition[] = [
  {
    id: 'col-private-pool-villas',
    slug: 'private-pool-villas',
    title: {
      vi: 'Villa hồ bơi riêng',
      en: 'Private Pool Villas',
      zh: '私人泳池别墅',
      ja: 'プライベートプール付きヴィラ',
    },
    description: {
      vi: 'Chỉ tuyển chọn các villa thực tế có thuộc tính hồ bơi riêng cho kỳ nghỉ riêng tư cùng gia đình hoặc nhóm bạn.',
      en: 'Strictly curated villas tagged with private pools for secluded family or group getaways.',
      zh: '严格筛选自带私人泳池的别墅，适合家庭或好友私密度假。',
      ja: 'プライベートプール設備を持つヴィラのみを厳選。',
    },
    coverImage: MEDIA_ASSETS.phuquocVilla,
    criteriaSummary: {
      vi: 'Loại hình Villa · Tiện nghi hồ bơi riêng',
      en: 'Villa category · Private pool amenity',
      zh: '别墅 · 私人泳池',
      ja: 'ヴィラ · プライベートプール',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Nhận villa & bơi chiều', en: 'Check-in & afternoon swim', zh: '入住与泳池时光', ja: 'チェックインとプール' }, note: { vi: 'Thư giãn bên hồ bơi riêng và chuẩn bị tiệc tối BBQ.', en: 'Unwind poolside and prepare an evening BBQ.', zh: '泳池边放松并准备晚间烧烤。', ja: 'プールサイドでのんびり。' } },
      { day: 2, title: { vi: 'Khám phá địa phương nhẹ nhàng', en: 'Calm local outing', zh: '轻松周边游', ja: '近隣散策' }, note: { vi: 'Đi cà phê sáng, quay về nghỉ ngơi trưa.', en: 'Morning coffee and slow afternoon rest.', zh: '早间咖啡与午后休憩。', ja: '朝カフェとゆったり午後。' } },
    ],
    relatedCollectionSlugs: ['beachfront-stays', 'family-resorts', 'weekend-group-villas'],
    predicate: (p) => p.category === 'villa' && p.amenities.includes('private_pool'),
  },
  {
    id: 'col-beachfront-stays',
    slug: 'beachfront-stays',
    title: {
      vi: 'Chỗ nghỉ gần biển',
      en: 'Beachfront Escapes',
      zh: '海滨度假住宿',
      ja: 'ビーチフロントステイ',
    },
    description: {
      vi: 'Các lưu trú gắn thẻ gần biển để bạn dễ dàng đón bình minh và dạo bờ cát mỗi sáng.',
      en: 'Properties verified with beachfront tags for effortless ocean mornings.',
      zh: '带有近海标签的优选住宿，轻松迎接海上日出。',
      ja: 'ビーチフロント属性を備えた海辺の宿泊先。',
    },
    coverImage: MEDIA_ASSETS.nhatrangOcean,
    criteriaSummary: {
      vi: 'Tiện nghi gần biển (beachfront)',
      en: 'Beachfront amenity tag',
      zh: '海滨直达标签',
      ja: 'ビーチフロント',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Dạo biển hoàng hôn', en: 'Sunset shoreline walk', zh: '日落海边漫步', ja: '夕暮れビーチ散歩' }, note: { vi: 'Thưởng thức hải sản tươi gần khu lưu trú.', en: 'Fresh coastal seafood near your stay.', zh: '品尝当地新鲜海鲜。', ja: '新鮮な海の幸を堪能。' } },
      { day: 2, title: { vi: 'Bình minh trên cát', en: 'Sunrise by the sea', zh: '海上日出', ja: '朝の海辺' }, note: { vi: 'Chèo SUP hoặc thư giãn bên bờ biển.', en: 'Paddleboarding or quiet seaside coffee.', zh: '桨板或海边咖啡。', ja: '朝のSUPまたは海辺カフェ。' } },
    ],
    relatedCollectionSlugs: ['private-pool-villas', 'couple-romantic', 'budget-homestays'],
    predicate: (p) => p.amenities.includes('beachfront'),
  },
  {
    id: 'col-mountain-mist',
    slug: 'mountain-mist-retreats',
    title: {
      vi: 'Nghỉ dưỡng hướng núi & săn mây',
      en: 'Mountain & Mist Retreats',
      zh: '山景云海隐居',
      ja: '山景・雲海リトリート',
    },
    description: {
      vi: 'Không gian thoáng đãng hướng núi tại cao nguyên và miền núi phía Bắc.',
      en: 'Crisp highland escapes tagged with mountain views across Vietnam.',
      zh: '拥有山景视野的高原与北部山谷度假空间。',
      ja: '山景ビューを楽しめる高原・山岳ステイ。',
    },
    coverImage: MEDIA_ASSETS.dalatMist,
    criteriaSummary: {
      vi: 'Tiện nghi hướng núi (mountain_view)',
      en: 'Mountain view amenity tag',
      zh: '山景标签',
      ja: 'マウンテンビュー',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Cà phê sương sớm', en: 'Misty hill coffee', zh: '晨雾山间咖啡', ja: '朝霧カフェ' }, note: { vi: 'Check-in nghỉ ngơi đón gió lạnh.', en: 'Check in and enjoy cool highland air.', zh: '入住感受凉爽山风。', ja: '涼しい空気を満喫。' } },
      { day: 2, title: { vi: 'Đi bộ ngắm thung lũng', en: 'Valley ridge walk', zh: '山谷漫步', ja: '渓谷ウォーク' }, note: { vi: 'Quay về sưởi ấm hoặc BBQ chiều.', en: 'Evening warmth by the garden.', zh: '傍晚庭院小聚。', ja: '夕方のリラックスタイム。' } },
    ],
    relatedCollectionSlugs: ['glamping-nature', 'healing-slow-travel', 'fireplace-cozy'],
    predicate: (p) => p.amenities.includes('mountain_view'),
  },
  {
    id: 'col-glamping-nature',
    slug: 'glamping-nature',
    title: {
      vi: 'Glamping & sống chậm giữa thiên nhiên',
      en: 'Glamping & Nature Camps',
      zh: '轻奢露营与自然',
      ja: 'グランピング＆自然体験',
    },
    description: {
      vi: 'Các điểm glamping, camping và farmstay thực thụ cho cuối tuần tách khỏi nhịp sống phố thị.',
      en: 'Real glamping, camping, and farmstay retreats built for unplugging.',
      zh: '精选轻奢露营、露营与农场民宿，远离城市喧嚣。',
      ja: 'グランピング・キャンプ・ファームステイを厳選。',
    },
    coverImage: MEDIA_ASSETS.sapaTerrace,
    criteriaSummary: {
      vi: 'Loại hình Glamping / Camping / Farmstay',
      en: 'Glamping, Camping, or Farmstay category',
      zh: '轻奢露营 / 露营 / 农场民宿',
      ja: 'グランピング / キャンプ / ファームステイ',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Cắm trại & nướng BBQ', en: 'Camp check-in & BBQ', zh: '入营与露营烧烤', ja: 'チェックインとBBQ' }, note: { vi: 'Ngắm sao trời đêm yên tĩnh.', en: 'Quiet stargazing after dinner.', zh: '晚餐后静享星空。', ja: '静かな星空観察。' } },
      { day: 2, title: { vi: 'Đón nắng sớm', en: 'Morning farm walk', zh: '清晨田园漫步', ja: '朝の自然散策' }, note: { vi: 'Ăn sáng nhẹ giữa thiên nhiên.', en: 'Fresh breakfast outdoors.', zh: '户外清爽早餐。', ja: '屋外での朝食。' } },
    ],
    relatedCollectionSlugs: ['mountain-mist-retreats', 'pet-friendly-stays', 'budget-homestays'],
    predicate: (p) => p.category === 'glamping' || p.category === 'camping' || p.category === 'farmstay',
  },
  {
    id: 'col-workation-friendly',
    slug: 'workation-ready',
    title: {
      vi: 'Workation làm việc từ xa',
      en: 'Workation-Ready Stays',
      zh: '旅居办公优选',
      ja: 'ワーケーション向けステイ',
    },
    description: {
      vi: 'Chỗ nghỉ có Wi-Fi tốc độ cao, bàn làm việc và không gian yên tĩnh được gắn thẻ rõ ràng.',
      en: 'Properties tagged with dedicated workspaces, fast Wi-Fi, and workation suitability.',
      zh: '明确配备办公桌、高速网络与适合旅居办公的房源。',
      ja: '高速Wi-Fiとワークスペースを備えたワーケーション向け宿泊先。',
    },
    coverImage: MEDIA_ASSETS.hoianLantern,
    criteriaSummary: {
      vi: 'Tiện nghi bàn làm việc + Wi-Fi + workation_friendly',
      en: 'Workspace + Wi-Fi + workation-friendly tag',
      zh: '办公桌 + Wi-Fi + 旅居办公',
      ja: 'ワークスペース + Wi-Fi',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Setup góc làm việc sáng', en: 'Morning work sprint', zh: '上午专注办公', ja: '午前のリモートワーク' }, note: { vi: 'Chiều dạo phố và thưởng thức cà phê địa phương.', en: 'Explore local cafés after 5 PM.', zh: '傍晚探索当地咖啡馆。', ja: '夕方は地元カフェへ。' } },
    ],
    relatedCollectionSlugs: ['city-stays', 'lake-view-calm', 'healing-slow-travel'],
    predicate: (p) => p.amenities.includes('workation_friendly') && p.amenities.includes('workspace'),
  },
  {
    id: 'col-family-resorts',
    slug: 'family-friendly-escapes',
    title: {
      vi: 'Nghỉ dưỡng cho cả gia đình',
      en: 'Family-Friendly Escapes',
      zh: '亲子家庭度假精选',
      ja: 'ファミリー向けステイ',
    },
    description: {
      vi: 'Không gian rộng rãi, sức chứa lớn từ 6 khách trở lên và thân thiện với trẻ nhỏ.',
      en: 'Spacious stays sleeping 6+ guests with verified family-friendly tags.',
      zh: '空间宽敞、可住 6 人以上并适合亲子同行的住宿。',
      ja: '6名以上宿泊可能でファミリー歓迎の広々とした宿泊先。',
    },
    coverImage: MEDIA_ASSETS.phuquocVilla,
    criteriaSummary: {
      vi: 'Tiện nghi family_friendly · Sức chứa ≥ 6 khách',
      en: 'Family-friendly tag · Capacity ≥ 6 guests',
      zh: '亲子友好 · 容量≥6人',
      ja: 'ファミリー向け・定員6名以上',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Vui chơi tại chỗ nghỉ', en: 'Family resort afternoon', zh: '酒店亲子时光', ja: '滞在先でのんびり' }, note: { vi: 'Nghỉ ngơi thư giãn cho ông bà và trẻ nhỏ.', en: 'Gentle pacing suited to all ages.', zh: '节奏轻松适合全家。', ja: '全世代に優しいペース。' } },
    ],
    relatedCollectionSlugs: ['private-pool-villas', 'weekend-group-villas', 'beachfront-stays'],
    predicate: (p) => p.amenities.includes('family_friendly') && p.guestCapacity >= 6,
  },
  {
    id: 'col-pet-friendly',
    slug: 'pet-friendly-stays',
    title: {
      vi: 'Mang theo thú cưng',
      en: 'Pet-Friendly Stays',
      zh: '宠物友好住宿',
      ja: 'ペット同伴OKの宿',
    },
    description: {
      vi: 'Tuyển chọn đúng những chỗ nghỉ xác nhận cho phép thú cưng trong dữ liệu NTrip.',
      en: 'Only stays explicitly configured with pet-friendly policies.',
      zh: '仅包含明确允许携带宠物的住宿。',
      ja: 'ペット同伴許可ポリシーを持つ宿泊先のみを掲載。',
    },
    coverImage: MEDIA_ASSETS.dalatMist,
    criteriaSummary: {
      vi: 'Chính sách & tiện nghi pet_friendly',
      en: 'Pet-friendly amenity & policy',
      zh: '宠物友好政策与标签',
      ja: 'ペット可ポリシー',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Dạo vườn & cà phê sân mở', en: 'Garden walk & open café', zh: '花园散步与露天咖啡', ja: 'お庭散歩とテラスカフェ' }, note: { vi: 'Vui lòng báo trước kích thước bé cưng khi đặt.', en: 'Share pet details prior to check-in.', zh: '请提前告知宠物体型。', ja: '事前にペット情報を連絡。' } },
    ],
    relatedCollectionSlugs: ['glamping-nature', 'mountain-mist-retreats', 'family-friendly-escapes'],
    predicate: (p) => p.amenities.includes('pet_friendly'),
  },
  {
    id: 'col-budget-homestays',
    slug: 'under-1m-gems',
    title: {
      vi: 'Lưu trú đẹp dưới 1 triệu/đêm',
      en: 'Great Stays Under 1M VND',
      zh: '百万越盾内高性价比住宿',
      ja: '100万VND以下のお得ステイ',
    },
    description: {
      vi: 'Các chỗ nghỉ có giá gốc mỗi đêm dưới 1.000.000đ và điểm đánh giá từ 4.4 trở lên.',
      en: 'Well-rated stays (4.4+) priced under 1,000,000 VND per night base rate.',
      zh: '基础房价低于 100 万越南盾且评分 4.4+ 的精选住宿。',
      ja: '基本料金100万VND以下・評価4.4以上の高コスパ宿。',
    },
    coverImage: MEDIA_ASSETS.hoianLantern,
    criteriaSummary: {
      vi: 'Giá gốc < 1.000.000đ · Đánh giá ≥ 4.4',
      en: 'Base rate < 1M VND · Rating ≥ 4.4',
      zh: '基础价<100万VND · 评分≥4.4',
      ja: '基本料金<100万VND・評価≥4.4',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Khám phá quán ăn bản địa', en: 'Local street food route', zh: '地道街头美食', ja: 'ローカルグルメ巡り' }, note: { vi: 'Tiết kiệm chi phí phòng để trải nghiệm nhiều hơn.', en: 'Spend less on rooms, more on local tastes.', zh: '省下房费体验更多美食。', ja: '宿代を抑えて食と体験を充実。' } },
    ],
    relatedCollectionSlugs: ['solo-friendly', 'beachfront-stays', 'glamping-nature'],
    predicate: (p) => p.basePriceVnd < 1000000 && p.rating >= 4.4,
  },
  {
    id: 'col-luxury-resorts',
    slug: 'luxury-resorts',
    title: {
      vi: 'Resort cao cấp 4–5 sao',
      en: '4–5 Star Luxury Resorts',
      zh: '高端四五星度假村',
      ja: '4〜5つ星ラグジュアリーリゾート',
    },
    description: {
      vi: 'Kỳ nghỉ thư giãn trọn gói tại các khu resort có xếp hạng sao và hồ bơi tiêu chuẩn.',
      en: 'Full-service resorts featuring pools, breakfast, and 4–5 star ratings.',
      zh: '配备泳池与早餐的四五星级度假村体验。',
      ja: 'プール・朝食付きの4〜5つ星リゾートステイ。',
    },
    coverImage: MEDIA_ASSETS.heroCoast,
    criteriaSummary: {
      vi: 'Loại hình Resort · Hạng sao ≥ 4',
      en: 'Resort category · 4+ stars',
      zh: '度假村 · 4星以上',
      ja: 'リゾート・4つ星以上',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Spa & hồ bơi vô cực', en: 'Pool & slow resort living', zh: '泳池与慢节奏度假', ja: 'プールとスパ時間' }, note: { vi: 'Thưởng thức bữa sáng tự chọn sáng hôm sau.', en: 'Buffet breakfast included on morning two.', zh: '次日享受丰盛早餐。', ja: '翌朝は朝食をゆっくり満喫。' } },
    ],
    relatedCollectionSlugs: ['private-pool-villas', 'couple-romantic', 'family-friendly-escapes'],
    predicate: (p) => p.category === 'resort' && (p.starRating ?? 0) >= 4,
  },
  {
    id: 'col-couple-romantic',
    slug: 'couple-romantic',
    title: {
      vi: 'Chuyến đi lãng mạn cho cặp đôi',
      en: 'Romantic Couple Escapes',
      zh: '情侣浪漫之旅',
      ja: 'カップル向けロマンチック旅',
    },
    description: {
      vi: 'Những góc nghỉ yên tĩnh, thẩm mỹ tinh tế dành riêng cho hai người.',
      en: 'Intimate, design-forward retreats suited for two travellers.',
      zh: '静谧雅致、适合二人世界的精选住所。',
      ja: '二人で過ごす静かで洗練された宿泊先。',
    },
    coverImage: MEDIA_ASSETS.hoianLantern,
    criteriaSummary: {
      vi: 'Phong cách cặp đôi (couples) · Đánh giá ≥ 4.5',
      en: 'Couples style · Rating ≥ 4.5',
      zh: '情侣风格 · 评分≥4.5',
      ja: 'カップルスタイル・評価≥4.5',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Bữa tối riêng tư dưới ánh đèn', en: 'Quiet evening dinner', zh: '静谧晚餐时光', ja: '静かな夜のディナー' }, note: { vi: 'Dạo bước nhẹ nhàng sau bữa tối.', en: 'Evening stroll nearby.', zh: '饭后悠闲散步。', ja: '食後のんびりお散歩。' } },
    ],
    relatedCollectionSlugs: ['healing-slow-travel', 'fireplace-cozy', 'beachfront-stays'],
    predicate: (p) => p.travelStyles.includes('couples') && p.rating >= 4.5,
  },
  {
    id: 'col-healing-slow-travel',
    slug: 'healing-slow-travel',
    title: {
      vi: 'Healing & tái tạo năng lượng',
      en: 'Healing & Slow Travel',
      zh: '治愈系慢旅行',
      ja: 'ヒーリング＆スロー旅',
    },
    description: {
      vi: 'Không gian xanh mát, ít ồn ào giúp bạn nạp lại năng lượng sau những ngày bận rộn.',
      en: 'Restorative, peaceful properties tagged for healing and slow travel.',
      zh: '静谧绿意空间，适合放慢脚步疗愈身心。',
      ja: '心身を整える穏やかなヒーリングステイ。',
    },
    coverImage: MEDIA_ASSETS.dalatMist,
    criteriaSummary: {
      vi: 'Phong cách healing hoặc nature',
      en: 'Healing or Nature travel style',
      zh: '治愈 / 自然旅行风格',
      ja: 'ヒーリング / 自然スタイル',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Tách màn hình & đọc sách', en: 'Digital detox afternoon', zh: '远离屏幕静享阅读', ja: 'デジタルデトックス' }, note: { vi: 'Thưởng trà chiều bên ban công.', en: 'Afternoon tea with valley views.', zh: '阳台午后品茶。', ja: 'バルコニーでティータイム。' } },
    ],
    relatedCollectionSlugs: ['mountain-mist-retreats', 'lake-view-calm', 'glamping-nature'],
    predicate: (p) => p.travelStyles.includes('healing'),
  },
  {
    id: 'col-lake-view-calm',
    slug: 'lake-view-calm',
    title: {
      vi: 'View hồ yên ả',
      en: 'Calm Lake View Stays',
      zh: '静谧湖景住宿',
      ja: 'レイクビューの静かな宿',
    },
    description: {
      vi: 'Các lưu trú được gắn thẻ hướng hồ thực sự tại Đà Lạt, Ninh Bình, Hà Nội và Bảo Lộc.',
      en: 'Properties explicitly tagged with lake views for tranquil mornings.',
      zh: '带有湖景标签的优选房源，享受宁静水景清晨。',
      ja: 'レイクビュー設備を持つ穏やかな宿泊先。',
    },
    coverImage: MEDIA_ASSETS.dalatMist,
    criteriaSummary: {
      vi: 'Tiện nghi hướng hồ (lake_view)',
      en: 'Lake view amenity tag',
      zh: '湖景标签',
      ja: 'レイクビュー',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Đạp xe ven hồ buổi sớm', en: 'Morning lakeside ride', zh: '清晨环湖骑行', ja: '朝の湖畔サイクリング' }, note: { vi: 'Uống cà phê nóng nhìn mặt nước tĩnh.', en: 'Warm coffee beside calm water.', zh: '湖畔暖心咖啡。', ja: '静かな水辺でコーヒー。' } },
    ],
    relatedCollectionSlugs: ['mountain-mist-retreats', 'healing-slow-travel', 'workation-ready'],
    predicate: (p) => p.amenities.includes('lake_view'),
  },
  {
    id: 'col-city-stays',
    slug: 'modern-city-stays',
    title: {
      vi: 'Lưu trú trung tâm thành phố',
      en: 'Modern City Breaks',
      zh: '现代城市中心住宿',
      ja: 'モダンシティステイ',
    },
    description: {
      vi: 'Khách sạn và căn hộ tiện nghi view phố, dễ dàng kết nối ẩm thực và điểm hẹn nội đô.',
      en: 'City-view hotels and apartments close to urban dining and culture.',
      zh: '城市景观酒店与公寓，轻松连接美食与商圈。',
      ja: 'シティビューを楽しめる都市型ホテル・アパート。',
    },
    coverImage: MEDIA_ASSETS.nhatrangOcean,
    criteriaSummary: {
      vi: 'Tiện nghi hướng phố (city_view)',
      en: 'City view amenity tag',
      zh: '城景标签',
      ja: 'シティビュー',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Food tour & rooftop tối', en: 'City dining & night lights', zh: '城市美食与夜景', ja: '街歩きグルメと夜景' }, note: { vi: 'Tự nhận phòng linh hoạt.', en: 'Flexible self check-in.', zh: '灵活自助入住。', ja: 'スマートチェックイン対応。' } },
    ],
    relatedCollectionSlugs: ['workation-ready', 'under-1m-gems', 'couple-romantic'],
    predicate: (p) => p.amenities.includes('city_view'),
  },
  {
    id: 'col-fireplace-cozy',
    slug: 'cozy-fireplace-nights',
    title: {
      vi: 'Đêm lạnh ấm áp bên lò sưởi',
      en: 'Cozy Fireplace Nights',
      zh: '暖心壁炉之夜',
      ja: '暖炉のある心地よい宿',
    },
    description: {
      vi: 'Chỗ nghỉ vùng cao có tiện nghi lò sưởi cho buổi tối Đà Lạt và Sa Pa se lạnh.',
      en: 'Highland stays tagged with fireplaces for chilly evenings in Da Lat and Sa Pa.',
      zh: '大叻与沙坝配备壁炉的温暖山居。',
      ja: 'ダラットやサパの肌寒い夜にぴったりな暖炉付きの宿。',
    },
    coverImage: MEDIA_ASSETS.sapaTerrace,
    criteriaSummary: {
      vi: 'Tiện nghi lò sưởi (fireplace)',
      en: 'Fireplace amenity tag',
      zh: '壁炉标签',
      ja: '暖炉付き',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Lẩu nóng & trà ấm tối', en: 'Hotpot & fireplace evening', zh: '暖心火锅与壁炉夜', ja: '鍋料理と暖炉の夜' }, note: { vi: 'Mang theo áo ấm cho sáng sớm.', en: 'Pack a light jacket for dawn.', zh: '早晚备件保暖外套。', ja: '朝晩用に羽織を持参。' } },
    ],
    relatedCollectionSlugs: ['mountain-mist-retreats', 'couple-romantic', 'healing-slow-travel'],
    predicate: (p) => p.amenities.includes('fireplace'),
  },
  {
    id: 'col-bbq-group-villas',
    slug: 'weekend-group-villas',
    title: {
      vi: 'Cuối tuần BBQ cho nhóm bạn',
      en: 'Weekend BBQ & Group Stays',
      zh: '周末好友烧烤聚会',
      ja: '週末BBQ＆グループステイ',
    },
    description: {
      vi: 'Chỗ nghỉ có sân BBQ ngoài trời và sức chứa từ 4 khách trở lên cho những buổi tụ họp.',
      en: 'Group-ready stays equipped with outdoor BBQ spaces.',
      zh: '配备户外烧烤区、适合好友聚会的房源。',
      ja: '屋外BBQ設備付きでグループ旅行におすすめの宿。',
    },
    coverImage: MEDIA_ASSETS.phuquocVilla,
    criteriaSummary: {
      vi: 'Tiện nghi BBQ · Sức chứa ≥ 4 khách',
      en: 'Outdoor BBQ amenity · Capacity ≥ 4 guests',
      zh: '烧烤设施 · 容量≥4人',
      ja: 'BBQ設備・定員4名以上',
    },
    suggestedItinerary: [
      { day: 1, title: { vi: 'Tiệc nướng sân vườn', en: 'Backyard BBQ night', zh: '庭院烧烤夜', ja: 'ガーデンBBQナイト' }, note: { vi: 'Giữ trật tự sau 22:30 theo nội quy.', en: 'Observe quiet hours after 22:30.', zh: '22:30后保持安静。', ja: '22:30以降は静かに過ごすルール。' } },
    ],
    relatedCollectionSlugs: ['private-pool-villas', 'family-friendly-escapes', 'pet-friendly-stays'],
    predicate: (p) => p.amenities.includes('bbq') && p.guestCapacity >= 4,
  },
];

export const CURATED_COLLECTIONS: CuratedCollection[] = DEFINITIONS.map((def) => {
  const matched = PROPERTIES.filter(def.predicate);
  const featuredDestinationSlugs = Array.from(new Set(matched.map((p) => p.destinationSlug))).slice(0, 6);
  const { predicate: _pred, ...rest } = def;
  void _pred;
  return {
    ...rest,
    propertyIds: matched.map((p) => p.id),
    featuredDestinationSlugs,
  };
});

export function getCollectionBySlug(slug: string): CuratedCollection | undefined {
  return CURATED_COLLECTIONS.find((c) => c.slug === slug);
}
