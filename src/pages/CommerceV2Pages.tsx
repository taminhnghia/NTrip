import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layers, Plus, Users, Wallet, CheckCircle2 } from 'lucide-react';
import { addDays, format } from 'date-fns';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { computeGroupExpenseBalances, evaluateDynamicCombo } from '@/services/comboAndGroupEngine';
import { DEMO_WALLET_VOUCHERS } from '@/data/localV2Data';
import { computeRewardSummary, evaluateWalletVoucher } from '@/services/affiliateRewardsEngine';
import { MEDIA_ASSETS } from '@/config/media';

const TOMORROW = format(addDays(new Date(), 1), 'yyyy-MM-dd');
const IN_3_DAYS = format(addDays(new Date(), 3), 'yyyy-MM-dd');

const COMBO_POOL = [
  { id: 'cb-stay', title: 'Lưu trú Boutique Đà Lạt (2 đêm)', category: 'stay', priceVnd: 1600000 },
  { id: 'cb-bike', title: 'Thuê Honda Vision 110cc (2 ngày)', category: 'vehicle', priceVnd: 300000 },
  { id: 'cb-trf', title: 'Đón sân bay Liên Khương (4 chỗ)', category: 'transfer', priceVnd: 290000 },
  { id: 'cb-cof', title: 'Combo 2 ly Cà phê đặc sản', category: 'coffee', priceVnd: 95000 },
  { id: 'cb-ws', title: 'Workshop Pha Chế Pour-Over & Phin', category: 'workshop', priceVnd: 320000 },
  { id: 'cb-spa', title: 'Massage tinh dầu toàn thân (60 phút)', category: 'spa', priceVnd: 420000 },
];

