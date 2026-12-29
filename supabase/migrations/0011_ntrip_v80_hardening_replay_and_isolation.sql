-- ============================================================================
-- NTRIP V8.0 UNIFIED — Grand Final Hardening: Durable Replay & Atomic RPC
-- Additive & idempotent. Zero destructive drops or alterations to legacy tables.
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_ntrip_inbox_received_at
  ON public.ntrip_integration_inbox(received_at);

CREATE OR REPLACE FUNCTION public.ntrip_record_integration_webhook_atomic(
  p_event_id TEXT,
  p_source_system TEXT,
  p_idempotency_key TEXT,
  p_nonce_key TEXT,
  p_signature_verified BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id UUID;
BEGIN
  IF p_signature_verified IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'SIGNATURE_NOT_VERIFIED';
  END IF;

  IF p_nonce_key IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.ntrip_integration_inbox WHERE nonce_key = p_nonce_key
  ) THEN
    RETURN jsonb_build_object('accepted', FALSE, 'duplicate', TRUE, 'reason', 'REPLAY_NONCE');
  END IF;

  SELECT id INTO v_existing_id
  FROM public.ntrip_integration_inbox
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_id IS NOT NULL THEN
    RETURN jsonb_build_object('accepted', FALSE, 'duplicate', TRUE, 'reason', 'DUPLICATE_IDEMPOTENCY_KEY');
  END IF;

  INSERT INTO public.ntrip_integration_inbox (
    event_id,
    source_system,
    idempotency_key,
    nonce_key,
    signature_verified
  )
  VALUES (
    p_event_id,
    p_source_system,
    p_idempotency_key,
    p_nonce_key,
    TRUE
  );

  RETURN jsonb_build_object('accepted', TRUE, 'duplicate', FALSE, 'reason', 'RECORDED');
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('accepted', FALSE, 'duplicate', TRUE, 'reason', 'UNIQUE_VIOLATION');
END;
$$;

REVOKE ALL ON FUNCTION public.ntrip_record_integration_webhook_atomic(TEXT, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ntrip_record_integration_webhook_atomic(TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO service_role;
