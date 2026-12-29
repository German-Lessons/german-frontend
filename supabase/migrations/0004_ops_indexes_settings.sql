-- DeutschHub Phase 3 — Migration 0004: Operations, Audit, AI Queue, Settings & Complete Indexes
-- Matches docs/ER_DIAGRAM.md Section 3.5.
-- Every foreign key and RLS-filtered column is indexed to prevent unindexed_foreign_keys lints.

-- ============================================================================
-- 1. Operational Tables (public)
-- ============================================================================

CREATE TABLE public.exam_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 160),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  venue text NOT NULL CHECK (char_length(btrim(venue)) BETWEEN 1 AND 160),
  details text NOT NULL DEFAULT '',
  status public.exam_status NOT NULL DEFAULT 'scheduled',
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_exam_schedules_updated_at
  BEFORE UPDATE ON public.exam_schedules
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (char_length(btrim(type)) BETWEEN 1 AND 80),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  dedup_key text NULL UNIQUE,
  read_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (endpoint ~ '^https://'),
  p256dh text NOT NULL,
  auth_secret text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

-- Strictly append-only for everyone (no UPDATE/DELETE grants, plus immutability trigger).
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text NULL,
  before_data jsonb NULL,
  after_data jsonb NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION app_private.prevent_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'FORBIDDEN: audit_log is strictly append-only'
    USING ERRCODE = '42501';
END;
$$;

REVOKE EXECUTE ON FUNCTION app_private.prevent_audit_mutation() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON public.audit_log
  FOR EACH ROW EXECUTE FUNCTION app_private.prevent_audit_mutation();

-- No raw emails, passwords, tokens, or answer payloads stored here.
CREATE TABLE public.security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (char_length(btrim(event_type)) BETWEEN 1 AND 80),
  ip_hash text NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ai_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  response_id uuid NULL REFERENCES public.responses(id) ON DELETE CASCADE,
  status public.job_status NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 10),
  error text NULL,
  cost_estimate_usd numeric(8,4) NULL CHECK (cost_estimate_usd IS NULL OR cost_estimate_usd >= 0),
  run_after timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(submission_id, response_id) = 1)
);

CREATE TRIGGER trg_ai_jobs_updated_at
  BEFORE UPDATE ON public.ai_jobs
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.app_settings (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_]+$'),
  value jsonb NOT NULL,
  description text NOT NULL DEFAULT '',
  updated_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_app_settings_updated_at
  BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

-- Non-exposed rate limit bucket table used by RPCs (e.g. join_class: 5 / 10 min).
CREATE TABLE app_private.rate_limits (
  bucket_key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 1 CHECK (hits >= 1)
);

-- Seed safe, approved default settings.
INSERT INTO public.app_settings (key, value, description) VALUES
  ('general_learner_enabled', 'false'::jsonb, 'Feature flag: allow non-VIT general_learner signups and open A1 practice.'),
  ('ai_evaluation_enabled', 'false'::jsonb, 'Feature flag: queue AI grading jobs (Phase 10 only).'),
  ('ai_daily_spend_cap_usd', '2.00'::jsonb, 'Daily spend cap for AI evaluation jobs.'),
  ('student_idle_minutes', '15'::jsonb, 'Client/server inactivity logout timeout for students.'),
  ('staff_idle_minutes', '10'::jsonb, 'Client/server inactivity logout timeout for teachers and admins.'),
  ('max_session_hours', '12'::jsonb, 'Absolute server session lifetime.'),
  ('default_fill_blank_case_sensitive', 'true'::jsonb, 'Locked default: German noun capitalization required unless overridden per question.'),
  ('default_fill_blank_accept_ascii_umlauts', 'true'::jsonb, 'Locked default: accept ae/oe/ue/ss for ä/ö/ü/ß unless overridden per question.'),
  ('default_grading_mode', '"all_or_nothing"'::jsonb, 'Default objective scoring mode; supports partial per question.'),
  ('default_allow_late', 'false'::jsonb, 'Default late-submission policy; overridable per assignment.')
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- 2. Complete Foreign-Key & Policy-Column Indexes
-- ============================================================================

