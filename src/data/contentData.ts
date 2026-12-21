import type { DealItem, ExperienceItem, ReelItem } from '@/types';
import { MEDIA_ASSETS, VERTICAL_MEDIA_POOL } from '@/config/media';
import { PROPERTIES } from './propertiesSeed';

const FUTURE_DAYS = (days: number) => new Date(Date.now() + days * 86400000).toISOString();

export const DEMO_DEALS: DealItem[] = [
  {
    id: 'deal-1',
    code: 'NTRIP10',
    title: { vi: 'Giảm 10% đơn đặt phòng đầu tiên', en: '10% off your first demo stay', zh: '首单演示立减 10%', ja: '初回デモ予約 10% OFF' },
    description: { vi: 'Áp dụng cho mọi điểm đến, giảm tối đa 500.000đ.', en: 'Valid across destinations, up to 500,000 VND off.', zh: '适用所有目的地，最高减 50 万越南盾。', ja: '全エリア対象、最大 500,000 VND 割引。' },
    discountType: 'percent',
    discountValue: 10,
    minSpendVnd: 600000,
    maxDiscountVnd: 500000,
    expiresAt: FUTURE_DAYS(14),
    remainingDemoCount: 42,
    allowStackWithPropertyPromo: true,
  },
  {
    id: 'deal-2',
    code: 'HELLO200',
    title: { vi: 'Ưu đãi 200.000đ cuối tuần', en: '200,000 VND weekend boost', zh: '周末立减 20 万越南盾', ja: '週末 200,000 VND 割引' },
    description: { vi: 'Áp dụng cho đơn từ 1.200.000đ trở lên.', en: 'Valid on stays of 1,200,000 VND or more.', zh: '满 120 万越南盾可用。', ja: '1,200,000 VND 以上のご予約で利用可能。' },
    discountType: 'fixed',
    discountValue: 200000,
    minSpendVnd: 1200000,
    maxDiscountVnd: 200000,
    expiresAt: FUTURE_DAYS(5),
    remainingDemoCount: 18,
    allowStackWithPropertyPromo: true,
  },
  {
    id: 'deal-3',
    code: 'DALAT15',
    title: { vi: 'Mùa sương Đà Lạt -15%', en: 'Da Lat misty escape -15%', zh: '大叻雾季专享 85 折', ja: 'ダラット高原 15% OFF' },
    description: { vi: 'Chỉ áp dụng cho chỗ nghỉ tại Đà Lạt, giảm tối đa 600.000đ.', en: 'Valid for Da Lat stays, up to 600,000 VND off.', zh: '仅限大叻住宿，最高减 60 万越南盾。', ja: 'ダラット対象、最大 600,000 VND 割引。' },
    discountType: 'percent',
    discountValue: 15,
    minSpendVnd: 800000,
    maxDiscountVnd: 600000,
    expiresAt: FUTURE_DAYS(10),
    remainingDemoCount: 9,
    destinationSlug: 'da-lat',
    allowStackWithPropertyPromo: false,
  },
  {
    id: 'deal-4',
    code: 'BEACH300',
    title: { vi: 'Vi vu biển xanh -300.000đ', en: 'Coastal escape 300k VND off', zh: '海岛假期立减 30 万', ja: 'ビーチ旅 300,000 VND 割引' },
    description: { vi: 'Áp dụng cho đơn từ 2.000.000đ trở lên.', en: 'Valid on stays from 2,000,000 VND.', zh: '满 200 万越南盾可用。', ja: '2,000,000 VND 以上のご予約対象。' },
    discountType: 'fixed',
    discountValue: 300000,
    minSpendVnd: 2000000,
    maxDiscountVnd: 300000,
    expiresAt: FUTURE_DAYS(7),
    remainingDemoCount: 15,
    allowStackWithPropertyPromo: true,
  },
  {
    id: 'deal-5',
    code: 'EXPIRED50',
    title: { vi: 'Mã đã hết hạn (Demo Scenario H)', en: 'Expired demo voucher (Scenario H)', zh: '已过期演示券（场景 H）', ja: '期限切れデモクーポン（シナリオ H）' },
    description: { vi: 'Dùng để kiểm thử từ chối mã ưu đãi hết hạn.', en: 'Used to verify expired voucher rejection.', zh: '用于验证过期优惠券拒绝逻辑。', ja: '期限切れクーポンの検証用。' },
    discountType: 'fixed',
    discountValue: 500000,
    minSpendVnd: 500000,
    maxDiscountVnd: 500000,
    expiresAt: FUTURE_DAYS(-10),
    remainingDemoCount: 5,
    allowStackWithPropertyPromo: true,
  },
];

