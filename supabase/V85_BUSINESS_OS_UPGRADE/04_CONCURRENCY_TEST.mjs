/**
 * NTRIP V8.5 — Multi-Connection PostgreSQL Concurrency Test Harness (STAGING ONLY)
 *
 * Usage (run by IT against a disposable staging PostgreSQL DB, NEVER Production!):
 *   DATABASE_URL="postgres://..." node supabase/V85_BUSINESS_OS_UPGRADE/04_CONCURRENCY_TEST.mjs
 *
 * Verifies with TRUE independent parallel database connections (`Promise.all`):
 *   1. N=8 parallel overlapping booking requests against capacity=2 resource -> EXACTLY 2 succeed, 6 rejected with BOOKING_RESOURCE_CONFLICT.
 *   2. N=6 parallel identical retries sharing the SAME (orgId, idempotencyKey, fingerprint) -> EXACTLY 1 creates, 5 return duplicate=true, ZERO 23505 errors.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import pg from 'pg';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('Set DATABASE_URL pointing to a disposable staging PostgreSQL database.');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 12 });
const suffix = crypto.randomBytes(4).toString('hex');
const orgId = crypto.randomUUID();
const branchId = crypto.randomUUID();
const resourceId = crypto.randomUUID();
const actorId = crypto.randomUUID();

try {
  await pool.query('INSERT INTO public.ntrip_organizations (id) VALUES ($1)', [orgId]);
  await pool.query('INSERT INTO public.ntrip_branches (id, organization_id) VALUES ($1, $2)', [branchId, orgId]);
  await pool.query(
    `INSERT INTO public.ntrip_bos_resources
       (id, organization_id, branch_id, resource_code, resource_kind, display_name, capacity, base_price_vnd, operational_status, data_provenance)
     VALUES ($1,$2,$3,$4,'TABLE','Concurrency Table',2,50000,'AVAILABLE','LIVE_PILOT')`,
    [resourceId, orgId, branchId, `CC-${suffix}`]
  );

  // Race 1: 8 independent connections competing for capacity=2 overlapping slot
  const raceSlot = await Promise.allSettled(
    Array.from({ length: 8 }, async (_, idx) => {
      const client = await pool.connect();
      try {
        const res = await client.query(
          `SELECT public.ntrip_bos_create_booking_atomic($1,$2,$3,$4,NULL,$5,$6,$7,$8,'LIVE_PILOT',NULL,$3,'customer',$9::jsonb) AS r`,
          [
            orgId,
            branchId,
            actorId,
            `Guest ${idx}`,
            `CC-REF-${suffix}-${idx}`,
            `cc-idem-${suffix}-${idx}`,
            'a'.repeat(64),
            `cc-qr-${suffix}-${idx}`,
            JSON.stringify([
              {
                resourceId,
                serviceKind: 'TABLE',
                startAt: '2027-02-01T11:00:00Z',
                endAt: '2027-02-01T12:30:00Z',
                quantity: 1,
              },
            ]),
          ]
        );
        return res.rows[0].r;
      } finally {
        client.release();
      }
    })
  );

  const succeeded = raceSlot.filter((r) => r.status === 'fulfilled');
  const conflicts = raceSlot.filter(
    (r) => r.status === 'rejected' && String(r.reason?.message || '').includes('BOOKING_RESOURCE_CONFLICT')
  );
  assert.equal(succeeded.length, 2, `Expected exactly 2 bookings for capacity=2, got ${succeeded.length}`);
  assert.equal(conflicts.length, 6, `Expected exactly 6 conflicts, got ${conflicts.length}`);
  console.log('CONCURRENCY-PASS 1: 8 parallel overlapping bookings on capacity=2 -> 2 OK, 6 BOOKING_RESOURCE_CONFLICT');

  // Race 2: 6 independent connections retrying the SAME idempotency key simultaneously
  const sharedKey = `cc-retry-${suffix}`;
  const sharedFp = 'b'.repeat(64);
  const retrySlot = await Promise.all(
    Array.from({ length: 6 }, async (_, idx) => {
      const client = await pool.connect();
      try {
        const res = await client.query(
          `SELECT public.ntrip_bos_create_booking_atomic($1,$2,$3,'Retry Guest',NULL,$4,$5,$6,$7,'LIVE_PILOT',NULL,$3,'customer',$8::jsonb) AS r`,
          [
            orgId,
            branchId,
            actorId,
            `CC-RETRY-${suffix}-${idx}`,
            sharedKey,
            sharedFp,
            `cc-retry-qr-${suffix}-${idx}`,
            JSON.stringify([
              {
                resourceId,
                serviceKind: 'TABLE',
                startAt: '2027-02-01T15:00:00Z',
                endAt: '2027-02-01T16:30:00Z',
                quantity: 1,
              },
            ]),
          ]
        );
        return res.rows[0].r;
      } finally {
        client.release();
      }
    })
  );

  const firstCount = retrySlot.filter((r) => r.duplicate === false).length;
  const dupCount = retrySlot.filter((r) => r.duplicate === true).length;
  const bookingIds = new Set(retrySlot.map((r) => r.bookingId));
  assert.equal(firstCount, 1);
  assert.equal(dupCount, 5);
  assert.equal(bookingIds.size, 1);
  console.log('CONCURRENCY-PASS 2: 6 parallel identical retries -> 1 created, 5 duplicate=true, 1 bookingId');
} finally {
  // Clean up test rows in staging DB
  await pool.query('DELETE FROM public.ntrip_bos_audit_events WHERE organization_id = $1', [orgId]).catch(() => {});
  await pool.query('DELETE FROM public.ntrip_bos_bookings WHERE organization_id = $1', [orgId]).catch(() => {});
  await pool.query('DELETE FROM public.ntrip_bos_resources WHERE organization_id = $1', [orgId]).catch(() => {});
  await pool.query('DELETE FROM public.ntrip_branches WHERE id = $1', [branchId]).catch(() => {});
  await pool.query('DELETE FROM public.ntrip_organizations WHERE id = $1', [orgId]).catch(() => {});
  await pool.end();
}
