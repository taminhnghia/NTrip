/**
 * NTrip Combo Builder, Time Conflict V2 & Group Travel Engine (Phase 04F — V2.0)
 */

import type { SmartCartItem, TimeConflictWarning } from '@/types';
import type { GroupTripExpense, GroupTripMember } from '@/types/v2';

export interface ComboEvaluation {
  eligible: boolean;
  standaloneTotalVnd: number;
  packageDiscountPercent: number;
  packageDiscountVnd: number;
  voucherDiscountVnd: number;
  finalTotalVnd: number;
  totalSavingsVnd: number;
  perPersonEstimateVnd: number;
  allocatedDiscounts: Array<{ lineId: string; allocatedDiscountVnd: number }>;
}

/**
 * Deterministically allocates combo discount across child lines using integer VND
 * so the sum of allocated discounts equals packageDiscountVnd EXACTLY (zero rounding drift!).
 */
export function evaluateDynamicCombo(input: {
  lines: Array<{ id: string; priceVnd: number; category: string }>;
  travellers: number;
  voucherDiscountVnd?: number;
}): ComboEvaluation {
  const travellers = Math.max(1, Math.trunc(input.travellers));
  const standaloneTotalVnd = Math.round(input.lines.reduce((s, l) => s + Math.max(0, l.priceVnd), 0));
  const distinctCategories = new Set(input.lines.map((l) => l.category)).size;
  const eligible = input.lines.length >= 2 && distinctCategories >= 2;
  const packageDiscountPercent = !eligible ? 0 : input.lines.length >= 4 ? 15 : input.lines.length >= 3 ? 12 : 8;
  const packageDiscountVnd = Math.round((standaloneTotalVnd * packageDiscountPercent) / 100);
  const voucherDiscountVnd = Math.min(
    Math.max(0, standaloneTotalVnd - packageDiscountVnd),
    Math.max(0, Math.round(input.voucherDiscountVnd ?? 0))
  );
  const finalTotalVnd = Math.max(0, standaloneTotalVnd - packageDiscountVnd - voucherDiscountVnd);

  // Deterministic largest-remainder / last-line absorption for exact integer sum
  let remaining = packageDiscountVnd;
  const allocatedDiscounts = input.lines.map((line, idx) => {
    if (standaloneTotalVnd === 0 || packageDiscountVnd === 0) {
      return { lineId: line.id, allocatedDiscountVnd: 0 };
    }
    if (idx === input.lines.length - 1) {
      return { lineId: line.id, allocatedDiscountVnd: Math.max(0, remaining) };
    }
    const share = Math.round((packageDiscountVnd * line.priceVnd) / standaloneTotalVnd);
    const capped = Math.min(remaining, Math.max(0, share));
    remaining -= capped;
    return { lineId: line.id, allocatedDiscountVnd: capped };
  });

  return {
    eligible,
    standaloneTotalVnd,
    packageDiscountPercent,
    packageDiscountVnd,
    voucherDiscountVnd,
    finalTotalVnd,
    totalSavingsVnd: packageDiscountVnd + voucherDiscountVnd,
    perPersonEstimateVnd: Math.round(finalTotalVnd / travellers),
    allocatedDiscounts,
  };
}

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Smart conflict detector with configurable travel buffer and suggested alternative times.
 * Treats accommodation and ordinary rentals as background reservations (never false-positive conflicts).
 */
export function detectSmartScheduleConflicts(
  items: SmartCartItem[],
  travelBufferMinutes = 30
): Array<TimeConflictWarning & { suggestedAltTime: string }> {
  const timed = items.filter(
    (i) =>
      i.date &&
      i.startTime &&
      i.serviceType !== 'ACCOMMODATION' &&
      i.serviceType !== 'LOCAL_PRODUCT' &&
      i.serviceType !== 'MOTORBIKE_RENTAL' &&
      i.serviceType !== 'CAR_RENTAL'
  );

  const out: Array<TimeConflictWarning & { suggestedAltTime: string }> = [];
  for (let a = 0; a < timed.length; a += 1) {
    for (let b = a + 1; b < timed.length; b += 1) {
      const A = timed[a];
      const B = timed[b];
      if (A.date !== B.date) continue;
      const sA = parseMinutes(A.startTime);
      const sB = parseMinutes(B.startTime);
      if (sA === null || sB === null) continue;
      const eA = parseMinutes(A.endTime) ?? sA + Number(A.metadata.durationHours ?? 2) * 60;
      const eB = parseMinutes(B.endTime) ?? sB + Number(B.metadata.durationHours ?? 2) * 60;

      const ovStart = Math.max(sA, sB);
      const ovEnd = Math.min(eA + travelBufferMinutes, eB + travelBufferMinutes);
      if (ovEnd > ovStart) {
        const altMin = Math.min(22 * 60, Math.max(eA, eB) + travelBufferMinutes);
        const suggestedAltTime = `${String(Math.floor(altMin / 60)).padStart(2, '0')}:${String(altMin % 60).padStart(2, '0')}`;
        out.push({
          itemAId: A.id,
          itemATitle: A.title,
          itemBId: B.id,
          itemBTitle: B.title,
          date: A.date,
          overlapMinutes: Math.max(1, Math.round(ovEnd - ovStart)),
          message: `${A.title} & ${B.title} overlap (incl. ${travelBufferMinutes}m travel buffer).`,
          suggestedAltTime,
        });
      }
    }
  }
  return out;
}

/** Calculates exact integer-VND net expense balances per member (tracking separate from real payments) */
export function computeGroupExpenseBalances(
  members: GroupTripMember[],
  expenses: GroupTripExpense[]
): Array<{ memberId: string; name: string; paidVnd: number; shareVnd: number; netBalanceVnd: number }> {
  const paid: Record<string, number> = {};
  const share: Record<string, number> = {};
  for (const m of members) {
    paid[m.id] = 0;
    share[m.id] = 0;
  }
  for (const ex of expenses) {
    const amt = Math.max(0, Math.round(ex.amountVnd));
    if (paid[ex.paidByMemberId] !== undefined) paid[ex.paidByMemberId] += amt;
    const splitters = ex.splitMemberIds.length > 0 ? ex.splitMemberIds : members.map((m) => m.id);
    const each = Math.floor(amt / splitters.length);
    let rem = amt - each * splitters.length;
    for (const mid of splitters) {
      if (share[mid] === undefined) continue;
      share[mid] += each + (rem > 0 ? 1 : 0);
      if (rem > 0) rem -= 1;
    }
  }
  return members.map((m) => ({
    memberId: m.id,
    name: m.name,
    paidVnd: paid[m.id] ?? 0,
    shareVnd: share[m.id] ?? 0,
    netBalanceVnd: (paid[m.id] ?? 0) - (share[m.id] ?? 0),
  }));
}
