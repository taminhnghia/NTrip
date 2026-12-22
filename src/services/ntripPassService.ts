/**
 * NTrip Pass & Membership Engine (Module 04H — V3.0)
 * Reuses existing wallet/voucher/loyalty concepts with strict idempotent redemption.
 * All pass purchases remain simulated in PUBLIC_DEMO (zero real financial liabilities).
 */

import { DEMO_VENUES } from '@/data/diningWellnessData';
import type { NTripPassDefinition, NTripPassPurchase } from '@/types/v3';

export const DEMO_NTRIP_PASSES: NTripPassDefinition[] = [
  {
    id: 'pass-coffee-explorer',
    slug: 'coffee-explorer-pass',
    title: {
      vi: 'Coffee Explorer Pass',
      en: 'Coffee Explorer Pass',
      zh: '咖啡探索通票',
      ja: 'コーヒーエクスプローラーパス',
    },
    subtitle: {
      vi: '5 ly cà phê đặc sản tại các quán đối tác mẫu',
      en: '5 specialty coffees across demo partner cafes',
      zh: '含5杯合作咖啡馆精品咖啡（演示）',
      ja: '対象カフェで使えるスペシャルティコーヒー5杯（デモ）',
    },
    eligibleCategory: 'coffee',
    eligibleVenueIds: DEMO_VENUES.filter((v) => v.kind === 'coffee').map((v) => v.id),
    eligibleServiceIds: ['coffee-preorder', 'coffee-voucher'],
    totalUses: 5,
    validityDays: 30,
    priceVnd: 199000,
    retailValueVnd: 275000,
    activationRule: {
      vi: 'Kích hoạt ngay khi mua mô phỏng trong bản trải nghiệm.',
      en: 'Activates immediately upon simulated purchase in demo mode.',
      zh: '演示模式下购买即激活。',
      ja: 'デモ購入後すぐに有効化されます。',
    },
    redemptionRule: {
      vi: 'Mỗi lần đổi tối đa 1 lượt với mã chống trùng giao dịch.',
      en: 'One use per redemption guarded by idempotency key.',
      zh: '每次兑换1次，通过幂等键防重复核销。',
      ja: '1回の利用につき1回分を消費（重複防止キー付き）。',
    },
    exclusions: {
      vi: 'Không áp dụng thanh toán thật hoặc cộng dồn khuyến mãi khác.',
      en: 'Not valid for real-world entry or stacking with other promos.',
      zh: '不可用于真实核销或与其他优惠叠加。',
      ja: '実店舗利用および他プロモーションとの併用不可。',
    },
    cancellationPolicy: 'free_24h',
    isDemo: true,
  },
  {
    id: 'pass-wellness-calm',
    slug: 'wellness-pass',
    title: {
      vi: 'Wellness Pass',
      en: 'Wellness Pass',
      zh: '身心疗愈通票',
      ja: 'ウェルネスパス',
    },
    subtitle: {
      vi: '3 buổi massage / thư giãn tại spa chọn lọc',
      en: '3 massage or spa sessions at curated venues',
      zh: '3次精选Spa护理（演示）',
      ja: '厳選スパでのトリートメント3回（デモ）',
    },
    eligibleCategory: 'wellness',
    eligibleVenueIds: DEMO_VENUES.filter((v) => v.kind === 'wellness').map((v) => v.id),
    eligibleServiceIds: ['spa-appointment'],
    totalUses: 3,
    validityDays: 45,
    priceVnd: 790000,
    retailValueVnd: 1050000,
    activationRule: {
      vi: 'Hiệu lực 45 ngày kể từ ngày kích hoạt mô phỏng.',
      en: 'Valid for 45 days from simulated activation.',
      zh: '激活后45天内有效。',
      ja: '有効化から45日間有効。',
    },
    redemptionRule: {
      vi: 'Cần chọn giờ trống cho KTV & phòng spa trước khi sử dụng.',
      en: 'Requires available staff & treatment room slot.',
      zh: '使用前须确认技师与护理室空闲。',
      ja: '利用前にスタッフと施術室の空き確認が必要です。',
    },
    exclusions: {
      vi: 'Chỉ dùng trong chế độ Public Demo.',
      en: 'Public Demo simulation only.',
      zh: '仅限公开演示模式。',
      ja: 'パブリックデモ専用です。',
    },
    cancellationPolicy: 'partial_50',
    isDemo: true,
  },
  {
    id: 'pass-weekend-escape',
    slug: 'weekend-pass',
    title: {
      vi: 'Weekend Pass',
      en: 'Weekend Pass',
      zh: '周末畅玩通票',
      ja: 'ウィークエンドパス',
    },
    subtitle: {
      vi: 'Kết hợp cà phê, ẩm thực và trải nghiệm địa phương',
      en: 'Bundle of coffee, dining, and local experience credits',
      zh: '融合咖啡、美食与本地体验（演示）',
      ja: 'カフェ・食事・体験のセットパス（デモ）',
    },
    eligibleCategory: 'weekend',
    eligibleVenueIds: DEMO_VENUES.map((v) => v.id),
    eligibleServiceIds: ['coffee-preorder', 'table-reservation', 'workshop'],
    totalUses: 4,
    validityDays: 14,
    priceVnd: 450000,
    retailValueVnd: 620000,
    activationRule: {
      vi: 'Dùng tốt nhất trong 2 tuần kể từ ngày kích hoạt.',
      en: 'Best used within 14 days of activation.',
      zh: '激活后14天内使用。',
      ja: '有効化から14日間利用可能。',
    },
    redemptionRule: {
      vi: 'Tối đa 4 lượt đổi tại các cơ sở thuộc danh mục demo.',
      en: 'Up to 4 redemptions at listed demo venues.',
      zh: '最多在示范商户核销4次。',
      ja: '対象デモ施設で最大4回利用可能。',
    },
    exclusions: {
      vi: 'Không áp dụng đặt phòng nguyên căn.',
      en: 'Excludes full-villa overnight bookings.',
      zh: '不含整栋别墅过夜预订。',
      ja: '一棟貸しヴィラの宿泊は対象外。',
    },
    cancellationPolicy: 'free_24h',
    isDemo: true,
  },
  {
    id: 'pass-city-experience',
    slug: 'city-experience-pass',
    title: { vi: 'City Experience Pass', en: 'City Experience Pass', zh: '城市体验通票', ja: 'シティ体験パス' },
    subtitle: { vi: '3 hoạt động tham quan / workshop bản địa', en: '3 local attractions or workshops', zh: '3项城市体验或工坊', ja: '観光またはワークショップ3回' },
    eligibleCategory: 'city',
    eligibleVenueIds: DEMO_VENUES.map((v) => v.id),
    eligibleServiceIds: ['workshop', 'ticket', 'tour'],
    totalUses: 3,
    validityDays: 30,
    priceVnd: 590000,
    retailValueVnd: 820000,
    activationRule: { vi: 'Kích hoạt mô phỏng ngay lập tức.', en: 'Immediate demo activation.', zh: '即时演示激活。', ja: '即時デモ有効化。' },
    redemptionRule: { vi: 'Mỗi lượt cần xác nhận sĩ số còn trống.', en: 'Requires open session seats.', zh: '须确认剩余名额。', ja: '空き枠の確認が必要です。' },
    exclusions: { vi: 'Chỉ mô phỏng trong NTrip Demo.', en: 'Demo only.', zh: '仅限演示。', ja: 'デモ限定。' },
    cancellationPolicy: 'free_24h',
    isDemo: true,
  },
  {
    id: 'pass-family-discovery',
    slug: 'family-discovery-pass',
    title: { vi: 'Family Discovery Pass', en: 'Family Discovery Pass', zh: '家庭探索通票', ja: 'ファミリーパス' },
    subtitle: { vi: '4 lượt ẩm thực & hoạt động gia đình cuối tuần', en: '4 family dining & weekend activities', zh: '4次家庭餐饮与周末活动', ja: '家族向け食事・体験4回分' },
    eligibleCategory: 'family',
    eligibleVenueIds: DEMO_VENUES.map((v) => v.id),
    eligibleServiceIds: ['table-reservation', 'workshop', 'ticket'],
    totalUses: 4,
    validityDays: 60,
    priceVnd: 890000,
    retailValueVnd: 1180000,
    activationRule: { vi: 'Hiệu lực 60 ngày (demo).', en: 'Valid 60 days (demo).', zh: '60天有效（演示）。', ja: '60日間有効（デモ）。' },
    redemptionRule: { vi: 'Chống đổi trùng theo mã giao dịch.', en: 'Idempotent redemption.', zh: '幂等防重复核销。', ja: '重複利用防止付き。' },
    exclusions: { vi: 'Không có giá trị tiền mặt thật.', en: 'No real cash value.', zh: '无真实货币价值。', ja: '現金価値はありません。' },
    cancellationPolicy: 'partial_50',
    isDemo: true,
  },
  {
    id: 'pass-workation',
    slug: 'workation-pass',
    title: { vi: 'Workation Pass', en: 'Workation Pass', zh: '旅居办公通票', ja: 'ワーケーションパス' },
    subtitle: { vi: '6 lượt cà phê làm việc & không gian yên tĩnh', en: '6 cafe work sessions & quiet corners', zh: '6次安静咖啡办公体验', ja: 'ワークカフェ利用6回分' },
    eligibleCategory: 'workation',
    eligibleVenueIds: DEMO_VENUES.filter((v) => v.kind === 'coffee').map((v) => v.id),
    eligibleServiceIds: ['coffee-preorder', 'table-reservation'],
    totalUses: 6,
    validityDays: 30,
    priceVnd: 299000,
    retailValueVnd: 420000,
    activationRule: { vi: 'Kích hoạt ngay khi xác nhận mô phỏng.', en: 'Activates on confirmation.', zh: '确认后即激活。', ja: '確認後すぐ有効。' },
    redemptionRule: { vi: '1 lượt/lần ghé quán.', en: '1 credit per visit.', zh: '每次1次额度。', ja: '1回の来店で1回利用。' },
    exclusions: { vi: 'Không bao gồm lưu trú qua đêm.', en: 'Excludes overnight stay.', zh: '不含过夜住宿。', ja: '宿泊は対象外。' },
    cancellationPolicy: 'free_24h',
    isDemo: true,
  },
  {
    id: 'pass-local-dining',
    slug: 'local-dining-pass',
    title: { vi: 'Local Dining Pass', en: 'Local Dining Pass', zh: '本地美食通票', ja: 'ローカルダイニングパス' },
    subtitle: { vi: '3 bữa ăn chọn lọc tại nhà hàng đối tác mẫu', en: '3 curated meals at demo partner restaurants', zh: '3餐精选合作餐厅美食', ja: '厳選レストラン3食分' },
    eligibleCategory: 'dining',
    eligibleVenueIds: DEMO_VENUES.filter((v) => v.kind === 'restaurant').map((v) => v.id),
    eligibleServiceIds: ['table-reservation', 'menu-preorder'],
    totalUses: 3,
    validityDays: 30,
    priceVnd: 650000,
    retailValueVnd: 880000,
    activationRule: { vi: 'Hiệu lực 30 ngày (demo).', en: 'Valid 30 days (demo).', zh: '30天有效（演示）。', ja: '30日間有効（デモ）。' },
    redemptionRule: { vi: 'Kiểm tra bàn trống trước khi đổi lượt.', en: 'Requires open table check.', zh: '兑换前须检查空桌。', ja: '利用前に空席確認が必要です。' },
    exclusions: { vi: 'Không áp dụng đồ uống có cồn.', en: 'Excludes alcohol.', zh: '不含酒类。', ja: 'アルコール飲料は対象外。' },
    cancellationPolicy: 'free_24h',
    isDemo: true,
  },
];

