import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Bell,
  Download,
  Gift,
  Link2,
  ShieldAlert,
  TicketPercent,
  TrendingUp,
} from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { buildSafeCsv } from '@/utils/csv';
import {
  computeRewardSummary,
  DEMO_ATTRIBUTION_WINDOW_DAYS,
  DEMO_COMMISSION_RATES_PERCENT,
  validateReferralDestination,
} from '@/services/affiliateRewardsEngine';
import { DEMO_WALLET_VOUCHERS } from '@/data/localV2Data';
import { useNTripV6Store } from '@/stores/useNTripV6Store';
import type { AffiliateParticipantType, NotificationCategory } from '@/types/v2';

export function AffiliateHubPage() {
  const { lp, t } = useI18n();
  const profile = useNTripV2Store((s) => s.affiliateProfile);

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-[#00E0CE] uppercase">{t('growthV2Ui.affBadge')}</div>
          <h1 className="text-2xl sm:text-3xl font-bold">{t('growthV2Ui.affHeroTitle')}</h1>
          <p className="text-sm text-white/80">
            {t('growthV2Ui.affHeroDesc', { days: DEMO_ATTRIBUTION_WINDOW_DAYS })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {profile ? (
            <Link to={lp('/affiliate/dashboard')} className="rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-5 py-2.5 text-xs font-semibold text-white">
              {t('growthV2Ui.affDashCta', { code: profile.referralCode })}
            </Link>
          ) : (
            <Link to={lp('/affiliate/register')} className="rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-5 py-2.5 text-xs font-semibold text-white">
              {t('growthV2Ui.affRegCta')}
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/affiliate/dashboard', label: t('growthV2Ui.affNavDash') },
          { to: '/affiliate/links', label: t('growthV2Ui.affNavLinks') },
          { to: '/affiliate/products', label: t('growthV2Ui.affNavProducts') },
          { to: '/affiliate/orders', label: t('growthV2Ui.affNavOrders') },
          { to: '/affiliate/commissions', label: t('growthV2Ui.affNavCommissions') },
          { to: '/affiliate/payouts', label: t('growthV2Ui.affNavPayouts') },
          { to: '/affiliate/reports', label: t('growthV2Ui.affNavReports') },
          { to: '/rewards', label: t('growthV2Ui.affNavRewards') },
        ].map((item) => (
          <Link key={item.to} to={lp(item.to)} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#0066FF] text-sm font-semibold text-[#172B4D]">
            {item.label}
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
        <h2 className="text-base font-bold text-[#172B4D]">{t('growthV2Ui.affRateTitle')}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          {Object.entries(DEMO_COMMISSION_RATES_PERCENT).map(([cat, rate]) => (
            <div key={cat} className="rounded-xl bg-[#F6F8FC] border border-[#E2E8F0] p-3 flex justify-between">
              <span className="capitalize text-[#64748B]">{cat.replace('_', ' ')}</span>
              <strong className="text-[#10233F] tabular-nums">{rate}%</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AffiliateRegisterPage() {
  const { lp, t } = useI18n();
  const navigate = useNavigate();
  const registerAffiliate = useNTripV2Store((s) => s.registerAffiliate);
  const approveAffiliateDemo = useNTripV2Store((s) => s.approveAffiliateDemo);
  const showToast = useNTripStore((s) => s.showToast);

  const [displayName, setDisplayName] = useState('');
  const [participantType, setParticipantType] = useState<AffiliateParticipantType>('creator');
  const [channels, setChannels] = useState('TikTok, Instagram Reels');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    registerAffiliate({
      displayName: displayName.trim(),
      participantType,
      channels: channels.split(',').map((s) => s.trim()).filter(Boolean),
    });
    approveAffiliateDemo();
    showToast(t('growthV2Ui.affRegActivated'));
    navigate(lp('/affiliate/dashboard'));
  };

  return (
    <div className="max-w-[640px] mx-auto px-4 sm:px-6 py-8">
      <form onSubmit={submit} className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div className="text-xs font-semibold text-[#B45309]">{t('growthV2Ui.affRegBadge')}</div>
        <h1 className="text-2xl font-bold text-[#172B4D]">{t('growthV2Ui.affRegTitle')}</h1>
        <div>
          <label className="block text-xs text-[#64748B] mb-1">{t('growthV2Ui.affNameLabel')}</label>
          <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={t('growthV2Ui.affNamePh')} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#64748B] mb-1">{t('growthV2Ui.affGroupLabel')}</label>
          <select value={participantType} onChange={(e) => setParticipantType(e.target.value as AffiliateParticipantType)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
            <option value="creator">{t('growthV2Ui.affGrpCreator')}</option>
            <option value="kol">{t('growthV2Ui.affGrpKol')}</option>
            <option value="individual">{t('growthV2Ui.affGrpIndividual')}</option>
            <option value="tour_guide">{t('growthV2Ui.affGrpGuide')}</option>
            <option value="local_business">{t('growthV2Ui.affGrpBusiness')}</option>
            <option value="community">{t('growthV2Ui.affGrpCommunity')}</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#64748B] mb-1">{t('growthV2Ui.affChannelsLabel')}</label>
          <input value={channels} onChange={(e) => setChannels(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </div>
        <button type="submit" className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold">
          {t('growthV2Ui.affRegSubmit')}
        </button>
      </form>
    </div>
  );
}

export function AffiliateSectionPage({
  section,
}: {
  section: 'dashboard' | 'links' | 'products' | 'orders' | 'commissions' | 'payouts' | 'reports';
}) {
  const { lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const profile = useNTripV2Store((s) => s.affiliateProfile);
  const referralLinks = useNTripV2Store((s) => s.referralLinks);
  const attributionClicks = useNTripV2Store((s) => s.attributionClicks);
  const commissions = useNTripV2Store((s) => s.commissions);
  const createReferralLink = useNTripV2Store((s) => s.createReferralLink);
  const recordAttributionClick = useNTripV2Store((s) => s.recordAttributionClick);
  const showToast = useNTripStore((s) => s.showToast);

  const [destPath, setDestPath] = useState('/stays');
  const [campaignId, setCampaignId] = useState('SUMMER2026');
  const [source, setSource] = useState('tiktok');

  const totalClicks = attributionClicks.length;
  const estCommission = commissions.reduce((s, c) => (c.status !== 'REVERSED' ? s + c.commissionAmountVnd : s), 0);

  const exportCsv = () => {
    const csv = buildSafeCsv(
      ['commissionId', 'orderId', 'childReservationId', 'category', 'eligibleSaleVnd', 'ratePercent', 'commissionAmountVnd', 'status'],
      commissions.map((c) => [c.id, c.orderId, c.childReservationId, c.category, c.eligibleSaleVnd, c.ratePercent, c.commissionAmountVnd, c.status])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ntrip-affiliate-commissions-demo.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#172B4D]">{t('growthV2Ui.affEmptyTitle')}</h1>
        <p className="text-sm text-[#64748B]">{t('growthV2Ui.affEmptyDesc')}</p>
        <Link to={lp('/affiliate/register')} className="inline-flex h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold items-center">
          {t('growthV2Ui.affEmptyBtn')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[#B45309]">DEMO AFFILIATE · {profile.status}</div>
          <h1 className="text-2xl font-bold text-[#172B4D]">{profile.displayName} ({profile.referralCode})</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['dashboard', 'links', 'commissions', 'reports'] as const).map((tab) => (
            <Link key={tab} to={lp(`/affiliate/${tab}`)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${section === tab ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] bg-white'}`}>
              {tab}
            </Link>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">{t('growthV2Ui.affKpiClicks')}</div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums mt-1">{totalClicks}</div>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">{t('growthV2Ui.affKpiOrders')}</div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums mt-1">{commissions.length}</div>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">{t('growthV2Ui.affKpiNet')}</div>
          <div className="text-2xl font-bold text-[#0F766E] tabular-nums mt-1">{fmt(estCommission)}</div>
        </div>
      </div>

      {section === 'links' || section === 'dashboard' ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#172B4D] inline-flex items-center gap-2"><Link2 className="h-4 w-4 text-[#0066FF]" /> {t('growthV2Ui.affLinkHeading')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input value={destPath} onChange={(e) => setDestPath(e.target.value)} placeholder={t('growthV2Ui.affLinkPh')} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
            <input value={campaignId} onChange={(e) => setCampaignId(e.target.value)} placeholder="Campaign ID" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm uppercase" />
            <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
            <button
              type="button"
              onClick={() => {
                const created = createReferralLink({ destinationPath: destPath, campaignId, source });
                if (!created) {
                  showToast(t('growthV2Ui.affLinkBlocked'));
                  return;
                }
                showToast(t('growthV2Ui.affLinkCreated'));
              }}
              className="h-10 rounded-xl bg-[#0066FF] text-white text-xs font-semibold"
            >
              {t('growthV2Ui.affLinkBtn')}
            </button>
          </div>
          {referralLinks.length > 0 && (
            <ul className="space-y-2 pt-2 border-t border-[#F1F5F9]">
              {referralLinks.map((lnk) => (
                <li key={lnk.id} className="text-xs flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <code className="bg-[#F6F8FC] px-2 py-1 rounded text-[#10233F]">{lnk.destinationPath}</code>
                  <div className="flex items-center gap-3">
                    <span className="text-[#64748B] tabular-nums">{lnk.clicks} clicks</span>
                    <button
                      type="button"
                      onClick={() => {
                        recordAttributionClick({ referralCode: lnk.referralCode, destinationPath: lnk.destinationPath, campaignId: lnk.campaignId, source: lnk.source });
                        showToast(t('growthV2Ui.affSimClickToast'));
                      }}
                      className="text-[#0066FF] font-semibold hover:underline"
                    >
                      {t('growthV2Ui.affSimClick')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {(section === 'commissions' || section === 'reports' || section === 'orders' || section === 'payouts' || section === 'products') && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#172B4D] inline-flex items-center gap-2"><TrendingUp className="h-4 w-4 text-[#0F766E]" /> {t('growthV2Ui.affLedgerTitle', { section })}</h2>
            <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E2E8F0] text-xs font-semibold hover:border-[#0066FF]">
              <Download className="h-3.5 w-3.5" /> {t('growthV2Ui.affExportCsv')}
            </button>
          </div>
          {commissions.length === 0 ? (
            <p className="text-xs text-[#64748B]">{t('growthV2Ui.affNoLedger')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2 pr-3">{t('growthV2Ui.affColOrder')}</th>
                    <th className="py-2 pr-3">{t('growthV2Ui.affColCat')}</th>
                    <th className="py-2 pr-3 text-right">{t('growthV2Ui.affColEligible')}</th>
                    <th className="py-2 pr-3 text-right">{t('growthV2Ui.affColRate')}</th>
                    <th className="py-2 pr-3 text-right">{t('growthV2Ui.affColComm')}</th>
                    <th className="py-2">{t('growthV2Ui.affColStatus')}</th>
                  </tr>
                </thead>
                <tbody>
                  {commissions.map((c) => (
                    <tr key={c.id} className="border-b border-[#F1F5F9]">
                      <td className="py-2 pr-3 tabular-nums">{c.orderId}</td>
                      <td className="py-2 pr-3 capitalize">{c.category}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmt(c.eligibleSaleVnd)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{c.ratePercent}%</td>
                      <td className="py-2 pr-3 text-right font-bold tabular-nums">{fmt(c.commissionAmountVnd)}</td>
                      <td className="py-2 font-semibold">{c.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* V6.0 Settlement Request & Self-Referral Guard (Automatic Payouts Disabled) */}
      <AffiliateSettlementGuardPanel estCommissionVnd={estCommission} referralCode={profile.referralCode} />
    </div>
  );
}

function AffiliateSettlementGuardPanel({ estCommissionVnd, referralCode }: { estCommissionVnd: number; referralCode: string }) {
  const { format: fmt } = useCurrency();
  const user = useNTripStore((s) => s.user);
  const showToast = useNTripStore((s) => s.showToast);
  const settlementRequests = useNTripV6Store((s) => s.settlementRequests);
  const requestSettlement = useNTripV6Store((s) => s.requestSettlement);
  const reviewSettlement = useNTripV6Store((s) => s.reviewSettlement);
  const [testCode, setTestCode] = useState('');
  const [note, setNote] = useState('');

  const isSelfReferral = Boolean(testCode.trim() && testCode.trim().toUpperCase() === referralCode.toUpperCase());
  const isAdmin = ['admin', 'super_admin'].includes(user.role);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <div className="text-xs font-bold text-[#10233F]">Fraud Prevention · Self-Referral Check</div>
        <p className="text-xs text-[#64748B]">Self-referrals are automatically blocked before commission accrual.</p>
        <div className="flex gap-2">
          <input
            value={testCode}
            onChange={(e) => setTestCode(e.target.value)}
            placeholder={`Enter code (e.g. ${referralCode})`}
            className="flex-1 h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs uppercase"
          />
          <span
            className={`inline-flex items-center px-3 rounded-xl text-[11px] font-bold ${
              !testCode.trim() ? 'bg-[#F1F5F9] text-[#64748B]' : isSelfReferral ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {!testCode.trim() ? 'IDLE' : isSelfReferral ? 'BLOCKED (SELF)' : 'ELIGIBLE'}
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#10233F]">Settlement Requests (Auto-Payout Disabled)</span>
          <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">Eligible: {fmt(estCommissionVnd)}</span>
        </div>
        <div className="flex gap-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Settlement period note"
            className="flex-1 h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              if (estCommissionVnd <= 0) {
                showToast('No approved commission balance available for settlement.');
                return;
              }
              requestSettlement(estCommissionVnd, note || 'Manual review request');
              setNote('');
              showToast('Settlement request queued for admin approval (no auto-payout).');
            }}
            className="h-9 px-3 rounded-xl bg-[#10233F] text-white text-xs font-semibold whitespace-nowrap"
          >
            Request Review
          </button>
        </div>
        {settlementRequests.length > 0 && (
          <ul className="space-y-1.5 text-xs pt-2 border-t border-[#F1F5F9]">
            {settlementRequests.map((req) => (
              <li key={req.id} className="flex items-center justify-between gap-2">
                <span className="tabular-nums">{fmt(req.amountVnd)} · <strong>{req.status}</strong></span>
                {isAdmin && req.status === 'REQUESTED' && (
                  <button
                    type="button"
                    onClick={() => reviewSettlement(req.id, 'APPROVED_MANUAL_PAYOUT')}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline"
                  >
                    Approve (Manual)
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function RewardsV2Page({ tab = 'overview' }: { tab?: 'overview' | 'history' | 'tiers' }) {
  const { lp, t } = useI18n();
  const pointsLedger = useNTripV2Store((s) => s.pointsLedger);
  const redeemPoints = useNTripV2Store((s) => s.redeemPoints);
  const showToast = useNTripStore((s) => s.showToast);

  const summary = useMemo(() => computeRewardSummary(pointsLedger), [pointsLedger]);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E0CE]">
            <Award className="h-4 w-4" /> {t('growthV2Ui.rewBadge')}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">
            {t('growthV2Ui.rewTitle', { tier: summary.tier, pts: summary.availablePoints.toLocaleString() })}
          </h1>
          <p className="text-xs text-white/75">
            {t('growthV2Ui.rewSub', {
              pending: summary.pendingPoints.toLocaleString(),
              lifetime: summary.lifetimeEarned.toLocaleString(),
            })}
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <Link to={lp('/rewards')} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === 'overview' ? 'bg-[#0066FF]' : 'bg-white/10'}`}>{t('growthV2Ui.rewTabOverview')}</Link>
          <Link to={lp('/rewards/history')} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === 'history' ? 'bg-[#0066FF]' : 'bg-white/10'}`}>{t('growthV2Ui.rewTabHistory')}</Link>
          <Link to={lp('/rewards/tiers')} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === 'tiers' ? 'bg-[#0066FF]' : 'bg-white/10'}`}>{t('growthV2Ui.rewTabTiers')}</Link>
        </div>
      </div>

      {tab === 'tiers' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { name: 'Explorer', min: 0, mult: '1.0×', birthday: '+100 pts' },
              { name: 'Voyager', min: 2500, mult: '1.25×', birthday: '+250 pts' },
              { name: 'Adventurer', min: 10000, mult: '1.5×', birthday: '+500 pts' },
              { name: 'Elite', min: 25000, mult: '2.0×', birthday: '+1,000 pts' },
            ].map((tier) => (
              <div key={tier.name} className={`rounded-2xl border p-4 space-y-1 ${summary.tier === tier.name ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] bg-white'}`}>
                <div className="text-sm font-bold text-[#172B4D]">{tier.name}</div>
                <div className="text-xs text-[#64748B] tabular-nums">From {tier.min.toLocaleString()} pts</div>
                <div className="text-[11px] text-[#0F766E] font-medium">Earn {tier.mult} · Birthday {tier.birthday}</div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#64748B]">Points expire after 365 days under server-authoritative ledger policy.</p>
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <strong>Monetary Redemption Disabled:</strong> Cash-equivalent redemption is intentionally locked until business rules and financial liabilities are approved for commercial launch. Non-monetary demo previews remain available.
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[#172B4D]"><Gift className="h-4 w-4 text-[#0066FF]" /> {t('growthV2Ui.rewRedeemTitle')}</div>
              <p className="text-xs text-[#64748B]">{t('growthV2Ui.rewRedeemDesc')}</p>
              <button
                type="button"
                onClick={() => {
                  const ok = redeemPoints(200, t('growthV2Ui.rewRedeemMemo'), `redeem-demo-${Date.now()}`);
                  showToast(ok ? t('growthV2Ui.rewRedeemOk') : t('growthV2Ui.rewRedeemFail'));
                }}
                className="h-9 px-4 rounded-xl bg-[#0066FF] text-white text-xs font-semibold"
              >
                {t('growthV2Ui.rewRedeemBtn')}
              </button>
            </div>
            <Link to={lp('/vouchers')} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 hover:border-[#0066FF] space-y-1">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[#172B4D]"><TicketPercent className="h-4 w-4 text-[#0F766E]" /> {t('growthV2Ui.rewVoucherTitle')}</div>
              <p className="text-xs text-[#64748B]">{t('growthV2Ui.rewVoucherDesc')}</p>
            </Link>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
        <h2 className="text-base font-bold text-[#172B4D]">{t('growthV2Ui.rewLedgerHeading')}</h2>
        <ul className="space-y-2 text-xs">
          {pointsLedger.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between py-2 border-b border-[#F1F5F9] last:border-0">
              <div>
                <div className="font-semibold text-[#172B4D]">{entry.description}</div>
                <div className="text-[#64748B]">{entry.kind} · {entry.createdAt.slice(0, 10)}</div>
              </div>
              <span className={`font-bold tabular-nums ${entry.kind === 'REDEEM' || entry.kind === 'REVERSE' ? 'text-[#DC2626]' : 'text-[#0F766E]'}`}>
                {entry.kind === 'REDEEM' || entry.kind === 'REVERSE' ? '-' : '+'}{entry.points}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function VoucherWalletPage() {
  const { locale, t } = useI18n();
  const redeemed = useNTripV2Store((s) => s.redeemedVoucherCodes);
  const markVoucherRedeemed = useNTripV2Store((s) => s.markVoucherRedeemed);
  const showToast = useNTripStore((s) => s.showToast);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{t('growthV2Ui.vouTitle')}</h1>
        <p className="text-xs text-[#64748B]">{t('growthV2Ui.vouDesc')}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DEMO_WALLET_VOUCHERS.map((v) => {
          const expired = new Date(v.expiresAtIso).getTime() <= Date.now();
          const used = redeemed.includes(v.code);
          return (
            <div key={v.code} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2">
              <div className="flex items-center justify-between">
                <code className="text-sm font-bold text-[#0066FF]">{v.code}</code>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${expired ? 'bg-[#FEF2F2] text-[#DC2626]' : used ? 'bg-[#F1F5F9] text-[#64748B]' : 'bg-[#ECFDF5] text-[#0F766E]'}`}>
                  {expired ? t('growthV2Ui.vouExpired') : used ? t('growthV2Ui.vouUsed') : t('growthV2Ui.vouAvail')}
                </span>
              </div>
              <h2 className="text-sm font-bold text-[#172B4D]">{v.title[locale]}</h2>
              <p className="text-xs text-[#64748B]">{v.description[locale]}</p>
              <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-2 border-t border-[#F1F5F9]">
                <span>{t('growthV2Ui.vouExpLabel', { date: v.expiresAtIso })}</span>
                {!expired && !used && (
                  <button
                    type="button"
                    onClick={() => {
                      markVoucherRedeemed(v.code);
                      showToast(t('growthV2Ui.vouSavedToast', { code: v.code }));
                    }}
                    className="font-semibold text-[#0066FF] hover:underline"
                  >
                    {t('growthV2Ui.vouSaveBtn')}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <VoucherGiftEngineAddon />
    </div>
  );
}

function VoucherGiftEngineAddon() {
  const { format: fmt } = useCurrency();
  const giftCards = useNTripV6Store((s) => s.giftCards);
  const campaigns = [
    { code: 'NTRIPWELCOME', kind: 'Welcome / Seasonal', used: 124, limit: 500, budgetPct: 25 },
    { code: 'DALATGROUP', kind: 'Destination / Group (≥4)', used: 41, limit: 200, budgetPct: 21 },
    { code: 'EARLY2027', kind: 'Early Booking', used: 18, limit: 150, budgetPct: 12 },
    { code: 'LASTMIN15', kind: 'Last-Minute Offer', used: 63, limit: 100, budgetPct: 63 },
  ];

  return (
    <div className="space-y-6 pt-2">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#172B4D] inline-flex items-center gap-2">
            <Gift className="h-4 w-4 text-[#0066FF]" />
            Gift Cards (Demo Balances)
          </h2>
          <span className="text-[11px] font-semibold text-[#64748B]">Non-stackable · Single promo per order</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {giftCards.map((gc) => (
            <div key={gc.code} className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex items-center justify-between gap-3">
              <div>
                <code className="text-xs font-bold text-[#0066FF]">{gc.code}</code>
                <div className="text-xs font-semibold text-[#10233F] mt-0.5">{gc.title}</div>
                <div className="text-[11px] text-[#64748B]">Expires: {gc.expiresAtIso}</div>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-sm font-bold text-[#10233F]">{fmt(gc.remainingValueVnd)}</div>
                <div className="text-[10px] text-[#64748B]">of {fmt(gc.initialValueVnd)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-[#172B4D]">Campaign Budgets &amp; Redemption Limits (Demo)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {campaigns.map((c) => (
            <div key={c.code} className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-2">
              <div className="flex justify-between items-center">
                <code className="font-bold text-[#10233F]">{c.code}</code>
                <span className="text-[11px] text-[#64748B]">{c.kind}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                <div className="h-full bg-[#0066FF]" style={{ width: `${c.budgetPct}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-[#64748B] tabular-nums">
                <span>Used: {c.used} / {c.limit}</span>
                <span>Budget: {c.budgetPct}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReferralRedirectGuardPage() {
  const [params] = useSearchParams();
  const { lp, t } = useI18n();
  const rawTo = params.get('to') || '/stays';
  const refCode = params.get('ref') || '';
  const check = validateReferralDestination(rawTo);

  return (
    <div className="max-w-[640px] mx-auto px-4 py-16">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B45309]">
          <ShieldAlert className="h-4 w-4" /> REFERRAL OPEN-REDIRECT GUARD
        </div>
        <h1 className="text-xl font-bold text-[#172B4D]">
          {check.valid ? t('growthV2Ui.refValidTitle') : t('growthV2Ui.refBlockedTitle')}
        </h1>
        <p className="text-sm text-[#64748B]">
          {check.valid
            ? `${t('growthV2Ui.refValidDesc', { path: check.normalizedPath })} ${refCode ? t('growthV2Ui.refCodeSuffix', { code: refCode }) : ''}`
            : t('growthV2Ui.refBlockedDesc', { raw: rawTo })}
        </p>
        <Link to={lp(check.valid ? check.normalizedPath : '/')} className="inline-flex h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold items-center">
          {check.valid ? t('growthV2Ui.refContinue') : t('growthV2Ui.refHome')}
        </Link>
      </div>
    </div>
  );
}

export function NotificationsV2Page() {
  const { lp, t } = useI18n();
  const items = useNTripV2Store((s) => s.v2Notifications);
  const prefs = useNTripV2Store((s) => s.notificationPrefs);
  const markRead = useNTripV2Store((s) => s.markNotificationRead);
  const markAllRead = useNTripV2Store((s) => s.markAllNotificationsRead);
  const updatePrefs = useNTripV2Store((s) => s.updateNotificationPrefs);

  const [cat, setCat] = useState<'all' | NotificationCategory>('all');
  const filtered = cat === 'all' ? items : items.filter((n) => n.category === cat);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#172B4D] inline-flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#0066FF]" /> {t('growthV2Ui.notiTitle')}
        </h1>
        <button type="button" onClick={markAllRead} className="h-9 px-4 rounded-xl border border-[#E2E8F0] text-xs font-semibold hover:border-[#0066FF]">
          {t('growthV2Ui.notiMarkAll')}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {(['all', 'booking', 'payment', 'refund', 'reminder', 'promo', 'loyalty', 'affiliate'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 rounded-xl border font-semibold capitalize ${cat === c ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] bg-white text-[#64748B]'}`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">{t('growthV2Ui.notiEmpty')}</div>
        ) : (
          filtered.map((n) => (
            <div key={n.id} className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${n.read ? 'border-[#E2E8F0] bg-white' : 'border-[#BFDBFE] bg-[#EFF6FF]/60'}`}>
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[#0066FF] uppercase">{n.category} · {n.createdAt.slice(0, 16).replace('T', ' ')}</div>
                <div className="text-sm font-bold text-[#172B4D]">{n.title}</div>
                <p className="text-xs text-[#64748B]">{n.body}</p>
                {n.deepLink && (
                  <Link to={lp(n.deepLink)} className="inline-block text-xs font-semibold text-[#0066FF] hover:underline pt-1">
                    {t('growthV2Ui.notiDetail')}
                  </Link>
                )}
              </div>
              {!n.read && (
                <button type="button" onClick={() => markRead(n.id)} className="text-xs font-semibold text-[#64748B] hover:text-[#172B4D] shrink-0">
                  {t('growthV2Ui.notiRead')}
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#172B4D]">{t('growthV2Ui.notiPrefsHeading')}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {(['booking', 'refund', 'loyalty', 'affiliate'] as const).map((key) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={prefs[key]} onChange={(e) => updatePrefs({ [key]: e.target.checked })} />
              <span className="capitalize">{key}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
