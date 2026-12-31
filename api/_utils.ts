/**
 * Shared Vercel Serverless Function Helper (Zero external runtime deps)
 */

import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadServerConfig, type ServerConfig } from '../src/config/serverEnv.js';
import { ApiError, buildErrorEnvelope } from '../server/lib/errors.js';
import { defaultRateLimiter } from '../server/lib/rateLimit.js';

export interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export interface VercelLikeResponse extends ServerResponse {
  status?: (code: number) => VercelLikeResponse;
  json?: (payload: unknown) => void;
}

export function getCorrelationId(req: VercelLikeRequest): string {
  const header = req.headers['x-correlation-id'];
  if (typeof header === 'string' && /^[a-zA-Z0-9._-]{4,80}$/.test(header)) {
    return header;
  }
  return `cor-${crypto.randomBytes(6).toString('hex')}`;
}

export function getClientIp(req: VercelLikeRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function applySecurityHeaders(res: VercelLikeResponse, req: VercelLikeRequest, config: ServerConfig): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
  const origin = req.headers.origin;
  if (typeof origin === 'string' && config.security.allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-Correlation-Id');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Vary', 'Origin');
  }
}

export function sendJson(res: VercelLikeResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export async function readRawAndJsonBody(req: VercelLikeRequest): Promise<{ raw: string; json: unknown }> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return { raw: req.body, json: JSON.parse(req.body) };
      } catch {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Malformed JSON body.');
      }
    }
    const raw = JSON.stringify(req.body);
    return { raw, json: req.body };
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 1_048_576) {
      throw new ApiError(413, 'VALIDATION_ERROR', 'Request body exceeds 1MB limit.');
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return { raw: '{}', json: {} };
  const raw = Buffer.concat(chunks).toString('utf8');
  try {
    return { raw, json: JSON.parse(raw) };
  } catch {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Malformed JSON body.');
  }
}

export async function readJsonBody(req: VercelLikeRequest): Promise<unknown> {
  const { json } = await readRawAndJsonBody(req);
  return json;
}

export function withApiHandler(
  allowedMethods: readonly string[],
  handler: (ctx: {
    req: VercelLikeRequest;
    res: VercelLikeResponse;
    config: ServerConfig;
    correlationId: string;
    ip: string;
  }) => Promise<void>
) {
  return async (req: VercelLikeRequest, res: VercelLikeResponse): Promise<void> => {
    const config = loadServerConfig();
    const correlationId = getCorrelationId(req);
    const ip = getClientIp(req);
    applySecurityHeaders(res, req, config);
    res.setHeader('X-Correlation-Id', correlationId);

    try {
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }
      if (!req.method || !allowedMethods.includes(req.method)) {
        res.setHeader('Allow', allowedMethods.join(', '));
        throw new ApiError(405, 'VALIDATION_ERROR', `Method ${req.method || 'UNKNOWN'} not allowed.`);
      }

      const rate = defaultRateLimiter.hit(`${req.url || 'api'}:${ip}`, config.security.rateLimitPerMinute, 60_000);
      res.setHeader('X-RateLimit-Remaining', String(rate.remaining));
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        throw new ApiError(429, 'RATE_LIMITED', 'Too many requests; please retry shortly.');
      }

      await handler({ req, res, config, correlationId, ip });
    } catch (err) {
      const envelope = buildErrorEnvelope(err, correlationId);
      sendJson(res, envelope.status, envelope.body);
    }
  };
}
