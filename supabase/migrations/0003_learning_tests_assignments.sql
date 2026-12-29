-- DeutschHub Phase 3 — Migration 0003: Learning, Tests, Answer Keys, Assignments & Grades
-- Matches docs/ER_DIAGRAM.md Sections 3.2, 3.3 & 3.4.
-- Security design:
--   - `question_options` has NO `is_correct` column.
--   - `answer_keys` and `assignment_rubrics` are strictly separate tables (ZERO student access).
--   - `tests` enforces `desktop_only = true` for `mode = 'graded'`.
--   - `test_attempts` enforces at most one graded attempt per (test_id, student_id).

-- ============================================================================
-- 1. Learning Content
-- ============================================================================

CREATE TABLE public.topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 120),
  level text NOT NULL DEFAULT 'A1' CHECK (level = 'A1'),
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_topics_updated_at
  BEFORE UPDATE ON public.topics
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NULL REFERENCES public.topics(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 160),
  notes text NOT NULL DEFAULT '',
  vocab jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(vocab) = 'array'),
  duration_minutes integer NOT NULL DEFAULT 10 CHECK (duration_minutes BETWEEN 1 AND 300),
  status public.content_status NOT NULL DEFAULT 'draft',
  is_open_a1 boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  published_at timestamptz NULL,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_lessons_updated_at
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.lesson_classes (
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  PRIMARY KEY (lesson_id, class_id)
);

CREATE TABLE public.lesson_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  type public.resource_type NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  storage_path text NULL,
  external_url text NULL,
  mime text NULL,
  size_bytes bigint NULL CHECK (size_bytes IS NULL OR size_bytes > 0),
  sha256 text NULL CHECK (sha256 IS NULL OR sha256 ~ '^[0-9a-f]{64}$'),
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (type = 'file' AND storage_path IS NOT NULL AND external_url IS NULL)
    OR (
      type = 'youtube_unlisted'
      AND storage_path IS NULL
      AND external_url ~ '^https://(www\.youtube\.com/embed/|www\.youtube-nocookie\.com/embed/|youtu\.be/|www\.youtube\.com/watch\?v=)[A-Za-z0-9_-]+'
    )
    OR (
      type = 'link'
      AND storage_path IS NULL
      AND external_url ~ '^https://'
    )
  )
);

CREATE TABLE public.lesson_progress (
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  progress_pct smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  completed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, lesson_id)
);

CREATE TRIGGER trg_lesson_progress_updated_at
  BEFORE UPDATE ON public.lesson_progress
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

-- ============================================================================
-- 2. Tests, Questions, Separated Answer Keys & Integrity
-- ============================================================================

CREATE TABLE public.tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NULL REFERENCES public.topics(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 160),
  description text NOT NULL DEFAULT '',
  mode public.test_mode NOT NULL,
  status public.content_status NOT NULL DEFAULT 'draft',
  opens_at timestamptz NULL,
  closes_at timestamptz NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 300),
  shuffle boolean NOT NULL DEFAULT false,
  desktop_only boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  locked_at timestamptz NULL,
  results_published_at timestamptz NULL,
  is_open_a1 boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (closes_at IS NULL OR opens_at IS NULL OR closes_at > opens_at),
  -- Graded tests are laptop/desktop only (approved decision).
  CONSTRAINT chk_tests_graded_desktop_only CHECK (mode <> 'graded' OR desktop_only = true),
  -- General learner open tests can only ever be practice mode.
  CONSTRAINT chk_tests_open_a1_practice_only CHECK (is_open_a1 = false OR mode = 'practice')
);

CREATE TRIGGER trg_tests_updated_at
  BEFORE UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.test_classes (
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  PRIMARY KEY (test_id, class_id)
);