export function purchaseDemoPass(pass: NTripPassDefinition, nowMs = Date.now()): NTripPassPurchase {
  const expiresAtIso = new Date(nowMs + pass.validityDays * 86400000).toISOString();
  return {
    purchaseId: `pp-${pass.id}-${nowMs}`,
    passId: pass.id,
    passTitle: pass.title.vi,
    purchasedAtIso: new Date(nowMs).toISOString(),
    expiresAtIso,
    totalUses: pass.totalUses,
    remainingUses: pass.totalUses,
    status: 'ACTIVE',
    redemptionKeys: [],
    pricePaidVnd: pass.priceVnd,
    isDemo: true,
  };
}

/**
 * Strict pass redemption guard preventing expired use, ineligible venues,
 * over-redemption, and duplicate redemption with the same idempotencyKey (Journey 15).
 */
export function redeemPassUsage(input: {
  purchase: NTripPassPurchase;
  passDef: NTripPassDefinition;
  venueId: string;
  idempotencyKey: string;
  nowMs?: number;
}): {
  ok: boolean;
  reason?: 'expired' | 'inactive' | 'duplicate_redemption' | 'venue_not_eligible' | 'no_uses_left';
  updated?: NTripPassPurchase;
} {
  const nowMs = input.nowMs ?? Date.now();
  const { purchase, passDef } = input;
  if (new Date(purchase.expiresAtIso).getTime() <= nowMs) {
    return { ok: false, reason: 'expired' };
  }
  if (purchase.status !== 'ACTIVE') {
    return { ok: false, reason: 'inactive' };
  }
  if (purchase.redemptionKeys.includes(input.idempotencyKey)) {
    return { ok: false, reason: 'duplicate_redemption' };
  }
  if (passDef.eligibleVenueIds.length > 0 && !passDef.eligibleVenueIds.includes(input.venueId)) {
    return { ok: false, reason: 'venue_not_eligible' };
  }
  if (purchase.remainingUses <= 0) {
    return { ok: false, reason: 'no_uses_left' };
  }
  const remainingUses = purchase.remainingUses - 1;
  return {
    ok: true,
    updated: {
      ...purchase,
      remainingUses,
      status: remainingUses === 0 ? 'EXHAUSTED' : 'ACTIVE',
      redemptionKeys: [...purchase.redemptionKeys, input.idempotencyKey],
    },
  };
}
