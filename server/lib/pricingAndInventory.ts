/**
 * NTrip V5.4 — Server-Authoritative Pricing, Inventory, Hold, Booking Ref & Signed Voucher Engine
 * Zero floating-point monetary arithmetic; Zod-validated contracts.
 */

import crypto from 'node:crypto';
import { z } from 'zod';
import { ApiError } from './errors.js';

export const QuoteItemSchema = z.object({
  serviceId: z.string().min(1).max(120),
  variantId: z.string().min(1).max(120),
  resourceId: z.string().min(1).max(120).optional(),
  category: z.enum([
    'accommodation',
    'tour',
    'ticket',
    'vehicle',
    'transfer',
    'restaurant',
    'coffee',
    'spa',
    'workshop',
    'package',
    'event',
  ]),
  quantity: z.number().int().min(1).max(100),
  unitPriceVnd: z.number().int().min(0).max(500_000_000),
  depositVnd: z.number().int().min(0).max(500_000_000).default(0),
  startMs: z.number().int().positive(),
  endMs: z.number().int().positive(),
});

export const IssueQuoteSchema = z.object({
  sessionId: z.string().min(4).max(128),
  checkoutIntentId: z.string().min(4).max(128),
  guestCount: z.number().int().min(1).max(100),
  currency: z.enum(['VND', 'USD', 'CNY', 'JPY']).default('VND'),
  discountVnd: z.number().int().min(0).max(500_000_000).default(0),
  items: z.array(QuoteItemSchema).min(1).max(25),
});

export const CreateHoldSchema = z.object({
  quoteId: z.string().min(4).max(128),
  sessionId: z.string().min(4).max(128),
  ttlSeconds: z.number().int().min(60).max(1800).default(600),
});

export const CheckoutOrderSchema = z.object({
  idempotencyKey: z.string().min(6).max(128),
  sessionId: z.string().min(4).max(128),
  quoteId: z.string().min(4).max(128),
  holdId: z.string().min(4).max(128),
  customerName: z.string().min(2).max(120),
  customerEmail: z.string().email().max(180),
  customerPhone: z.string().min(6).max(32),
  paymentMethod: z.enum(['payos', 'pay_at_property', 'demo_simulated']).default('payos'),
});

export interface TimeIntervalBlock {
  blockId: string;
  resourceId: string;
  startMs: number;
  endMs: number;
  status: 'ACTIVE' | 'CONFIRMED' | 'RELEASED' | 'EXPIRED';
  expiresAtMs?: number;
}

export function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function assertNoInventoryOverlap(
  existingBlocks: readonly TimeIntervalBlock[],
  resourceId: string,
  startMs: number,
  endMs: number,
  nowMs = Date.now()
): void {
  if (!Number.isSafeInteger(startMs) || !Number.isSafeInteger(endMs) || endMs <= startMs) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid booking time interval.');
  }
  const conflict = existingBlocks.find((b) => {
    if (b.resourceId !== resourceId) return false;
    if (b.status === 'RELEASED' || b.status === 'EXPIRED') return false;
    if (b.status === 'ACTIVE' && b.expiresAtMs && b.expiresAtMs <= nowMs) return false;
    return intervalsOverlap(startMs, endMs, b.startMs, b.endMs);
  });
  if (conflict) {
    throw new ApiError(409, 'INVENTORY_OVERLAP', 'Requested resource slot is already held or booked.', {
      resourceId,
      conflictBlockId: conflict.blockId,
    });
  }
}

export function expireStaleBlocks(blocks: TimeIntervalBlock[], nowMs = Date.now()): number {
  let expired = 0;
  for (const b of blocks) {
    if (b.status === 'ACTIVE' && b.expiresAtMs !== undefined && b.expiresAtMs <= nowMs) {
      b.status = 'EXPIRED';
      expired += 1;
    }
  }
  return expired;
}

export function computeAuthoritativeTotalsVnd(
  items: readonly z.infer<typeof QuoteItemSchema>[],
  discountVnd: number
) {
  let subtotal = 0n;
  let deposit = 0n;
  for (const it of items) {
    if (it.endMs <= it.startMs) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Invalid interval for item ${it.serviceId}.`);
    }
    subtotal += BigInt(it.unitPriceVnd) * BigInt(it.quantity);
    deposit += BigInt(it.depositVnd) * BigInt(it.quantity);
  }
  const appliedDiscount = BigInt(discountVnd) > subtotal ? subtotal : BigInt(discountVnd);
  const netServiceTotal = subtotal - appliedDiscount;
  const finalPayable = netServiceTotal + deposit;

  return {
    subtotalVnd: Number(subtotal),
    discountVnd: Number(appliedDiscount),
    depositVnd: Number(deposit),
    netServiceTotalVnd: Number(netServiceTotal),
    finalPayableVnd: Number(finalPayable),
  };
}

export function generateBookingReference(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `NTR-${y}${m}${day}-${rand}`;
}

export function signVoucherToken(bookingRef: string, amountVnd: number, secret: string): string {
  const effectiveSecret = secret || 'ntrip-ephemeral-demo-voucher-key';
  return crypto
    .createHmac('sha256', effectiveSecret)
    .update(`${bookingRef}|${amountVnd}`, 'utf8')
    .digest('hex')
    .slice(0, 32);
}

export function verifyVoucherToken(bookingRef: string, amountVnd: number, token: string, secret: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const expected = signVoucherToken(bookingRef, amountVnd, secret);
  const a = Buffer.from(token.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(expected.toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function calculateCancellationRefundVnd(params: {
  collectedVnd: number;
  hoursBeforeStart: number;
  policy: 'FREE_24H' | 'FLEXIBLE_50' | 'NON_REFUNDABLE';
}): number {
  const collected = Math.max(0, Math.floor(params.collectedVnd));
  if (params.policy === 'NON_REFUNDABLE') return 0;
  if (params.policy === 'FREE_24H') {
    return params.hoursBeforeStart >= 24 ? collected : 0;
  }
  // FLEXIBLE_50
  if (params.hoursBeforeStart >= 48) return collected;
  if (params.hoursBeforeStart >= 12) return Number((BigInt(collected) * 50n) / 100n);
  return 0;
}
