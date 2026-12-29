-- DeutschHub Phase 3 — Migration 0001: Extensions & Private Schema
-- All schema changes are strictly versioned in supabase/migrations/.
-- No secrets, no user data, no destructive operations.

-- Cryptographic helpers (bcrypt/SHA-256) installed in `extensions` schema on Supabase.
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Scheduled jobs (auto-submit expired graded attempts, 24h/1h deadline reminders).
-- On Supabase, pg_cron creates and uses the `cron` schema automatically.
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Non-exposed helper schema for SECURITY DEFINER helpers, triggers, and internal rate limits.
-- PostgREST exposes only `public`, so clients cannot call app_private.* over HTTP.
CREATE SCHEMA IF NOT EXISTS app_private;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;
-- USAGE allows PostgreSQL to resolve RLS policy calls to explicitly granted predicates only.
GRANT USAGE ON SCHEMA app_private TO authenticated, service_role, supabase_auth_admin;

-- Default deny for future objects created in app_private.
ALTER DEFAULT PRIVILEGES IN SCHEMA app_private REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA app_private REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA app_private REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- Generic updated_at trigger function (non-exposed, fixed search_path).
CREATE OR REPLACE FUNCTION app_private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION app_private.set_updated_at() FROM PUBLIC, anon, authenticated;
