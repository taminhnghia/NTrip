-- =============================================================================
-- NTrip V6.0.0 Migration 0005: Commercial Operations, Rewards, Affiliate,
-- Promotions & Gift Cards, Support Tickets, Surveys, Companions, Marketing,
-- NTrip Connect Logs, and Background Job Health
-- Independent Supabase PostgreSQL project (never shared with NTrip Pro).
-- =============================================================================

-- 1. NTrip Rewards (Server-Authoritative Ledger — monetary redemption disabled by default)
CREATE TABLE IF NOT EXISTS ntrip_reward_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_code TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL CHECK (event_type IN ('booking_completed', 'birthday_bonus', 'returning_customer', 'review_submitted', 'campaign_bonus')),
  points_per_100k_vnd INTEGER NOT NULL DEFAULT 0 CHECK (points_per_100k_vnd >= 0),
  flat_points INTEGER NOT NULL DEFAULT 0 CHECK (flat_points >= 0),
  expiry_days INTEGER NOT NULL DEFAULT 365 CHECK (expiry_days >= 30),
  min_tier TEXT NOT NULL DEFAULT 'Explorer' CHECK (min_tier IN ('Explorer', 'Voyager', 'Adventurer', 'Elite')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_rewards_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('EARN', 'PENDING', 'BONUS', 'REDEEM_NON_MONETARY', 'REVERSE', 'EXPIRE')),
  points INTEGER NOT NULL CHECK (points > 0),
  tier_snapshot TEXT NOT NULL CHECK (tier_snapshot IN ('Explorer', 'Voyager', 'Adventurer', 'Elite')),
  master_order_id UUID REFERENCES ntrip_master_orders(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_rewards_user ON ntrip_rewards_ledger(user_id, created_at DESC);

-- 2. NTrip Referral & Affiliate (Self-referral blocked; manual admin approval for settlements)
CREATE TABLE IF NOT EXISTS ntrip_affiliates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES ntrip_users(id) ON DELETE RESTRICT,
  referral_code TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  participant_type TEXT NOT NULL CHECK (participant_type IN ('individual', 'creator', 'kol', 'tour_guide', 'local_business', 'community')),
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'REJECTED')),
  commission_rate_bps INTEGER NOT NULL DEFAULT 500 CHECK (commission_rate_bps BETWEEN 0 AND 3000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_referral_attributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES ntrip_affiliates(id) ON DELETE RESTRICT,
  referred_user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE RESTRICT,
  master_order_id UUID REFERENCES ntrip_master_orders(id) ON DELETE SET NULL,
  campaign_id TEXT,
  source TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'FLAGGED_SELF_REFERRAL', 'REVERSED')),
  commission_vnd BIGINT NOT NULL DEFAULT 0 CHECK (commission_vnd >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_ref_attr_aff ON ntrip_referral_attributions(affiliate_id, status);

CREATE TABLE IF NOT EXISTS ntrip_affiliate_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id UUID NOT NULL REFERENCES ntrip_affiliates(id) ON DELETE RESTRICT,
  requested_amount_vnd BIGINT NOT NULL CHECK (requested_amount_vnd > 0),
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'UNDER_REVIEW', 'APPROVED_MANUAL_PAYOUT', 'REJECTED', 'PAID')),
  reviewed_by UUID REFERENCES ntrip_users(id),
  review_note TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