export function ComboBuilderPage() {
  const { lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);
  const pointsLedger = useNTripV2Store((s) => s.pointsLedger);
  const redeemedVoucherCodes = useNTripV2Store((s) => s.redeemedVoucherCodes);

  const [selectedIds, setSelectedIds] = useState<string[]>(['cb-stay', 'cb-bike', 'cb-trf']);
  const [travellers, setTravellers] = useState(2);
  const [voucherCode, setVoucherCode] = useState('');

  const selectedLines = useMemo(
    () => COMBO_POOL.filter((item) => selectedIds.includes(item.id)),
    [selectedIds]
  );

  const rewardSummary = useMemo(() => computeRewardSummary(pointsLedger), [pointsLedger]);
  const voucherCheck = useMemo(() => {
    if (!voucherCode.trim()) return null;
    const found = DEMO_WALLET_VOUCHERS.find((v) => v.code === voucherCode.trim().toUpperCase());
    const subtotal = selectedLines.reduce((s, l) => s + l.priceVnd, 0);
    return evaluateWalletVoucher({
      voucher: found,
      eligibleSubtotalVnd: subtotal,
      userTier: rewardSummary.tier,
      alreadyRedeemedByUser: redeemedVoucherCodes.includes(voucherCode.trim().toUpperCase()),
    });
  }, [voucherCode, selectedLines, rewardSummary.tier, redeemedVoucherCodes]);

  const evalResult = useMemo(
    () =>
      evaluateDynamicCombo({
        lines: selectedLines.map((l) => ({ id: l.id, priceVnd: l.priceVnd, category: l.category })),
        travellers,
        voucherDiscountVnd: voucherCheck?.valid ? voucherCheck.discountVnd : 0,
      }),
    [selectedLines, travellers, voucherCheck]
  );

  const toggleItem = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const addComboToCart = () => {
    if (!evalResult.eligible) {
      showToast('Chọn ít nhất 2 dịch vụ khác danh mục để tạo Combo.');
      return;
    }
    addToCart({
      serviceType: 'PACKAGE',
      serviceId: `combo-custom-${Date.now()}`,
      serviceSlug: 'custom-dynamic-combo-v2',
      title: `Combo tự chọn (${selectedLines.length} dịch vụ)`,
      subtitle: `${travellers} khách · Giảm ${evalResult.packageDiscountPercent}% (Demo)`,
      image: MEDIA_ASSETS.dalatMist,
      destinationSlug: 'da-lat',
      supplierId: 'sup-dalat-trails',
      supplierName: 'NTrip Dynamic Combo (Demo)',
      date: TOMORROW,
      quantity: 1,
      travellers,
      unitPriceVnd: evalResult.finalTotalVnd,
      baseSubtotalVnd: evalResult.standaloneTotalVnd,
      serviceFeeVnd: 0,
      depositRequiredVnd: 0,
      payableNowVnd: evalResult.finalTotalVnd,
      payableLaterVnd: 0,
      totalPriceVnd: evalResult.finalTotalVnd,
      confirmationMode: 'INSTANT',
      cancellationPolicy: 'free_24h',
      metadata: {
        allocatedDiscountsJson: JSON.stringify(evalResult.allocatedDiscounts),
        packageDiscountPercent: evalResult.packageDiscountPercent,
      },
    });
    showToast('Đã thêm Combo tự chọn vào Giỏ thông minh.');
    navigate(lp('/cart'));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF]">
          <Layers className="h-4 w-4" /> DYNAMIC COMBO BUILDER (V2 DEMO)
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">Tự ghép Combo — Phân bổ chiết khấu chính xác từng đồng</h1>
        <p className="text-xs text-[#64748B]">
          2 danh mục khác nhau: giảm 8% · 3 dịch vụ: giảm 12% · 4+ dịch vụ: giảm 15%. Dùng thuật toán phân bổ số nguyên VND tránh sai số làm tròn.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          {COMBO_POOL.map((item) => {
            const active = selectedIds.includes(item.id);
            const alloc = evalResult.allocatedDiscounts.find((a) => a.lineId === item.id)?.allocatedDiscountVnd ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleItem(item.id)}
                className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                  active ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] bg-white hover:border-[#0066FF]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 className={`h-5 w-5 shrink-0 ${active ? 'text-[#0066FF]' : 'text-[#CBD5E1]'}`} />
                  <div>
                    <div className="text-sm font-bold text-[#172B4D]">{item.title}</div>
                    <div className="text-[11px] text-[#64748B] uppercase">
                      {item.category} {active && alloc > 0 ? `· Giảm phân bổ: -${fmt(alloc)}` : ''}
                    </div>
                  </div>
                </div>
                <div className="text-sm font-bold text-[#10233F] tabular-nums shrink-0">{fmt(item.priceVnd)}</div>
              </button>
            );
          })}
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#172B4D]">Tổng hợp giá Combo (Demo)</h2>
          <div>
            <label className="block text-xs text-[#64748B] mb-1">Số khách chia bình quân</label>
            <input type="number" min={1} max={12} value={travellers} onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-xs text-[#64748B] mb-1">Mã Voucher (thử NTRIPNEW10, LOCALCAFE30K, GOLDVIP15, EXPIRED50K)</label>
            <input value={voucherCode} onChange={(e) => setVoucherCode(e.target.value)} placeholder="Nhập mã ưu đãi" className="w-full h-9 rounded-xl border border-[#E2E8F0] px-3 text-sm uppercase" />
            {voucherCheck && (
              <p className={`text-[11px] mt-1 font-medium ${voucherCheck.valid ? 'text-[#0F766E]' : 'text-[#DC2626]'}`}>
                {voucherCheck.valid ? `Áp dụng thành công: -${fmt(voucherCheck.discountVnd)}` : `Không hợp lệ: ${voucherCheck.reason}`}
              </p>
            )}
          </div>

          <div className="space-y-2 text-xs pt-2 border-t border-[#F1F5F9]">
            <div className="flex justify-between"><span>Giá lẻ cộng dồn</span><span className="tabular-nums">{fmt(evalResult.standaloneTotalVnd)}</span></div>
            <div className="flex justify-between text-[#0F766E] font-medium"><span>Chiết khấu Combo ({evalResult.packageDiscountPercent}%)</span><span className="tabular-nums">-{fmt(evalResult.packageDiscountVnd)}</span></div>
            {evalResult.voucherDiscountVnd > 0 && (
              <div className="flex justify-between text-[#0F766E] font-medium"><span>Voucher</span><span className="tabular-nums">-{fmt(evalResult.voucherDiscountVnd)}</span></div>
            )}
            <div className="flex justify-between text-base font-bold text-[#10233F] pt-2 border-t border-[#E2E8F0]">
              <span>Tổng thanh toán</span><span className="tabular-nums">{fmt(evalResult.finalTotalVnd)}</span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>Ước tính / người</span><span className="tabular-nums font-semibold">{fmt(evalResult.perPersonEstimateVnd)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={!evalResult.eligible}
            onClick={addComboToCart}
            className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-sm font-semibold"
          >
            Thêm Combo vào Giỏ thông minh
          </button>
        </aside>
      </div>
    </div>
  );
}

