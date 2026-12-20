import type { Locale, NaviMessage, Property, PropertyCategory, AmenityKey } from '@/types';
import { DESTINATIONS } from '@/data/destinations';
import { normalizeText } from '@/utils/text';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { formatCurrency } from '@/services/currencyService';

interface ParsedIntent {
  destinationSlug?: string;
  destinationName?: string;
  budgetVnd?: number;
  guests?: number;
  nights?: number;
  category?: PropertyCategory;
  amenities: AmenityKey[];
}

export function parseNaviPrompt(prompt: string, locale: Locale): ParsedIntent {
  const norm = normalizeText(prompt);
  let destinationSlug: string | undefined;
  let destinationName: string | undefined;

  for (const dest of DESTINATIONS) {
    const names = [dest.name.vi, dest.name.en, dest.name.zh, dest.name.ja, ...dest.aliases];
    if (names.some((n) => n && norm.includes(normalizeText(n)))) {
      destinationSlug = dest.slug;
      destinationName = dest.name[locale];
      break;
    }
  }

  let budgetVnd: number | undefined;
  const millionMatch = prompt.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr|million|m\b|百万)/i);
  const kMatch = prompt.match(/(\d+)\s*(?:k|nghìn|ngàn)\b/i);
  const tenThousandMatch = prompt.match(/(\d+)\s*万/);
  if (millionMatch) {
    budgetVnd = Math.round(parseFloat(millionMatch[1].replace(',', '.')) * 1_000_000);
  } else if (tenThousandMatch) {
    budgetVnd = parseInt(tenThousandMatch[1], 10) * 10_000;
  } else if (kMatch) {
    budgetVnd = parseInt(kMatch[1], 10) * 1_000;
  }

  let guests: number | undefined;
  const guestMatch = prompt.match(/(\d+)\s*(?:người|khách|guests?|people|pax|人|名)/i);
  if (guestMatch) {
    guests = parseInt(guestMatch[1], 10);
  } else if (norm.includes('hai nguoi') || norm.includes('couple') || norm.includes('cap doi') || prompt.includes('双人') || prompt.includes('カップル')) {
    guests = 2;
  }

  let nights: number | undefined;
  const nightMatch = prompt.match(/(\d+)\s*(?:đêm|nights?|晚|泊)/i);
  if (nightMatch) {
    nights = parseInt(nightMatch[1], 10);
  }

  let category: PropertyCategory | undefined;
  if (norm.includes('villa') || prompt.includes('别墅') || prompt.includes('ヴィラ')) category = 'villa';
  else if (norm.includes('homestay') || prompt.includes('民宿') || prompt.includes('ホームステイ')) category = 'homestay';
  else if (norm.includes('resort') || prompt.includes('度假村') || prompt.includes('リゾート')) category = 'resort';
  else if (norm.includes('hotel') || norm.includes('khach san') || prompt.includes('酒店') || prompt.includes('ホテル')) category = 'hotel';
  else if (norm.includes('glamping')) category = 'glamping';

  const amenities: AmenityKey[] = [];
  if (norm.includes('ho boi rieng') || norm.includes('private pool') || prompt.includes('私人泳池') || prompt.includes('プライベートプール')) {
    amenities.push('private_pool');
  } else if (norm.includes('ho boi') || norm.includes('pool') || prompt.includes('泳池') || prompt.includes('プール')) {
    amenities.push('pool');
  }
  if (norm.includes('gan bien') || norm.includes('beach') || prompt.includes('海滨') || prompt.includes('海')) {
    amenities.push('beachfront');
  }
  if (norm.includes('bbq') || prompt.includes('烧烤')) amenities.push('bbq');
  if (norm.includes('thu cung') || norm.includes('pet')) amenities.push('pet_friendly');

  return { destinationSlug, destinationName, budgetVnd, guests, nights, category, amenities };
}

