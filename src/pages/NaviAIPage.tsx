import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CalendarPlus,
  MessageSquarePlus,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  generateNaviConciergeReply,
  mergeNaviContext,
  type NaviConciergeReply,
  type NaviConversationContext,
  type NaviRecommendationCard,
} from '@/services/naviConciergeV25';
import { generateSmartItinerary } from '@/services/tripBudgetEngine';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { getDefaultStayDates } from '@/utils/date';
import { getDestinationBySlug } from '@/data/destinations';
import { SmartImage } from '@/components/common/SmartImage';

interface NaviSession {
  id: string;
  title: string;
  context?: NaviConversationContext;
  items: Array<
    | { id: string; role: 'user'; content: string; createdAt: string }
    | NaviConciergeReply
  >;
}

const QUICK_ACTIONS_BY_LOCALE = {
  vi: [
    'Tìm phòng gần tôi nghỉ 3 tiếng dưới 250k',
    'Cuối tuần này đi Đà Lạt 2 người 3 triệu',
    'Quán cà phê yên tĩnh có ổ cắm',
    'Thuê xe máy giao tận khách sạn lúc 8 giờ',
    'Đặt bàn nhà hàng hải sản cho 10 người',
    'Đặt spa cho hai người chiều nay',
    'Workshop cà phê sáng chủ nhật',
    'Hôm nay có gì vui quanh đây?',
  ],
  en: [
    'Hourly room near me under 250k VND',
    'Da Lat weekend for 2, budget 3M VND',
    'Quiet cafe with power outlets',
    'Motorbike delivery to hotel at 8 AM',
    'Seafood dinner table for 10 guests',
    'Couples spa session this afternoon',
    'Sunday morning coffee workshop',
    'What is fun to do nearby today?',
  ],
  zh: [
    '附近3小时钟点房预算25万越南盾',
    '本周末大叻2人行预算300万',
    '安静有插座的咖啡馆',
    '早上8点送摩托车到酒店',
    '预订10人海鲜餐厅座位',
    '今天下午双人水疗SPA',
    '周日上午咖啡手作体验',
    '今天附近有什么好玩的？',
  ],
  ja: [
    '近くで3時間・25万VND以下の部屋',
    '週末ダラット2名・予算300万VND',
    'コンセントのある静かなカフェ',
    '朝8時にホテルへバイク配達',
    '10名用のシーフードレストラン予約',
    '今日の午後にペアスパ予約',
    '日曜朝のコーヒーワークショップ',
    '今日近くで楽しめるスポットは？',
  ],
  ko: [
    '근처 3시간 대실 객실 25만 VND 이하',
    '이번 주말 달랏 2인, 예산 300만 VND',
    '콘센트가 있는 조용한 카페',
    '오전 8시 호텔로 오토바이 배달',
    '10명 해산물 레스토랑 테이블 예약',
    '오늘 오후 커플 스파 예약',
    '일요일 오전 커피 워크숍',
    '오늘 근처에 즐길 거리가 뭐가 있을까요?',
  ],
  es: [
    'Habitación por 3 horas cerca de mí por menos de 250k VND',
    'Fin de semana en Da Lat para 2, presupuesto 3M VND',
    'Cafetería tranquila con enchufes',
    'Entrega de moto al hotel a las 8 AM',
    'Mesa en restaurante de mariscos para 10 personas',
    'Sesión de spa en pareja esta tarde',
    'Taller de café el domingo por la mañana',
    '¿Qué hay divertido para hacer cerca hoy?',
  ],
} as const;

