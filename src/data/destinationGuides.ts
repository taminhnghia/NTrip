import type { DestinationDayPlan, DestinationGuide } from '@/types';
import { DESTINATIONS } from './destinations';

function buildItinerariesForDest(nameVi: string, nameEn: string, nameZh: string, nameJa: string, attr0: string, food0: string): DestinationDayPlan[] {
  const plan2: DestinationDayPlan = {
    durationDays: 2,
    title: {
      vi: `${nameVi} 2 ngày 1 đêm nhẹ nhàng`,
      en: `Calm 2-day ${nameEn} escape`,
      zh: `${nameZh}轻松 2 日游`,
      ja: `ゆったり${nameJa} 1泊2日`,
    },
    days: [
      {
        day: 1,
        morning: { vi: `Di chuyển đến ${nameVi} và uống cà phê sáng`, en: `Arrive in ${nameEn} & morning coffee`, zh: `抵达${nameZh}并享晨间咖啡`, ja: `${nameJa}到着と朝カフェ` },
        afternoon: { vi: `Nhận phòng & khám phá ${attr0}`, en: `Check in & explore ${attr0}`, zh: `入住并游览${attr0}`, ja: `チェックイン＆${attr0}散策` },
        evening: { vi: `Thưởng thức ${food0} buổi tối`, en: `Dinner featuring ${food0}`, zh: `晚间品尝${food0}`, ja: `夕食は${food0}を堪能` },
      },
      {
        day: 2,
        morning: { vi: 'Đón bình minh, dạo chợ địa phương', en: 'Sunrise walk & local market', zh: '日出漫步与当地集市', ja: '朝日散歩とローカル市場' },
        afternoon: { vi: 'Trả phòng, mua đặc sản và khởi hành về', en: 'Check out & head home', zh: '退房返程', ja: 'チェックアウト・帰路へ' },
        evening: { vi: 'Lưu lại ảnh đẹp trên lịch trình NTrip', en: 'Save trip notes in NTrip Planner', zh: '在 NTrip 记录旅途回忆', ja: 'NTripで旅の記録を保存' },
      },
    ],
  };

  const plan3: DestinationDayPlan = {
    durationDays: 3,
    title: {
      vi: `${nameVi} 3 ngày 2 đêm cân bằng`,
      en: `Balanced 3-day ${nameEn} itinerary`,
      zh: `${nameZh}经典 3 日游`,
      ja: `定番${nameJa} 2泊3日`,
    },
    days: [
      ...plan2.days.slice(0, 1),
      {
        day: 2,
        morning: { vi: 'Khám phá cảnh quan đặc trưng từ sáng sớm', en: 'Early scenic discovery walk', zh: '清晨探索经典风光', ja: '早朝の絶景散策' },
        afternoon: { vi: 'Trải nghiệm văn hóa & cà phê nghỉ chân', en: 'Local culture & afternoon café', zh: '文化体验与午后咖啡', ja: '文化体験とカフェ休憩' },
        evening: { vi: 'Ẩm thực bản địa & dạo phố đêm', en: 'Street food & evening stroll', zh: '地道美食与夜游', ja: 'ローカルグルメと夜散歩' },
      },
      {
        day: 3,
        morning: { vi: 'Thư giãn tại chỗ nghỉ, check-out trưa', en: 'Slow morning at stay & check-out', zh: '慢享晨光后退房', ja: '宿でゆったり後チェックアウト' },
        afternoon: { vi: 'Mua quà địa phương & di chuyển về', en: 'Pick souvenirs & depart', zh: '选购特产并返程', ja: 'お土産購入・出発' },
        evening: { vi: 'Đánh giá trải nghiệm (Demo)', en: 'Add demo trip notes', zh: '记录演示反馈', ja: 'デモ感想メモ' },
      },
    ],
  };

  const plan5: DestinationDayPlan = {
    durationDays: 5,
    title: {
      vi: `${nameVi} 5 ngày 4 đêm chuyên sâu`,
      en: `Deep-dive 5-day ${nameEn} journey`,
      zh: `${nameZh}深度 5 日游`,
      ja: `じっくり${nameJa} 4泊5日`,
    },
    days: [
      ...plan3.days.slice(0, 2),
      {
        day: 3,
        morning: { vi: 'Chuyến đi trong ngày đến vùng lân cận', en: 'Half-day excursion nearby', zh: '周边半日探索', ja: '近郊へのハーフデイトリップ' },
        afternoon: { vi: 'Nghỉ trưa & thưởng thức đặc sản vùng', en: 'Rest & regional tasting', zh: '午休与特色赏味', ja: '休憩とご当地味覚' },
        evening: { vi: 'Ngắm hoàng hôn thư giãn', en: 'Quiet sunset view', zh: '静赏落日余晖', ja: '穏やかな夕日観賞' },
      },
      {
        day: 4,
        morning: { vi: 'Hoạt động thể chất nhẹ / chụp ảnh', en: 'Light outdoor walk & photos', zh: '轻松户外与摄影', ja: '軽めのアクティビティ' },
        afternoon: { vi: 'Cà phê view đẹp & viết nhật ký', en: 'Scenic café & slow journaling', zh: '景观咖啡与慢时光', ja: '景色カフェでのんびり' },
        evening: { vi: 'Bữa tối chia tay đáng nhớ', en: 'Memorable farewell dinner', zh: '难忘告别晚餐', ja: '旅の締めくくりディナー' },
      },
      plan3.days[2],
    ],
  };

  return [plan2, plan3, plan5];
}