export function generateNaviReply(
  prompt: string,
  properties: Property[],
  locale: Locale,
  currency: 'VND' | 'USD' | 'CNY' | 'JPY'
): NaviMessage {
  const intent = parseNaviPrompt(prompt, locale);

  const scored = properties
    .map((prop) => {
      let score = 0;
      const effectivePrice = getDiscountedNightlyPrice(prop.basePriceVnd, prop.discountPercent);
      if (intent.destinationSlug && prop.destinationSlug === intent.destinationSlug) score += 50;
      if (intent.category && prop.category === intent.category) score += 25;
      if (intent.budgetVnd) {
        if (effectivePrice <= intent.budgetVnd) score += 20;
        else if (effectivePrice <= intent.budgetVnd * 1.2) score += 5;
        else score -= 15;
      }
      if (intent.guests && prop.guestCapacity >= intent.guests) score += 18;
      for (const a of intent.amenities) {
        if (prop.amenities.includes(a)) score += 15;
      }
      score += prop.rating;
      return { prop, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.prop);

  const destLabel = intent.destinationName ?? (locale === 'vi' ? 'Việt Nam' : locale === 'en' ? 'Vietnam' : locale === 'zh' ? '越南' : 'ベトナム');
  const nightsCount = intent.nights ?? 2;

  const summaryByLocale: Record<Locale, string> = {
    vi: `Navi (Demo) đã tìm thấy ${scored.length} chỗ nghỉ phù hợp tại ${destLabel}${intent.guests ? ` cho ${intent.guests} khách` : ''}${intent.budgetVnd ? ` quanh mức ${formatCurrency(intent.budgetVnd, currency, locale)}/đêm` : ''}. Toàn bộ gợi ý đều lấy trực tiếp từ dữ liệu chỗ nghỉ mẫu trên NTrip.`,
    en: `Navi (Demo) selected ${scored.length} matching stays in ${destLabel}${intent.guests ? ` for ${intent.guests} guests` : ''}${intent.budgetVnd ? ` around ${formatCurrency(intent.budgetVnd, currency, locale)}/night` : ''}, grounded strictly in NTrip seeded inventory.`,
    zh: `Navi（演示）在${destLabel}为您筛选了 ${scored.length} 家匹配住宿${intent.guests ? `（适合 ${intent.guests} 位客人）` : ''}${intent.budgetVnd ? `，预算约 ${formatCurrency(intent.budgetVnd, currency, locale)}/晚` : ''}。`,
    ja: `Navi（デモ）が${destLabel}で条件に合う宿泊先を ${scored.length} 件選出しました${intent.guests ? `（${intent.guests} 名向け）` : ''}${intent.budgetVnd ? `・目安 ${formatCurrency(intent.budgetVnd, currency, locale)}/泊` : ''}。`,
  };

  const suggestedDayPlan = Array.from({ length: Math.min(4, Math.max(2, nightsCount + 1)) }, (_, i) => ({
    day: i + 1,
    summary:
      locale === 'vi'
        ? i === 0
          ? `Nhận phòng tại ${destLabel}, dạo khu trung tâm và dùng bữa tối địa phương.`
          : i === nightsCount
            ? `Ăn sáng, cà phê buổi sớm, mua đặc sản và trả phòng.`
            : `Khám phá điểm ngắm cảnh đẹp nhất ${destLabel}, ăn trưa bản địa và nghỉ ngơi buổi tối.`
        : locale === 'en'
          ? i === 0
            ? `Check in at ${destLabel}, stroll downtown, and enjoy a local dinner.`
            : i === nightsCount
              ? `Morning coffee, local treats, and relaxed check-out.`
              : `Scenic viewpoints around ${destLabel}, regional lunch, and peaceful evening.`
          : locale === 'zh'
            ? i === 0
              ? `抵达${destLabel}办理入住，漫步中心区并享用当地晚餐。`
              : i === nightsCount
                ? `清晨咖啡、选购手信后悠闲退房。`
                : `探索${destLabel}核心景点、品尝特色午餐并在住处放松。`
            : i === 0
              ? `${destLabel}でチェックイン後、街歩きとご当地ディナー。`
              : i === nightsCount
                ? `モーニングコーヒーを楽しんでチェックアウト。`
                : `${destLabel}の絶景スポット巡りとローカルランチ。`,
  }));

  return {
    id: `navi-${Date.now()}`,
    role: 'assistant',
    content: summaryByLocale[locale],
    createdAt: new Date().toISOString(),
    parsedIntent: {
      destinationName: intent.destinationName,
      budgetVnd: intent.budgetVnd,
      guests: intent.guests,
      nights: intent.nights,
      category: intent.category,
      amenities: intent.amenities,
    },
    recommendedPropertyIds: scored.map((p) => p.id),
    suggestedDayPlan,
  };
}
