-- =============================================================================
-- NTrip V5.4 Migration 0001: Independent Core Marketplace Schema (PostgreSQL / Supabase)
-- Completely independent from NTrip Pro.
-- Integer VND monetary columns use BIGINT with non-negative CHECK constraints.
-- Zero floating-point arithmetic for monetary columns.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Environment marker guard (set per database: public_demo | development | staging | production)
CREATE TABLE IF NOT EXISTS ntrip_system_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO ntrip_system_config (key, value)
VALUES ('environment', '"production"'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 1. Users, Profiles, Roles & Saved Travelers
CREATE TYPE ntrip_role AS ENUM (
  'customer',
  'creator',
  'partner_staff',
  'partner_owner',
  'finance',
  'admin',
  'super_admin'
);

CREATE TABLE IF NOT EXISTS ntrip_users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  preferred_locale TEXT NOT NULL DEFAULT 'vi' CHECK (preferred_locale IN ('vi', 'en', 'zh', 'ja')),
  preferred_currency TEXT NOT NULL DEFAULT 'VND' CHECK (preferred_currency IN ('VND', 'USD', 'CNY', 'JPY')),
  role ntrip_role NOT NULL DEFAULT 'customer',
  email_verified BOOLEAN NOT NULL DEFAULT false,
  marketing_consent BOOLEAN NOT NULL DEFAULT false,
  analytics_consent BOOLEAN NOT NULL DEFAULT false,
  deletion_requested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_saved_travelers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  date_of_birth DATE,
  nationality TEXT,
  document_last4 TEXT CHECK (document_last4 IS NULL OR length(document_last4) = 4),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_saved_travelers_user ON ntrip_saved_travelers(user_id);

-- 2. Organizations, Partners & Branches
CREATE TABLE IF NOT EXISTS ntrip_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  legal_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  tax_code TEXT,
  verification_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (verification_status IN ('PENDING', 'VERIFIED', 'SUSPENDED', 'REJECTED')),
  commission_rate_bps INTEGER NOT NULL DEFAULT 1200 CHECK (commission_rate_bps BETWEEN 0 AND 5000),
  owner_user_id UUID NOT NULL REFERENCES ntrip_users(id),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_partner_members (
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL CHECK (member_role IN ('owner', 'manager', 'reception', 'staff', 'finance')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS ntrip_branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  destination_slug TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  lat NUMERIC(9, 6),
  lng NUMERIC(9, 6),
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_ntrip_branches_dest ON ntrip_branches(destination_slug);

-- 3. Vertical Catalog Tables (Properties/Rooms, Tours, Vehicles, Restaurants, Spa, Workshops)
CREATE TABLE IF NOT EXISTS ntrip_properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES ntrip_branches(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  name_i18n JSONB NOT NULL,
  property_type TEXT NOT NULL,
  supported_modes TEXT[] NOT NULL DEFAULT ARRAY['overnight']::TEXT[],
  publication_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (publication_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES ntrip_properties(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name_i18n JSONB NOT NULL,
  max_guests INTEGER NOT NULL CHECK (max_guests >= 1),
  hourly_rate_vnd BIGINT CHECK (hourly_rate_vnd IS NULL OR hourly_rate_vnd >= 0),
  nightly_rate_vnd BIGINT NOT NULL CHECK (nightly_rate_vnd >= 0),
  turnaround_minutes INTEGER NOT NULL DEFAULT 30 CHECK (turnaround_minutes >= 0),
  UNIQUE (property_id, code)
);

CREATE TABLE IF NOT EXISTS ntrip_tours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id),
  branch_id UUID NOT NULL REFERENCES ntrip_branches(id),
  slug TEXT NOT NULL UNIQUE,
  name_i18n JSONB NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  max_capacity INTEGER NOT NULL CHECK (max_capacity >= 1),
  price_vnd BIGINT NOT NULL CHECK (price_vnd >= 0),
  publication_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (publication_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);

CREATE TABLE IF NOT EXISTS ntrip_vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id),
  branch_id UUID NOT NULL REFERENCES ntrip_branches(id),
  plate_masked TEXT NOT NULL,
  vehicle_class TEXT NOT NULL CHECK (vehicle_class IN ('motorbike', 'scooter', 'ev_bike', 'car', 'van', 'transfer')),
  hourly_rate_vnd BIGINT NOT NULL DEFAULT 0 CHECK (hourly_rate_vnd >= 0),
  daily_rate_vnd BIGINT NOT NULL CHECK (daily_rate_vnd >= 0),
  deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_vnd >= 0),
  turnaround_minutes INTEGER NOT NULL DEFAULT 60 CHECK (turnaround_minutes >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS ntrip_restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id),
  branch_id UUID NOT NULL REFERENCES ntrip_branches(id),
  slug TEXT NOT NULL UNIQUE,
  name_i18n JSONB NOT NULL,
  total_tables INTEGER NOT NULL CHECK (total_tables >= 0),
  deposit_per_booking_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_per_booking_vnd >= 0),
  publication_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (publication_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);

CREATE TABLE IF NOT EXISTS ntrip_spa_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id),
  branch_id UUID NOT NULL REFERENCES ntrip_branches(id),
  slug TEXT NOT NULL UNIQUE,
  name_i18n JSONB NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  cleanup_minutes INTEGER NOT NULL DEFAULT 15 CHECK (cleanup_minutes >= 0),
  price_vnd BIGINT NOT NULL CHECK (price_vnd >= 0),
  publication_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (publication_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);

