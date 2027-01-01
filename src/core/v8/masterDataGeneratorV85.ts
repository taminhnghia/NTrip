/**
 * NTRIP V8.5 UNIFIED — Lazy Deterministic Paginated Master Data Generator (M16)
 *
 * Exact target catalog counts (generated on demand per page — zero bundle bloat):
 * - 34 Vietnam provinces (post-consolidation canonical dataset slot)
 * - 500 destinations
 * - 1,000 attractions
 * - 300 stays
 * - 500 restaurants & cafés
 * - 300 tours & experiences
 * - 200 transport services
 * - 200 spas & local services
 * - 100 storefront templates
 * - 5,000 products & services
 *
 * Strictly SYNTHETIC_EXPERIENCE provenance:
 * - Zero fake reviews or fabricated live bookings
 * - Contacts strictly use `.invalid` domain
 * - Integer VND pricing only
 */

export type MasterDataEntityType =
  | 'provinces'
  | 'destinations'
  | 'attractions'
  | 'stays'
  | 'restaurants_cafes'
  | 'tours_experiences'
  | 'transport_services'
  | 'spa_local_services'
  | 'storefront_templates'
  | 'products_services';

export const MASTER_DATA_COUNTS_V85: Record<MasterDataEntityType, number> = {
  provinces: 34,
  destinations: 500,
  attractions: 1000,
  stays: 300,
  restaurants_cafes: 500,
  tours_experiences: 300,
  transport_services: 200,
  spa_local_services: 200,
  storefront_templates: 100,
  products_services: 5000,
};

export interface MasterDataRecordV85 {
  id: string;
  entityType: MasterDataEntityType;
  code: string;
  title: string;
  provinceCode: string;
  provinceName: string;
  lat: number;
  lng: number;
  priceVnd: number;
  provenance: 'SYNTHETIC_EXPERIENCE';
  contactEmail: string;
  publicationStatus: 'DRAFT_SYNTHETIC';
}

export interface MasterDataPageV85<T = MasterDataRecordV85> {
  entityType: MasterDataEntityType;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: T[];
}

const PROVINCE_ANCHORS_34: readonly { code: string; name: string; lat: number; lng: number }[] = [
  { code: 'VN-01', name: 'Ha Noi', lat: 21.0285, lng: 105.8542 },
  { code: 'VN-02', name: 'TP. Ho Chi Minh', lat: 10.7769, lng: 106.7008 },
  { code: 'VN-03', name: 'Da Nang', lat: 16.0544, lng: 108.2022 },
  { code: 'VN-04', name: 'Hai Phong', lat: 20.8449, lng: 106.6881 },
  { code: 'VN-05', name: 'Can Tho', lat: 10.0452, lng: 105.7469 },
  { code: 'VN-06', name: 'Hue', lat: 16.4637, lng: 107.5909 },
  { code: 'VN-07', name: 'Lam Dong (Da Lat)', lat: 11.9404, lng: 108.4583 },
  { code: 'VN-08', name: 'Khanh Hoa (Nha Trang)', lat: 12.2388, lng: 109.1967 },
  { code: 'VN-09', name: 'Quang Ninh (Ha Long)', lat: 20.9599, lng: 107.0425 },
  { code: 'VN-10', name: 'Lao Cai (Sa Pa)', lat: 22.3364, lng: 103.8438 },
  { code: 'VN-11', name: 'An Giang (Phu Quoc)', lat: 10.2187, lng: 103.9592 },
  { code: 'VN-12', name: 'Ninh Binh', lat: 20.2506, lng: 105.9745 },
  { code: 'VN-13', name: 'Quang Ngai', lat: 15.1214, lng: 108.8044 },
  { code: 'VN-14', name: 'Gia Lai', lat: 13.9833, lng: 108.0 },
  { code: 'VN-15', name: 'Dak Lak', lat: 12.6667, lng: 108.05 },
  { code: 'VN-16', name: 'Dong Nai', lat: 10.9574, lng: 106.8427 },
  { code: 'VN-17', name: 'Tay Ninh', lat: 11.3352, lng: 106.1099 },
  { code: 'VN-18', name: 'Vinh Long', lat: 10.2537, lng: 105.9722 },
  { code: 'VN-19', name: 'Dong Thap', lat: 10.4938, lng: 105.6882 },
  { code: 'VN-20', name: 'Ca Mau', lat: 9.1768, lng: 105.1524 },
  { code: 'VN-21', name: 'Tuyen Quang', lat: 21.8236, lng: 105.2142 },
  { code: 'VN-22', name: 'Thai Nguyen', lat: 21.5672, lng: 105.8252 },
  { code: 'VN-23', name: 'Phu Tho', lat: 21.3227, lng: 105.402 },
  { code: 'VN-24', name: 'Bac Ninh', lat: 21.1861, lng: 106.0763 },
  { code: 'VN-25', name: 'Hung Yen', lat: 20.6464, lng: 106.0511 },
  { code: 'VN-26', name: 'Thanh Hoa', lat: 19.8067, lng: 105.7852 },
  { code: 'VN-27', name: 'Nghe An', lat: 18.6796, lng: 105.6813 },
  { code: 'VN-28', name: 'Ha Tinh', lat: 18.3559, lng: 105.8877 },
  { code: 'VN-29', name: 'Quang Tri', lat: 16.8163, lng: 107.1003 },
  { code: 'VN-30', name: 'Cao Bang', lat: 22.6657, lng: 106.2579 },
  { code: 'VN-31', name: 'Lang Son', lat: 21.8537, lng: 106.7615 },
  { code: 'VN-32', name: 'Son La', lat: 21.3256, lng: 103.9188 },
  { code: 'VN-33', name: 'Dien Bien', lat: 21.386, lng: 103.023 },
  { code: 'VN-34', name: 'Lai Chau', lat: 22.3864, lng: 103.4703 },
];