-- config defaults (enforced in grading helper if omitted):
--   grading_mode: 'all_or_nothing' (supports 'partial' per question)
--   case_sensitive: true (capitalization required for German nouns)
--   accept_ascii_umlauts: true (ae/oe/ue/ss accepted for ä/ö/ü/ß)
CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  type public.question_type NOT NULL,
  prompt text NOT NULL CHECK (char_length(btrim(prompt)) >= 1),
  marks numeric(6,2) NOT NULL CHECK (marks > 0 AND marks <= 100),
  position integer NOT NULL CHECK (position >= 0),
  difficulty text NOT NULL DEFAULT 'easy' CHECK (difficulty IN ('easy', 'medium', 'challenging')),
  config jsonb NOT NULL DEFAULT jsonb_build_object(
    'grading_mode', 'all_or_nothing',
    'case_sensitive', true,
    'accept_ascii_umlauts', true
  ) CHECK (jsonb_typeof(config) = 'object'),
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

-- Explicitly NO `is_correct` column ever.
CREATE TABLE public.question_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  text text NOT NULL CHECK (char_length(btrim(text)) >= 1),
  position integer NOT NULL CHECK (position >= 0)
);

-- Separate table with ZERO student access.
CREATE TABLE public.answer_keys (
  question_id uuid PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  correct jsonb NOT NULL,
  accepted_alternatives jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(accepted_alternatives) = 'array'),
  rubric text NOT NULL DEFAULT '',
  explanation text NOT NULL DEFAULT '',
  updated_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_answer_keys_updated_at
  BEFORE UPDATE ON public.answer_keys
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

-- Lock guard: prevent silent edits to questions/options/answer_keys on locked graded tests.
CREATE OR REPLACE FUNCTION app_private.guard_locked_test_content()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_test_id uuid;
  v_locked timestamptz;
  v_mode public.test_mode;
BEGIN
  IF pg_catalog.current_setting('app.allow_locked_test_edit', true) = 'true' THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'questions' THEN
    v_test_id := COALESCE(NEW.test_id, OLD.test_id);
  ELSIF TG_TABLE_NAME IN ('question_options', 'answer_keys') THEN
    SELECT q.test_id INTO v_test_id
    FROM public.questions q
    WHERE q.id = COALESCE(NEW.question_id, OLD.question_id);
  END IF;

  IF v_test_id IS NOT NULL THEN
    SELECT t.locked_at, t.mode INTO v_locked, v_mode
    FROM public.tests t
    WHERE t.id = v_test_id;

    IF v_mode = 'graded' AND v_locked IS NOT NULL THEN
      RAISE EXCEPTION 'CONFLICT: locked graded test cannot be edited directly; create a new version or run explicit re-grade'
        USING ERRCODE = '55000';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION app_private.guard_locked_test_content() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_questions_lock_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION app_private.guard_locked_test_content();

CREATE TRIGGER trg_question_options_lock_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.question_options
  FOR EACH ROW EXECUTE FUNCTION app_private.guard_locked_test_content();

CREATE TRIGGER trg_answer_keys_lock_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.answer_keys
  FOR EACH ROW EXECUTE FUNCTION app_private.guard_locked_test_content();

CREATE TABLE public.test_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  mode public.test_mode NOT NULL,
  attempt_no integer NOT NULL CHECK (attempt_no >= 1),
  status public.attempt_status NOT NULL DEFAULT 'in_progress',
  active_session_id uuid NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz NOT NULL,
  submitted_at timestamptz NULL,
  submit_reason text NULL,
  question_order jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(question_order) = 'array'),
  score numeric(7,2) NULL CHECK (score IS NULL OR score >= 0),
  max_score numeric(7,2) NOT NULL DEFAULT 0 CHECK (max_score >= 0),
  reopened_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  reopen_reason text NULL,
  test_version integer NOT NULL DEFAULT 1 CHECK (test_version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (test_id, student_id, attempt_no)
);

-- Guarantees at most ONE graded attempt per (test_id, student_id), even under 10+ parallel requests.
CREATE UNIQUE INDEX idx_test_attempts_single_graded
  ON public.test_attempts (test_id, student_id)
  WHERE mode = 'graded';