export function GroupTravelPage() {
  const { format: fmt } = useCurrency();
  const groupTrips = useNTripV2Store((s) => s.groupTrips);
  const createGroupTrip = useNTripV2Store((s) => s.createGroupTrip);
  const addGroupMember = useNTripV2Store((s) => s.addGroupMember);
  const addGroupVoteItem = useNTripV2Store((s) => s.addGroupVoteItem);
  const toggleGroupVote = useNTripV2Store((s) => s.toggleGroupVote);
  const addGroupExpense = useNTripV2Store((s) => s.addGroupExpense);
  const showToast = useNTripStore((s) => s.showToast);

  const [tripTitle, setTripTitle] = useState('Chuyến Đà Lạt nhóm bạn cuối tuần');
  const [memberName, setMemberName] = useState('');
  const [voteTitle, setVoteTitle] = useState('');
  const [expTitle, setExpTitle] = useState('');
  const [expAmt, setExpAmt] = useState(400000);

  const activeTrip = groupTrips[0];
  const balances = useMemo(
    () => (activeTrip ? computeGroupExpenseBalances(activeTrip.members, activeTrip.expenses) : []),
    [activeTrip]
  );

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF]">
          <Users className="h-4 w-4" /> GROUP TRAVEL (LOCAL DEMO)
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">Lập kế hoạch nhóm, bình chọn & chia chi phí</h1>
        <p className="text-xs text-[#64748B]">Lưu cục bộ trong trình duyệt — không đồng bộ thời gian thực hay thanh toán nhóm ngân hàng.</p>
      </div>

      {!activeTrip ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4 max-w-lg">
          <input data-testid="group-trip-title-input" value={tripTitle} onChange={(e) => setTripTitle(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />
          <button
            data-testid="group-create-btn"
            type="button"
            onClick={() => {
              createGroupTrip({
                title: tripTitle,
                destinationSlug: 'da-lat',
                startDate: TOMORROW,
                endDate: IN_3_DAYS,
                ownerName: 'Bạn (Owner)',
              });
              showToast('Đã tạo chuyến đi nhóm Demo.');
            }}
            className="h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold"
          >
            Tạo chuyến đi nhóm
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-5">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#172B4D]">{activeTrip.title}</h2>
                <span data-testid="group-invite-code" className="text-xs font-bold text-[#0066FF] tabular-nums">Mã mời: {activeTrip.demoInviteCode}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeTrip.members.map((m) => (
                  <span key={m.id} className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-xs font-medium">{m.name} ({m.role})</span>
                ))}
              </div>
              <div className="flex gap-2 pt-2">
                <input data-testid="group-member-input" value={memberName} onChange={(e) => setMemberName(e.target.value)} placeholder="Tên thành viên mới..." className="flex-1 h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs" />
                <button
                  data-testid="group-add-member-btn"
                  type="button"
                  onClick={() => {
                    if (!memberName.trim()) return;
                    addGroupMember(activeTrip.id, memberName.trim(), 'co_planner');
                    setMemberName('');
                  }}
                  className="h-9 px-3 rounded-xl bg-[#10233F] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <h2 className="text-base font-bold text-[#172B4D]">Bình chọn điểm đến / dịch vụ</h2>
              <div className="flex gap-2">
                <input value={voteTitle} onChange={(e) => setVoteTitle(e.target.value)} placeholder="VD: Quán cà phê view đồi thông..." className="flex-1 h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs" />
                <button
                  type="button"
                  onClick={() => {
                    if (!voteTitle.trim()) return;
                    addGroupVoteItem(activeTrip.id, { title: voteTitle.trim(), category: 'activity', estimatedCostVnd: 0 });
                    setVoteTitle('');
                  }}
                  className="h-9 px-3 rounded-xl bg-[#0066FF] text-white text-xs font-semibold"
                >
                  Đề xuất
                </button>
              </div>
              <ul className="space-y-2">
                {activeTrip.voteItems.map((vi) => {
                  const ownerId = activeTrip.members[0]?.id ?? 'owner';
                  const voted = vi.votes.includes(ownerId);
                  return (
                    <li key={vi.id} className="flex items-center justify-between text-xs border-b border-[#F1F5F9] py-2 last:border-0">
                      <span className="font-medium text-[#172B4D]">{vi.title}</span>
                      <button
                        type="button"
                        onClick={() => toggleGroupVote(activeTrip.id, vi.id, ownerId)}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${voted ? 'bg-[#0066FF] text-white' : 'bg-[#F1F5F9] text-[#64748B]'}`}
                      >
                        ▲ {vi.votes.length}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">Chia chi phí nội bộ (Không thanh toán thật)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Khoản chi (VD: Ăn tối)" className="sm:col-span-2 h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs" />
              <input type="number" min={0} value={expAmt} onChange={(e) => setExpAmt(Number(e.target.value) || 0)} className="h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs tabular-nums" />
            </div>
            <button
              type="button"
              onClick={() => {
                if (!expTitle.trim() || expAmt <= 0) return;
                addGroupExpense(activeTrip.id, {
                  title: expTitle.trim(),
                  amountVnd: expAmt,
                  paidByMemberId: activeTrip.members[0].id,
                  splitMemberIds: activeTrip.members.map((m) => m.id),
                });
                setExpTitle('');
              }}
              className="h-9 px-4 rounded-xl bg-[#0F766E] text-white text-xs font-semibold"
            >
              Ghi nhận khoản chi đều
            </button>

            <div className="space-y-2 pt-3 border-t border-[#F1F5F9]">
              <div className="text-xs font-semibold text-[#64748B]">Cân đối tạm tính (Integer VND)</div>
              {balances.map((b) => (
                <div key={b.memberId} className="flex items-center justify-between text-xs py-1.5 border-b border-[#F8FAFC]">
                  <span className="font-medium text-[#172B4D]">{b.name}</span>
                  <div className="text-right tabular-nums">
                    <span className="text-[#64748B] mr-3">Đã chi: {fmt(b.paidVnd)}</span>
                    <span className={b.netBalanceVnd >= 0 ? 'font-bold text-[#0F766E]' : 'font-bold text-[#DC2626]'}>
                      {b.netBalanceVnd >= 0 ? '+' : ''}{fmt(b.netBalanceVnd)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function TripWalletV2Page() {
  const { lp } = useI18n();
  const { format: fmt } = useCurrency();
  const transfers = useNTripV2Store((s) => s.transferReservations);
  const foodOrders = useNTripV2Store((s) => s.foodOrders);
  const spaAppointments = useNTripV2Store((s) => s.spaAppointments);
  const tableReservations = useNTripV2Store((s) => s.tableReservations);
  const workshopEnrollments = useNTripV2Store((s) => s.workshopEnrollments);
  const handovers = useNTripV2Store((s) => s.vehicleHandovers);
  const pointsLedger = useNTripV2Store((s) => s.pointsLedger);
  const rewards = useMemo(() => computeRewardSummary(pointsLedger), [pointsLedger]);

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E0CE]">
            <Wallet className="h-4 w-4" /> TRIP WALLET V2 (DEMO)
          </div>
          <h1 className="text-2xl font-bold">Tất cả vé, lịch hẹn & điểm thưởng của chuyến đi</h1>
        </div>
        <Link to={lp('/rewards')} className="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-semibold">
          {rewards.tier} · {rewards.availablePoints.toLocaleString()} điểm
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { to: '/my-bookings', label: 'Lưu trú', count: 0 },
          { to: '/my-rentals', label: 'Bàn giao xe', count: handovers.length },
          { to: '/my-transfers', label: 'Đưa đón', count: transfers.length },
          { to: '/my-food-orders', label: 'Đồ uống/Món', count: foodOrders.length },
          { to: '/my-reservations', label: 'Đặt bàn', count: tableReservations.length },
          { to: '/my-appointments', label: 'Lịch Spa', count: spaAppointments.length + workshopEnrollments.length },
        ].map((box) => (
          <Link key={box.to} to={lp(box.to)} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#0066FF] text-center">
            <div className="text-2xl font-bold text-[#10233F] tabular-nums">{box.count}</div>
            <div className="text-xs text-[#64748B] mt-0.5">{box.label}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link to={lp('/combo-builder')} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 hover:border-[#0066FF]">
          <h2 className="text-base font-bold text-[#172B4D]">Ghép Combo thông minh</h2>
          <p className="text-xs text-[#64748B] mt-1">Tiết kiệm 8–15% khi đặt đa dịch vụ trong một chuyến đi.</p>
        </Link>
        <Link to={lp('/group-travel')} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 hover:border-[#0066FF]">
          <h2 className="text-base font-bold text-[#172B4D]">Chuyến đi nhóm & Chia tiền</h2>
          <p className="text-xs text-[#64748B] mt-1">Bình chọn lịch trình và theo dõi công nợ nội bộ bằng số nguyên VND.</p>
        </Link>
      </div>

      {foodOrders.length > 0 && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2">
          <h2 className="text-sm font-bold text-[#172B4D]">Đơn đồ uống gần đây</h2>
          {foodOrders.slice(0, 3).map((o) => (
            <div key={o.id} className="flex justify-between text-xs py-1 border-b border-[#F1F5F9] last:border-0">
              <span>{o.reference} · {o.venueName}</span>
              <span className="font-bold tabular-nums">{fmt(o.totalVnd)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
