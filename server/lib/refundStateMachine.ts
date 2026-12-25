/**
 * NTrip V6.1.0 — Refund Settlement State Machine
 * Mirrors PostgreSQL ntrip_transition_refund_status_atomic rules so API routes and
 * executable tests share one authoritative transition contract.
 * Never allows marking a refund COMPLETED without settlement evidence reference.
 */

export type RefundLifecycleStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'
  | 'REJECTED'
  | 'NOT_APPLICABLE';

const ALLOWED_TRANSITIONS: Record<RefundLifecycleStatus, readonly RefundLifecycleStatus[]> = {
  REQUESTED: ['APPROVED', 'REJECTED'],
  APPROVED: ['PROCESSING', 'REJECTED'],
  PROCESSING: ['COMPLETED', 'FAILED'],
  FAILED: ['PROCESSING'],
  COMPLETED: [],
  REJECTED: [],
  NOT_APPLICABLE: [],
};

export interface RefundTransitionCheck {
  allowed: boolean;
  reason?: 'INVALID_TRANSITION' | 'SETTLEMENT_EVIDENCE_REQUIRED' | 'INSUFFICIENT_ROLE';
  ledgerEntryType?: 'REFUND_ISSUED' | 'REFUND_REVERSED';
}

export function evaluateRefundTransition(params: {
  currentStatus: RefundLifecycleStatus;
  nextStatus: RefundLifecycleStatus;
  actorRole: string;
  providerRefundRef?: string | null;
}): RefundTransitionCheck {
  if (!['finance', 'admin', 'super_admin'].includes(params.actorRole)) {
    return { allowed: false, reason: 'INSUFFICIENT_ROLE' };
  }
  const permitted = ALLOWED_TRANSITIONS[params.currentStatus] ?? [];
  if (!permitted.includes(params.nextStatus)) {
    return { allowed: false, reason: 'INVALID_TRANSITION' };
  }
  if (params.nextStatus === 'COMPLETED') {
    const ref = (params.providerRefundRef || '').trim();
    if (ref.length < 4) {
      return { allowed: false, reason: 'SETTLEMENT_EVIDENCE_REQUIRED' };
    }
    return { allowed: true, ledgerEntryType: 'REFUND_ISSUED' };
  }
  if (params.nextStatus === 'REJECTED' || params.nextStatus === 'FAILED') {
    return { allowed: true, ledgerEntryType: 'REFUND_REVERSED' };
  }
  return { allowed: true };
}
