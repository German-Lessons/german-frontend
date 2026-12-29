-- ============================================================================
-- DeutschHub — ONE-TIME OWNER SCRIPT: Bootstrap First Admin & Teacher Allowlist
-- ============================================================================
-- DO NOT commit real emails, passwords, or tokens to git!
-- Run this manually in the Supabase SQL Editor (as project owner) AFTER:
--   1. All migrations 0001..0009 have been applied.
--   2. The project owner has created the first admin's auth user via
--      Supabase Dashboard -> Authentication -> Users -> Add user
--      (with email + strong unique password; admins NEVER share passwords).
--      NOTE: While general_learner_enabled = false, if the admin email is not
--      @vitstudent.ac.in or an allowlisted @vit.ac.in address, run
--      `SET LOCAL app.bootstrap_admin = 'true';` in the same transaction or
--      temporarily create the account via an @vit.ac.in address listed below.
--   3. The admin IMMEDIATELY enrolls a TOTP authenticator (MFA -> aal2) on first
--      login. All admin RLS policies and RPCs deny aal1 sessions.
-- ============================================================================

BEGIN;

-- 1. Replace <ADMIN_EMAIL> with the first admin's real verified account email.
--    Never paste passwords into SQL or chat.
DO $$
DECLARE
  v_admin_email text := lower(btrim('<ADMIN_EMAIL>'));
  v_admin_id uuid;
BEGIN
  IF v_admin_email = '<admin_email>' OR position('@' IN v_admin_email) = 0 THEN
    RAISE EXCEPTION 'Replace <ADMIN_EMAIL> with a real email address before running this script.';
  END IF;

  SELECT id INTO v_admin_id
  FROM auth.users
  WHERE lower(email) = v_admin_email;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Auth user for % not found. Create it in Dashboard -> Authentication -> Users first.', v_admin_email;
  END IF;

  PERFORM pg_catalog.set_config('app.allow_privileged_profile_update', 'true', true);

  INSERT INTO public.profiles (id, full_name, role, status)
  VALUES (v_admin_id, 'DeutschHub Admin', 'admin', 'active')
  ON CONFLICT (id) DO UPDATE
  SET role = 'admin', status = 'active';

  PERFORM app_private.log_audit(
    v_admin_id,
    'bootstrap_first_admin',
    'profiles',
    v_admin_id::text,
    NULL,
    jsonb_build_object('role', 'admin', 'status', 'active')
  );
END;
$$;

-- 2. Replace placeholders below with real approved @vit.ac.in teacher emails.
--    Exact @vit.ac.in domain is enforced by table CHECK constraint.
-- INSERT INTO public.teacher_allowlist (email, notes)
-- VALUES
--   (lower('<TEACHER_EMAIL_1>'), 'Initial faculty allowlist'),
--   (lower('<TEACHER_EMAIL_2>'), 'Initial faculty allowlist')
-- ON CONFLICT (email) DO NOTHING;

COMMIT;
