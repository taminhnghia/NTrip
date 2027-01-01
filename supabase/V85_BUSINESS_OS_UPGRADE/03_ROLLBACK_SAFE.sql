-- =============================================================================
-- NTRIP V8.5 UNIFIED — Non-Destructive Rollback Helper for Migration 0012
-- Pauses writes & availability RPC cleanly without dropping populated tables.
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.ntrip_bos_create_booking_atomic(uuid,uuid,uuid,text,text,text,text,text,text,text,text,uuid,text,jsonb)') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.ntrip_bos_create_booking_atomic(uuid,uuid,uuid,text,text,text,text,text,text,text,text,uuid,text,jsonb) FROM service_role';
  END IF;
  IF to_regprocedure('public.ntrip_bos_transition_booking_atomic(uuid,uuid,text,uuid,text,text)') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.ntrip_bos_transition_booking_atomic(uuid,uuid,text,uuid,text,text) FROM service_role';
  END IF;
  IF to_regprocedure('public.ntrip_bos_get_availability(uuid,uuid,timestamptz,timestamptz)') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.ntrip_bos_get_availability(uuid,uuid,timestamptz,timestamptz) FROM service_role';
  END IF;
END;
$$;

COMMIT;