import type { ReelCategory } from '@/types';
import { DEMO_CREATORS } from './creatorsData';
import { DESTINATIONS } from './destinations';

const ALL_REEL_CATEGORIES: ReelCategory[] = [
  'stay',
  'villa',
  'luxury',
  'food',
  'coffee',
  'experience',
  'adventure',
  'hidden_gems',
  'budget',
  'couple',
  'family',
  'local_life',
];

function buildSampleVtt(title: string, place: string, lang: 'vi' | 'en' | 'zh' | 'ja'): string {
  const lines = {
    vi: [
      `Chào buổi sáng tại ${place}.`,
      `Góc nhìn thực tế tại ${title}.`,
      'Kiểm tra phòng trống và giá demo ngay trên NTrip.',
    ],
    en: [
      `Morning light across ${place}.`,
      `Story preview inside ${title}.`,
      'Check live demo availability and pricing on NTrip.',
    ],
    zh: [
      `${place} 的清晨微光。`,
      `${title} 实景故事预览。`,
      '在 NTrip 查看实时演示房态与价格。',
    ],
    ja: [
      `${place} の穏やかな朝。`,
      `${title} のストーリープレビュー。`,
      'NTrip で空室とデモ料金を確認できます。',
    ],
  }[lang];

  return [
    'WEBVTT',
    '',
    '1',
    '00:00:00.000 --> 00:00:05.000',
    lines[0],
    '',
    '2',
    '00:00:05.000 --> 00:00:11.000',
    lines[1],
    '',
    '3',
    '00:00:11.000 --> 00:00:18.000',
    lines[2],
  ].join('\n');
}

export const DEMO_REELS: ReelItem[] = PROPERTIES.slice(0, 12).map((prop, idx) => {
  const creator = DEMO_CREATORS[idx % DEMO_CREATORS.length];
  const dest = DESTINATIONS.find((d) => d.slug === prop.destinationSlug);
  const category = ALL_REEL_CATEGORIES[idx % ALL_REEL_CATEGORIES.length];
  const isCarousel = idx % 3 === 1 && prop.images.length >= 2;
  const durationSec = 18 + (idx % 4) * 6;
  const baseViews = 8200 + idx * 2400;
  const baseLikes = 420 + idx * 135;
  const slug = `${prop.slug}-story-${idx + 1}`;
  const publishedDate = new Date(Date.now() - (14 - idx) * 86400000).toISOString();
  const hashtags = {
    vi: ['#NTripDemo', `#${prop.destinationSlug.replace(/-/g, '')}`, `#${category}`, '#XemLaThich'],
    en: ['#NTripDemo', `#${prop.destinationSlug.replace(/-/g, '')}`, `#${category}`, '#TravelStory'],
    zh: ['#NTrip演示', `#${category}`, '#旅行灵感'],
    ja: ['#NTripデモ', `#${category}`, '#旅ストーリー'],
  };
  const caption = {
    vi: `Bình minh yên bình tại ${prop.name.vi}. Xem là thích, thích là đi cùng NTrip.`,
    en: `Quiet morning light at ${prop.name.en}. See it. Love it. Go with NTrip.`,
    zh: `${prop.name.zh}的清晨光影。一眼心动，说走就走。`,
    ja: `${prop.name.ja}の静かな朝。見て、ときめいて、旅に出よう。`,
  };
  const sponsorshipStatus =
    creator.creatorType === 'sponsored_creator'
      ? 'sponsored'
      : creator.creatorType === 'ntrip_editorial'
        ? 'editorial'
        : creator.creatorType === 'property_host'
          ? 'partner_hosted'
          : 'organic';

  return {
    id: `reel-${idx + 1}`,
    slug,
    creatorId: creator.id,
    creatorType: creator.creatorType,
    propertyId: prop.id,
    destinationId: dest?.id ?? prop.destinationId,
    destinationSlug: prop.destinationSlug,
    relatedPropertyIds: PROPERTIES.filter((p) => p.destinationSlug === prop.destinationSlug && p.id !== prop.id)
      .slice(0, 3)
      .map((p) => p.id),
    relatedExperienceIds: [`exp-${(idx % 6) + 1}`],
    category,
    tags: [category, prop.destinationSlug, prop.category, ...prop.travelStyles.slice(0, 2)],
    title: prop.name,
    caption,
    localizedTitle: prop.name,
    localizedCaption: caption,
    localizedHashtags: hashtags,
    creator: {
      id: creator.id,
      slug: creator.slug,
      name: creator.name,
      handle: creator.handle,
      followers: creator.seedFollowers,
      creatorType: creator.creatorType,
      avatarImage: creator.avatarImage,
    },
    mediaType: isCarousel ? 'PHOTO_CAROUSEL' : 'IMAGE_PREVIEW',
    posterImage: VERTICAL_MEDIA_POOL[idx % VERTICAL_MEDIA_POOL.length],
    thumbnailImage: VERTICAL_MEDIA_POOL[idx % VERTICAL_MEDIA_POOL.length],
    carouselImages: isCarousel ? [VERTICAL_MEDIA_POOL[idx % VERTICAL_MEDIA_POOL.length], ...prop.images.slice(0, 3)] : undefined,
    aspectRatio: '9:16',
    durationSec,
    durationSeconds: durationSec,
    subtitleTracks: [
      { lang: 'vi', label: 'Tiếng Việt (Mẫu)', vttContent: buildSampleVtt(prop.name.vi, dest?.name.vi ?? prop.destinationSlug, 'vi'), isOriginal: true, isDemoSample: true },
      { lang: 'en', label: 'English (Sample)', vttContent: buildSampleVtt(prop.name.en, dest?.name.en ?? prop.destinationSlug, 'en'), isDemoSample: true },
      { lang: 'zh', label: '中文（示例）', vttContent: buildSampleVtt(prop.name.zh, dest?.name.zh ?? prop.destinationSlug, 'zh'), isDemoSample: true },
      { lang: 'ja', label: '日本語（サンプル）', vttContent: buildSampleVtt(prop.name.ja, dest?.name.ja ?? prop.destinationSlug, 'ja'), isDemoSample: true },
    ],
    publishedAt: publishedDate,
    updatedAt: publishedDate,
    moderationStatus: 'APPROVED',
    sponsorshipStatus,
    affiliateEligibility: true,
    sourceAttribution: `${creator.name} · NTrip Demo Catalog`,
    mediaLicense: 'NTrip Demo Internal Image Asset (Non-commercial preview)',
    verificationStatus: creator.creatorType === 'ntrip_editorial' ? 'editorial_demo' : 'community_demo',
    seedStats: {
      views: baseViews,
      likes: baseLikes,
      saves: Math.round(baseLikes * 0.35),
      shares: Math.round(baseLikes * 0.14),
      comments: 1,
    },
    likes: baseLikes,
    views: baseViews,
    comments: [
      {
        id: `c-${idx}-1`,
        author: 'Ngọc Trâm',
        text: 'Góc nhìn thoáng đẹp quá, đánh dấu cho dịp tới!',
        createdAt: '2h',
        replies: [],
      },
    ],
    isTrending: idx < 6,
    isImagePreviewOnly: true,
    isDemoContent: true,
  };
});

