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
import type { AffiliateParticipantType, NotificationCategory } from '@/types/v2';

export function AffiliateHubPage() {
  const { lp } = useI18n();
  const profile = useNTripV2Store((s) => s.affiliateProfile);

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-[#00E0CE] uppercase">NTrip Affiliate V2 · Demo Simulation</div>
          <h1 className="text-2xl sm:text-3xl font-bold">Giới thiệu dịch vụ du lịch — Theo dõi hoa hồng minh bạch</h1>
          <p className="text-sm text-white/80">
            Cửa sổ ghi nhận Demo {DEMO_ATTRIBUTION_WINDOW_DAYS} ngày (last-click). Hoa hồng chỉ được tính trên giá trị hợp lệ ròng (không tính tiền cọc, thuế, hoàn tiền). Không hỗ trợ chi trả tiền thật.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {profile ? (
            <Link to={lp('/affiliate/dashboard')} className="rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-5 py-2.5 text-xs font-semibold text-white">
              Vào Dashboard ({profile.referralCode})
            </Link>
          ) : (
            <Link to={lp('/affiliate/register')} className="rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-5 py-2.5 text-xs font-semibold text-white">
              Đăng ký Affiliate (Demo)
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/affiliate/dashboard', label: 'Tổng quan Dashboard' },
          { to: '/affiliate/links', label: 'Tạo Link giới thiệu' },
          { to: '/affiliate/products', label: 'Danh mục sản phẩm' },
          { to: '/affiliate/orders', label: 'Đơn ghi nhận' },
          { to: '/affiliate/commissions', label: 'Sổ cái hoa hồng' },
          { to: '/affiliate/payouts', label: 'Đối soát & Chi trả (Demo)' },
          { to: '/affiliate/reports', label: 'Báo cáo & Xuất CSV' },
          { to: '/rewards', label: 'Điểm thưởng Loyalty' },
        ].map((item) => (
          <Link key={item.to} to={lp(item.to)} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#0066FF] text-sm font-semibold text-[#172B4D]">
            {item.label}
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
        <h2 className="text-base font-bold text-[#172B4D]">Biểu phí hoa hồng minh họa (Demo — Không phải cam kết thương mại)</h2>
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
  const { lp } = useI18n();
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
    showToast('Đã kích hoạt hồ sơ Affiliate Demo.');
    navigate(lp('/affiliate/dashboard'));
  };

  return (
    <div className="max-w-[640px] mx-auto px-4 sm:px-6 py-8">
      <form onSubmit={submit} className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div className="text-xs font-semibold text-[#B45309]">DEMO AFFILIATE ONBOARDING</div>
        <h1 className="text-2xl font-bold text-[#172B4D]">Đăng ký cộng tác viên NTrip (Demo)</h1>
        <div>
          <label className="block text-xs text-[#64748B] mb-1">Tên hiển thị / Kênh</label>
          <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="VD: Minh Travel Vlog" className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#64748B] mb-1">Nhóm tham gia</label>
          <select value={participantType} onChange={(e) => setParticipantType(e.target.value as AffiliateParticipantType)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
            <option value="creator">Travel Creator</option>
            <option value="kol">KOL / KOC</option>
            <option value="individual">Khách hàng giới thiệu</option>
            <option value="tour_guide">Hướng dẫn viên địa phương</option>
            <option value="local_business">Đối tác địa phương</option>
            <option value="community">Admin cộng đồng du lịch</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#64748B] mb-1">Kênh chia sẻ (cách nhau dấu phẩy)</label>
          <input value={channels} onChange={(e) => setChannels(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </div>
        <button type="submit" className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold">
          Tạo mã giới thiệu Demo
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
  const { lp } = useI18n();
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
        <h1 className="text-xl font-bold text-[#172B4D]">Chưa có hồ sơ Affiliate Demo</h1>
        <p className="text-sm text-[#64748B]">Tạo mã giới thiệu Demo để tạo link, mô phỏng click và xem sổ cái hoa hồng.</p>
        <Link to={lp('/affiliate/register')} className="inline-flex h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold items-center">
          Đăng ký ngay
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
          <div className="text-xs text-[#64748B]">Clicks ghi nhận (Demo)</div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums mt-1">{totalClicks}</div>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">Đơn phát sinh hoa hồng</div>
          <div className="text-2xl font-bold text-[#10233F] tabular-nums mt-1">{commissions.length}</div>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs text-[#64748B]">Hoa hồng ròng (Estimated/Eligible)</div>
          <div className="text-2xl font-bold text-[#0F766E] tabular-nums mt-1">{fmt(estCommission)}</div>
        </div>
      </div>

      {section === 'links' || section === 'dashboard' ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#172B4D] inline-flex items-center gap-2"><Link2 className="h-4 w-4 text-[#0066FF]" /> Tạo link giới thiệu nội bộ (Chặn Open Redirect)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input value={destPath} onChange={(e) => setDestPath(e.target.value)} placeholder="/stays hoặc /coffee" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
            <input value={campaignId} onChange={(e) => setCampaignId(e.target.value)} placeholder="Campaign ID" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm uppercase" />
            <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source" className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
            <button
              type="button"
              onClick={() => {
                const created = createReferralLink({ destinationPath: destPath, campaignId, source });
                if (!created) {
                  showToast('Bị chặn: chỉ cho phép đường dẫn nội bộ bắt đầu bằng "/".');
                  return;
                }
                showToast('Đã tạo link giới thiệu an toàn.');
              }}
              className="h-10 rounded-xl bg-[#0066FF] text-white text-xs font-semibold"
            >
              Tạo link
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
                        showToast('Đã mô phỏng 1 click attribution.');
                      }}
                      className="text-[#0066FF] font-semibold hover:underline"
                    >
                      Mô phỏng click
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
            <h2 className="text-base font-bold text-[#172B4D] inline-flex items-center gap-2"><TrendingUp className="h-4 w-4 text-[#0F766E]" /> Sổ cái & Báo cáo ({section})</h2>
            <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E2E8F0] text-xs font-semibold hover:border-[#0066FF]">
              <Download className="h-3.5 w-3.5" /> Xuất CSV
            </button>
          </div>
          {commissions.length === 0 ? (
            <p className="text-xs text-[#64748B]">Chưa có bút toán hoa hồng nào. Không bịa đặt số liệu doanh thu thật.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2 pr-3">Mã đơn</th>
                    <th className="py-2 pr-3">Danh mục</th>
                    <th className="py-2 pr-3 text-right">Giá trị hợp lệ</th>
                    <th className="py-2 pr-3 text-right">Tỷ lệ</th>
                    <th className="py-2 pr-3 text-right">Hoa hồng</th>
                    <th className="py-2">Trạng thái</th>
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
    </div>
  );
}

export function RewardsV2Page({ tab = 'overview' }: { tab?: 'overview' | 'history' | 'tiers' }) {
  const { lp } = useI18n();
  const pointsLedger = useNTripV2Store((s) => s.pointsLedger);
  const redeemPoints = useNTripV2Store((s) => s.redeemPoints);
  const showToast = useNTripStore((s) => s.showToast);

  const summary = useMemo(() => computeRewardSummary(pointsLedger), [pointsLedger]);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E0CE]">
            <Award className="h-4 w-4" /> NTRIP REWARDS V2 (DEMO)
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">Hạng {summary.tier} · {summary.availablePoints.toLocaleString()} điểm</h1>
          <p className="text-xs text-white/75">Điểm chờ: {summary.pendingPoints.toLocaleString()} · Tổng tích lũy: {summary.lifetimeEarned.toLocaleString()}</p>
        </div>
        <div className="flex gap-2 text-xs">
          <Link to={lp('/rewards')} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === 'overview' ? 'bg-[#0066FF]' : 'bg-white/10'}`}>Tổng quan</Link>
          <Link to={lp('/rewards/history')} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === 'history' ? 'bg-[#0066FF]' : 'bg-white/10'}`}>Lịch sử</Link>
          <Link to={lp('/rewards/tiers')} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === 'tiers' ? 'bg-[#0066FF]' : 'bg-white/10'}`}>Hạng thành viên</Link>
        </div>
      </div>

      {tab === 'tiers' && (
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {[
            { name: 'Explorer', min: 0 },
            { name: 'Silver', min: 2000 },
            { name: 'Gold', min: 8000 },
            { name: 'Platinum', min: 20000 },
            { name: 'Diamond', min: 50000 },
          ].map((t) => (
            <div key={t.name} className={`rounded-2xl border p-4 ${summary.tier === t.name ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] bg-white'}`}>
              <div className="text-sm font-bold text-[#172B4D]">{t.name}</div>
              <div className="text-xs text-[#64748B] tabular-nums mt-1">Từ {t.min.toLocaleString()} điểm</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#172B4D]"><Gift className="h-4 w-4 text-[#0066FF]" /> Đổi điểm lấy voucher Demo</div>
            <p className="text-xs text-[#64748B]">200 điểm = 1 lượt mô phỏng giảm giá cà phê/workshop.</p>
            <button
              type="button"
              onClick={() => {
                const ok = redeemPoints(200, 'Đổi ưu đãi Demo 200 điểm', `redeem-demo-${Date.now()}`);
                showToast(ok ? 'Đã đổi 200 điểm thành công (Demo).' : 'Không đủ điểm khả dụng.');
              }}
              className="h-9 px-4 rounded-xl bg-[#0066FF] text-white text-xs font-semibold"
            >
              Đổi 200 điểm (Demo)
            </button>
          </div>
          <Link to={lp('/vouchers')} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 hover:border-[#0066FF] space-y-1">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#172B4D]"><TicketPercent className="h-4 w-4 text-[#0F766E]" /> Ví Voucher</div>
            <p className="text-xs text-[#64748B]">Kiểm tra mã giảm giá khả dụng, điều kiện hạng và hạn dùng.</p>
          </Link>
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
        <h2 className="text-base font-bold text-[#172B4D]">Sổ cái điểm thưởng</h2>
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
  const { locale } = useI18n();
  const redeemed = useNTripV2Store((s) => s.redeemedVoucherCodes);
  const markVoucherRedeemed = useNTripV2Store((s) => s.markVoucherRedeemed);
  const showToast = useNTripStore((s) => s.showToast);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">Ví Voucher NTrip (Demo)</h1>
        <p className="text-xs text-[#64748B]">Bao gồm cả mã hết hạn và mã yêu cầu hạng Gold để kiểm chứng luật hợp lệ.</p>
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
                  {expired ? 'HẾT HẠN' : used ? 'ĐÃ LƯU/DÙNG' : 'KHẢ DỤNG'}
                </span>
              </div>
              <h2 className="text-sm font-bold text-[#172B4D]">{v.title[locale]}</h2>
              <p className="text-xs text-[#64748B]">{v.description[locale]}</p>
              <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-2 border-t border-[#F1F5F9]">
                <span>HSD: {v.expiresAtIso}</span>
                {!expired && !used && (
                  <button
                    type="button"
                    onClick={() => {
                      markVoucherRedeemed(v.code);
                      showToast(`Đã đánh dấu lưu mã ${v.code} (Demo).`);
                    }}
                    className="font-semibold text-[#0066FF] hover:underline"
                  >
                    Lưu vào ví
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ReferralRedirectGuardPage() {
  const [params] = useSearchParams();
  const { lp } = useI18n();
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
          {check.valid ? 'Xác nhận chuyển hướng nội bộ' : 'Chặn chuyển hướng không an toàn'}
        </h1>
        <p className="text-sm text-[#64748B]">
          {check.valid
            ? `Đích hợp lệ: ${check.normalizedPath} ${refCode ? `(mã giới thiệu: ${refCode})` : ''}`
            : `Đường dẫn "${rawTo}" bị chặn vì không phải route nội bộ NTrip.`}
        </p>
        <Link to={lp(check.valid ? check.normalizedPath : '/')} className="inline-flex h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold items-center">
          {check.valid ? 'Tiếp tục' : 'Về trang chủ'}
        </Link>
      </div>
    </div>
  );
}

export function NotificationsV2Page() {
  const { lp } = useI18n();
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
          <Bell className="h-5 w-5 text-[#0066FF]" /> Trung tâm thông báo (V2 Demo)
        </h1>
        <button type="button" onClick={markAllRead} className="h-9 px-4 rounded-xl border border-[#E2E8F0] text-xs font-semibold hover:border-[#0066FF]">
          Đánh dấu tất cả đã đọc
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
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">Không có thông báo trong mục này.</div>
        ) : (
          filtered.map((n) => (
            <div key={n.id} className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${n.read ? 'border-[#E2E8F0] bg-white' : 'border-[#BFDBFE] bg-[#EFF6FF]/60'}`}>
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[#0066FF] uppercase">{n.category} · {n.createdAt.slice(0, 16).replace('T', ' ')}</div>
                <div className="text-sm font-bold text-[#172B4D]">{n.title}</div>
                <p className="text-xs text-[#64748B]">{n.body}</p>
                {n.deepLink && (
                  <Link to={lp(n.deepLink)} className="inline-block text-xs font-semibold text-[#0066FF] hover:underline pt-1">
                    Xem chi tiết
                  </Link>
                )}
              </div>
              {!n.read && (
                <button type="button" onClick={() => markRead(n.id)} className="text-xs font-semibold text-[#64748B] hover:text-[#172B4D] shrink-0">
                  Đã đọc
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#172B4D]">Tùy chọn kênh thông báo (Adapter bên ngoài mặc định tắt ở chế độ Demo)</h2>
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
