/**
 * NTrip V5.5 — Configurable Transactional Email Adapter
 * Supports all 8 lifecycle templates with safe HTML escaping and graceful fallback when unconfigured.
 */

import type { ServerConfig } from '../../src/config/serverEnv.js';
import { maskEmail } from './errors.js';

export type EmailTemplateKey =
  | 'registration_confirmation'
  | 'password_recovery'
  | 'booking_confirmation'
  | 'payment_confirmation'
  | 'booking_reminder'
  | 'booking_cancellation'
  | 'refund_status'
  | 'service_voucher'
  | 'customer_support'
  | 'partner_notification';

export const EMAIL_TEMPLATES: readonly EmailTemplateKey[] = [
  'registration_confirmation',
  'password_recovery',
  'booking_confirmation',
  'payment_confirmation',
  'booking_reminder',
  'booking_cancellation',
  'refund_status',
  'service_voucher',
  'customer_support',
  'partner_notification',
] as const;

export interface EmailMessageInput {
  to: string;
  template: EmailTemplateKey;
  locale: 'vi' | 'en' | 'zh' | 'ja';
  variables: Record<string, string | number>;
  idempotencyKey?: string;
}

export type ProviderEmailEventStatus = 'NOT_SENT' | 'ACCEPTED_BY_PROVIDER' | 'DELIVERED' | 'BOUNCED' | 'FAILED';

export interface EmailSendResult {
  ok: boolean;
  deliveryStatus: 'SENT' | 'FALLBACK_LOGGED' | 'FAILED';
  providerEventStatus: ProviderEmailEventStatus;
  recipientMasked: string;
  template: EmailTemplateKey;
  messageId?: string;
  idempotencyKey?: string;
  subject: string;
}

export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderEmailTemplate(input: EmailMessageInput): { subject: string; html: string; text: string } {
  const ref = escapeHtml(String(input.variables.bookingRef ?? ''));
  const name = escapeHtml(String(input.variables.customerName ?? 'Guest'));
  const amount = escapeHtml(String(input.variables.amountVnd ?? '0'));

  const subjects: Record<EmailTemplateKey, Record<'vi' | 'en' | 'zh' | 'ja', string>> = {
    registration_confirmation: {
      vi: 'Chào mừng bạn đến với NTrip — Xác nhận tài khoản',
      en: 'Welcome to NTrip — Verify your account',
      zh: '欢迎来到 NTrip — 验证您的账户',
      ja: 'NTrip へようこそ — アカウント認証',
    },
    password_recovery: {
      vi: 'NTrip — Khôi phục mật khẩu',
      en: 'NTrip — Password recovery',
      zh: 'NTrip — 重置密码',
      ja: 'NTrip — パスワード再設定',
    },
    booking_confirmation: {
      vi: `NTrip — Xác nhận đặt chỗ ${ref}`,
      en: `NTrip — Booking confirmed ${ref}`,
      zh: `NTrip — 预订已确认 ${ref}`,
      ja: `NTrip — 予約確定 ${ref}`,
    },
    payment_confirmation: {
      vi: `NTrip — Xác nhận thanh toán ${ref}`,
      en: `NTrip — Payment received ${ref}`,
      zh: `NTrip — 已收到付款 ${ref}`,
      ja: `NTrip — お支払い確認 ${ref}`,
    },
    booking_reminder: {
      vi: `NTrip — Nhắc lịch chuyến đi ${ref}`,
      en: `NTrip — Upcoming trip reminder ${ref}`,
      zh: `NTrip — 行程提醒 ${ref}`,
      ja: `NTrip — ご予約リマインダー ${ref}`,
    },
    booking_cancellation: {
      vi: `NTrip — Đã hủy đặt chỗ ${ref}`,
      en: `NTrip — Booking cancelled ${ref}`,
      zh: `NTrip — 预订已取消 ${ref}`,
      ja: `NTrip — 予約キャンセル ${ref}`,
    },
    refund_status: {
      vi: `NTrip — Cập nhật hoàn tiền ${ref}`,
      en: `NTrip — Refund update ${ref}`,
      zh: `NTrip — 退款状态更新 ${ref}`,
      ja: `NTrip — 返金状況のご案内 ${ref}`,
    },
    service_voucher: {
      vi: `NTrip — Phiếu dịch vụ & mã QR ${ref}`,
      en: `NTrip — Your service voucher ${ref}`,
      zh: `NTrip — 服务凭证与二维码 ${ref}`,
      ja: `NTrip — サービスバウチャー ${ref}`,
    },
    customer_support: {
      vi: `NTrip Hỗ trợ — Phản hồi yêu cầu ${ref}`,
      en: `NTrip Support — Ticket update ${ref}`,
      zh: `NTrip 客服 — 工单更新 ${ref}`,
      ja: `NTrip サポート — お問い合わせ更新 ${ref}`,
    },
    partner_notification: {
      vi: `NTrip Đối tác — Thông báo đơn mới ${ref}`,
      en: `NTrip Partner — Booking update ${ref}`,
      zh: `NTrip 合作伙伴 — 订单更新 ${ref}`,
      ja: `NTrip パートナー — 予約通知 ${ref}`,
    },
  };

  const subject = subjects[input.template][input.locale];
  const bodyLine =
    input.template === 'payment_confirmation' || input.template === 'refund_status'
      ? `Reference: ${ref} | Amount: ${amount} VND`
      : ref
        ? `Reference: ${ref}`
        : 'NTrip Account Notification';

  const html = `<!doctype html><html><body style="font-family:sans-serif;color:#172B4D;">
    <h2>${escapeHtml(subject)}</h2>
    <p>Hello ${name},</p>
    <p>${bodyLine}</p>
    <p style="font-size:12px;color:#64748B;">NTrip Independent Marketplace</p>
  </body></html>`;
  const text = `${subject}\nHello ${name},\n${bodyLine}\nNTrip Independent Marketplace`;
  return { subject, html, text };
}

