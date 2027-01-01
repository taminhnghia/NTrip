-- =============================================================================
-- NTRIP V8.5 UNIFIED — Final Booking Closure Migration 0012
-- Target: Canonical NTrip Supabase project (owocufgyidzxssqkwyad)
--
-- SAFETY & SECURITY GUARANTEES:
--   1. Strictly additive & idempotent (IF NOT EXISTS, zero DROP TABLE/TRUNCATE/DELETE).
--   2. Server-authoritative pricing: unit prices ALWAYS read from
--      public.ntrip_bos_resources.base_price_vnd — never trusted from client payload.
--   3. Mandatory valid time window: ALL schedulable resources (ROOM, TABLE,
--      SPA_ROOM, STAFF, VEHICLE, TOUR, WORKSHOP) MUST supply non-null start_at
--      and end_at with end_at > start_at — enforced in BOTH RPC and CHECK constraint
--      so overlap checks can never be bypassed by omitting timestamps.
--      Only MENU_ITEM may omit start_at/end_at (still bounded by capacity).
--   4. Concurrency-safe scoped idempotency: transaction-scoped advisory lock
--      pg_advisory_xact_lock(org_id:idempotency_key) serializes simultaneous
--      retries cleanly; UNIQUE (organization_id, idempotency_key) + actor +
--      SHA-256 payload_fingerprint guarantees zero duplicate bookings and zero
--      cross-actor replay leakage.
--   5. Deterministic deadlock-free row locking: distinct resource UUIDs locked in
--      ORDER BY rid ASC with FOR UPDATE + intra-booking AND cross-booking
--      half-open interval [start_at, end_at) capacity guard.
--   6. Zero-PII availability RPC (ntrip_bos_get_availability) returns ONLY active
--      resources and occupied [start_at, end_at, quantity_booked] intervals.
--   7. Explicit RBAC inside RPCs + strict RLS + service_role-only EXECUTE.
--   8. Do NOT run on Production without Owner approval. Check 01_PREFLIGHT_CHECK.sql first.
-- =============================================================================

BEGIN;

-- 1. Pre-flight dependency checks
DO $$
BEGIN
  IF to_regclass('public.ntrip_organizations') IS NULL THEN
    RAISE EXCEPTION 'PRECHECK_FAILED: public.ntrip_organizations missing.';
  END IF;
  IF to_regclass('public.ntrip_branches') IS NULL THEN
    RAISE EXCEPTION 'PRECHECK_FAILED: public.ntrip_branches missing.';
  END IF;
END;
$$;

-- 2. Business OS Resources (rooms, tables, therapists/staff, vehicles, tours, workshops, menu)
CREATE TABLE IF NOT EXISTS public.ntrip_bos_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.ntrip_branches(id) ON DELETE RESTRICT,
  resource_code TEXT NOT NULL,
  resource_kind TEXT NOT NULL CHECK (
    resource_kind IN ('ROOM', 'TABLE', 'SPA_ROOM', 'STAFF', 'VEHICLE', 'TOUR', 'WORKSHOP', 'MENU_ITEM')
  ),
  display_name TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  base_price_vnd BIGINT NOT NULL DEFAULT 0 CHECK (base_price_vnd >= 0),
  operational_status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (
    operational_status IN ('AVAILABLE', 'CLEAN', 'OCCUPIED', 'DIRTY', 'MAINTENANCE', 'RENTED', 'INACTIVE')
  ),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT' CHECK (
    data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, resource_code)
);

-- 3. Multi-Service Bookings (tenant-scoped idempotency + payload fingerprint)
CREATE TABLE IF NOT EXISTS public.ntrip_bos_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT NOT NULL UNIQUE,
  organization_id UUID NOT NULL REFERENCES public.ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.ntrip_branches(id) ON DELETE RESTRICT,
  customer_user_id UUID NOT NULL,
  customer_name TEXT NOT NULL,
  customer_contact TEXT,
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (
    status IN ('REQUESTED', 'CONFIRMED', 'CHECKED_IN', 'IN_SERVICE', 'COMPLETED', 'RECONCILED', 'CANCELLED')
  ),
  total_vnd BIGINT NOT NULL DEFAULT 0 CHECK (total_vnd >= 0),
  settlement_currency TEXT NOT NULL DEFAULT 'VND' CHECK (settlement_currency = 'VND'),
  idempotency_key TEXT NOT NULL,
  idempotency_actor_id UUID NOT NULL,
  payload_fingerprint TEXT NOT NULL,
  qr_token TEXT NOT NULL UNIQUE,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT' CHECK (
    data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')
  ),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, idempotency_key)
);

