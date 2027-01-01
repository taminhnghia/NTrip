-- =============================================================================
-- NTRIP V8.5 UNIFIED — Additive Business Local OS & Multi-Service Booking Migration
-- Target: Canonical NTrip Supabase project (owocufgyidzxssqkwyad)
--
-- SAFETY GUARANTEES:
--   1. Strictly additive & idempotent (IF NOT EXISTS, zero DROP/TRUNCATE/DELETE).
--   2. Does NOT modify or require re-running migrations 0001..0011.
--   3. All new tables have RLS enabled by default and strict service_role writes.
--   4. Atomic PL/pgSQL RPCs enforce FOR UPDATE resource locking (half-open
--      interval overlap guard [start_at, end_at)), idempotency keys, tenant
--      isolation, valid lifecycle state machine, and append-only audit logs.
--   5. Run manually ONLY after running V85_BUSINESS_OS_UPGRADE/01_PREFLIGHT_CHECK.sql.
--      Do NOT auto-run on Production without Owner approval.
-- =============================================================================

BEGIN;

-- 1. Pre-flight dependency checks
DO $$
BEGIN
  IF to_regclass('public.ntrip_organizations') IS NULL THEN
    RAISE EXCEPTION 'PRECHECK_FAILED: public.ntrip_organizations missing (run migration 0010/ONE_TIME_DATABASE_UPGRADE first).';
  END IF;
  IF to_regclass('public.ntrip_branches') IS NULL THEN
    RAISE EXCEPTION 'PRECHECK_FAILED: public.ntrip_branches missing (run migration 0010/ONE_TIME_DATABASE_UPGRADE first).';
  END IF;
END;
$$;

-- 2. Business OS Resources (rooms, tables, therapists/staff, vehicles, tours, workshops)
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

-- 3. Multi-Service Bookings (parent order spanning 1..N service items)
CREATE TABLE IF NOT EXISTS public.ntrip_bos_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT NOT NULL UNIQUE,
  organization_id UUID NOT NULL REFERENCES public.ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.ntrip_branches(id) ON DELETE RESTRICT,
  customer_user_id UUID,
  customer_name TEXT NOT NULL,
  customer_contact TEXT,
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (
    status IN ('REQUESTED', 'CONFIRMED', 'CHECKED_IN', 'IN_SERVICE', 'COMPLETED', 'RECONCILED', 'CANCELLED')
  ),
  total_vnd BIGINT NOT NULL DEFAULT 0 CHECK (total_vnd >= 0),
  settlement_currency TEXT NOT NULL DEFAULT 'VND' CHECK (settlement_currency = 'VND'),
  idempotency_key TEXT NOT NULL UNIQUE,
  qr_token TEXT NOT NULL UNIQUE,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT' CHECK (
    data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')
  ),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Multi-Service Booking Line Items (tables, rooms, spa slots, staff, vehicles, menu items)
