import type { Destination, LocalizedText, TravelStyle } from '@/types';
import { MEDIA_ASSETS } from '@/config/media';

interface RawDest {
  slug: string;
  vi: string;
  en: string;
  zh: string;
  ja: string;
  region: Destination['region'];
  aliases: string[];
  cover: string;
  accent: string;
  lat: number;
  lng: number;
  categories: TravelStyle[];
  featured?: boolean;
}

const RAW_DESTINATIONS: RawDest[] = [
  { slug: 'ha-noi', vi: 'Hà Nội', en: 'Hanoi', zh: '河内', ja: 'ハノイ', region: 'north', aliases: ['ha noi', 'hanoi', 'thu do'], cover: MEDIA_ASSETS.hoianLantern, accent: '#1E3A5F', lat: 21.0285, lng: 105.8542, categories: ['couples', 'solo', 'healing'], featured: true },
  { slug: 'tp-hcm', vi: 'TP.HCM', en: 'Ho Chi Minh City', zh: '胡志明市', ja: 'ホーチミン', region: 'south', aliases: ['tphcm', 'sai gon', 'saigon', 'ho chi minh'], cover: MEDIA_ASSETS.nhatrangOcean, accent: '#0F3460', lat: 10.8231, lng: 106.6297, categories: ['friends', 'workation', 'luxury'], featured: true },
  { slug: 'da-nang', vi: 'Đà Nẵng', en: 'Da Nang', zh: '岘港', ja: 'ダナン', region: 'central', aliases: ['da nang', 'danang'], cover: MEDIA_ASSETS.heroCoast, accent: '#0066FF', lat: 16.0544, lng: 108.2022, categories: ['beach', 'family', 'workation'], featured: true },
  { slug: 'da-lat', vi: 'Đà Lạt', en: 'Da Lat', zh: '大叻', ja: 'ダラット', region: 'highlands', aliases: ['da lat', 'dalat', 'thanh pho ngan hoa'], cover: MEDIA_ASSETS.dalatMist, accent: '#1D5B4E', lat: 11.9404, lng: 108.4583, categories: ['couples', 'healing', 'mountain', 'nature'], featured: true },
  { slug: 'vung-tau', vi: 'Vũng Tàu', en: 'Vung Tau', zh: '头顿', ja: 'ブンタウ', region: 'south', aliases: ['vung tau', 'vungtau'], cover: MEDIA_ASSETS.phuquocVilla, accent: '#0077B6', lat: 10.346, lng: 107.0843, categories: ['beach', 'friends', 'family'], featured: true },
  { slug: 'phu-quoc', vi: 'Phú Quốc', en: 'Phu Quoc', zh: '富国岛', ja: 'フーコック', region: 'south', aliases: ['phu quoc', 'phuquoc', 'dao ngoc'], cover: MEDIA_ASSETS.phuquocVilla, accent: '#00B8A9', lat: 10.2899, lng: 103.984, categories: ['beach', 'luxury', 'family', 'couples'], featured: true },
  { slug: 'nha-trang', vi: 'Nha Trang', en: 'Nha Trang', zh: '芽庄', ja: 'ニャチャン', region: 'central', aliases: ['nha trang', 'nhatrang'], cover: MEDIA_ASSETS.nhatrangOcean, accent: '#0284C7', lat: 12.2388, lng: 109.1967, categories: ['beach', 'family', 'friends'], featured: true },
  { slug: 'hoi-an', vi: 'Hội An', en: 'Hoi An', zh: '会安', ja: 'ホイアン', region: 'central', aliases: ['hoi an', 'hoian', 'pho co'], cover: MEDIA_ASSETS.hoianLantern, accent: '#B45309', lat: 15.8801, lng: 108.338, categories: ['couples', 'healing', 'solo'], featured: true },
  { slug: 'hue', vi: 'Huế', en: 'Hue', zh: '顺化', ja: 'フエ', region: 'central', aliases: ['hue', 'co do hue'], cover: MEDIA_ASSETS.hoianLantern, accent: '#6D28D9', lat: 16.4637, lng: 107.5909, categories: ['healing', 'couples', 'solo'] },
  { slug: 'sa-pa', vi: 'Sa Pa', en: 'Sa Pa', zh: '沙坝', ja: 'サパ', region: 'north', aliases: ['sa pa', 'sapa'], cover: MEDIA_ASSETS.sapaTerrace, accent: '#15803D', lat: 22.3364, lng: 103.8438, categories: ['mountain', 'adventure', 'nature', 'couples'], featured: true },
  { slug: 'ha-long', vi: 'Hạ Long', en: 'Ha Long', zh: '下龙湾', ja: 'ハロン湾', region: 'north', aliases: ['ha long', 'halong'], cover: MEDIA_ASSETS.heroCoast, accent: '#0369A1', lat: 20.9101, lng: 107.1839, categories: ['luxury', 'family', 'beach'], featured: true },
  { slug: 'ninh-binh', vi: 'Ninh Bình', en: 'Ninh Binh', zh: '宁平', ja: 'ニンビン', region: 'north', aliases: ['ninh binh', 'trang an', 'tam coc'], cover: MEDIA_ASSETS.sapaTerrace, accent: '#166534', lat: 20.2506, lng: 105.9745, categories: ['nature', 'healing', 'couples'] },
  { slug: 'quy-nhon', vi: 'Quy Nhơn', en: 'Quy Nhon', zh: '归仁', ja: 'クイニョン', region: 'central', aliases: ['quy nhon', 'eo gio', 'ky co'], cover: MEDIA_ASSETS.heroCoast, accent: '#0E7490', lat: 13.7829, lng: 109.2196, categories: ['beach', 'healing', 'friends'] },
  { slug: 'mui-ne', vi: 'Mũi Né', en: 'Mui Ne', zh: '美奈', ja: 'ムイネー', region: 'central', aliases: ['mui ne', 'phan thiet'], cover: MEDIA_ASSETS.phuquocVilla, accent: '#EA580C', lat: 10.9333, lng: 108.2872, categories: ['beach', 'adventure', 'friends'] },
  { slug: 'can-tho', vi: 'Cần Thơ', en: 'Can Tho', zh: '芹苴', ja: 'カントー', region: 'south', aliases: ['can tho', 'mien tay'], cover: MEDIA_ASSETS.hoianLantern, accent: '#0F766E', lat: 10.0452, lng: 105.7469, categories: ['nature', 'family', 'solo'] },
  { slug: 'phu-yen', vi: 'Phú Yên', en: 'Phu Yen', zh: '富安', ja: 'フーイエン', region: 'central', aliases: ['phu yen', 'tuy hoa'], cover: MEDIA_ASSETS.heroCoast, accent: '#1D4ED8', lat: 13.0882, lng: 109.0929, categories: ['beach', 'nature', 'solo'] },
  { slug: 'mang-den', vi: 'Măng Đen', en: 'Mang Den', zh: '芒登', ja: 'マンデン', region: 'highlands', aliases: ['mang den'], cover: MEDIA_ASSETS.dalatMist, accent: '#065F46', lat: 14.5973, lng: 108.2921, categories: ['healing', 'mountain', 'nature'] },
  { slug: 'ta-dung', vi: 'Tà Đùng', en: 'Ta Dung', zh: '塔东', ja: 'タドゥン', region: 'highlands', aliases: ['ta dung'], cover: MEDIA_ASSETS.dalatMist, accent: '#047857', lat: 11.8621, lng: 107.9896, categories: ['nature', 'adventure', 'friends'] },
  { slug: 'ho-tram', vi: 'Hồ Tràm', en: 'Ho Tram', zh: '胡湛', ja: 'ホートラム', region: 'south', aliases: ['ho tram'], cover: MEDIA_ASSETS.phuquocVilla, accent: '#0284C7', lat: 10.4678, lng: 107.4564, categories: ['luxury', 'beach', 'family'] },
  { slug: 'con-dao', vi: 'Côn Đảo', en: 'Con Dao', zh: '昆岛', ja: 'コンダオ', region: 'south', aliases: ['con dao'], cover: MEDIA_ASSETS.heroCoast, accent: '#0D9488', lat: 8.6852, lng: 106.6054, categories: ['healing', 'luxury', 'beach'] },
  { slug: 'ha-giang', vi: 'Hà Giang', en: 'Ha Giang', zh: '河江', ja: 'ハザン', region: 'north', aliases: ['ha giang', 'dong van'], cover: MEDIA_ASSETS.sapaTerrace, accent: '#3F6212', lat: 22.8026, lng: 104.9784, categories: ['adventure', 'mountain', 'solo'] },
  { slug: 'cao-bang', vi: 'Cao Bằng', en: 'Cao Bang', zh: '高平', ja: 'カオバン', region: 'north', aliases: ['cao bang', 'ban gioc'], cover: MEDIA_ASSETS.sapaTerrace, accent: '#14532D', lat: 22.6667, lng: 106.25, categories: ['nature', 'mountain', 'adventure'] },
  { slug: 'moc-chau', vi: 'Mộc Châu', en: 'Moc Chau', zh: '木州', ja: 'モクチャウ', region: 'north', aliases: ['moc chau'], cover: MEDIA_ASSETS.dalatMist, accent: '#16A34A', lat: 20.8473, lng: 104.6401, categories: ['nature', 'couples', 'mountain'] },
  { slug: 'tam-dao', vi: 'Tam Đảo', en: 'Tam Dao', zh: '三岛', ja: 'タムダオ', region: 'north', aliases: ['tam dao'], cover: MEDIA_ASSETS.dalatMist, accent: '#334155', lat: 21.4557, lng: 105.6433, categories: ['couples', 'friends', 'mountain'] },
  { slug: 'mai-chau', vi: 'Mai Châu', en: 'Mai Chau', zh: '迈州', ja: 'マイチャウ', region: 'north', aliases: ['mai chau'], cover: MEDIA_ASSETS.sapaTerrace, accent: '#4D7C0F', lat: 20.6606, lng: 105.0751, categories: ['healing', 'nature', 'family'] },
  { slug: 'cat-ba', vi: 'Cát Bà', en: 'Cat Ba', zh: '吉婆岛', ja: 'カットバ', region: 'north', aliases: ['cat ba', 'lan ha'], cover: MEDIA_ASSETS.heroCoast, accent: '#0F766E', lat: 20.7277, lng: 107.048, categories: ['beach', 'adventure', 'nature'] },
  { slug: 'bao-loc', vi: 'Bảo Lộc', en: 'Bao Loc', zh: '保禄', ja: 'バオロック', region: 'highlands', aliases: ['bao loc'], cover: MEDIA_ASSETS.dalatMist, accent: '#115E59', lat: 11.5475, lng: 107.8077, categories: ['healing', 'nature', 'pet_friendly'] },
  { slug: 'buon-ma-thuot', vi: 'Buôn Ma Thuột', en: 'Buon Ma Thuot', zh: '邦美蜀', ja: 'バンメトート', region: 'highlands', aliases: ['buon ma thuot', 'bmt', 'dak lak'], cover: MEDIA_ASSETS.dalatMist, accent: '#78350F', lat: 12.6662, lng: 108.0382, categories: ['adventure', 'nature', 'solo'] },
  { slug: 'tay-ninh', vi: 'Tây Ninh', en: 'Tay Ninh', zh: '西宁', ja: 'タイニン', region: 'south', aliases: ['tay ninh', 'nui ba den'], cover: MEDIA_ASSETS.dalatMist, accent: '#475569', lat: 11.3352, lng: 106.1099, categories: ['friends', 'mountain', 'family'] },
  { slug: 'chau-doc', vi: 'Châu Đốc', en: 'Chau Doc', zh: '朱笃', ja: 'チャウドック', region: 'south', aliases: ['chau doc', 'an giang'], cover: MEDIA_ASSETS.hoianLantern, accent: '#1E40AF', lat: 10.7031, lng: 105.1186, categories: ['healing', 'solo', 'nature'] },
];