export function getReelBySlug(slug: string, customReels: ReelItem[] = []): ReelItem | undefined {
  return [...customReels, ...DEMO_REELS].find((r) => r.slug === slug || r.id === slug);
}

export function getReelById(id: string, customReels: ReelItem[] = []): ReelItem | undefined {
  return [...customReels, ...DEMO_REELS].find((r) => r.id === id);
}

export const DEMO_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'exp-1', slug: 'sapa-sunrise-walk', destinationSlug: 'sa-pa', kind: 'experience',
    title: { vi: 'Đi bộ ngắm bình minh ruộng bậc thang Sa Pa', en: 'Sa Pa Sunrise Terrace Walk', zh: '沙坝梯田日出徒步', ja: 'サパ棚田サンライズウォーク' },
    summary: { vi: 'Hành trình nhẹ nhàng qua thung lũng sương sớm cùng người bản địa.', en: 'Gentle morning trail across misty rice valleys with a local guide.', zh: '与当地向导漫步晨雾梯田。', ja: '地元ガイドと巡る朝霧の棚田トレッキング。' },
    priceVnd: 450000, durationLabel: { vi: '3 giờ', en: '3 hours', zh: '3 小时', ja: '3時間' },
    rating: 4.8, reviewCount: 112, image: MEDIA_ASSETS.sapaTerrace, isDemo: true,
  },
  {
    id: 'exp-2', slug: 'hoian-lantern-evening', destinationSlug: 'hoi-an', kind: 'food',
    title: { vi: 'Ẩm thực phố cổ Hội An buổi tối', en: 'Hoi An Evening Street Food Walk', zh: '会安古城夜间美食漫步', ja: 'ホイアン夜のグルメ散策' },
    summary: { vi: 'Thưởng thức cao lầu, bánh mì và chè bắp tại các quán gia truyền.', en: 'Sample cao lau, local snacks, and riverside sweets.', zh: '品尝高楼面、法棍与河畔甜品。', ja: 'カオラウやローカルスイーツを食べ歩き。' },
    priceVnd: 390000, durationLabel: { vi: '2.5 giờ', en: '2.5 hours', zh: '2.5 小时', ja: '2.5時間' },
    rating: 4.9, reviewCount: 186, image: MEDIA_ASSETS.hoianLantern, isDemo: true,
  },
  {
    id: 'exp-3', slug: 'dalat-pine-coffee', destinationSlug: 'da-lat', kind: 'coffee',
    title: { vi: 'Trải nghiệm rang xay cà phê đồi thông Đà Lạt', en: 'Da Lat Pine Hill Coffee Tasting', zh: '大叻松林手冲咖啡体验', ja: 'ダラット松林コーヒーテイスティング' },
    summary: { vi: 'Thử nếm Arabica Cầu Đất giữa không khí mát lành đầu ngày.', en: 'Cup highland Arabica overlooking misty valleys.', zh: '在晨雾山谷旁品鉴高地阿拉比卡咖啡。', ja: '霧の渓谷を望みながら高地アラビカを試飲。' },
    priceVnd: 220000, durationLabel: { vi: '2 giờ', en: '2 hours', zh: '2 小时', ja: '2時間' },
    rating: 4.7, reviewCount: 94, image: MEDIA_ASSETS.dalatMist, isDemo: true,
  },
  {
    id: 'exp-4', slug: 'phuquoc-coastal-transfer', destinationSlug: 'phu-quoc', kind: 'transport',
    title: { vi: 'Đưa đón sân bay & xe riêng khám phá Phú Quốc', en: 'Phu Quoc Private Airport & Island Car', zh: '富国岛接机与包车环岛', ja: 'フーコック専用送迎・島内チャーター' },
    summary: { vi: 'Xe 4–7 chỗ máy lạnh đời mới, linh hoạt lịch trình trong ngày.', en: 'Air-conditioned 4–7 seat private car with flexible stops.', zh: '空调4–7座专车，行程灵活定制。', ja: 'エアコン完備の専用車で自由に島内巡り。' },
    priceVnd: 650000, durationLabel: { vi: '8 giờ', en: '8 hours', zh: '8 小时', ja: '8時間' },
    rating: 4.8, reviewCount: 78, image: MEDIA_ASSETS.phuquocVilla, isDemo: true,
  },
  {
    id: 'exp-5', slug: 'halong-bay-kayak', destinationSlug: 'ha-long', kind: 'experience',
    title: { vi: 'Chèo kayak ngắm vịnh đá vôi Hạ Long', en: 'Ha Long Limestone Bay Kayaking', zh: '下龙湾喀斯特海湾皮划艇', ja: 'ハロン湾カヤック体験' },
    summary: { vi: 'Lướt nhẹ qua làn nước xanh ngọc và hang đá tự nhiên lúc xế chiều.', en: 'Paddle through emerald coves and quiet limestone arches.', zh: '午后划行于翡翠色海湾与溶洞之间。', ja: '静かな翡翠色の入江をカヤックで巡る体験。' },
    priceVnd: 790000, durationLabel: { vi: '4 giờ', en: '4 hours', zh: '4 小时', ja: '4時間' },
    rating: 4.9, reviewCount: 143, image: MEDIA_ASSETS.heroCoast, isDemo: true,
  },
  {
    id: 'exp-6', slug: 'nhatrang-seafood-sunset', destinationSlug: 'nha-trang', kind: 'food',
    title: { vi: 'Hải sản tươi & cà phê hoàng hôn Nha Trang', en: 'Nha Trang Sunset Seafood & Cafe', zh: '芽庄日落海鲜与海景咖啡', ja: 'ニャチャンサンセットシーフード' },
    summary: { vi: 'Trải nghiệm trọn vẹn buổi chiều bên bờ biển với thực đơn địa phương.', en: 'Evening coastal tasting menu with ocean breeze views.', zh: '伴着海风品尝当日新鲜海产。', ja: '海風を感じながら楽しむ夕暮れの海の幸。' },
    priceVnd: 520000, durationLabel: { vi: '3 giờ', en: '3 hours', zh: '3 小时', ja: '3時間' },
    rating: 4.6, reviewCount: 89, image: MEDIA_ASSETS.nhatrangOcean, isDemo: true,
  },
];

