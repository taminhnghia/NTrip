-- ============================================================================
-- NTRIP V8.0 UNIFIED — Non-Destructive Consolidation Foundation Migration
-- Safe, additive, idempotent SQL migration. Zero DROP statements, zero deletes.
-- Target: Canonical NTrip Supabase project (owocufgyidzxssqkwyad)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ntrip_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  legal_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  industry_code TEXT NOT NULL DEFAULT 'IND-01',
  template_id TEXT,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT'
    CHECK (data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')),
  verification_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (verification_status IN ('PENDING', 'VERIFIED', 'SUSPENDED')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ntrip_branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.ntrip_organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  operating_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT'
    CHECK (data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);

CREATE TABLE IF NOT EXISTS public.ntrip_business_templates (
  id TEXT PRIMARY KEY,
  industry_code TEXT NOT NULL,
  cluster TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('starter', 'growth')),
  name_en TEXT NOT NULL,
  name_vi TEXT NOT NULL,
  storefront_layout TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ntrip_integration_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'DELIVERED', 'FAILED', 'DEAD_LETTER')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 6,
  next_retry_at TIMESTAMPTZ,
  last_error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ntrip_integration_inbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  source_system TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  nonce_key TEXT UNIQUE,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ntrip_orgs_provenance ON public.ntrip_organizations(data_provenance);
CREATE INDEX IF NOT EXISTS idx_ntrip_branches_org ON public.ntrip_branches(organization_id);
CREATE INDEX IF NOT EXISTS idx_ntrip_outbox_status ON public.ntrip_integration_outbox(status, next_retry_at);

-- Strict RLS by default (fail-closed: service_role only until tenant policy binds auth.uid())
ALTER TABLE public.ntrip_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_business_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_integration_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_integration_inbox ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ntrip_integration_outbox FROM anon, authenticated;
REVOKE ALL ON public.ntrip_integration_inbox FROM anon, authenticated;
GRANT ALL ON public.ntrip_integration_outbox TO service_role;
GRANT ALL ON public.ntrip_integration_inbox TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'ntrip_business_templates' AND policyname = 'templates_read_all'
  ) THEN
    CREATE POLICY templates_read_all ON public.ntrip_business_templates
      FOR SELECT USING (TRUE);
  END IF;
END $$;