-- Identity & classes
CREATE INDEX idx_profiles_role_status ON public.profiles (role, status);
CREATE INDEX idx_profiles_status ON public.profiles (status);
CREATE INDEX idx_teacher_allowlist_added_by ON public.teacher_allowlist (added_by);
CREATE INDEX idx_classes_term_id ON public.classes (term_id);
CREATE INDEX idx_classes_deleted_at ON public.classes (deleted_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_class_teachers_teacher_id ON public.class_teachers (teacher_id, class_id);
CREATE INDEX idx_class_teachers_assigned_by ON public.class_teachers (assigned_by);
CREATE INDEX idx_enrolments_student_status ON public.enrolments (student_id, status);
CREATE INDEX idx_enrolments_class_status ON public.enrolments (class_id, status);
CREATE INDEX idx_enrolments_approved_by ON public.enrolments (approved_by);
CREATE INDEX idx_session_activity_user_revoked ON public.session_activity (user_id, revoked);
CREATE INDEX idx_session_activity_expires_at ON public.session_activity (expires_at);

-- Learning
CREATE INDEX idx_topics_position ON public.topics (position);
CREATE INDEX idx_lessons_topic_id ON public.lessons (topic_id);
CREATE INDEX idx_lessons_status_open ON public.lessons (status, is_open_a1) WHERE deleted_at IS NULL;
CREATE INDEX idx_lessons_created_by ON public.lessons (created_by);
CREATE INDEX idx_lesson_classes_class_id ON public.lesson_classes (class_id, lesson_id);
CREATE INDEX idx_lesson_resources_lesson_pos ON public.lesson_resources (lesson_id, position);
CREATE INDEX idx_lesson_progress_lesson_id ON public.lesson_progress (lesson_id);

-- Tests & integrity
CREATE INDEX idx_tests_mode_status ON public.tests (mode, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_tests_topic_id ON public.tests (topic_id);
CREATE INDEX idx_tests_created_by ON public.tests (created_by);
CREATE INDEX idx_test_classes_class_id ON public.test_classes (class_id, test_id);
CREATE INDEX idx_questions_test_pos ON public.questions (test_id, position) WHERE deleted_at IS NULL;
CREATE INDEX idx_question_options_question_pos ON public.question_options (question_id, position);
CREATE INDEX idx_answer_keys_updated_by ON public.answer_keys (updated_by);
CREATE INDEX idx_test_attempts_student_status ON public.test_attempts (student_id, status);
CREATE INDEX idx_test_attempts_reopened_by ON public.test_attempts (reopened_by);
CREATE INDEX idx_test_attempts_expiry_cron ON public.test_attempts (status, deadline_at)
  WHERE status IN ('in_progress', 'reopened');
CREATE INDEX idx_responses_attempt_id ON public.responses (attempt_id);
CREATE INDEX idx_responses_question_id ON public.responses (question_id);
CREATE INDEX idx_violations_attempt_time ON public.violations (attempt_id, occurred_at DESC);
CREATE INDEX idx_violations_attempt_counted ON public.violations (attempt_id, counted) WHERE counted = true;

-- Assignments & grades
CREATE INDEX idx_assignments_topic_id ON public.assignments (topic_id);
CREATE INDEX idx_assignments_status_due ON public.assignments (status, due_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_assignments_created_by ON public.assignments (created_by);
CREATE INDEX idx_assignment_rubrics_updated_by ON public.assignment_rubrics (updated_by);
CREATE INDEX idx_assignment_classes_class_id ON public.assignment_classes (class_id, assignment_id);
CREATE INDEX idx_assignment_attachments_assignment_id ON public.assignment_attachments (assignment_id);
CREATE INDEX idx_submissions_student_assignment ON public.submissions (student_id, assignment_id);
CREATE INDEX idx_submissions_assignment_status ON public.submissions (assignment_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_submission_files_submission_id ON public.submission_files (submission_id);
CREATE INDEX idx_evaluations_submission_id ON public.evaluations (submission_id);
CREATE INDEX idx_evaluations_response_id ON public.evaluations (response_id);
CREATE INDEX idx_evaluations_source ON public.evaluations (source);
CREATE INDEX idx_evaluations_created_by ON public.evaluations (created_by);
CREATE INDEX idx_grades_published_at ON public.grades (published_at);
CREATE INDEX idx_grades_approved_by ON public.grades (approved_by);

-- Operations
CREATE INDEX idx_exam_schedules_class_starts ON public.exam_schedules (class_id, starts_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_exam_schedules_status ON public.exam_schedules (status);
CREATE INDEX idx_exam_schedules_created_by ON public.exam_schedules (created_by);
CREATE INDEX idx_notifications_user_unread ON public.notifications (user_id, read_at, created_at DESC);
CREATE INDEX idx_push_subscriptions_user_id ON public.push_subscriptions (user_id);
CREATE INDEX idx_audit_log_actor_at ON public.audit_log (actor_id, at DESC);
CREATE INDEX idx_audit_log_entity ON public.audit_log (entity, entity_id);
CREATE INDEX idx_audit_log_at ON public.audit_log (at DESC);
CREATE INDEX idx_security_events_type_at ON public.security_events (event_type, occurred_at DESC);
CREATE INDEX idx_security_events_user_at ON public.security_events (user_id, occurred_at DESC);
CREATE INDEX idx_ai_jobs_status_run_after ON public.ai_jobs (status, run_after);
CREATE INDEX idx_ai_jobs_submission_id ON public.ai_jobs (submission_id);
CREATE INDEX idx_ai_jobs_response_id ON public.ai_jobs (response_id);
CREATE INDEX idx_ai_jobs_created_at ON public.ai_jobs (created_at);
CREATE INDEX idx_app_settings_updated_by ON public.app_settings (updated_by);