export const TRAVEL_GUIDES = [
  {
    id: 'guide-1', slug: 'da-lat-3d2n', destinationSlug: 'da-lat',
    title: { vi: 'Lịch trình Đà Lạt 3 ngày 2 đêm nhẹ nhàng', en: 'A calm 3-day Da Lat itinerary', zh: '大叻3天2夜轻松攻略', ja: 'ゆったり過ごすダラット2泊3日' },
    excerpt: { vi: 'Săn mây, cà phê đồi thông, homestay gỗ và bữa tối ấm áp.', en: 'Morning clouds, highland coffee, timber stays, and cozy dinners.', zh: '云海、松林咖啡、木屋民宿与暖心晚餐。', ja: '雲海、高原カフェ、木の宿、温かい夕食。' },
    readMinutes: 5, image: MEDIA_ASSETS.dalatMist,
  },
  {
    id: 'guide-2', slug: 'phu-quoc-family', destinationSlug: 'phu-quoc',
    title: { vi: 'Cẩm nang Phú Quốc cho gia đình có trẻ nhỏ', en: 'Phu Quoc guide for young families', zh: '富国岛亲子出游指南', ja: '子連れファミリーのフーコック旅' },
    excerpt: { vi: 'Chọn khu vực biển êm, lịch trình vừa sức và mẹo di chuyển tiết kiệm.', en: 'Calm beaches, gentle pacing, and smart transfer planning.', zh: '平稳海滩、轻松节奏与实用交通贴士。', ja: '穏やかなビーチ選びと無理のないスケジュール。' },
    readMinutes: 6, image: MEDIA_ASSETS.phuquocVilla,
  },
  {
    id: 'guide-3', slug: 'hoi-an-slow-travel', destinationSlug: 'hoi-an',
    title: { vi: 'Một cuối tuần chậm rãi tại Hội An', en: 'Slow weekend across Hoi An', zh: '会安慢生活周末指南', ja: 'ホイアンで過ごすスローな週末' },
    excerpt: { vi: 'Đạp xe buổi sớm, kiến trúc nhà cổ và ánh đèn lồng bên sông.', en: 'Dawn cycling, heritage courtyards, and lantern evenings.', zh: '清晨骑行、古宅庭院与河畔灯笼夜色。', ja: '早朝サイクリング、古民家中庭、夜のランタン。' },
    readMinutes: 4, image: MEDIA_ASSETS.hoianLantern,
  },
];