CREATE TABLE IF NOT EXISTS ntrip_workshops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id),
  branch_id UUID NOT NULL REFERENCES ntrip_branches(id),
  slug TEXT NOT NULL UNIQUE,
  name_i18n JSONB NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  max_seats INTEGER NOT NULL CHECK (max_seats >= 1),
  price_vnd BIGINT NOT NULL CHECK (price_vnd >= 0),
  publication_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (publication_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);

-- 4. Unified Service Variants (authoritative pricing source)
CREATE TABLE IF NOT EXISTS ntrip_service_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES ntrip_branches(id) ON DELETE RESTRICT,
  category TEXT NOT NULL CHECK (category IN (
    'accommodation', 'tour', 'ticket', 'vehicle', 'transfer',
    'restaurant', 'coffee', 'spa', 'workshop', 'package', 'event'
  )),
  service_code TEXT NOT NULL UNIQUE,
  title_i18n JSONB NOT NULL,
  unit_price_vnd BIGINT NOT NULL CHECK (unit_price_vnd >= 0),
  deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_vnd >= 0),
  duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes > 0),
  prep_minutes INTEGER NOT NULL DEFAULT 0 CHECK (prep_minutes >= 0),
  cleanup_minutes INTEGER NOT NULL DEFAULT 0 CHECK (cleanup_minutes >= 0),
  capacity_per_unit INTEGER NOT NULL DEFAULT 1 CHECK (capacity_per_unit >= 1),
  cancellation_policy TEXT NOT NULL DEFAULT 'FLEXIBLE_24H',
  catalog_revision INTEGER NOT NULL DEFAULT 1 CHECK (catalog_revision >= 1),
  publication_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (publication_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_variants_org_cat ON ntrip_service_variants(organization_id, category, publication_status);

-- 5. Inventory Resources & Non-Overlapping Blocks (PostgreSQL Exclusion Constraint)
CREATE TABLE IF NOT EXISTS ntrip_inventory_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES ntrip_branches(id) ON DELETE RESTRICT,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('room_unit', 'vehicle', 'table', 'therapist', 'guide', 'slot')),
  code TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  is_active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (organization_id, code)
);

CREATE TABLE IF NOT EXISTS ntrip_resource_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES ntrip_inventory_resources(id) ON DELETE RESTRICT,
  block_type TEXT NOT NULL CHECK (block_type IN ('HOLD', 'CONFIRMED', 'MAINTENANCE')),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'CONFIRMED', 'RELEASED', 'EXPIRED')),
  owner_ref TEXT NOT NULL,
  session_id TEXT,
  time_range TSTZRANGE NOT NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (lower(time_range) < upper(time_range))
);

CREATE INDEX IF NOT EXISTS idx_ntrip_blocks_resource_range ON ntrip_resource_blocks USING GIST (resource_id, time_range);
CREATE INDEX IF NOT EXISTS idx_ntrip_blocks_active_expiry ON ntrip_resource_blocks(expires_at) WHERE status = 'ACTIVE';

-- Prevent overlapping active holds, confirmed bookings, or maintenance blocks on single-capacity resources
ALTER TABLE ntrip_resource_blocks
  DROP CONSTRAINT IF EXISTS ex_ntrip_no_overlap_blocks;