export function NaviAIPage() {
  const { locale, uiLocale, currency, lp, t } = useI18n();
  const QUICK_ACTIONS = QUICK_ACTIONS_BY_LOCALE[uiLocale] ?? QUICK_ACTIONS_BY_LOCALE.vi;
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const showToast = useNTripStore((s) => s.showToast);
  const addToCart = useMarketplaceStore((s) => s.addToCart);

  const [searchParams] = useSearchParams();
  const destParam = searchParams.get('dest') ?? '';
  const destObj = destParam ? getDestinationBySlug(destParam) : undefined;
  const initialContext: NaviConversationContext | undefined = destObj
    ? {
        destinationSlug: destObj.slug,
        destinationName: destObj.name[locale],
        serviceKinds: [],
      }
    : undefined;
  const initialDraft = destObj ? t('naviUi.defaultDraft', { name: destObj.name[locale] }) : '';

  const [sessions, setSessions] = useState<NaviSession[]>([
    {
      id: 'sess-default',
      title: destObj ? destObj.name[locale] : t('naviUi.newChat'),
      context: initialContext,
      items: [],
    },
  ]);
  const [activeSessionId, setActiveSessionId] = useState('sess-default');
  const [input, setInput] = useState(initialDraft);
  const [disabledChips, setDisabledChips] = useState<Record<string, boolean>>({});

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0];

  const handleSend = (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user' as const,
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    const reply = generateNaviConciergeReply(prompt, locale, currency, activeSession.context);
    const nextContext = mergeNaviContext(activeSession.context, reply.intent);

    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== activeSession.id) return sess;
        const nextTitle =
          sess.items.length === 0 ? prompt.slice(0, 32) : sess.title;
        return { ...sess, title: nextTitle, context: nextContext, items: [...sess.items, userMsg, reply] };
      })
    );
    setInput('');
  };

  const handleNewSession = () => {
    const id = `sess-${Date.now()}`;
    setSessions((prev) => [{ id, title: t('naviUi.newChat'), items: [] }, ...prev]);
    setActiveSessionId(id);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (next.length === 0) {
        const fresh = { id: `sess-${Date.now()}`, title: t('naviUi.newChat'), items: [] };
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSessionId === id) setActiveSessionId(next[0].id);
      return next;
    });
  };

  const handleRenameSession = (id: string) => {
    const target = sessions.find((s) => s.id === id);
    if (!target) return;
    const label = target.title === t('naviUi.newChat') ? t('naviUi.savedTrip') : `${target.title} ★`;
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title: label } : s)));
  };

  const handleAddCardToCart = (card: NaviRecommendationCard) => {
    const dates = getDefaultStayDates();
    addToCart({
      serviceType:
        card.entityKind === 'workshop'
          ? 'LOCAL_EXPERIENCE'
          : card.entityKind === 'vehicle'
            ? 'MOTORBIKE_RENTAL'
            : card.entityKind === 'spa'
              ? 'WELLNESS'
              : card.entityKind === 'coffee'
                ? 'COFFEE_VOUCHER'
                : card.entityKind === 'restaurant'
                  ? 'RESTAURANT'
                  : card.entityKind === 'tour'
                    ? 'TOUR'
                    : card.entityKind === 'ticket'
                      ? 'ATTRACTION_TICKET'
                      : 'PACKAGE',
      serviceId: card.id,
      serviceSlug: card.bookingPath.split('/').pop() || card.id,
      title: card.title,
      subtitle: t('naviUi.addedFromNavi', { loc: card.location }),
      image: card.image,
      destinationSlug: card.destinationSlug,
      supplierId: 'sup-navi-demo',
      supplierName: 'NTrip Demo Catalog',
      date: dates.checkIn,
      quantity: 1,
      travellers: 1,
      unitPriceVnd: card.priceVnd,
      baseSubtotalVnd: card.priceVnd,
      serviceFeeVnd: 0,
      depositRequiredVnd: 0,
      payableNowVnd: card.priceVnd,
      payableLaterVnd: 0,
      totalPriceVnd: card.priceVnd,
      confirmationMode: 'INSTANT',
      cancellationPolicy: 'free_24h',
      metadata: { source: 'navi_concierge_v25' },
    });
    showToast(t('naviUi.addedToast', { title: card.title }));
  };

  const handleConvertToTrip = (reply: NaviConciergeReply) => {
    const dates = getDefaultStayDates();
    const trip = generateSmartItinerary({
      destinationSlug: reply.intent.destinationSlug || 'da-lat',
      startDate: dates.checkIn,
      daysCount: reply.intent.durationDays || 2,
      travellers: reply.intent.guests || 2,
      budgetVnd: reply.intent.budgetVnd || 5000000,
      pace: 'balanced',
      locale,
      title: reply.suggestedTripTitle,
    });
    upsertItinerary(trip);
    showToast(t('naviUi.convertedToast'));
    navigate(lp('/planner'));
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3">
          <button
            type="button"
            onClick={handleNewSession}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 text-xs font-semibold text-white"
          >
            <MessageSquarePlus className="h-4 w-4" />
            {t('naviUi.newChat')}
          </button>

          <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
            {sessions.map((sess) => (
              <div
                key={sess.id}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                  sess.id === activeSession.id
                    ? 'bg-[#EFF6FF] text-[#0066FF] font-semibold'
                    : 'text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveSessionId(sess.id)}
                  className="flex-1 text-left truncate"
                >
                  {sess.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleRenameSession(sess.id)}
                  aria-label={t('naviUi.renameAria')}
                  className="text-[11px] opacity-70 hover:opacity-100"
                >
                  ✎
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSession(sess.id)}
                  aria-label={t('naviUi.deleteAria')}
                  className="text-[#DC2626] opacity-70 hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-[#64748B] leading-relaxed border-t border-[#E2E8F0] pt-3">
            {t('naviUi.disclaimer')}
          </p>
        </aside>

        <section className="lg:col-span-9 space-y-6">
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E0CE]">
              <Sparkles className="h-4 w-4" />
              {t('naviUi.badge')}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold">{t('naviUi.heroTitle')}</h1>
            <p className="text-xs sm:text-sm text-white/80">{t('naviUi.heroDesc')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {QUICK_ACTIONS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSend(prompt)}
                className="text-left rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] p-3 text-xs font-medium text-[#172B4D] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="space-y-5">
            {activeSession.items.map((item) => {
              if (item.role === 'user') {
                return (
                  <div key={item.id} className="flex justify-end">
                    <div className="max-w-xl rounded-2xl bg-[#0066FF] text-white px-5 py-3 text-sm">
                      {item.content}
                    </div>
                  </div>
                );
              }

              const chips = [
                item.intent.destinationName ? t('naviUi.chipDest', { v: item.intent.destinationName }) : null,
                item.intent.relativeDateLabel ? t('naviUi.chipWhen', { v: item.intent.relativeDateLabel }) : null,
                item.intent.durationDays ? t('naviUi.chipDays', { v: item.intent.durationDays }) : null,
                item.intent.durationHours ? t('naviUi.chipHours', { v: item.intent.durationHours }) : null,
                item.intent.guests ? t('naviUi.chipGuests', { v: item.intent.guests }) : null,
                item.intent.budgetVnd ? t('naviUi.chipBudget', { v: fmt(item.intent.budgetVnd) }) : null,
                ...item.intent.amenities.map((a) => t('naviUi.chipAmenity', { v: a })),
              ].filter(Boolean) as string[];

              return (
                <div key={item.id} className="rounded-3xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-xl bg-[#10233F] text-[#00E0CE] flex items-center justify-center shrink-0">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="space-y-2 flex-1">
                      <p className="text-sm text-[#172B4D] leading-relaxed">{item.content}</p>
                      {chips.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {chips.map((chip) => {
                            const key = `${item.id}-${chip}`;
                            if (disabledChips[key]) return null;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setDisabledChips((prev) => ({ ...prev, [key]: true }))}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-medium text-[#0066FF]"
                                title={t('naviUi.removeChipTitle')}
                              >
                                {chip}
                                <X className="h-3 w-3" />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {item.recommendations.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                      {item.recommendations.map((card) => (
                        <div key={card.id} className="rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col">
                          <div className="aspect-[16/10] bg-[#F1F5F9]">
                            <SmartImage src={card.image} alt={card.title} className="h-full w-full object-cover" />
                          </div>
                          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                                <span>{card.availabilityLabel}</span>
                                <span className="inline-flex items-center gap-0.5 font-semibold text-[#172B4D] tabular-nums">
                                  <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                                  {card.rating.toFixed(1)}
                                </span>
                              </div>
                              <h3 className="text-sm font-bold text-[#172B4D] line-clamp-1">{card.title}</h3>
                              <p className="text-xs text-[#64748B] line-clamp-1">{card.location}</p>
                              <p className="text-[11px] text-[#0F766E]">{card.reason}</p>
                              <div className="text-sm font-bold text-[#10233F] tabular-nums">
                                {fmt(card.priceVnd)}{' '}
                                <span className="text-[11px] font-normal text-[#64748B]">{card.priceUnitLabel}</span>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#F1F5F9]">
                              <Link
                                to={lp(card.detailPath)}
                                className="flex-1 min-h-[34px] inline-flex items-center justify-center rounded-lg bg-[#0066FF] px-2.5 text-[11px] font-semibold text-white"
                              >
                                {t('naviUi.viewBookBtn')}
                              </Link>
                              {card.entityKind !== 'stay' && (
                                <button
                                  type="button"
                                  onClick={() => handleAddCardToCart(card)}
                                  className="min-h-[34px] inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] px-2.5 text-[11px] font-semibold text-[#172B4D] hover:bg-[#F8FAFC]"
                                  title={t('naviUi.addCartTitle')}
                                >
                                  <ShoppingBag className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {item.intent.clarificationOptions.length > 0 && item.intent.needsClarification && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9] text-xs">
                      <span className="text-[#64748B]">{t('naviUi.clarifyLabel')}</span>
                      {item.intent.clarificationOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleSend(opt)}
                          className="rounded-lg border border-[#0066FF] px-2.5 py-1 font-medium text-[#0066FF] hover:bg-[#EFF6FF]"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
                    <button
                      type="button"
                      onClick={() => handleConvertToTrip(item)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#10233F] px-3.5 text-xs font-semibold text-white"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      {t('naviUi.convertBtn')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="sticky bottom-20 md:bottom-6 bg-white rounded-2xl border border-[#E2E8F0] shadow-lg p-2 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('naviUi.inputPh')}
              className="flex-1 bg-transparent px-3 py-2 text-sm focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-5 text-sm font-semibold whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              <span>{t('naviUi.sendBtn')}</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