export async function sendTransactionalEmail(
  input: EmailMessageInput,
  config: ServerConfig,
  fetchImpl: typeof fetch = fetch
): Promise<EmailSendResult> {
  const rendered = renderEmailTemplate(input);
  const recipientMasked = maskEmail(input.to);

  if (!config.flags.enableRealEmail || !config.email.configured) {
    return {
      ok: true,
      deliveryStatus: 'FALLBACK_LOGGED',
      providerEventStatus: 'NOT_SENT',
      recipientMasked,
      template: input.template,
      idempotencyKey: input.idempotencyKey,
      subject: rendered.subject,
    };
  }

  try {
    const endpoint =
      config.email.provider === 'resend'
        ? 'https://api.resend.com/emails'
        : process.env.EMAIL_WEBHOOK_URL || 'https://api.resend.com/emails';
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.email.apiKey}`,
    };
    if (input.idempotencyKey) {
      requestHeaders['Idempotency-Key'] = input.idempotencyKey;
    }
    const resp = await fetchImpl(endpoint, {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify({
        from: config.email.fromAddress,
        to: [input.to],
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) {
      return {
        ok: false,
        deliveryStatus: 'FAILED',
        providerEventStatus: 'FAILED',
        recipientMasked,
        template: input.template,
        idempotencyKey: input.idempotencyKey,
        subject: rendered.subject,
      };
    }
    const json = (await resp.json()) as { id?: string };
    if (!json?.id || typeof json.id !== 'string') {
      return {
        ok: false,
        deliveryStatus: 'FAILED',
        providerEventStatus: 'FAILED',
        recipientMasked,
        template: input.template,
        idempotencyKey: input.idempotencyKey,
        subject: rendered.subject,
      };
    }
    return {
      ok: true,
      deliveryStatus: 'SENT',
      providerEventStatus: 'ACCEPTED_BY_PROVIDER',
      recipientMasked,
      template: input.template,
      messageId: json.id,
      idempotencyKey: input.idempotencyKey,
      subject: rendered.subject,
    };
  } catch {
    return {
      ok: false,
      deliveryStatus: 'FAILED',
      providerEventStatus: 'FAILED',
      recipientMasked,
      template: input.template,
      idempotencyKey: input.idempotencyKey,
      subject: rendered.subject,
    };
  }
}
