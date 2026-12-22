import { useState } from 'react';
import { CheckCircle2, ShieldCheck, Ticket, AlertCircle } from 'lucide-react';
import {
  DEMO_NTRIP_PASSES,
  purchaseDemoPass,
  redeemPassUsage,
} from '@/services/ntripPassService';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import type { NTripPassPurchase } from '@/types/v3';

export function PassPage() {
  const { locale } = useI18n();
  const { format: fmt } = useCurrency();
  const showToast = useNTripStore((s) => s.showToast);

  const [purchases, setPurchases] = useState<NTripPassPurchase[]>([]);
  const [lastKeyByPurchase, setLastKeyByPurchase] = useState<Record<string, string>>({});

  const handleBuyDemo = (passId: string) => {
    const def = DEMO_NTRIP_PASSES.find((p) => p.id === passId);
    if (!def) return;
    const p = purchaseDemoPass(def);
    setPurchases((prev) => [p, ...prev]);
    showToast(`Đã kích hoạt mô phỏng ${def.title[locale]} (${def.totalUses} lượt).`);
  };

  const handleRedeem = (purchase: NTripPassPurchase, forceDuplicate = false) => {
    const def = DEMO_NTRIP_PASSES.find((p) => p.id === purchase.passId);
    if (!def) return;
    const venueId = def.eligibleVenueIds[0] ?? 'ven-cof-dl';
    const key =
      forceDuplicate && lastKeyByPurchase[purchase.purchaseId]
        ? lastKeyByPurchase[purchase.purchaseId]
        : `rdm-${purchase.purchaseId}-${Date.now()}`;

    const res = redeemPassUsage({
      purchase,
      passDef: def,
      venueId,
      idempotencyKey: key,
    });

    if (!res.ok || !res.updated) {
      const msg =
        res.reason === 'duplicate_redemption'
          ? 'Đã chặn đổi trùng lượt (idempotency guard).'
          : res.reason === 'no_uses_left'
            ? 'Thẻ đã hết lượt sử dụng.'
            : res.reason === 'expired'
              ? 'Thẻ đã hết hạn.'
              : 'Không thể đổi lượt tại cơ sở này.';
      showToast(msg);
      return;
    }

    setPurchases((prev) =>
      prev.map((item) => (item.purchaseId === purchase.purchaseId ? res.updated! : item))
    );
    setLastKeyByPurchase((prev) => ({ ...prev, [purchase.purchaseId]: key }));
    showToast(`Đã đổi 1 lượt thành công. Còn ${res.updated.remainingUses}/${res.updated.totalUses} lượt.`);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
          <Ticket className="h-4 w-4" />
          NTrip Pass · PUBLIC_DEMO (Mô phỏng)
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
          Gói thẻ trải nghiệm NTrip Pass
        </h1>
        <p className="text-sm text-[#64748B] max-w-2xl">
          Tất cả thẻ đều là mô phỏng trải nghiệm — không phát sinh thanh toán thật, bảo vệ chống đổi trùng lượt bằng mã giao dịch riêng.
        </p>
      </div>

      {/* Owned demo passes */}
      {purchases.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#10233F]">Thẻ Pass đang sở hữu (Demo)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {purchases.map((p) => (
              <div key={p.purchaseId} className="rounded-2xl border border-[#0066FF]/40 bg-white p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#10233F]">{p.passTitle}</h3>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      Còn lại: <strong className="text-[#0066FF]">{p.remainingUses}/{p.totalUses}</strong> lượt · Hết hạn: {p.expiresAtIso.slice(0, 10)}
                    </p>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      p.status === 'ACTIVE' ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#F1F5F9] text-[#475569]'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={p.status !== 'ACTIVE'}
                    onClick={() => handleRedeem(p, false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] text-white px-4 py-2 text-xs font-semibold"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Sử dụng 1 lượt (Demo)
                  </button>
                  {lastKeyByPurchase[p.purchaseId] && (
                    <button
                      type="button"
                      onClick={() => handleRedeem(p, true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] hover:border-[#F59E0B] text-[#475569] px-3 py-2 text-xs font-semibold"
                    >
                      <AlertCircle className="h-3.5 w-3.5 text-[#F59E0B]" />
                      Thử đổi trùng mã (Test)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 7 Available passes */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {DEMO_NTRIP_PASSES.map((pass) => {
          const saving = Math.max(0, pass.retailValueVnd - pass.priceVnd);
          return (
            <article key={pass.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-6 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-[#10233F]">{pass.title[locale]}</h3>
                <span className="text-[11px] font-semibold text-[#0F766E] bg-[#CCFBF1] px-2 py-0.5 rounded-md tabular-nums shrink-0">
                  {pass.totalUses} lượt · {pass.validityDays} ngày
                </span>
              </div>
              <p className="text-xs text-[#64748B]">{pass.subtitle[locale]}</p>

              <div className="rounded-xl bg-[#F6F8FC] p-3 text-xs text-[#475569] space-y-1">
                <div className="flex items-start gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0066FF] shrink-0 mt-0.5" />
                  <span>{pass.redemptionRule[locale]}</span>
                </div>
                <div className="text-[11px] text-[#64748B]">{pass.exclusions[locale]}</div>
              </div>

              <div className="mt-auto pt-3 border-t border-[#E2E8F0] flex items-end justify-between gap-3">
                <div>
                  <div className="text-xs text-[#94A3B8] line-through tabular-nums">{fmt(pass.retailValueVnd)}</div>
                  <div className="text-lg font-bold text-[#10233F] tabular-nums">{fmt(pass.priceVnd)}</div>
                  <div className="text-[11px] font-medium text-[#16A34A] tabular-nums">Tiết kiệm {fmt(saving)} (Demo)</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleBuyDemo(pass.id)}
                  className="rounded-xl bg-[#10233F] hover:bg-[#0066FF] text-white px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Kích hoạt Demo
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