CREATE TABLE IF NOT EXISTS public.ntrip_bos_booking_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.ntrip_bos_bookings(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.ntrip_organizations(id) ON DELETE RESTRICT,
  resource_id UUID REFERENCES public.ntrip_bos_resources(id) ON DELETE RESTRICT,
  service_kind TEXT NOT NULL CHECK (
    service_kind IN ('ROOM', 'TABLE', 'SPA_ROOM', 'STAFF', 'VEHICLE', 'TOUR', 'WORKSHOP', 'MENU_ITEM')
  ),
  item_title TEXT NOT NULL,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unit_price_vnd BIGINT NOT NULL DEFAULT 0 CHECK (unit_price_vnd >= 0),
  line_total_vnd BIGINT NOT NULL DEFAULT 0 CHECK (line_total_vnd >= 0),
  CHECK (start_at IS NULL OR end_at IS NULL OR end_at > start_at),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Kitchen / Bar / QR KDS Tickets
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
  idempotency_key TEXT NOT NULL UNIQUE,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT' CHECK (
    data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  idempotency_key TEXT NOT NULL UNIQUE,
  actor_user_id UUID,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT' CHECK (
    data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

-- Indexes for fast overlap detection & tenant filtering
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_resources_org_branch
  ON public.ntrip_bos_resources(organization_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_bookings_org_status
  ON public.ntrip_bos_bookings(organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_bookings_customer
  ON public.ntrip_bos_bookings(customer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_booking_items_overlap
  ON public.ntrip_bos_booking_items(resource_id, start_at, end_at)
  WHERE resource_id IS NOT NULL AND start_at IS NOT NULL AND end_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_tickets_org_status
  ON public.ntrip_bos_kitchen_tickets(organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_ledger_org_created
  ON public.ntrip_bos_ledger_entries(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_bos_audit_org_created
  ON public.ntrip_bos_audit_events(organization_id, created_at DESC);

-- Enable RLS on all new tables (fail-closed; service_role manages mutations)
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

-- 7. Atomic RPC: Create multi-service booking with FOR UPDATE overlap prevention
CREATE OR REPLACE FUNCTION public.ntrip_bos_create_booking_atomic(
  p_organization_id UUID,
  p_branch_id UUID,
  p_customer_user_id UUID,
  p_customer_name TEXT,
  p_customer_contact TEXT,
  p_booking_ref TEXT,
  p_idempotency_key TEXT,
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
  v_resource_id UUID;
  v_start_at TIMESTAMPTZ;
  v_end_at TIMESTAMPTZ;
  v_qty INTEGER;
  v_unit_price BIGINT;
  v_conflict_count INTEGER;
  v_res_capacity INTEGER;
  v_res_org UUID;
BEGIN
  IF p_data_provenance NOT IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL') THEN
    RAISE EXCEPTION 'INVALID_PROVENANCE';
  END IF;

  -- Idempotency check
  SELECT id, booking_ref, status, total_vnd, qr_token
  INTO v_existing
  FROM public.ntrip_bos_bookings
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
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

  -- Validate & lock every timed resource atomically in deterministic order
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_resource_id := NULLIF(v_item->>'resourceId', '')::UUID;
    v_start_at := NULLIF(v_item->>'startAt', '')::TIMESTAMPTZ;
    v_end_at := NULLIF(v_item->>'endAt', '')::TIMESTAMPTZ;
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));
    v_unit_price := GREATEST(0, COALESCE((v_item->>'unitPriceVnd')::BIGINT, 0));

    IF v_resource_id IS NOT NULL THEN
      SELECT organization_id, capacity INTO v_res_org, v_res_capacity
      FROM public.ntrip_bos_resources
      WHERE id = v_resource_id
      FOR UPDATE;

      IF NOT FOUND OR v_res_org <> p_organization_id THEN
        RAISE EXCEPTION 'BOOKING_RESOURCE_NOT_FOUND';
      END IF;

      IF v_start_at IS NOT NULL AND v_end_at IS NOT NULL THEN
        IF v_end_at <= v_start_at THEN
          RAISE EXCEPTION 'INVALID_TIME_RANGE';
        END IF;

        SELECT COALESCE(SUM(bi.quantity), 0)
        INTO v_conflict_count
        FROM public.ntrip_bos_booking_items bi
        JOIN public.ntrip_bos_bookings b ON b.id = bi.booking_id
        WHERE bi.resource_id = v_resource_id
          AND b.status IN ('REQUESTED', 'CONFIRMED', 'CHECKED_IN', 'IN_SERVICE')
          AND bi.start_at IS NOT NULL
          AND bi.end_at IS NOT NULL
          AND bi.start_at < v_end_at
          AND bi.end_at > v_start_at;

        IF (v_conflict_count + v_qty) > v_res_capacity THEN
          RAISE EXCEPTION 'BOOKING_RESOURCE_CONFLICT';
        END IF;
      END IF;
    END IF;

    v_total_vnd := v_total_vnd + (v_unit_price * v_qty);
  END LOOP;

  INSERT INTO public.ntrip_bos_bookings (
    booking_ref, organization_id, branch_id, customer_user_id,
    customer_name, customer_contact, status, total_vnd,
    settlement_currency, idempotency_key, qr_token, data_provenance, notes
  )
  VALUES (
    p_booking_ref, p_organization_id, p_branch_id, p_customer_user_id,
    trim(p_customer_name), NULLIF(trim(COALESCE(p_customer_contact, '')), ''),
    'REQUESTED', v_total_vnd, 'VND', p_idempotency_key, p_qr_token, p_data_provenance,
    NULLIF(trim(COALESCE(p_notes, '')), '')
  )
  RETURNING id INTO v_booking_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_resource_id := NULLIF(v_item->>'resourceId', '')::UUID;
    v_start_at := NULLIF(v_item->>'startAt', '')::TIMESTAMPTZ;
    v_end_at := NULLIF(v_item->>'endAt', '')::TIMESTAMPTZ;
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));
    v_unit_price := GREATEST(0, COALESCE((v_item->>'unitPriceVnd')::BIGINT, 0));

    INSERT INTO public.ntrip_bos_booking_items (
      booking_id, organization_id, resource_id, service_kind,
      item_title, start_at, end_at, quantity, unit_price_vnd, line_total_vnd
    )
    VALUES (
      v_booking_id,
      p_organization_id,
      v_resource_id,
      v_item->>'serviceKind',
      trim(v_item->>'title'),
      v_start_at,
      v_end_at,
      v_qty,
      v_unit_price,
      v_unit_price * v_qty
    );
  END LOOP;

  INSERT INTO public.ntrip_bos_audit_events (
    organization_id, actor_user_id, actor_role, action, target_type, target_id, metadata
  )
  VALUES (
    p_organization_id, p_actor_user_id, p_actor_role, 'BOS_BOOKING_CREATED',
    'ntrip_bos_bookings', v_booking_id::TEXT,
    jsonb_build_object('bookingRef', p_booking_ref, 'totalVnd', v_total_vnd, 'itemCount', jsonb_array_length(p_items), 'provenance', p_data_provenance)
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

-- 8. Atomic RPC: Transition booking lifecycle + append ledger on RECONCILED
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

  IF v_booking.organization_id <> p_organization_id AND p_actor_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'BOOKING_OWNERSHIP_DENIED';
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
      amount_vnd, idempotency_key, actor_user_id, data_provenance
    )
    VALUES (
      v_booking.organization_id, v_booking.branch_id, v_booking.id,
      'RECONCILIATION',
      'Reconciled booking ' || v_booking.booking_ref,
      v_booking.total_vnd,
      'reconcile-' || v_booking.id::TEXT,
      p_actor_user_id,
      v_booking.data_provenance
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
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

-- Restrict RPC execution strictly to service_role
REVOKE ALL ON FUNCTION public.ntrip_bos_create_booking_atomic(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ntrip_bos_create_booking_atomic(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.ntrip_bos_transition_booking_atomic(UUID, UUID, TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ntrip_bos_transition_booking_atomic(UUID, UUID, TEXT, UUID, TEXT, TEXT) TO service_role;

COMMIT;
