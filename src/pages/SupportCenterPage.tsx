import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, LifeBuoy, MessageSquarePlus, ShieldCheck, Star } from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import {
  useNTripV6Store,
  type SupportTicketCategory,
  type SupportTicketPriority,
  type SupportTicketStatus,
} from '@/stores/useNTripV6Store';

const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  booking: 'Booking & Dates',
  payment_dispute: 'Payment Dispute',
  refund_inquiry: 'Refund Inquiry',
  provider_complaint: 'Provider Complaint',
  account: 'Account & Privacy',
  general: 'General Inquiry',
};

const FAQ_ITEMS = [
  {
    q: 'Are bookings and payments on PUBLIC_DEMO real?',
    a: 'No. PUBLIC_DEMO runs simulated local transactions only so you can safely test booking, vouchers, cancellation, and trip planning without real charges.',
  },
  {
    q: 'How are refunds and disputes handled in commercial mode?',
    a: 'Every cancellation calculates refund eligibility server-side against the booking snapshot. Payment disputes and provider complaints are tracked via auditable support tickets.',
  },
  {
    q: 'Can I request export or deletion of my personal data?',
    a: 'Yes. Visit Profile → Privacy & Account to trigger a data export or submit an account deletion request with confirmation.',
  },
  {
    q: 'Are NTrip Rewards points redeemable for cash?',
    a: 'Monetary redemption is intentionally disabled until business rules and financial liabilities are approved for commercial launch.',
  },
];