-- 4. Multi-Service Booking Line Items (strict time-window CHECK + server-side pricing)
CREATE TABLE IF NOT EXISTS public.ntrip_bos_booking_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.ntrip_bos_bookings(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.ntrip_branches(id) ON DELETE RESTRICT,
  resource_id UUID NOT NULL REFERENCES public.ntrip_bos_resources(id) ON DELETE RESTRICT,
  service_kind TEXT NOT NULL CHECK (
    service_kind IN ('ROOM', 'TABLE', 'SPA_ROOM', 'STAFF', 'VEHICLE', 'TOUR', 'WORKSHOP', 'MENU_ITEM')
  ),
  item_title TEXT NOT NULL,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unit_price_vnd BIGINT NOT NULL DEFAULT 0 CHECK (unit_price_vnd >= 0),
  line_total_vnd BIGINT NOT NULL DEFAULT 0 CHECK (line_total_vnd >= 0),
  CHECK ((start_at IS NULL) = (end_at IS NULL)),
  CHECK (start_at IS NULL OR end_at > start_at),
  CHECK (service_kind = 'MENU_ITEM' OR (start_at IS NOT NULL AND end_at IS NOT NULL)),
  CHECK (line_total_vnd = unit_price_vnd * quantity),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Kitchen / Bar / QR KDS Tickets (tenant-scoped idempotency + fingerprint)
CREATE TABLE IF NOT EXISTS public.ntrip_bos_kitchen_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.ntrip_branches(id) ON DELETE RESTRICT,
  booking_id UUID REFERENCES public.ntrip_bos_bookings(id) ON DELETE SET NULL,
  table_code TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'QR_ORDER' CHECK (channel IN ('DINE_IN', 'QR_ORDER', 'TAKEAWAY')),
  items_summary TEXT NOT NULL,
  total_vnd BIGINT NOT NULL DEFAULT 0 CHECK (total_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'PREPARING', 'READY', 'SERVED', 'VOIDED')),
  idempotency_key TEXT NOT NULL,
  payload_fingerprint TEXT NOT NULL,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT' CHECK (
    data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, idempotency_key)
);

