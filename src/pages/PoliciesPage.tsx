import { FileText, ShieldAlert } from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';

export interface PolicySection {
  id: string;
  title: string;
  summary: string;
  points: string[];
}

export const COMMERCIAL_POLICY_SECTIONS: readonly PolicySection[] = [
  {
    id: 'terms',
    title: '1. Terms of Service',
    summary:
      'Governs use of the NTrip travel discovery and booking platform. In PUBLIC_DEMO mode, all orders and transactions are simulated locally.',
    points: [
      'Users must provide accurate contact information when submitting real pilot or commercial bookings.',
      'Automated scraping, price tampering, and abuse of referral or promotion rules are prohibited.',
      'NTrip operates independently and does not require accounts or inventory from NTrip Pro.',
    ],
  },
  {
    id: 'privacy',
    title: '2. Privacy Policy',
    summary:
      'Describes how NTrip collects, protects, exports, and deletes personal data with minimal retention.',
    points: [
      'PUBLIC_DEMO stores preferences, wishlists, itineraries, and simulated bookings strictly in browser storage.',
      'Optional analytics events require explicit user consent and strip email, phone, and token fields.',
      'Live accounts will support data export and confirmed account deletion through authenticated endpoints.',
    ],
  },
  {
    id: 'booking-conditions',
    title: '3. Booking Conditions',
    summary:
      'Defines reservation holds, price snapshots, and confirmation steps across stays, tours, mobility, and local services.',
    points: [
      'Authoritative totals are calculated in integer VND and locked when a quote is converted into an order.',
      'Time-limited inventory holds expire automatically if payment is not confirmed within the hold window.',
      'Multi-service carts generate one master order with independent sub-order fulfillment states per provider.',
    ],
  },
  {
    id: 'cancellation',
    title: '4. Cancellation Policy',
    summary:
      'Outlines standard cancellation tiers prior to service start time.',
    points: [
      'FREE_24H: Full refund eligibility when cancelled 24 hours or more before scheduled check-in/start.',
      'FLEXIBLE_50: 50% refund eligibility within the partner-defined flexible cancellation window.',
      'NON_REFUNDABLE: No refund for discounted or last-minute inventory unless required by law or provider fault.',
    ],
  },
  {
    id: 'refund',
    title: '5. Refund Policy',
    summary:
      'Explains refund verification, timelines, and reversal of associated commissions.',
    points: [
      'Approved refunds are calculated strictly from server-verified collected ledger amounts, never client claims.',
      'Commercial refunds require finance review before bank transfer or gateway reversal is executed.',
      'Refunded sub-orders trigger proportional commission reversal entries in the append-only ledger.',
    ],
  },
  {
    id: 'provider-responsibilities',
    title: '6. Provider Responsibilities',
    summary:
      'Sets service-quality, licensing, pricing accuracy, and fulfillment obligations for onboarded partners.',
    points: [
      'Partners must maintain valid business licenses, safety standards, and accurate live availability.',
      'No-shows or unfulfilled confirmed services must be remediated promptly through re-accommodation or refund.',
      'Partners may only access orders belonging to their own organization.',
    ],
  },
  {
    id: 'complaints',
    title: '7. Complaints Handling',
    summary:
      'Provides structured intake and response tracking for service quality, billing, or safety concerns.',
    points: [
      'Travelers can file structured support tickets referencing a specific booking ID and category.',
      'Target operational SLA targets (acknowledgement, triage, and resolution) must be finalized before launch.',
      'All ticket escalations and resolution notes are preserved in audit logs.',
    ],
  },
  {
    id: 'disputes',
    title: '8. Dispute Resolution',
    summary:
      'Defines neutral review between traveler, partner, and NTrip operations for unresolved complaints.',
    points: [
      'Disputes progress through OPEN, UNDER_REVIEW, RESOLVED_REFUND, RESOLVED_NO_REFUND, and CLOSED states.',
      'Final governing law, jurisdiction, and external mediation contact details require legal counsel sign-off.',
    ],
  },
  {
    id: 'payments',
    title: '9. Payment Terms',
    summary:
      'Covers PayOS checkout links, webhook verification, and duplicate-payment prevention.',
    points: [
      'Real payments remain disabled in PUBLIC_DEMO; no card or bank charges occur during demo evaluation.',
      'When live payments are authorized, PayOS webhooks require valid HMAC-SHA256 signatures and exact VND amount match.',
      'Duplicate webhook notifications are safely ignored using database idempotency keys.',
    ],
  },
  {
    id: 'loyalty',
    title: '10. Loyalty & Rewards Terms',
    summary:
      'Defines NTrip Rewards tiers (Explorer, Voyager, Adventurer, Elite) and point governance.',
    points: [
      'Monetary point redemption is locked OFF until finance approval and liability accounting rules are finalized.',
      'Points earned on cancelled or refunded orders are subject to reversal.',
    ],
  },
  {
    id: 'affiliate',
    title: '11. Affiliate & Creator Terms',
    summary:
      'Covers referral attribution, anti-fraud controls, and manual settlement approval.',
    points: [
      'Self-referrals and duplicate attribution exploits are automatically blocked.',
      'Automated affiliate payouts remain disabled; all settlements require manual finance review and tax documentation.',
      'Creators must disclose promotional or affiliate relationships transparently.',
    ],
  },
];

export function PoliciesPage() {
  return (
    <div className="max-w-[980px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          DRAFT — Requires business-owner &amp; legal review before commercial go-live
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
          NTrip Policies &amp; Commercial Terms (v{APP_CONFIG.version})
        </h1>
        <p className="text-sm text-[#64748B] max-w-2xl leading-relaxed">
          Consolidated policy framework covering terms, privacy, bookings, cancellations, refunds,
          provider obligations, complaints, disputes, payments, loyalty, and affiliates. Currently
          published in <strong>{APP_CONFIG.mode}</strong> mode as a pre-launch template.
        </p>
      </div>

      <nav
        aria-label="Policy sections"
        className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-wrap gap-2"
      >
        {COMMERCIAL_POLICY_SECTIONS.map((sec) => (
          <a
            key={sec.id}
            href={`#${sec.id}`}
            className="rounded-lg bg-[#F6F8FC] hover:bg-[#EBF3FF] px-3 py-1.5 text-xs font-medium text-[#172B4D] hover:text-[#0066FF]"
          >
            {sec.title}
          </a>
        ))}
      </nav>

      <div className="space-y-4">
        {COMMERCIAL_POLICY_SECTIONS.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-3 scroll-mt-24"
          >
            <h2 className="text-base sm:text-lg font-bold text-[#10233F] flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#0066FF] shrink-0" />
              {section.title}
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">{section.summary}</p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-[#64748B]">
              {section.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