export function SupportCenterPage() {
  const { lp } = useI18n();
  const user = useNTripStore((s) => s.user);
  const showToast = useNTripStore((s) => s.showToast);
  const tickets = useNTripV6Store((s) => s.tickets);
  const surveys = useNTripV6Store((s) => s.surveys);
  const createTicket = useNTripV6Store((s) => s.createTicket);
  const addTicketMessage = useNTripV6Store((s) => s.addTicketMessage);
  const resolveTicket = useNTripV6Store((s) => s.resolveTicket);
  const submitSurvey = useNTripV6Store((s) => s.submitSurvey);

  const [tab, setTab] = useState<'tickets' | 'faq' | 'survey'>('tickets');
  const [category, setCategory] = useState<SupportTicketCategory>('booking');
  const [priority, setPriority] = useState<SupportTicketPriority>('NORMAL');
  const [bookingRef, setBookingRef] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [csatScore, setCsatScore] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [surveyFeedback, setSurveyFeedback] = useState('');

  const isStaff = ['support', 'moderator', 'admin', 'super_admin'].includes(user.role);

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 4 || description.trim().length < 10) {
      showToast('Please enter a subject (4+ chars) and description (10+ chars).');
      return;
    }
    const created = createTicket({ category, priority, bookingRef, subject, description });
    setSubject('');
    setDescription('');
    setBookingRef('');
    showToast(`Created support ticket ${created.ticketNumber}.`);
  };

  const handleSurveySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitSurvey({ csatScore, feedback: surveyFeedback });
    setSurveyFeedback('');
    showToast('Thank you for your service quality feedback.');
  };

  const statusBadge = (status: SupportTicketStatus) => {
    if (status === 'RESOLVED' || status === 'CLOSED') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'IN_REVIEW' || status === 'WAITING_CUSTOMER') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-blue-50 text-blue-700 border-blue-200';
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E0CE]">
            <LifeBuoy className="h-4 w-4" />
            Support &amp; Service Quality Center · {APP_CONFIG.mode}
          </div>
          <h1 className="text-2xl font-bold">Customer Support, Disputes &amp; Feedback</h1>
          <p className="text-xs text-white/75">
            Track booking-linked tickets, payment disputes, refund inquiries, provider complaints, and CSAT surveys.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'tickets' as const, label: `Tickets (${tickets.length})` },
            { id: 'faq' as const, label: 'FAQ' },
            { id: 'survey' as const, label: `Feedback (${surveys.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-3.5 py-2 font-semibold ${tab === item.id ? 'bg-[#0066FF] text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}
            >
              {item.label}
            </button>
          ))}
            <Link
              to={lp('/wiki')}
              className="rounded-xl px-3.5 py-2 font-semibold bg-white/10 text-white hover:bg-white/20"
            >
              Wiki
            </Link>
        </div>
      </div>

      {tab === 'tickets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleCreateTicket} className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3.5">
            <h2 className="text-sm font-bold text-[#10233F] inline-flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-[#0066FF]" />
              Open Support Ticket
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#64748B] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-2.5"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#64748B] mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-2.5"
                >
                  {(['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const).map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="text-xs">
              <label className="block text-[#64748B] mb-1">Booking Reference (optional)</label>
              <input
                value={bookingRef}
                onChange={(e) => setBookingRef(e.target.value)}
                placeholder="e.g. NTR-2026-AB12"
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3"
              />
            </div>
            <div className="text-xs">
              <label className="block text-[#64748B] mb-1">Subject</label>
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Short summary of your request"
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3"
              />
            </div>
            <div className="text-xs">
              <label className="block text-[#64748B] mb-1">Details</label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened so our team can help..."
                className="w-full rounded-xl border border-[#E2E8F0] p-3 resize-none"
              />
            </div>
            <button type="submit" className="w-full h-10 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold">
              Submit Support Ticket
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {tickets.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
                No support tickets yet. Open a ticket on the left for bookings, refunds, disputes, or provider feedback.
              </div>
            ) : (
              tickets.map((tkt) => (
                <div key={tkt.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[#64748B] font-mono">
                        {tkt.ticketNumber} · {CATEGORY_LABELS[tkt.category]} · {tkt.priority}
                        {tkt.bookingRef ? ` · Booking #${tkt.bookingRef}` : ''}
                      </div>
                      <h3 className="text-sm font-bold text-[#10233F] mt-0.5">{tkt.subject}</h3>
                    </div>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border ${statusBadge(tkt.status)}`}>
                      {tkt.status}
                    </span>
                  </div>

                  <div className="space-y-2 border-t border-[#F1F5F9] pt-3">
                    {tkt.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl px-3 py-2 text-xs ${m.sender === 'staff' ? 'bg-[#EFF6FF] text-[#10233F]' : 'bg-[#F6F8FC] text-[#334155]'}`}
                      >
                        <div className="font-semibold text-[10px] uppercase text-[#64748B] mb-0.5">
                          {m.sender === 'staff' ? 'Support Team' : 'You'} · {m.createdAtIso.slice(0, 16).replace('T', ' ')}
                        </div>
                        <p>{m.body}</p>
                      </div>
                    ))}
                  </div>

                  {tkt.resolutionNote && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                      <strong>Resolution:</strong> {tkt.resolutionNote}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-2">
                    <input
                      value={replyText[tkt.id] || ''}
                      onChange={(e) => setReplyText((prev) => ({ ...prev, [tkt.id]: e.target.value }))}
                      placeholder={isStaff ? 'Add staff reply or resolution note...' : 'Add follow-up message...'}
                      className="flex-1 min-w-[200px] h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const text = (replyText[tkt.id] || '').trim();
                        if (!text) return;
                        addTicketMessage(tkt.id, isStaff ? 'staff' : 'customer', text);
                        setReplyText((prev) => ({ ...prev, [tkt.id]: '' }));
                      }}
                      className="h-9 px-3 rounded-xl bg-[#10233F] text-white text-xs font-semibold"
                    >
                      Reply
                    </button>
                    {isStaff && tkt.status !== 'RESOLVED' && (
                      <button
                        type="button"
                        onClick={() => {
                          const note = (replyText[tkt.id] || '').trim() || 'Resolved by staff review.';
                          resolveTicket(tkt.id, note, 'RESOLVED');
                          setReplyText((prev) => ({ ...prev, [tkt.id]: '' }));
                          showToast(`Marked ${tkt.ticketNumber} as RESOLVED.`);
                        }}
                        className="h-9 px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'faq' && (
        <div className="space-y-3">
          {FAQ_ITEMS.map((item) => (
            <div key={item.q} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-1.5">
              <h2 className="text-sm font-bold text-[#10233F] inline-flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#0066FF]" />
                {item.q}
              </h2>
              <p className="text-xs text-[#64748B] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'survey' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleSurveySubmit} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#10233F]">Service Quality Survey (CSAT)</h2>
            <div className="flex items-center gap-2">
              {([1, 2, 3, 4, 5] as const).map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setCsatScore(score)}
                  className={`h-10 w-10 rounded-xl border flex items-center justify-center transition-colors ${
                    csatScore >= score ? 'border-amber-400 bg-amber-50 text-amber-500' : 'border-[#E2E8F0] text-[#94A3B8]'
                  }`}
                  aria-label={`Rate ${score} out of 5`}
                >
                  <Star className={`h-4 w-4 ${csatScore >= score ? 'fill-amber-400' : ''}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={surveyFeedback}
              onChange={(e) => setSurveyFeedback(e.target.value)}
              placeholder="Share feedback on booking, service quality, or support..."
              className="w-full rounded-xl border border-[#E2E8F0] p-3 text-xs resize-none"
            />
            <button type="submit" className="h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold">
              Submit Feedback
            </button>
          </form>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#10233F]">Submitted Feedback ({surveys.length})</h2>
            {surveys.length === 0 ? (
              <p className="text-xs text-[#64748B]">No feedback recorded yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {surveys.map((s) => (
                  <li key={s.id} className="rounded-xl bg-[#F6F8FC] p-3 space-y-1">
                    <div className="font-bold text-[#10233F] tabular-nums">{s.csatScore} / 5 ★</div>
                    <p className="text-[#475569]">{s.feedback || 'No written comment.'}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