function makeDesc(d: RawDest): LocalizedText {
  return {
    vi: `${d.vi} là điểm đến du lịch nổi bật với cảnh sắc đặc trưng, ẩm thực địa phương phong phú và nhiều lựa chọn lưu trú ngắn hạn phù hợp cho mọi hành trình.`,
    en: `${d.en} is a celebrated Vietnam travel destination featuring distinctive scenery, regional cuisine, and diverse short-term stays for every travel style.`,
    zh: `${d.zh}是越南备受欢迎的旅游目的地，拥有独特风光、丰富美食以及适合各类行程的短期住宿。`,
    ja: `${d.ja}は豊かな自然とご当地グルメ、多様な短期宿泊施設がそろうベトナムの人気旅行先です。`,
  };
}

export const DESTINATIONS: Destination[] = RAW_DESTINATIONS.map((d, idx) => ({
  id: `dest-${idx + 1}`,
  slug: d.slug,
  name: { vi: d.vi, en: d.en, zh: d.zh, ja: d.ja },
  region: d.region,
  aliases: d.aliases,
  coverImage: d.cover,
  gallery: [d.cover, MEDIA_ASSETS.heroCoast, MEDIA_ASSETS.nhatrangOcean],
  accentTone: d.accent,
  description: makeDesc(d),
  highlights: [
    { vi: 'Cảnh quan & điểm chụp ảnh đẹp', en: 'Scenic viewpoints', zh: '景观与拍照机位', ja: '絶景フォトスポット' },
    { vi: 'Ẩm thực địa phương đặc sắc', en: 'Local culinary trail', zh: '特色地道美食', ja: 'ローカルグルメ巡り' },
    { vi: 'Nhiều chỗ nghỉ có xem trước', en: 'Curated stays with previews', zh: '精选预览住宿', ja: 'プレビュー付き宿泊先' },
  ],
  attractions: [
    { vi: `Trung tâm khám phá ${d.vi}`, en: `${d.en} Old Quarter & Walk`, zh: `${d.zh}核心探索区`, ja: `${d.ja}散策エリア` },
    { vi: `Điểm ngắm hoàng hôn ${d.vi}`, en: `${d.en} Sunset Lookout`, zh: `${d.zh}日落观景点`, ja: `${d.ja}サンセットスポット` },
  ],
  foodHighlights: [
    { vi: `Món đặc sản truyền thống ${d.vi}`, en: `Traditional ${d.en} specialties`, zh: `${d.zh}传统招牌美食`, ja: `${d.ja}名物料理` },
    { vi: 'Quán cà phê view thoáng địa phương', en: 'Independent specialty coffee', zh: '独立景观咖啡馆', ja: 'ローカルロースタリーカフェ' },
  ],
  categories: d.categories,
  coordinates: { lat: d.lat, lng: d.lng },
  seoTitle: {
    vi: `Du lịch ${d.vi} — Lưu trú & Trải nghiệm | NTrip`,
    en: `${d.en} Travel — Stays & Experiences | NTrip`,
    zh: `${d.zh}旅游 — 住宿与体验 | NTrip`,
    ja: `${d.ja}旅行 — 宿泊・体験 | NTrip`,
  },
  seoDescription: makeDesc(d),
  isFeatured: Boolean(d.featured),
}));

export function getDestinationBySlug(slug: string): Destination | undefined {
  return DESTINATIONS.find((d) => d.slug === slug);
}
