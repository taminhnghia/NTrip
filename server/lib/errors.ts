/**
 * NTrip V5.4 — Consistent Server Error Contract & Sensitive Data Masking
 */

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'SERVICE_NOT_CONFIGURED'
  | 'INTEGRATION_DISABLED'
  | 'PAYMENT_SIGNATURE_INVALID'
  | 'PAYMENT_AMOUNT_MISMATCH'
  | 'QUOTE_INVALID_OR_EXPIRED'
  | 'HOLD_INVALID_OR_EXPIRED'
  | 'INVENTORY_OVERLAP'
  | 'IDEMPOTENCY_CONFLICT'
  | 'PILOT_LIMIT_EXCEEDED'
  | 'INTERNAL_ERROR';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(status: number, code: ApiErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function buildErrorEnvelope(err: unknown, correlationId: string) {
  if (err instanceof ApiError) {
    return {
      status: err.status,
      body: {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          correlationId,
          ...(err.details ? { details: err.details } : {}),
        },
      },
    };
  }
  return {
    status: 500,
    body: {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR' as const,
        message: 'Unexpected server error.',
        correlationId,
      },
    },
  };
}

export function maskEmail(email: string): string {
  const trimmed = (email || '').trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return '***';
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  return `${local.slice(0, 1)}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = (phone || '').replace(/\D+/g, '');
  if (digits.length < 4) return '***';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

export function maskIp(ip: string): string {
  if (!ip) return 'unknown';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : '*.*.*.*';
  }
  if (ip.includes(':')) {
    return `${ip.split(':').slice(0, 2).join(':')}::*`;
  }
  return '***';
}

export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 6) return '***';
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}