CREATE TRIGGER trg_test_attempts_updated_at
  BEFORE UPDATE ON public.test_attempts
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.test_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  answer jsonb NOT NULL DEFAULT 'null'::jsonb,
  auto_marks numeric(6,2) NULL CHECK (auto_marks IS NULL OR auto_marks >= 0),
  ai_marks numeric(6,2) NULL CHECK (ai_marks IS NULL OR ai_marks >= 0),
  teacher_marks numeric(6,2) NULL CHECK (teacher_marks IS NULL OR teacher_marks >= 0),
  final_marks numeric(6,2) NULL CHECK (final_marks IS NULL OR final_marks >= 0),
  feedback text NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);

CREATE TRIGGER trg_responses_updated_at
  BEFORE UPDATE ON public.responses
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.violations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.test_attempts(id) ON DELETE CASCADE,
  event_id text NOT NULL UNIQUE CHECK (char_length(btrim(event_id)) BETWEEN 8 AND 100),
  type public.violation_type NOT NULL,
  counted boolean NOT NULL DEFAULT true,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object')
);

-- ============================================================================
-- 3. Assignments, Rubrics, Submissions, Evaluations & Grades
-- ============================================================================

CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NULL REFERENCES public.topics(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 160),
  instructions text NOT NULL,
  due_at timestamptz NOT NULL,
  max_marks numeric(6,2) NOT NULL DEFAULT 100 CHECK (max_marks > 0 AND max_marks <= 1000),
  allow_late boolean NOT NULL DEFAULT false,
  allowed_types text[] NOT NULL DEFAULT ARRAY['pdf', 'jpg', 'png', 'webp', 'docx']
    CHECK (allowed_types <@ ARRAY['pdf', 'jpg', 'png', 'webp', 'docx', 'mp3', 'm4a']),
  status public.content_status NOT NULL DEFAULT 'draft',
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_assignments_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

-- Separate table so RLS strictly hides rubrics from students.
CREATE TABLE public.assignment_rubrics (
  assignment_id uuid PRIMARY KEY REFERENCES public.assignments(id) ON DELETE CASCADE,
  rubric jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(rubric) = 'object'),
  marking_guidance text NOT NULL DEFAULT '',
  updated_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_assignment_rubrics_updated_at
  BEFORE UPDATE ON public.assignment_rubrics
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.assignment_classes (
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  PRIMARY KEY (assignment_id, class_id)
);

CREATE TABLE public.assignment_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL CHECK (char_length(original_name) BETWEEN 1 AND 255),
  mime text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  status public.submission_status NOT NULL DEFAULT 'draft',
  submitted_at timestamptz NULL,
  is_late boolean NOT NULL DEFAULT false,
  review_request_note text NULL CHECK (review_request_note IS NULL OR char_length(review_request_note) <= 1000),
  deleted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id, version)
);

CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();

CREATE TABLE public.submission_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL CHECK (char_length(original_name) BETWEEN 1 AND 255),
  mime text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  sha256 text NULL CHECK (sha256 IS NULL OR sha256 ~ '^[0-9a-f]{64}$'),
  verified_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- AI marks and raw extracted text live here; ZERO student access until teacher approves into grades/responses.
CREATE TABLE public.evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  response_id uuid NULL REFERENCES public.responses(id) ON DELETE CASCADE,
  source public.eval_source NOT NULL,
  extracted_text text NULL,
  per_criterion jsonb NULL,
  suggested_marks numeric(6,2) NULL CHECK (suggested_marks IS NULL OR suggested_marks >= 0),
  confidence numeric(5,2) NULL CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 100),
  flags text[] NOT NULL DEFAULT '{}',
  feedback text NULL,
  model text NULL,
  prompt_version text NULL,
  created_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(submission_id, response_id) = 1)
);

CREATE TABLE public.grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL UNIQUE REFERENCES public.submissions(id) ON DELETE CASCADE,
  final_marks numeric(6,2) NOT NULL CHECK (final_marks >= 0),
  feedback text NOT NULL DEFAULT '',
  approved_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  published_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_grades_updated_at
  BEFORE UPDATE ON public.grades
  FOR EACH ROW EXECUTE FUNCTION app_private.set_updated_at();