ALTER TABLE ntrip_resource_blocks
  ADD CONSTRAINT ex_ntrip_no_overlap_blocks
  EXCLUDE USING GIST (
    resource_id WITH =,
    time_range WITH &&
  )
  WHERE (status IN ('ACTIVE', 'CONFIRMED'));

-- 6. Quotes & Holds (Server-Authoritative Lifecycle)
CREATE TABLE IF NOT EXISTS ntrip_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES ntrip_users(id) ON DELETE SET NULL,
  session_id TEXT NOT NULL,
  checkout_intent_id TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'VND' CHECK (currency IN ('VND', 'USD', 'CNY', 'JPY')),
  guest_count INTEGER NOT NULL CHECK (guest_count >= 1),
  subtotal_vnd BIGINT NOT NULL CHECK (subtotal_vnd >= 0),
  discount_vnd BIGINT NOT NULL DEFAULT 0 CHECK (discount_vnd >= 0),
  deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_vnd >= 0),
  final_payable_vnd BIGINT NOT NULL CHECK (final_payable_vnd >= 0),
  catalog_revisions JSONB NOT NULL DEFAULT '{}'::jsonb,
  line_items JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'CONVERTED', 'EXPIRED', 'INVALIDATED')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_quotes_session ON ntrip_quotes(session_id, status);

CREATE TABLE IF NOT EXISTS ntrip_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL REFERENCES ntrip_quotes(id) ON DELETE RESTRICT,
  user_id UUID REFERENCES ntrip_users(id) ON DELETE SET NULL,
  session_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CONVERTED', 'RELEASED', 'REPLACED', 'EXPIRED')),
  expires_at TIMESTAMPTZ NOT NULL,
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_holds_status_exp ON ntrip_holds(status, expires_at);