export const DESTINATION_GUIDES: DestinationGuide[] = DESTINATIONS.map((dest, idx) => {
  const relatedSlugs = DESTINATIONS.filter(
    (other) => other.slug !== dest.slug && other.region === dest.region
  )
    .slice(0, 4)
    .map((o) => o.slug);

  const isCool = dest.categories.includes('mountain');
  const bestSeason = isCool
    ? { vi: 'Tháng 10 – Tháng 4 (trời mát, ít mưa)', en: 'Oct – Apr (cool, crisp air)', zh: '10月 – 次年4月（凉爽少雨）', ja: '10月〜4月（涼しく晴天が多い）' }
    : { vi: 'Tháng 2 – Tháng 8 (nắng đẹp, biển êm)', en: 'Feb – Aug (sunny & calm)', zh: '2月 – 8月（晴朗舒适）', ja: '2月〜8月（晴れ間が多く快適）' };

  return {
    destinationSlug: dest.slug,
    bestSeason,
    idealDurations: idx % 3 === 0 ? [2, 3, 5] : [2, 3],
    coffeeSpots: [
      { vi: `Cà phê rang mộc trung tâm ${dest.name.vi} (Demo)`, en: `${dest.name.en} artisan roastery (Demo)`, zh: `${dest.name.zh}精品烘焙咖啡（演示）`, ja: `${dest.name.ja}ロースタリーカフェ（デモ）` },
      { vi: `Tiệm trà & bánh view thoáng ${dest.name.vi} (Demo)`, en: `Scenic tea & pastry house in ${dest.name.en} (Demo)`, zh: `${dest.name.zh}景观茶点屋（演示）`, ja: `${dest.name.ja}景色ティーハウス（デモ）` },
    ],
    experiences: [
      { vi: `Đi bộ khám phá bản địa ${dest.name.vi} (Demo)`, en: `Guided morning walk in ${dest.name.en} (Demo)`, zh: `${dest.name.zh}晨间本地漫步（演示）`, ja: `${dest.name.ja}朝のローカルウォーク（デモ）` },
      { vi: `Thử ẩm thực địa phương buổi tối (Demo)`, en: `Evening local food crawl (Demo)`, zh: `夜间地道美食体验（演示）`, ja: `夜のローカルフード巡り（デモ）` },
    ],
    itineraries: buildItinerariesForDest(
      dest.name.vi,
      dest.name.en,
      dest.name.zh,
      dest.name.ja,
      dest.attractions[0]?.vi ?? dest.name.vi,
      dest.foodHighlights[0]?.vi ?? dest.name.vi
    ),
    faqs: [
      {
        q: {
          vi: `Nên đi ${dest.name.vi} mấy ngày là hợp lý?`,
          en: `How many days are ideal for ${dest.name.en}?`,
          zh: `去${dest.name.zh}玩几天合适？`,
          ja: `${nameSafe(dest.name.ja)}は何日くらいが最適ですか？`,
        },
        a: {
          vi: 'Phổ biến nhất là 2–3 ngày cho cuối tuần hoặc 5 ngày nếu muốn khám phá sâu (gợi ý Demo).',
          en: '2–3 days works well for weekends, or 5 days for a relaxed deep dive (Demo guide).',
          zh: '周末推荐 2–3 天，深度慢游建议 5 天（演示建议）。',
          ja: '週末なら2〜3日、ゆったり巡るなら5日がおすすめです（デモ案内）。',
        },
      },
      {
        q: {
          vi: `Có thể thêm ${dest.name.vi} vào lịch trình NTrip không?`,
          en: `Can I add ${dest.name.en} to my NTrip itinerary?`,
          zh: `可以将${dest.name.zh}加入 NTrip 行程吗？`,
          ja: `${dest.name.ja}をNTripの旅程に追加できますか？`,
        },
        a: {
          vi: 'Có. Nhấn nút "Thêm điểm đến vào lịch trình" ngay đầu trang để tạo kế hoạch mẫu.',
          en: 'Yes. Use the "Add to itinerary" button above to create a draft plan locally.',
          zh: '可以，点击页面上方“加入行程”即可在本地生成草案。',
          ja: 'はい。上部のボタンからローカル旅程に追加できます。',
        },
      },
    ],
    relatedSlugs,
  };
});

function nameSafe(str: string): string {
  return str;
}

export function getDestinationGuideBySlug(slug: string): DestinationGuide | undefined {
  return DESTINATION_GUIDES.find((g) => g.destinationSlug === slug);
}