-- 6. Append-Only Operational Ledger & Audit Events
CREATE TABLE IF NOT EXISTS public.ntrip_bos_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.ntrip_branches(id) ON DELETE RESTRICT,
  booking_id UUID REFERENCES public.ntrip_bos_bookings(id) ON DELETE SET NULL,
  source TEXT NOT NULL CHECK (source IN ('PMS_FOLIO', 'POS_ORDER', 'FLEET_RENTAL', 'MULTI_BOOKING', 'RECONCILIATION')),
  description TEXT NOT NULL,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd >= 0),
  idempotency_key TEXT NOT NULL,
  payload_fingerprint TEXT NOT NULL,
  actor_user_id UUID NOT NULL,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT' CHECK (
    data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.ntrip_bos_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.ntrip_organizations(id) ON DELETE SET NULL,
  actor_user_id UUID,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_resources_org_branch
  ON public.ntrip_bos_resources(organization_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_bookings_org_status
  ON public.ntrip_bos_bookings(organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_bookings_customer
  ON public.ntrip_bos_bookings(customer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_booking_items_overlap
  ON public.ntrip_bos_booking_items(resource_id, start_at, end_at)
  WHERE start_at IS NOT NULL AND end_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_tickets_org_status
  ON public.ntrip_bos_kitchen_tickets(organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_ledger_org_created
  ON public.ntrip_bos_ledger_entries(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_audit_org_created
  ON public.ntrip_bos_audit_events(organization_id, created_at DESC);

-- Strict RLS (fail-closed; service_role only)
ALTER TABLE public.ntrip_bos_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_bos_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_bos_booking_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_bos_kitchen_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_bos_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_bos_audit_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ntrip_bos_resources FROM anon, authenticated;
REVOKE ALL ON public.ntrip_bos_bookings FROM anon, authenticated;
REVOKE ALL ON public.ntrip_bos_booking_items FROM anon, authenticated;
REVOKE ALL ON public.ntrip_bos_kitchen_tickets FROM anon, authenticated;
REVOKE ALL ON public.ntrip_bos_ledger_entries FROM anon, authenticated;
REVOKE ALL ON public.ntrip_bos_audit_events FROM anon, authenticated;

GRANT ALL ON public.ntrip_bos_resources TO service_role;
GRANT ALL ON public.ntrip_bos_bookings TO service_role;
GRANT ALL ON public.ntrip_bos_booking_items TO service_role;
GRANT ALL ON public.ntrip_bos_kitchen_tickets TO service_role;
GRANT ALL ON public.ntrip_bos_ledger_entries TO service_role;
GRANT ALL ON public.ntrip_bos_audit_events TO service_role;

-- 7. Atomic RPC: Create multi-service booking (server-side pricing, mandatory time windows,
--    advisory-locked idempotency + fingerprint, deterministic FOR UPDATE locks, intra & cross-booking capacity guard)
CREATE OR REPLACE FUNCTION public.ntrip_bos_create_booking_atomic(
  p_organization_id UUID,
  p_branch_id UUID,
  p_customer_user_id UUID,
  p_customer_name TEXT,
  p_customer_contact TEXT,
  p_booking_ref TEXT,
  p_idempotency_key TEXT,
  p_payload_fingerprint TEXT,
  p_qr_token TEXT,
  p_data_provenance TEXT,
  p_notes TEXT,
  p_actor_user_id UUID,
  p_actor_role TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing RECORD;
  v_booking_id UUID;
  v_total_vnd BIGINT := 0;
  v_item JSONB;
  v_res_id UUID;
  v_res RECORD;
  v_start_at TIMESTAMPTZ;
  v_end_at TIMESTAMPTZ;
  v_qty INTEGER;
  v_existing_used INTEGER;
  v_intra_used INTEGER;
  v_req_kind TEXT;
  v_idx INTEGER := 0;
BEGIN
  IF p_data_provenance NOT IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL') THEN
    RAISE EXCEPTION 'INVALID_PROVENANCE';
  END IF;

  IF p_customer_user_id IS NULL OR p_actor_user_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_ACTOR';
  END IF;

  IF length(trim(COALESCE(p_idempotency_key, ''))) < 8 OR length(trim(COALESCE(p_payload_fingerprint, ''))) < 16 THEN
    RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY';
  END IF;

  -- Verify branch belongs to organization
  IF NOT EXISTS (
    SELECT 1 FROM public.ntrip_branches
    WHERE id = p_branch_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'BRANCH_ORG_MISMATCH';
  END IF;

  -- Serialize simultaneous retries for the exact same (org, idempotency_key)
  -- so concurrent lost-response retries return duplicate=TRUE instead of 23505.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_organization_id::TEXT || ':' || p_idempotency_key, 0)
  );

  -- Scoped idempotency check (tenant + actor + payload fingerprint)
  SELECT id, booking_ref, status, total_vnd, qr_token, idempotency_actor_id, customer_user_id, payload_fingerprint
  INTO v_existing
  FROM public.ntrip_bos_bookings
  WHERE organization_id = p_organization_id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.idempotency_actor_id <> p_actor_user_id
       AND v_existing.customer_user_id <> p_actor_user_id
       AND p_actor_role NOT IN ('admin', 'super_admin') THEN
      RAISE EXCEPTION 'IDEMPOTENCY_ACCESS_DENIED';
    END IF;
    IF v_existing.payload_fingerprint <> p_payload_fingerprint THEN
      RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_MISMATCH';
    END IF;
    RETURN jsonb_build_object(
      'duplicate', TRUE,
      'bookingId', v_existing.id,
      'bookingRef', v_existing.booking_ref,
      'status', v_existing.status,
      'totalVnd', v_existing.total_vnd,
      'qrToken', v_existing.qr_token
    );
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'INVALID_BOOKING_ITEMS';
  END IF;

  -- 1) Lock ALL distinct requested resource rows in deterministic UUID ASC order (deadlock-free)
  FOR v_res_id IN
    SELECT DISTINCT (el->>'resourceId')::UUID AS rid
    FROM jsonb_array_elements(p_items) AS el
    WHERE NULLIF(el->>'resourceId', '') IS NOT NULL
    ORDER BY rid ASC
  LOOP
    SELECT * INTO v_res
    FROM public.ntrip_bos_resources
    WHERE id = v_res_id
    FOR UPDATE;

    IF NOT FOUND OR v_res.organization_id <> p_organization_id OR v_res.branch_id <> p_branch_id THEN
      RAISE EXCEPTION 'BOOKING_RESOURCE_NOT_FOUND';
    END IF;

    IF v_res.operational_status IN ('MAINTENANCE', 'INACTIVE') THEN
      RAISE EXCEPTION 'BOOKING_RESOURCE_UNAVAILABLE';
    END IF;
  END LOOP;

  -- 2) Stage validated items with mandatory time-window checks & SERVER-AUTHORITATIVE pricing
  CREATE TEMP TABLE IF NOT EXISTS _bos_staged_items (
    idx INTEGER,
    resource_id UUID,
    service_kind TEXT,
    item_title TEXT,
    start_at TIMESTAMPTZ,
    end_at TIMESTAMPTZ,
    quantity INTEGER,
    unit_price_vnd BIGINT,
    line_total_vnd BIGINT,
    capacity INTEGER
  ) ON COMMIT DROP;
  DELETE FROM _bos_staged_items;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_idx := v_idx + 1;
    v_res_id := NULLIF(v_item->>'resourceId', '')::UUID;
    IF v_res_id IS NULL THEN
      RAISE EXCEPTION 'BOOKING_RESOURCE_REQUIRED';
    END IF;

    v_req_kind := trim(COALESCE(v_item->>'serviceKind', ''));
    v_start_at := NULLIF(v_item->>'startAt', '')::TIMESTAMPTZ;
    v_end_at := NULLIF(v_item->>'endAt', '')::TIMESTAMPTZ;
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));

    SELECT * INTO v_res
    FROM public.ntrip_bos_resources
    WHERE id = v_res_id;

    IF v_res.resource_kind <> v_req_kind THEN
      RAISE EXCEPTION 'BOOKING_SERVICE_KIND_MISMATCH';
    END IF;

    -- Half-null interval is never permitted
    IF (v_start_at IS NULL) <> (v_end_at IS NULL) THEN
      RAISE EXCEPTION 'INVALID_TIME_RANGE';
    END IF;

    -- Mandatory valid time window for EVERY schedulable resource (anti-bypass!)
    IF v_res.resource_kind <> 'MENU_ITEM' AND (v_start_at IS NULL OR v_end_at IS NULL) THEN
      RAISE EXCEPTION 'BOOKING_TIME_WINDOW_REQUIRED';
    END IF;

    IF v_start_at IS NOT NULL AND v_end_at IS NOT NULL THEN
      IF v_end_at <= v_start_at THEN
        RAISE EXCEPTION 'INVALID_TIME_RANGE';
      END IF;

      -- Existing active bookings overlap
      SELECT COALESCE(SUM(bi.quantity), 0)
      INTO v_existing_used
      FROM public.ntrip_bos_booking_items bi
      JOIN public.ntrip_bos_bookings b ON b.id = bi.booking_id
      WHERE bi.resource_id = v_res_id
        AND b.status IN ('REQUESTED', 'CONFIRMED', 'CHECKED_IN', 'IN_SERVICE')
        AND bi.start_at IS NOT NULL
        AND bi.end_at IS NOT NULL
        AND bi.start_at < v_end_at
        AND bi.end_at > v_start_at;

      -- Earlier line items inside THIS SAME booking overlap
      SELECT COALESCE(SUM(si.quantity), 0)
      INTO v_intra_used
      FROM _bos_staged_items si
      WHERE si.resource_id = v_res_id
        AND si.start_at IS NOT NULL
        AND si.end_at IS NOT NULL
        AND si.start_at < v_end_at
        AND si.end_at > v_start_at;

      IF (v_existing_used + v_intra_used + v_qty) > v_res.capacity THEN
        RAISE EXCEPTION 'BOOKING_RESOURCE_CONFLICT';
      END IF;
    ELSE
      -- Non-slotted MENU_ITEM: prevent single-booking oversell above capacity
      SELECT COALESCE(SUM(si.quantity), 0)
      INTO v_intra_used
      FROM _bos_staged_items si
      WHERE si.resource_id = v_res_id;

      IF (v_intra_used + v_qty) > v_res.capacity THEN
        RAISE EXCEPTION 'BOOKING_RESOURCE_CONFLICT';
      END IF;
    END IF;

    INSERT INTO _bos_staged_items (
      idx, resource_id, service_kind, item_title,
      start_at, end_at, quantity, unit_price_vnd, line_total_vnd, capacity
    )
    VALUES (
      v_idx,
      v_res.id,
      v_res.resource_kind,
      v_res.display_name,
      v_start_at,
      v_end_at,
      v_qty,
      v_res.base_price_vnd,
      v_res.base_price_vnd * v_qty,
      v_res.capacity
    );

    v_total_vnd := v_total_vnd + (v_res.base_price_vnd * v_qty);
  END LOOP;

  -- 3) Insert parent booking & staged line items atomically
  INSERT INTO public.ntrip_bos_bookings (
    booking_ref, organization_id, branch_id, customer_user_id,
    customer_name, customer_contact, status, total_vnd,
    settlement_currency, idempotency_key, idempotency_actor_id,
    payload_fingerprint, qr_token, data_provenance, notes
  )
  VALUES (
    p_booking_ref, p_organization_id, p_branch_id, p_customer_user_id,
    trim(p_customer_name), NULLIF(trim(COALESCE(p_customer_contact, '')), ''),
    'REQUESTED', v_total_vnd, 'VND', p_idempotency_key, p_actor_user_id,
    p_payload_fingerprint, p_qr_token, p_data_provenance,
    NULLIF(trim(COALESCE(p_notes, '')), '')
  )
  RETURNING id INTO v_booking_id;

  INSERT INTO public.ntrip_bos_booking_items (
    booking_id, organization_id, branch_id, resource_id, service_kind,
    item_title, start_at, end_at, quantity, unit_price_vnd, line_total_vnd
  )
  SELECT
    v_booking_id, p_organization_id, p_branch_id, resource_id, service_kind,
    item_title, start_at, end_at, quantity, unit_price_vnd, line_total_vnd
  FROM _bos_staged_items
  ORDER BY idx ASC;

  INSERT INTO public.ntrip_bos_audit_events (
    organization_id, actor_user_id, actor_role, action, target_type, target_id, metadata
  )
  VALUES (
    p_organization_id, p_actor_user_id, p_actor_role, 'BOS_BOOKING_CREATED',
    'ntrip_bos_bookings', v_booking_id::TEXT,
    jsonb_build_object(
      'bookingRef', p_booking_ref,
      'totalVnd', v_total_vnd,
      'itemCount', v_idx,
      'provenance', p_data_provenance
    )
  );

  RETURN jsonb_build_object(
    'duplicate', FALSE,
    'bookingId', v_booking_id,
    'bookingRef', p_booking_ref,
    'status', 'REQUESTED',
    'totalVnd', v_total_vnd,
    'qrToken', p_qr_token
  );
