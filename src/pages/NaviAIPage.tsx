import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarPlus, RotateCcw, Send, Sparkles, Trash2 } from 'lucide-react';
import { PROPERTIES } from '@/data/propertiesSeed';
import { generateNaviReply } from '@/services/naviService';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { getDefaultStayDates } from '@/utils/date';
import { PropertyCard } from '@/components/property/PropertyCard';

export function NaviAIPage() {
  const { locale, currency, t, lp } = useI18n();
  const navigate = useNavigate();
  const messages = useNTripStore((s) => s.naviMessages);
  const addNaviMessage = useNTripStore((s) => s.addNaviMessage);
  const clearNaviMessages = useNTripStore((s) => s.clearNaviMessages);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);

  const [input, setInput] = useState('');

  const samplePrompts = [
    t('ai.prompt1'),
    t('ai.prompt2'),
    t('ai.prompt3'),
    t('ai.prompt4'),
  ];

  const handleSend = (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt) return;
    addNaviMessage({
      id: `user-${Date.now()}`,
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
    });
    const reply = generateNaviReply(prompt, PROPERTIES, locale, currency);
    addNaviMessage(reply);
    setInput('');
  };

  const lastUserPrompt = [...messages].reverse().find((m) => m.role === 'user')?.content;

  const openInPlanner = (title: string, dayPlan: Array<{ day: number; summary: string }>) => {
    const dates = getDefaultStayDates();
    upsertItinerary({
      id: `trip-navi-${Date.now()}`,
      title,
      destinationSlug: 'da-lat',
      startDate: dates.checkIn,
      endDate: dates.checkOut,
      travellers: 2,
      budgetVnd: 5000000,
      days: dayPlan.map((d) => ({
        dayNumber: d.day,
        date: dates.checkIn,
        activities: [
          {
            id: `act-${Date.now()}-${d.day}`,
            time: '09:00',
            slot: 'morning',
            type: 'attraction',
            title: d.summary,
            note: 'Navi Demo',
            estimatedCostVnd: 500000,
          },
        ],
      })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isSharedDemo: false,
    });
    navigate(lp('/planner'));
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00B8A9] mb-1">
            <Sparkles className="h-4 w-4" />
            {t('ai.demoBadge')}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('ai.title')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{t('ai.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          {lastUserPrompt && (
            <button
              type="button"
              onClick={() => handleSend(lastUserPrompt)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('ai.regenerate')}
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearNaviMessages}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('ai.clear')}
            </button>
          )}
        </div>
      </div>

      {/* Suggested Prompts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-6">
        {samplePrompts.map((p, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSend(p)}
            className="text-left rounded-2xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] p-4 text-xs sm:text-sm font-medium text-[#172B4D] transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Conversation */}
      <div className="space-y-6 mb-8">
        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-xl rounded-2xl bg-[#0066FF] text-white px-5 py-3 text-sm leading-relaxed">
                  {msg.content}
                </div>
              </div>
            );
          }

          const recommended = (msg.recommendedPropertyIds ?? [])
            .map((id) => PROPERTIES.find((p) => p.id === id))
            .filter(Boolean) as typeof PROPERTIES;

          return (
            <div key={msg.id} className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-5">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#10233F] text-[#00B8A9] flex items-center justify-center shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
                <p className="text-sm text-[#172B4D] leading-relaxed pt-1">{msg.content}</p>
              </div>

              {recommended.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold text-[#64748B] mb-3">{t('ai.recommendedProperties')}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {recommended.map((p) => <PropertyCard key={p.id} property={p} />)}
                  </div>
                </div>
              )}

              {msg.suggestedDayPlan && msg.suggestedDayPlan.length > 0 && (
                <div className="pt-4 border-t border-[#F1F5F9]">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs font-bold text-[#64748B]">{t('ai.suggestedPlan')}</h3>
                    <button
                      type="button"
                      onClick={() => openInPlanner(msg.parsedIntent?.destinationName ? `${msg.parsedIntent.destinationName} (Navi)` : 'NTrip Navi Plan', msg.suggestedDayPlan!)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] hover:underline"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      {t('ai.addAllToPlanner')}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {msg.suggestedDayPlan.map((d) => (
                      <div key={d.day} className="rounded-xl bg-[#F6F8FC] p-3 text-xs">
                        <div className="font-bold text-[#10233F] mb-1">Day {d.day}</div>
                        <p className="text-[#64748B] leading-relaxed">{d.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Input */}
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
          placeholder={t('ai.inputPlaceholder')}
          className="flex-1 bg-transparent px-3 py-2 text-sm focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-5 py-2.5 text-sm font-semibold whitespace-nowrap"
        >
          <Send className="h-4 w-4" />
          <span>{t('ai.send')}</span>
        </button>
      </form>

      <p className="text-center text-xs text-[#64748B] mt-4">
        <Link to={lp('/stays')} className="hover:text-[#0066FF] underline">{t('nav.stays')}</Link>
      </p>
    </div>
  );
}
