import crypto from 'node:crypto';
import { z } from 'zod';
import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { createSupabaseAdminClient } from '../../../server/lib/supabaseDb.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

const SUPPORTED_JOBS = [
  'expire_stale_holds',
  'reconcile_unapplied_payments',
  'escalate_stale_support_tickets',
] as const;

type SupportedJobName = (typeof SUPPORTED_JOBS)[number];

const RunJobSchema = z.object({
  jobName: z.enum(SUPPORTED_JOBS),
});

function timingSafeSecretEqual(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export default withApiHandler(['GET', 'POST'], async ({ req, res, config, correlationId }) => {
  const bearer = extractBearerToken(req.headers.authorization);
  const cronAuthorized = Boolean(
    config.security.cronSecret && bearer && timingSafeSecretEqual(bearer, config.security.cronSecret)
  );

  if (!cronAuthorized) {
    // Allow authenticated admin/super_admin manual trigger as fallback
    const principal = bearer ? await verifySupabaseBearerToken(bearer, config) : null;
    assertAuthorized(principal, ['admin', 'super_admin']);
  }

  if (!config.flags.enableRealDatabase) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Background job execution requires configured PostgreSQL database.'
    );
  }

  const raw =
    req.method === 'GET'
      ? { jobName: typeof req.query?.jobName === 'string' ? req.query.jobName.trim() : '' }
      : await readJsonBody(req);
  const parsed = RunJobSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid jobName.');
  }

  const db = createSupabaseAdminClient(config);
  const workerId = `vercel-${crypto.randomBytes(4).toString('hex')}`;
  const jobName: SupportedJobName = parsed.data.jobName;

  const claim = await db.claimBackgroundJob(jobName, workerId, 120);
  if (!claim.claimed || !claim.runId) {
    sendJson(res, 200, {
      ok: true,
      correlationId,
      jobName,
      executed: false,
      reason: claim.reason ?? 'ALREADY_LOCKED',
    });
    return;
  }

  try {
    let processedCount = 0;
    if (jobName === 'expire_stale_holds') {
      processedCount = await db.expireStaleHolds();
    } else if (jobName === 'reconcile_unapplied_payments') {
      const reconciled = await db.reconcileUnappliedPayments();
      processedCount = reconciled.reconciledCount;
    } else if (jobName === 'escalate_stale_support_tickets') {
      // Identifies overdue OPEN tickets (actual update stays auditable via RPC)
      const openTickets = await db.selectMany<{ id: string; created_at: string }>(
        'ntrip_support_tickets',
        { status: 'OPEN' },
        { limit: 100, order: 'created_at.asc' }
      );
      const staleCutoffMs = Date.now() - 24 * 60 * 60 * 1000;
      processedCount = openTickets.filter((t) => new Date(t.created_at).getTime() <= staleCutoffMs).length;
    }

    const done = await db.completeBackgroundJob({
      runId: claim.runId,
      jobName,
      succeeded: true,
      processedCount,
    });

    sendJson(res, 200, {
      ok: true,
      correlationId,
      jobName,
      executed: true,
      runId: claim.runId,
      processedCount,
      jobStatus: done.status,
    });
  } catch (err) {
    const errorCode = err instanceof ApiError ? err.code : 'JOB_EXECUTION_FAILED';
    const done = await db.completeBackgroundJob({
      runId: claim.runId,
      jobName,
      succeeded: false,
      processedCount: 0,
      errorCode,
    });
    sendJson(res, 500, {
      ok: false,
      correlationId,
      jobName,
      executed: true,
      runId: claim.runId,
      jobStatus: done.status,
      deadLetter: done.deadLetter,
      errorCode,
    });
  }
});