END;
$$;

-- 8. Atomic RPC: Transition booking lifecycle with strict RBAC + reconciliation ledger entry
CREATE OR REPLACE FUNCTION public.ntrip_bos_transition_booking_atomic(
  p_booking_id UUID,
  p_organization_id UUID,
  p_next_status TEXT,
  p_actor_user_id UUID,
  p_actor_role TEXT,
  p_note TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking RECORD;
  v_allowed BOOLEAN := FALSE;
BEGIN
  SELECT * INTO v_booking
  FROM public.ntrip_bos_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND';
  END IF;

  -- Tenant isolation check
  IF v_booking.organization_id <> p_organization_id AND p_actor_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'BOOKING_OWNERSHIP_DENIED';
  END IF;

  -- Explicit role check per target status
  IF p_actor_role IN ('customer', 'creator') THEN
    IF v_booking.customer_user_id <> p_actor_user_id OR p_next_status <> 'CANCELLED' OR v_booking.status NOT IN ('REQUESTED', 'CONFIRMED') THEN
      RAISE EXCEPTION 'INSUFFICIENT_ROLE';
    END IF;
  ELSIF p_actor_role = 'finance' THEN
    IF p_next_status <> 'RECONCILED' THEN
      RAISE EXCEPTION 'INSUFFICIENT_ROLE';
    END IF;
  ELSIF p_actor_role = 'partner_staff' THEN
    IF p_next_status = 'RECONCILED' THEN
      RAISE EXCEPTION 'INSUFFICIENT_ROLE';
    END IF;
  ELSIF p_actor_role NOT IN ('partner_owner', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'INSUFFICIENT_ROLE';
  END IF;

  v_allowed := (
    (v_booking.status = 'REQUESTED' AND p_next_status IN ('CONFIRMED', 'CANCELLED')) OR
    (v_booking.status = 'CONFIRMED' AND p_next_status IN ('CHECKED_IN', 'IN_SERVICE', 'CANCELLED')) OR
    (v_booking.status = 'CHECKED_IN' AND p_next_status IN ('IN_SERVICE', 'COMPLETED', 'CANCELLED')) OR
    (v_booking.status = 'IN_SERVICE' AND p_next_status IN ('COMPLETED', 'CANCELLED')) OR
    (v_booking.status = 'COMPLETED' AND p_next_status IN ('RECONCILED'))
  );

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'BOOKING_INVALID_TRANSITION';
  END IF;

  UPDATE public.ntrip_bos_bookings
  SET status = p_next_status, updated_at = NOW()
  WHERE id = p_booking_id;

  IF p_next_status = 'RECONCILED' AND v_booking.total_vnd > 0 THEN
    INSERT INTO public.ntrip_bos_ledger_entries (
      organization_id, branch_id, booking_id, source, description,
      amount_vnd, idempotency_key, payload_fingerprint, actor_user_id, data_provenance
    )
    VALUES (
      v_booking.organization_id, v_booking.branch_id, v_booking.id,
      'RECONCILIATION',
      'Reconciled booking ' || v_booking.booking_ref,
      v_booking.total_vnd,
      'reconcile-' || v_booking.id::TEXT,
      md5('reconcile:' || v_booking.id::TEXT || ':' || v_booking.total_vnd::TEXT),
      p_actor_user_id,
      v_booking.data_provenance
    )
    ON CONFLICT (organization_id, idempotency_key) DO NOTHING;
  END IF;

  INSERT INTO public.ntrip_bos_audit_events (
    organization_id, actor_user_id, actor_role, action, target_type, target_id, metadata
  )
  VALUES (
    v_booking.organization_id, p_actor_user_id, p_actor_role, 'BOS_BOOKING_TRANSITIONED',
    'ntrip_bos_bookings', v_booking.id::TEXT,
    jsonb_build_object('from', v_booking.status, 'to', p_next_status, 'note', COALESCE(p_note, ''))
  );

  RETURN jsonb_build_object(
    'bookingId', v_booking.id,
    'previousStatus', v_booking.status,
    'status', p_next_status,
    'totalVnd', v_booking.total_vnd
  );
END;
$$;

-- 9. Read-only Zero-PII Availability RPC for Storefront Customer Booking
CREATE OR REPLACE FUNCTION public.ntrip_bos_get_availability(
  p_organization_id UUID,
  p_branch_id UUID,
  p_from_at TIMESTAMPTZ,
  p_to_at TIMESTAMPTZ
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_resources JSONB;
  v_occupied JSONB;
BEGIN
  IF p_to_at <= p_from_at THEN
    RAISE EXCEPTION 'INVALID_TIME_RANGE';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.ntrip_branches
    WHERE id = p_branch_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'BRANCH_ORG_MISMATCH';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', r.id,
      'organization_id', r.organization_id,
      'branch_id', r.branch_id,
      'resource_code', r.resource_code,
      'resource_kind', r.resource_kind,
      'display_name', r.display_name,
      'capacity', r.capacity,
      'base_price_vnd', r.base_price_vnd,
      'operational_status', r.operational_status,
      'data_provenance', r.data_provenance
    ) ORDER BY r.resource_kind ASC, r.resource_code ASC
  ), '[]'::jsonb)
  INTO v_resources
  FROM public.ntrip_bos_resources r
  WHERE r.organization_id = p_organization_id
    AND r.branch_id = p_branch_id
    AND r.operational_status NOT IN ('MAINTENANCE', 'INACTIVE');

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'resource_id', bi.resource_id,
      'start_at', bi.start_at,
      'end_at', bi.end_at,
      'quantity', bi.quantity
    ) ORDER BY bi.start_at ASC
  ), '[]'::jsonb)
  INTO v_occupied
  FROM public.ntrip_bos_booking_items bi
  JOIN public.ntrip_bos_bookings b ON b.id = bi.booking_id
  WHERE bi.organization_id = p_organization_id
    AND bi.branch_id = p_branch_id
    AND b.status IN ('REQUESTED', 'CONFIRMED', 'CHECKED_IN', 'IN_SERVICE')
    AND bi.start_at IS NOT NULL
    AND bi.end_at IS NOT NULL
    AND bi.start_at < p_to_at
    AND bi.end_at > p_from_at;

  RETURN jsonb_build_object(
    'resources', v_resources,
    'occupiedSlots', v_occupied
  );
END;
$$;

-- Restrict ALL RPC executions strictly to service_role
REVOKE ALL ON FUNCTION public.ntrip_bos_create_booking_atomic(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ntrip_bos_create_booking_atomic(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.ntrip_bos_transition_booking_atomic(UUID, UUID, TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ntrip_bos_transition_booking_atomic(UUID, UUID, TEXT, UUID, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.ntrip_bos_get_availability(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ntrip_bos_get_availability(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ) TO service_role;

COMMIT;
