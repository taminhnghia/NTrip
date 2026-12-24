-- =============================================================================
-- NTrip V5.4 Migration 0003: Development/Staging Only Seed Guard
-- Aborts immediately if executed against a PRODUCTION database.
-- =============================================================================

DO $$
DECLARE
  v_env TEXT;
BEGIN
  SELECT trim(both '"' from value::text)
    INTO v_env
    FROM ntrip_system_config
   WHERE key = 'environment';

  IF lower(COALESCE(v_env, 'production')) = 'production' THEN
    RAISE EXCEPTION 'ABORT: Demo seed data is strictly forbidden in PRODUCTION environment.';
  END IF;
END;
$$;