export const FAQ_ITEMS = [
  {
    q: { vi: 'NTrip Demo có thu tiền thật không?', en: 'Does NTrip Demo charge real money?', zh: 'NTrip 演示版会真实扣款吗？', ja: 'NTrip デモ版で実際の請求はありますか？' },
    a: { vi: 'Không. Toàn bộ chỗ nghỉ, giá khuyến mãi, mã giảm giá và quy trình thanh toán hiện chạy cục bộ ở chế độ Demo.', en: 'No. All stays, deals, vouchers, and checkout steps run locally in Demo mode.', zh: '不会。所有房源、优惠券与结算流程均在本地演示模式中模拟运行。', ja: 'いいえ。宿泊先・クーポン・決済はすべてローカルのデモモードでシミュレーションされます。' },
  },
  {
    q: { vi: 'Đổi ngôn ngữ có làm mất bộ lọc hoặc giỏ đặt phòng không?', en: 'Will switching language reset my filters or booking?', zh: '切换语言会丢失筛选或预订进度吗？', ja: '言語を切り替えると検索条件や予約が消えますか？' },
    a: { vi: 'Không. Ngôn ngữ và tiền tệ hoàn toàn độc lập và giữ nguyên trang hiện tại, bộ lọc, yêu thích và chuyến đi.', en: 'No. Language and currency are independent and preserve route, filters, wishlist, and trips.', zh: '不会。语言与货币相互独立，会完整保留当前页面、筛选与收藏。', ja: 'いいえ。言語と通貨は独立しており、ページ・条件・保存済みが維持されます。' },
  },
  {
    q: { vi: 'Trợ lý Navi AI có cần API key để hoạt động không?', en: 'Does Navi AI need an API key right now?', zh: 'Navi AI 目前需要 API Key 吗？', ja: 'Navi AI は現在 API キーが必要ですか？' },
    a: { vi: 'Không. Ở giai đoạn Demo, Navi dùng bộ máy gợi ý nội bộ xác định và chỉ đề xuất chỗ nghỉ thực có trong dữ liệu NTrip.', en: 'No. In Demo mode, Navi uses a local deterministic engine grounded strictly in seeded NTrip properties.', zh: '不需要。演示模式下 Navi 使用本地规则引擎，仅推荐 NTrip 内已有房源。', ja: 'いいえ。デモモードではローカルのルールエンジンで NTrip 内の実データから提案します。' },
  },
];