-- 3. Promotions, Gift Cards & Anti-Stacking Redemptions
CREATE TABLE IF NOT EXISTS ntrip_gift_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  initial_value_vnd BIGINT NOT NULL CHECK (initial_value_vnd > 0),
  remaining_value_vnd BIGINT NOT NULL CHECK (remaining_value_vnd >= 0 AND remaining_value_vnd <= initial_value_vnd),
  purchaser_user_id UUID REFERENCES ntrip_users(id) ON DELETE SET NULL,
  recipient_email TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DEPLETED', 'EXPIRED', 'VOID')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_promotion_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_id UUID NOT NULL REFERENCES ntrip_promotions(id) ON DELETE RESTRICT,
  master_order_id UUID NOT NULL REFERENCES ntrip_master_orders(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE RESTRICT,
  discount_applied_vnd BIGINT NOT NULL CHECK (discount_applied_vnd >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Prevents unintended promotion stacking on the same master order
  UNIQUE (master_order_id)
);

-- 4. Customer Support Tickets, Messages & Satisfaction Surveys
CREATE TABLE IF NOT EXISTS ntrip_support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE RESTRICT,
  master_order_id UUID REFERENCES ntrip_master_orders(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('booking', 'payment_dispute', 'refund_inquiry', 'provider_complaint', 'account', 'general')),
  priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_REVIEW', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  assigned_admin_id UUID REFERENCES ntrip_users(id),
  resolution_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_tickets_user ON ntrip_support_tickets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntrip_tickets_status ON ntrip_support_tickets(status, priority);

CREATE TABLE IF NOT EXISTS ntrip_support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES ntrip_support_tickets(id) ON DELETE CASCADE,
  author_user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE RESTRICT,
  is_staff_reply BOOLEAN NOT NULL DEFAULT false,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_satisfaction_surveys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE RESTRICT,
  master_order_id UUID REFERENCES ntrip_master_orders(id) ON DELETE SET NULL,
  ticket_id UUID REFERENCES ntrip_support_tickets(id) ON DELETE SET NULL,
  csat_score SMALLINT NOT NULL CHECK (csat_score BETWEEN 1 AND 5),
  feedback TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Travel Companions
CREATE TABLE IF NOT EXISTS ntrip_travel_companions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL CHECK (relationship IN ('family', 'spouse', 'friend', 'colleague', 'child', 'other')),
  nationality TEXT NOT NULL DEFAULT 'VN',
  dietary_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Consent-Aware Marketing Automation
CREATE TABLE IF NOT EXISTS ntrip_marketing_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('welcome', 'abandoned_checkout', 'upcoming_trip', 'post_trip_review', 'returning_offer', 'loyalty_update', 'destination_rec', 'seasonal')),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'in_app')),
  locale TEXT NOT NULL DEFAULT 'vi' CHECK (locale IN ('vi', 'en', 'zh', 'ja')),
  is_active BOOLEAN NOT NULL DEFAULT false,
  max_retries SMALLINT NOT NULL DEFAULT 3 CHECK (max_retries BETWEEN 0 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_marketing_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES ntrip_marketing_campaigns(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'in_app')),
  status TEXT NOT NULL CHECK (status IN ('QUEUED', 'SENT', 'SKIPPED_NO_CONSENT', 'UNSUBSCRIBED', 'FAILED')),
  attempts SMALLINT NOT NULL DEFAULT 0,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Prevents duplicate campaign messages to the same user/channel
  UNIQUE (campaign_id, user_id, channel)
);

