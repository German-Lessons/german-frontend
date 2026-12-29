-- DeutschHub Phase 3 — Migration 0002: Enums, Identity, Sessions & Classes
-- Matches docs/ER_DIAGRAM.md Sections 2 & 3.1.

-- ============================================================================
-- 1. Enums (public)
-- ============================================================================

CREATE TYPE public.app_role AS ENUM (
  'vit_student',
  'general_learner',
  'teacher',
  'admin'
);

CREATE TYPE public.user_status AS ENUM (
  'pending_verification',
  'active',
  'deactivated'
);

CREATE TYPE public.enrolment_status AS ENUM (
  'pending',
  'active',
  'removed'
);

CREATE TYPE public.content_status AS ENUM (
  'draft',
  'published',
  'archived'
);

CREATE TYPE public.resource_type AS ENUM (
  'file',
  'youtube_unlisted',
  'link'
);

CREATE TYPE public.test_mode AS ENUM (
  'practice',
  'graded'
);

CREATE TYPE public.question_type AS ENUM (
  'mcq',
  'multi_select',
  'true_false',
  'fill_blank',
  'matching',
  'reorder',
  'short_answer',
  'essay',
  'listening'
);

CREATE TYPE public.attempt_status AS ENUM (
  'in_progress',
  'submitted',
  'auto_submitted',
  'reopened',
  'graded',
  'published'
);

CREATE TYPE public.violation_type AS ENUM (
  'fullscreen_exit',
  'visibility_hidden',
  'window_blur',
  'copy_attempt',
  'paste_attempt',
  'context_menu'
);

CREATE TYPE public.submission_status AS ENUM (
  'draft',
  'submitted',
  'late',
  'review_requested',
  'graded'
);

CREATE TYPE public.eval_source AS ENUM (
  'ai',
  'teacher'
);

CREATE TYPE public.job_status AS ENUM (
  'queued',
  'processing',
  'succeeded',
  'failed',
  'needs_review',
  'cancelled'
);

CREATE TYPE public.exam_status AS ENUM (
  'scheduled',
  'rescheduled',
  'cancelled',
  'completed'
);

-- ============================================================================
-- 2. Identity & Sessions
-- ============================================================================

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 100),
  role public.app_role NOT NULL,
  status public.user_status NOT NULL DEFAULT 'pending_verification',
  reg_no text UNIQUE NULL CHECK (reg_no IS NULL OR char_length(btrim(reg_no)) BETWEEN 4 AND 32),
  programme text NULL CHECK (programme IS NULL OR char_length(programme) <= 120),
  year smallint NULL CHECK (year IS NULL OR year BETWEEN 1 AND 6),
  helper_lang text NOT NULL DEFAULT 'en' CHECK (helper_lang IN ('en', 'de')),
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 350),
  privacy_accepted_at timestamptz NULL,
  ai_consent_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Defence-in-depth trigger: role & status can NEVER be modified by direct client updates,
-- even if a future migration accidentally widens column grants.
CREATE OR REPLACE FUNCTION app_private.protect_profile_immutable_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role
      OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.reg_no IS DISTINCT FROM OLD.reg_no)
     AND pg_catalog.current_setting('app.allow_privileged_profile_update', true) IS DISTINCT FROM 'true'
     AND CURRENT_USER NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: protected profile columns cannot be updated directly'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION app_private.protect_profile_immutable_columns() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TRIGGER trg_profiles_protect_immutable
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION app_private.protect_profile_immutable_columns();

CREATE TABLE public.teacher_allowlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (
    email = lower(btrim(email))
    AND email ~ '^[^@[:space:]]+@vit\.ac\.in$'
  ),
  added_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_teacher_allowlist_updated_at
  BEFORE UPDATE ON public.teacher_allowlist
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  starts_on date NOT NULL,
  ends_on date NOT NULL CHECK (ends_on > starts_on),
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- At most one active term at any time.
CREATE UNIQUE INDEX idx_terms_single_active
  ON public.terms ((true))
  WHERE is_active = true;

CREATE TRIGGER trg_terms_updated_at
  BEFORE UPDATE ON public.terms
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  class_number text NOT NULL CHECK (char_length(btrim(class_number)) BETWEEN 2 AND 40),
  slot text NOT NULL CHECK (char_length(btrim(slot)) BETWEEN 1 AND 30),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 120),
  join_code_hash text NULL,
  join_code_enabled boolean NOT NULL DEFAULT false,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (term_id, class_number)
);

CREATE TRIGGER trg_classes_updated_at
  BEFORE UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.class_teachers (
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (class_id, teacher_id)
);

CREATE TABLE public.enrolments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.enrolment_status NOT NULL DEFAULT 'pending',
  source text NOT NULL CHECK (source IN ('csv_import', 'join_code', 'admin')),
  approved_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, student_id)
);

CREATE TRIGGER trg_enrolments_updated_at
  BEFORE UPDATE ON public.enrolments
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.session_activity (
  session_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  revoked_reason text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > started_at)
);

CREATE TRIGGER trg_session_activity_updated_at
  BEFORE UPDATE ON public.session_activity
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();