-- 7. Master Orders, Sub-Orders & Booking Items
CREATE TABLE IF NOT EXISTS ntrip_master_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES ntrip_users(id) ON DELETE SET NULL,
  quote_id UUID NOT NULL REFERENCES ntrip_quotes(id) ON DELETE RESTRICT,
  hold_id UUID NOT NULL REFERENCES ntrip_holds(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  order_status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT'
    CHECK (order_status IN ('PENDING_PAYMENT', 'CONFIRMED', 'PARTIALLY_CANCELLED', 'CANCELLED', 'COMPLETED')),
  payment_status TEXT NOT NULL DEFAULT 'UNPAID'
    CHECK (payment_status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'REFUND_PENDING', 'REFUNDED')),
  total_charges_vnd BIGINT NOT NULL CHECK (total_charges_vnd >= 0),
  total_discount_vnd BIGINT NOT NULL DEFAULT 0 CHECK (total_discount_vnd >= 0),
  total_deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (total_deposit_vnd >= 0),
  total_collected_vnd BIGINT NOT NULL DEFAULT 0 CHECK (total_collected_vnd >= 0),
  voucher_signature TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_orders_user ON ntrip_master_orders(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ntrip_sub_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  master_order_id UUID NOT NULL REFERENCES ntrip_master_orders(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'PENDING_CONFIRMATION'
    CHECK (status IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'FULFILLED', 'CANCELLED', 'REJECTED')),
  subtotal_vnd BIGINT NOT NULL CHECK (subtotal_vnd >= 0),
  commission_vnd BIGINT NOT NULL DEFAULT 0 CHECK (commission_vnd >= 0),
  cancellation_policy TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_booking_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sub_order_id UUID NOT NULL REFERENCES ntrip_sub_orders(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES ntrip_service_variants(id) ON DELETE RESTRICT,
  resource_id UUID REFERENCES ntrip_inventory_resources(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  guest_index INTEGER NOT NULL DEFAULT 0 CHECK (guest_index >= 0),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  unit_price_vnd BIGINT NOT NULL CHECK (unit_price_vnd >= 0),
  line_total_vnd BIGINT NOT NULL CHECK (line_total_vnd >= 0),
  CHECK (end_at > start_at)
);

-- 8. Payments, Idempotent Webhooks & Refunds (PayOS Compatible)
CREATE TABLE IF NOT EXISTS ntrip_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  master_order_id UUID NOT NULL REFERENCES ntrip_master_orders(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (provider IN ('payos', 'demo_simulated')),
  provider_order_code BIGINT UNIQUE,
  payment_link_id TEXT,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd >= 0),
  currency TEXT NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'FAILED')),
  checkout_url TEXT,
  expires_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  provider_order_code BIGINT,
  signature_valid BOOLEAN NOT NULL,
  payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  master_order_id UUID NOT NULL REFERENCES ntrip_master_orders(id) ON DELETE RESTRICT,
  sub_order_id UUID REFERENCES ntrip_sub_orders(id) ON DELETE RESTRICT,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'REQUESTED'
    CHECK (status IN ('REQUESTED', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED')),
  reason TEXT NOT NULL,
  requested_by UUID REFERENCES ntrip_users(id),
  approved_by UUID REFERENCES ntrip_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- 9. Append-Only Financial Ledger, Commissions & Settlements
CREATE TABLE IF NOT EXISTS ntrip_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence_no BIGSERIAL UNIQUE NOT NULL,
  master_order_id UUID REFERENCES ntrip_master_orders(id) ON DELETE RESTRICT,
  organization_id UUID REFERENCES ntrip_organizations(id) ON DELETE RESTRICT,
  entry_type TEXT NOT NULL CHECK (entry_type IN (
    'CHARGE', 'DISCOUNT', 'DEPOSIT_COLLECTED', 'DEPOSIT_REFUNDED',
    'PAYMENT_RECEIVED', 'PLATFORM_FEE', 'PARTNER_COMMISSION',
    'CREATOR_COMMISSION', 'COMMISSION_REVERSAL', 'REFUND_ISSUED', 'SETTLEMENT_PAYOUT'
  )),
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd >= 0),
  direction TEXT NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
  idempotency_key TEXT NOT NULL UNIQUE,
  prev_hash TEXT NOT NULL,
  entry_hash TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sub_order_id UUID NOT NULL REFERENCES ntrip_sub_orders(id) ON DELETE RESTRICT,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('platform', 'partner', 'creator')),
  recipient_id TEXT NOT NULL,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'ACCRUED' CHECK (status IN ('ACCRUED', 'REVERSED', 'SETTLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ntrip_organizations(id) ON DELETE RESTRICT,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  gross_vnd BIGINT NOT NULL CHECK (gross_vnd >= 0),
  platform_fee_vnd BIGINT NOT NULL CHECK (platform_fee_vnd >= 0),
  refund_deduction_vnd BIGINT NOT NULL DEFAULT 0 CHECK (refund_deduction_vnd >= 0),
  net_payout_vnd BIGINT NOT NULL CHECK (net_payout_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'APPROVED', 'PAID', 'HOLD')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);

-- 10. Reviews, Notifications & Append-Only Audit Logs
CREATE TABLE IF NOT EXISTS ntrip_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE CASCADE,
  master_order_id UUID REFERENCES ntrip_master_orders(id) ON DELETE SET NULL,
  variant_id UUID NOT NULL REFERENCES ntrip_service_variants(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  is_verified_booking BOOLEAN NOT NULL DEFAULT false,
  moderation_status TEXT NOT NULL DEFAULT 'VISIBLE' CHECK (moderation_status IN ('VISIBLE', 'HIDDEN', 'FLAGGED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('in_app', 'email', 'sms', 'push')),
  template_key TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  delivery_status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (delivery_status IN ('QUEUED', 'SENT', 'FAILED', 'FALLBACK_LOGGED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_notifications_user ON ntrip_notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ntrip_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES ntrip_users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  ip_masked TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_audit_target ON ntrip_audit_logs(target_type, target_id, created_at DESC);

-- Prevent UPDATE / DELETE on append-only tables
CREATE OR REPLACE FUNCTION ntrip_prevent_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'NTrip append-only table % cannot be modified or deleted', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntrip_ledger_immutable ON ntrip_ledger_entries;
CREATE TRIGGER trg_ntrip_ledger_immutable
  BEFORE UPDATE OR DELETE ON ntrip_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION ntrip_prevent_mutation();

DROP TRIGGER IF EXISTS trg_ntrip_audit_immutable ON ntrip_audit_logs;
CREATE TRIGGER trg_ntrip_audit_immutable
  BEFORE UPDATE OR DELETE ON ntrip_audit_logs
  FOR EACH ROW EXECUTE FUNCTION ntrip_prevent_mutation();
