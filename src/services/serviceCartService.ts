import type { DealItem, SmartCartItem, TimeConflictWarning } from '@/types';

export interface CartTotalsSummary {
  itemCount: number;
  subtotalVnd: number;
  serviceFeesVnd: number;
  discountVnd: number;
  refundableDepositsVnd: number;
  totalPayableVnd: number;
  payableNowVnd: number;
  payableLaterVnd: number;
  travellersEstimate: number;
  costPerTravellerVnd: number;
  voucherApplied: boolean;
  voucherMessage?: string;
}

export function evaluateCartVoucher(
  code: string | undefined,
  deals: DealItem[],
  subtotalVnd: number,
  nowMs: number = Date.now()
): { applied: boolean; discountVnd: number; message?: string; deal?: DealItem } {
  const clean = (code ?? '').trim().toUpperCase();
  if (!clean) return { applied: false, discountVnd: 0 };
  const deal = deals.find((d) => d.code.toUpperCase() === clean);
  if (!deal) return { applied: false, discountVnd: 0, message: 'Voucher code not found.' };
  if (new Date(deal.expiresAt).getTime() <= nowMs) {
    return { applied: false, discountVnd: 0, message: 'Voucher has expired.' };
  }
  if (subtotalVnd < deal.minSpendVnd) {
    return { applied: false, discountVnd: 0, message: `Minimum spend ${deal.minSpendVnd.toLocaleString('en-US')} VND required.` };
  }
  const raw = deal.discountType === 'percent' ? Math.round((subtotalVnd * deal.discountValue) / 100) : deal.discountValue;
  const discountVnd = Math.min(subtotalVnd, Math.min(deal.maxDiscountVnd || raw, raw));
  return { applied: discountVnd > 0, discountVnd, deal };
}

export function calculateCartTotals(
  items: SmartCartItem[],
  options?: { voucherCode?: string; deals?: DealItem[]; paymentMode?: 'DEMO_FULL' | 'DEMO_DEPOSIT' | 'DEMO_PAY_AT_VENUE'; nowMs?: number }
): CartTotalsSummary {
  const subtotalVnd = items.reduce((sum, i) => sum + i.baseSubtotalVnd, 0);
  const serviceFeesVnd = items.reduce((sum, i) => sum + i.serviceFeeVnd, 0);
  const refundableDepositsVnd = items.reduce((sum, i) => sum + i.depositRequiredVnd, 0);
  const voucher = evaluateCartVoucher(options?.voucherCode, options?.deals ?? [], subtotalVnd, options?.nowMs);
  const discountVnd = voucher.discountVnd;
  const totalPayableVnd = Math.max(0, subtotalVnd + serviceFeesVnd - discountVnd);

  let payableNowVnd = totalPayableVnd;
  let payableLaterVnd = 0;

  if (options?.paymentMode === 'DEMO_DEPOSIT') {
    const rawDeposit = items.reduce((sum, i) => sum + i.payableNowVnd, 0);
    payableNowVnd = Math.min(totalPayableVnd, Math.max(0, rawDeposit - Math.round(discountVnd * 0.5)));
    payableLaterVnd = Math.max(0, totalPayableVnd - payableNowVnd);
  } else if (options?.paymentMode === 'DEMO_PAY_AT_VENUE') {
    payableNowVnd = 0;
    payableLaterVnd = totalPayableVnd;
  } else {
    payableNowVnd = totalPayableVnd;
    payableLaterVnd = 0;
  }

  const travellersEstimate = Math.max(
    1,
    items.reduce((max, i) => Math.max(max, i.travellers || 1), 1)
  );

  return {
    itemCount: items.length,
    subtotalVnd,
    serviceFeesVnd,
    discountVnd,
    refundableDepositsVnd,
    totalPayableVnd,
    payableNowVnd,
    payableLaterVnd,
    travellersEstimate,
    costPerTravellerVnd: Math.round(totalPayableVnd / travellersEstimate),
    voucherApplied: voucher.applied,
    voucherMessage: voucher.message,
  };
}

export function groupCartItems(
  items: SmartCartItem[],
  mode: 'destination' | 'date' | 'supplier'
): Array<{ key: string; items: SmartCartItem[]; subtotalVnd: number }> {
  const map = new Map<string, SmartCartItem[]>();
  for (const item of items) {
    const key =
      mode === 'destination'
        ? item.destinationSlug
        : mode === 'date'
          ? item.date || 'open-date'
          : item.supplierName;
    const arr = map.get(key) ?? [];
    arr.push(item);
    map.set(key, arr);
  }
  return [...map.entries()]
    .map(([key, grouped]) => ({
      key,
      items: grouped,
      subtotalVnd: grouped.reduce((s, i) => s + i.totalPriceVnd, 0),
    }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Detects overlapping timed activities on the same date (e.g. a 09:00 tour and a 09:30 spa session).
 * Accommodation nights and open-date passes do NOT trigger false positives.
 */
export function detectCartTimeConflicts(items: SmartCartItem[]): TimeConflictWarning[] {
  const timed = items.filter(
    (i) =>
      i.date &&
      i.startTime &&
      i.serviceType !== 'ACCOMMODATION' &&
      i.serviceType !== 'LOCAL_PRODUCT' &&
      i.serviceType !== 'MOTORBIKE_RENTAL' &&
      i.serviceType !== 'CAR_RENTAL'
  );

  const warnings: TimeConflictWarning[] = [];
  for (let a = 0; a < timed.length; a += 1) {
    for (let b = a + 1; b < timed.length; b += 1) {
      const itemA = timed[a];
      const itemB = timed[b];
      if (itemA.date !== itemB.date) continue;

      const sA = parseMinutes(itemA.startTime);
      const sB = parseMinutes(itemB.startTime);
      if (sA === null || sB === null) continue;

      const eA = parseMinutes(itemA.endTime) ?? sA + (Number(itemA.metadata.durationHours ?? 2) * 60);
      const eB = parseMinutes(itemB.endTime) ?? sB + (Number(itemB.metadata.durationHours ?? 2) * 60);

      const overlapStart = Math.max(sA, sB);
      const overlapEnd = Math.min(eA, eB);
      if (overlapEnd > overlapStart) {
        warnings.push({
          itemAId: itemA.id,
          itemATitle: itemA.title,
          itemBId: itemB.id,
          itemBTitle: itemB.title,
          date: itemA.date,
          overlapMinutes: Math.round(overlapEnd - overlapStart),
          message: `${itemA.title} overlaps with ${itemB.title} on ${itemA.date} (${Math.round(overlapEnd - overlapStart)} min).`,
        });
      }
    }
  }
  return warnings;
}
