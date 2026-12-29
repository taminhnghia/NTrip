-- =============================================================================
-- NTrip V7.3.2 Migration 0009: Optional PostGIS Spatial Acceleration
-- Idempotent & non-destructive:
--   - Enables PostGIS ONLY if available in pg_available_extensions.
--   - Never fails on PostgreSQL instances without PostGIS installed.
--   - Preserves zero-cost compatibility with existing Supabase projects.
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'postgis') THEN
    CREATE EXTENSION IF NOT EXISTS postgis;

    -- Helper function for safe Haversine/PostGIS radius search over public listings
    IF to_regclass('public.ntrip_listings') IS NOT NULL THEN
      EXECUTE $fn$
        CREATE OR REPLACE FUNCTION public.ntrip_find_nearby_listings(
          p_lat DOUBLE PRECISION,
          p_lng DOUBLE PRECISION,
          p_radius_km DOUBLE PRECISION DEFAULT 5,
          p_limit INTEGER DEFAULT 50
        )
        RETURNS TABLE (
          id UUID,
          distance_km DOUBLE PRECISION
        )
        LANGUAGE sql
        STABLE
        AS $body$
          SELECT
            l.id,
            ST_Distance(
              ST_SetSRID(ST_MakePoint(l.lng, l.lat), 4326)::geography,
              ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
            ) / 1000.0 AS distance_km
          FROM public.ntrip_listings l
          WHERE l.lat IS NOT NULL
            AND l.lng IS NOT NULL
            AND ST_DWithin(
              ST_SetSRID(ST_MakePoint(l.lng, l.lat), 4326)::geography,
              ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
              GREATEST(0.1, LEAST(p_radius_km, 100)) * 1000.0
            )
          ORDER BY distance_km ASC
          LIMIT GREATEST(1, LEAST(p_limit, 200));
        $body$;
      $fn$;
    END IF;
  ELSE
    RAISE NOTICE 'PostGIS extension not available; skipping optional spatial helper (app uses Haversine fallback).';
  END IF;
END;
$$;