-- 7. NTrip Connect Sync Logs & Background Job Health
CREATE TABLE IF NOT EXISTS ntrip_connect_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_version TEXT NOT NULL,
  topic TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('INBOUND', 'OUTBOUND')),
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('RECEIVED', 'SYNCED', 'RETRYING', 'FAILED', 'DISABLED')),
  attempts SMALLINT NOT NULL DEFAULT 1,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ntrip_background_jobs (
  job_name TEXT PRIMARY KEY,
  last_status TEXT NOT NULL CHECK (last_status IN ('OK', 'RUNNING', 'FAILED', 'PAUSED')),
  last_run_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ,
  last_error_code TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all new V6.0 tables
ALTER TABLE ntrip_reward_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_rewards_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_affiliates ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_referral_attributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_affiliate_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_gift_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_promotion_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_satisfaction_surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_travel_companions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_marketing_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_marketing_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_connect_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_background_jobs ENABLE ROW LEVEL SECURITY;

-- Policies (least privilege)
CREATE POLICY reward_rules_read ON ntrip_reward_rules FOR SELECT USING (is_active = true OR ntrip_is_admin());
CREATE POLICY rewards_ledger_own_read ON ntrip_rewards_ledger FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY affiliates_own_read ON ntrip_affiliates FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY ref_attr_read ON ntrip_referral_attributions FOR SELECT USING (
  ntrip_is_admin() OR affiliate_id IN (SELECT id FROM ntrip_affiliates WHERE user_id = auth.uid())
);
CREATE POLICY aff_settlements_read ON ntrip_affiliate_settlements FOR SELECT USING (
  ntrip_is_admin() OR ntrip_current_role() = 'finance' OR affiliate_id IN (SELECT id FROM ntrip_affiliates WHERE user_id = auth.uid())
);
CREATE POLICY gift_cards_own_read ON ntrip_gift_cards FOR SELECT USING (purchaser_user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY promo_redemptions_read ON ntrip_promotion_redemptions FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY tickets_own_read ON ntrip_support_tickets FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin() OR ntrip_current_role()::text = 'support');
CREATE POLICY tickets_own_insert ON ntrip_support_tickets FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY ticket_msgs_read ON ntrip_support_messages FOR SELECT USING (
  ntrip_is_admin() OR ntrip_current_role()::text = 'support' OR ticket_id IN (SELECT id FROM ntrip_support_tickets WHERE user_id = auth.uid())
);
CREATE POLICY surveys_own_insert ON ntrip_satisfaction_surveys FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY surveys_read ON ntrip_satisfaction_surveys FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY companions_own_all ON ntrip_travel_companions FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY mkt_campaigns_admin ON ntrip_marketing_campaigns FOR SELECT USING (ntrip_is_admin());
CREATE POLICY mkt_deliveries_own_read ON ntrip_marketing_deliveries FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY connect_logs_admin ON ntrip_connect_sync_logs FOR SELECT USING (ntrip_is_admin());
CREATE POLICY bg_jobs_admin ON ntrip_background_jobs FOR SELECT USING (ntrip_is_admin());

-- Atomic non-stacking promotion redemption RPC
CREATE OR REPLACE FUNCTION ntrip_redeem_promotion_atomic(
  p_code TEXT,
  p_master_order_id UUID,
  p_user_id UUID,
  p_subtotal_vnd BIGINT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_promo ntrip_promotions%ROWTYPE;
  v_discount BIGINT;
BEGIN
  IF EXISTS (SELECT 1 FROM ntrip_promotion_redemptions WHERE master_order_id = p_master_order_id) THEN
    RAISE EXCEPTION 'PROMO_STACKING_NOT_ALLOWED';
  END IF;

  SELECT * INTO v_promo FROM ntrip_promotions WHERE upper(code) = upper(p_code) FOR UPDATE;
  IF NOT FOUND OR NOT v_promo.is_active THEN
    RAISE EXCEPTION 'PROMO_NOT_FOUND';
  END IF;
  IF now() < v_promo.starts_at OR now() > v_promo.ends_at THEN
    RAISE EXCEPTION 'PROMO_EXPIRED';
  END IF;
  IF v_promo.usage_limit IS NOT NULL AND v_promo.used_count >= v_promo.usage_limit THEN
    RAISE EXCEPTION 'PROMO_USAGE_LIMIT_REACHED';
  END IF;
  IF p_subtotal_vnd < v_promo.min_spend_vnd THEN
    RAISE EXCEPTION 'PROMO_MIN_SPEND_NOT_MET';
  END IF;

  IF v_promo.discount_type = 'fixed_vnd' THEN
    v_discount := v_promo.discount_value;
  ELSE
    v_discount := (p_subtotal_vnd * v_promo.discount_value) / 10000;
  END IF;
  IF v_promo.max_discount_vnd IS NOT NULL THEN
    v_discount := LEAST(v_discount, v_promo.max_discount_vnd);
  END IF;
  v_discount := LEAST(v_discount, p_subtotal_vnd);

  INSERT INTO ntrip_promotion_redemptions (promotion_id, master_order_id, user_id, discount_applied_vnd)
  VALUES (v_promo.id, p_master_order_id, p_user_id, v_discount);

  UPDATE ntrip_promotions SET used_count = used_count + 1 WHERE id = v_promo.id;

  RETURN jsonb_build_object('applied', true, 'code', v_promo.code, 'discount_vnd', v_discount);
END;
$$;

-- Atomic server-authoritative rewards earn RPC (monetary redemption disabled)
CREATE OR REPLACE FUNCTION ntrip_earn_reward_points_atomic(
  p_user_id UUID,
  p_idempotency_key TEXT,
  p_points INTEGER,
  p_master_order_id UUID,
  p_description TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_existing UUID;
  v_total INTEGER;
  v_tier TEXT;
BEGIN
  IF p_points <= 0 THEN
    RAISE EXCEPTION 'INVALID_POINTS_AMOUNT';
  END IF;
  SELECT id INTO v_existing FROM ntrip_rewards_ledger WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('duplicate', true);
  END IF;

  SELECT COALESCE(SUM(CASE WHEN kind IN ('EARN', 'BONUS') THEN points ELSE -points END), 0)
    INTO v_total
    FROM ntrip_rewards_ledger
   WHERE user_id = p_user_id AND kind <> 'PENDING';

  v_tier := CASE
    WHEN v_total + p_points >= 25000 THEN 'Elite'
    WHEN v_total + p_points >= 10000 THEN 'Adventurer'
    WHEN v_total + p_points >= 2500 THEN 'Voyager'
    ELSE 'Explorer'
  END;

  INSERT INTO ntrip_rewards_ledger (user_id, idempotency_key, kind, points, tier_snapshot, master_order_id, description, expires_at)
  VALUES (p_user_id, p_idempotency_key, 'EARN', p_points, v_tier, p_master_order_id, p_description, now() + interval '365 days');

  RETURN jsonb_build_object('duplicate', false, 'points', p_points, 'tier', v_tier);
END;
$$;