const ENTITY_PREFIX: Record<MasterDataEntityType, string> = {
  provinces: 'PRV',
  destinations: 'DST',
  attractions: 'ATT',
  stays: 'STY',
  restaurants_cafes: 'FNB',
  tours_experiences: 'TUR',
  transport_services: 'TRN',
  spa_local_services: 'SPA',
  storefront_templates: 'TPL',
  products_services: 'SKU',
};

const BASE_PRICE_VND: Record<MasterDataEntityType, number> = {
  provinces: 0,
  destinations: 0,
  attractions: 80_000,
  stays: 950_000,
  restaurants_cafes: 65_000,
  tours_experiences: 450_000,
  transport_services: 180_000,
  spa_local_services: 320_000,
  storefront_templates: 0,
  products_services: 45_000,
};

function deterministicHash(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function generateMasterDataRecordV85(
  entityType: MasterDataEntityType,
  zeroBasedIndex: number
): MasterDataRecordV85 {
  const total = MASTER_DATA_COUNTS_V85[entityType];
  if (zeroBasedIndex < 0 || zeroBasedIndex >= total) {
    throw new RangeError(`Index ${zeroBasedIndex} out of bounds for ${entityType} (0..${total - 1}).`);
  }

  const num = zeroBasedIndex + 1;
  const prefix = ENTITY_PREFIX[entityType];
  const code = `${prefix}-${String(num).padStart(4, '0')}`;
  const province = PROVINCE_ANCHORS_34[zeroBasedIndex % PROVINCE_ANCHORS_34.length];
  const h = deterministicHash(num * 31 + prefix.charCodeAt(0) * 997);
  const latJitter = ((h % 1000) / 1000 - 0.5) * 0.16;
  const lngJitter = (((h >>> 10) % 1000) / 1000 - 0.5) * 0.16;

  const basePrice = BASE_PRICE_VND[entityType];
  const priceVnd =
    basePrice === 0 ? 0 : Math.round((basePrice + ((h % 18) * 25_000)) / 1000) * 1000;

  return {
    id: `syn-v85-${entityType}-${num}`,
    entityType,
    code,
    title:
      entityType === 'provinces'
        ? province.name
        : `${province.name} ${prefix} #${String(num).padStart(4, '0')}`,
    provinceCode: province.code,
    provinceName: province.name,
    lat: Number((province.lat + latJitter).toFixed(6)),
    lng: Number((province.lng + lngJitter).toFixed(6)),
    priceVnd,
    provenance: 'SYNTHETIC_EXPERIENCE',
    contactEmail: `${entityType.replace(/_/g, '-')}-${num}@ntrip.invalid`,
    publicationStatus: 'DRAFT_SYNTHETIC',
  };
}

export function getMasterDataPageV85(
  entityType: MasterDataEntityType,
  page = 1,
  pageSize = 20
): MasterDataPageV85 {
  const total = MASTER_DATA_COUNTS_V85[entityType];
  const safePageSize = Math.max(1, Math.min(200, Math.floor(pageSize)));
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page)));
  const start = (safePage - 1) * safePageSize;
  const end = Math.min(total, start + safePageSize);

  const items: MasterDataRecordV85[] = [];
  for (let i = start; i < end; i++) {
    items.push(generateMasterDataRecordV85(entityType, i));
  }

  return {
    entityType,
    page: safePage,
    pageSize: safePageSize,
    total,
    totalPages,
    items,
  };
}

export function getMasterDataSummaryV85() {
  const entries = Object.entries(MASTER_DATA_COUNTS_V85) as [MasterDataEntityType, number][];
  return {
    counts: { ...MASTER_DATA_COUNTS_V85 },
    totalRecords: entries.reduce((sum, [, count]) => sum + count, 0),
    provenance: 'SYNTHETIC_EXPERIENCE' as const,
    contactDomain: '.invalid',
    lazyPaginated: true,
  };
}
