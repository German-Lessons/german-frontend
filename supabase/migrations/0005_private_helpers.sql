-- DeutschHub Phase 3 — Migration 0005: Private Security & Grading Helpers
-- All helpers live in non-exposed schema `app_private`, use SECURITY DEFINER,
-- pin SET search_path = '', and fully qualify every object reference.

-- ============================================================================
-- 1. Parsing & Domain Helpers
-- ============================================================================

CREATE OR REPLACE FUNCTION app_private.parse_uuid_safe(p_text text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  IF p_text IS NULL OR p_text = '' THEN
    RETURN NULL;
  END IF;
  RETURN p_text::uuid;
EXCEPTION WHEN invalid_text_representation THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.parse_bool_safe(p_text text, p_default boolean DEFAULT false)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  IF p_text IS NULL OR btrim(p_text) = '' THEN
    RETURN p_default;
  END IF;
  RETURN lower(btrim(p_text))::boolean;
EXCEPTION WHEN invalid_text_representation THEN
  RETURN p_default;
END;
$$;

-- Strict email domain extraction: returns exact lower-cased domain ONLY if there is
-- exactly one '@', no whitespace/control chars, valid local part, and clean domain labels.
-- Rejects lookalikes such as:
--   a@vitstudent.ac.in.evil.com -> 'vitstudent.ac.in.evil.com' (caller compares exact equality)
--   a@evilvitstudent.ac.in      -> 'evilvitstudent.ac.in'
--   a@sub.vitstudent.ac.in      -> 'sub.vitstudent.ac.in'
--   a@b@vitstudent.ac.in        -> NULL
CREATE OR REPLACE FUNCTION app_private.extract_exact_email_domain(p_email text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_clean text;
  v_at_count integer;
  v_at_pos integer;
  v_local text;
  v_domain text;
BEGIN
  IF p_email IS NULL THEN
    RETURN NULL;
  END IF;
  -- Reject any embedded whitespace or control characters (including leading/trailing).
  IF p_email ~ '[[:space:][:cntrl:]]' THEN
    RETURN NULL;
  END IF;

  v_clean := pg_catalog.lower(p_email);
  v_at_count := pg_catalog.char_length(v_clean) - pg_catalog.char_length(pg_catalog.replace(v_clean, '@', ''));
  IF v_at_count <> 1 THEN
    RETURN NULL;
  END IF;

  v_at_pos := pg_catalog.strpos(v_clean, '@');
  v_local := pg_catalog.substr(v_clean, 1, v_at_pos - 1);
  v_domain := pg_catalog.substr(v_clean, v_at_pos + 1);

  IF v_local = '' OR v_domain = '' THEN
    RETURN NULL;
  END IF;
  IF v_domain !~ '^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$' THEN
    RETURN NULL;
  END IF;

  RETURN v_domain;
END;
$$;

-- ============================================================================
-- 2. Settings & Auth Identity Predicates
-- ============================================================================

CREATE OR REPLACE FUNCTION app_private.get_setting_bool(p_key text, p_default boolean DEFAULT false)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (
      SELECT CASE jsonb_typeof(s.value)
        WHEN 'boolean' THEN (s.value #>> '{}')::boolean
        ELSE p_default
      END
      FROM public.app_settings s
      WHERE s.key = p_key
    ),
    p_default
  );
$$;

CREATE OR REPLACE FUNCTION app_private.get_setting_int(p_key text, p_default integer DEFAULT 0)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (
      SELECT CASE jsonb_typeof(s.value)
        WHEN 'number' THEN floor((s.value #>> '{}')::numeric)::integer
        ELSE p_default
      END
      FROM public.app_settings s
      WHERE s.key = p_key
    ),
    p_default
  );
$$;

CREATE OR REPLACE FUNCTION app_private.current_uid()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid();
$$;

CREATE OR REPLACE FUNCTION app_private.jwt_session_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT app_private.parse_uuid_safe((auth.jwt() ->> 'session_id'));
$$;

CREATE OR REPLACE FUNCTION app_private.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.status = 'active'::public.user_status
  );
$$;

CREATE OR REPLACE FUNCTION app_private.current_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.status = 'active'::public.user_status
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app_private.general_learner_enabled()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT app_private.get_setting_bool('general_learner_enabled', false);
$$;

CREATE OR REPLACE FUNCTION app_private.has_active_graded_attempt(p_uid uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.test_attempts ta
    WHERE ta.student_id = COALESCE(p_uid, auth.uid())
      AND ta.mode = 'graded'::public.test_mode
      AND ta.status IN ('in_progress'::public.attempt_status, 'reopened'::public.attempt_status)
      AND ta.deadline_at > pg_catalog.now()
  );
$$;

-- Fail-closed session validation:
-- Requires matching non-revoked, unexpired row in public.session_activity AND
-- either recent user input within role's idle window OR an active graded attempt
-- (so a student reading a question is never logged out mid-exam).
CREATE OR REPLACE FUNCTION app_private.is_session_active()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_sid uuid;
  v_role public.app_role;
  v_idle_mins integer;
  v_row public.session_activity%ROWTYPE;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  SELECT p.role INTO v_role
  FROM public.profiles p
  WHERE p.id = v_uid
    AND p.status = 'active'::public.user_status;
  IF v_role IS NULL THEN
    RETURN false;
  END IF;

  v_sid := app_private.jwt_session_id();
  IF v_sid IS NULL THEN
    RETURN false;
  END IF;

  SELECT * INTO v_row
  FROM public.session_activity sa
  WHERE sa.session_id = v_sid
    AND sa.user_id = v_uid;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_row.revoked = true OR pg_catalog.now() >= v_row.expires_at THEN
    RETURN false;
  END IF;

  IF v_role IN ('teacher'::public.app_role, 'admin'::public.app_role) THEN
    v_idle_mins := GREATEST(1, app_private.get_setting_int('staff_idle_minutes', 10));
  ELSE
    v_idle_mins := GREATEST(1, app_private.get_setting_int('student_idle_minutes', 15));
  END IF;

  IF v_row.last_seen_at > (pg_catalog.now() - pg_catalog.make_interval(mins => v_idle_mins)) THEN
    RETURN true;
  END IF;

  IF v_role = 'vit_student'::public.app_role AND app_private.has_active_graded_attempt(v_uid) THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.is_admin_aal2()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    app_private.current_role() = 'admin'::public.app_role
    AND COALESCE(auth.jwt() ->> 'aal', '') = 'aal2'
    AND app_private.is_session_active()
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_general_learner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    app_private.current_role() = 'general_learner'::public.app_role
    AND app_private.is_session_active()
    AND app_private.general_learner_enabled()
  );
$$;

CREATE OR REPLACE FUNCTION app_private.teaches_class(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_class_id IS NOT NULL
    AND app_private.current_role() = 'teacher'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.class_teachers ct
      JOIN public.classes c ON c.id = ct.class_id
      WHERE ct.class_id = p_class_id
        AND ct.teacher_id = auth.uid()
        AND c.deleted_at IS NULL
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.enrolled_in_class(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_class_id IS NOT NULL
    AND app_private.current_role() = 'vit_student'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.enrolments e
      JOIN public.classes c ON c.id = e.class_id
      WHERE e.class_id = p_class_id
        AND e.student_id = auth.uid()
        AND e.status = 'active'::public.enrolment_status
        AND c.deleted_at IS NULL
    )
  );
$$;

-- ============================================================================
-- 3. Resource-Scoped Authorization Helpers (prevents recursive RLS)
-- ============================================================================

CREATE OR REPLACE FUNCTION app_private.can_read_student_profile(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    app_private.current_role() = 'teacher'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.enrolments e
      JOIN public.class_teachers ct ON ct.class_id = e.class_id
      WHERE e.student_id = p_student_id
        AND e.status IN ('active'::public.enrolment_status, 'pending'::public.enrolment_status)
        AND ct.teacher_id = auth.uid()
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.teaches_lesson(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_lesson_id IS NOT NULL
    AND app_private.current_role() = 'teacher'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.lessons l
      WHERE l.id = p_lesson_id
        AND (
          l.created_by = auth.uid()
          OR EXISTS (
            SELECT 1
            FROM public.lesson_classes lc
            JOIN public.class_teachers ct ON ct.class_id = lc.class_id
            WHERE lc.lesson_id = l.id
              AND ct.teacher_id = auth.uid()
          )
        )
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.can_read_lesson(p_lesson_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    app_private.is_admin_aal2()
    OR app_private.teaches_lesson(p_lesson_id)
    OR (
      app_private.current_role() = 'vit_student'::public.app_role
      AND app_private.is_session_active()
      AND EXISTS (
        SELECT 1
        FROM public.lessons l
        JOIN public.lesson_classes lc ON lc.lesson_id = l.id
        JOIN public.enrolments e ON e.class_id = lc.class_id
        WHERE l.id = p_lesson_id
          AND l.status = 'published'::public.content_status
          AND l.deleted_at IS NULL
          AND e.student_id = auth.uid()
          AND e.status = 'active'::public.enrolment_status
      )
    )
    OR (
      app_private.is_general_learner()
      AND EXISTS (
        SELECT 1
        FROM public.lessons l
        WHERE l.id = p_lesson_id
          AND l.is_open_a1 = true
          AND l.status = 'published'::public.content_status
          AND l.deleted_at IS NULL
      )
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.teaches_test(p_test_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_test_id IS NOT NULL
    AND app_private.current_role() = 'teacher'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.tests t
      WHERE t.id = p_test_id
        AND (
          t.created_by = auth.uid()
          OR EXISTS (
            SELECT 1
            FROM public.test_classes tc
            JOIN public.class_teachers ct ON ct.class_id = tc.class_id
            WHERE tc.test_id = t.id
              AND ct.teacher_id = auth.uid()
          )
        )
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.can_read_test(p_test_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    app_private.is_admin_aal2()
    OR app_private.teaches_test(p_test_id)
    OR (
      app_private.current_role() = 'vit_student'::public.app_role
      AND app_private.is_session_active()
      AND EXISTS (
        SELECT 1
        FROM public.tests t
        JOIN public.test_classes tc ON tc.test_id = t.id
        JOIN public.enrolments e ON e.class_id = tc.class_id
        WHERE t.id = p_test_id
          AND t.status = 'published'::public.content_status
          AND t.deleted_at IS NULL
          AND e.student_id = auth.uid()
          AND e.status = 'active'::public.enrolment_status
      )
    )
    OR (
      app_private.is_general_learner()
      AND EXISTS (
        SELECT 1
        FROM public.tests t
        WHERE t.id = p_test_id
          AND t.is_open_a1 = true
          AND t.mode = 'practice'::public.test_mode
          AND t.status = 'published'::public.content_status
          AND t.deleted_at IS NULL
      )
    )
  );
$$;

-- For student question reads directly from PostgREST: allow practice/open tests when published;
-- for graded tests, allow ONLY while student has an active attempt (questions still contain NO answer keys).
CREATE OR REPLACE FUNCTION app_private.can_read_test_questions(p_test_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    app_private.is_admin_aal2()
    OR app_private.teaches_test(p_test_id)
    OR (
      app_private.can_read_test(p_test_id)
      AND (
        EXISTS (
          SELECT 1
          FROM public.tests t
          WHERE t.id = p_test_id
            AND t.mode = 'practice'::public.test_mode
        )
        OR EXISTS (
          SELECT 1
          FROM public.test_attempts ta
          WHERE ta.test_id = p_test_id
            AND ta.student_id = auth.uid()
            AND (
              (ta.status IN ('in_progress'::public.attempt_status, 'reopened'::public.attempt_status)
               AND ta.deadline_at > pg_catalog.now())
              OR EXISTS (
                SELECT 1
                FROM public.tests t2
                WHERE t2.id = p_test_id
                  AND t2.results_published_at IS NOT NULL
              )
            )
        )
      )
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.teaches_assignment(p_assignment_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_assignment_id IS NOT NULL
    AND app_private.current_role() = 'teacher'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.assignments a
      WHERE a.id = p_assignment_id
        AND (
          a.created_by = auth.uid()
          OR EXISTS (
            SELECT 1
            FROM public.assignment_classes ac
            JOIN public.class_teachers ct ON ct.class_id = ac.class_id
            WHERE ac.assignment_id = a.id
              AND ct.teacher_id = auth.uid()
          )
        )
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.can_read_assignment(p_assignment_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    app_private.is_admin_aal2()
    OR app_private.teaches_assignment(p_assignment_id)
    OR (
      app_private.current_role() = 'vit_student'::public.app_role
      AND app_private.is_session_active()
      AND EXISTS (
        SELECT 1
        FROM public.assignments a
        JOIN public.assignment_classes ac ON ac.assignment_id = a.id
        JOIN public.enrolments e ON e.class_id = ac.class_id
        WHERE a.id = p_assignment_id
          AND a.status = 'published'::public.content_status
          AND a.deleted_at IS NULL
          AND e.student_id = auth.uid()
          AND e.status = 'active'::public.enrolment_status
      )
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.teaches_attempt(p_attempt_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_attempt_id IS NOT NULL
    AND app_private.current_role() = 'teacher'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.test_attempts ta
      JOIN public.test_classes tc ON tc.test_id = ta.test_id
      JOIN public.class_teachers ct ON ct.class_id = tc.class_id
      JOIN public.enrolments e ON e.class_id = tc.class_id AND e.student_id = ta.student_id
      WHERE ta.id = p_attempt_id
        AND ct.teacher_id = auth.uid()
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.owns_attempt(p_attempt_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_attempt_id IS NOT NULL
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.test_attempts ta
      WHERE ta.id = p_attempt_id
        AND ta.student_id = auth.uid()
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.teaches_submission(p_submission_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_submission_id IS NOT NULL
    AND app_private.current_role() = 'teacher'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.submissions s
      JOIN public.assignment_classes ac ON ac.assignment_id = s.assignment_id
      JOIN public.class_teachers ct ON ct.class_id = ac.class_id
      JOIN public.enrolments e ON e.class_id = ac.class_id AND e.student_id = s.student_id
      WHERE s.id = p_submission_id
        AND ct.teacher_id = auth.uid()
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.owns_submission(p_submission_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    p_submission_id IS NOT NULL
    AND app_private.current_role() = 'vit_student'::public.app_role
    AND app_private.is_session_active()
    AND EXISTS (
      SELECT 1
      FROM public.submissions s
      WHERE s.id = p_submission_id
        AND s.student_id = auth.uid()
        AND s.deleted_at IS NULL
    )
  );
$$;

-- Strict path-based authorization for private storage buckets.
CREATE OR REPLACE FUNCTION app_private.can_access_storage_object(
  p_bucket text,
  p_name text,
  p_op text
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_parts text[];
  v_class_id uuid;
  v_entity_id uuid;
  v_student_id uuid;
  v_submission_id uuid;
  v_filename text;
BEGIN
  IF p_bucket IS NULL OR p_name IS NULL OR p_op IS NULL THEN
    RETURN false;
  END IF;
  IF NOT app_private.is_session_active() THEN
    RETURN false;
  END IF;
  -- Reject traversal and unexpected slashes.
  IF p_name LIKE '%..%' OR p_name LIKE '/%' OR p_name LIKE '%//%' OR p_name LIKE '%\%' THEN
    RETURN false;
  END IF;

  v_parts := pg_catalog.string_to_array(p_name, '/');
  v_filename := v_parts[pg_catalog.array_length(v_parts, 1)];

  -- Validate safe filename extension (no html/svg/js/exe/zip/video).
  IF v_filename IS NULL OR v_filename !~* '^[a-z0-9][a-z0-9._-]{0,120}\.(pdf|jpg|jpeg|png|webp|docx|mp3|m4a)$' THEN
    RETURN false;
  END IF;

  IF app_private.is_admin_aal2() THEN
    RETURN true;
  END IF;

  IF p_bucket = 'lesson-materials' THEN
    -- classes/{class_id}/lessons/{lesson_id}/{uuid}.{ext}
    IF pg_catalog.array_length(v_parts, 1) <> 5
       OR v_parts[1] <> 'classes'
       OR v_parts[3] <> 'lessons' THEN
      RETURN false;
    END IF;
    v_class_id := app_private.parse_uuid_safe(v_parts[2]);
    v_entity_id := app_private.parse_uuid_safe(v_parts[4]);
    IF v_class_id IS NULL OR v_entity_id IS NULL THEN
      RETURN false;
    END IF;
    IF p_op = 'select' THEN
      RETURN app_private.teaches_class(v_class_id)
        OR (
          app_private.enrolled_in_class(v_class_id)
          AND EXISTS (
            SELECT 1
            FROM public.lessons l
            JOIN public.lesson_classes lc ON lc.lesson_id = l.id
            WHERE l.id = v_entity_id
              AND lc.class_id = v_class_id
              AND l.status = 'published'::public.content_status
              AND l.deleted_at IS NULL
          )
        );
    ELSE
      RETURN app_private.teaches_class(v_class_id);
    END IF;
  END IF;

  IF p_bucket = 'assignment-attachments' THEN
    -- classes/{class_id}/assignments/{assignment_id}/{uuid}.{ext}
    IF pg_catalog.array_length(v_parts, 1) <> 5
       OR v_parts[1] <> 'classes'
       OR v_parts[3] <> 'assignments' THEN
      RETURN false;
    END IF;
    v_class_id := app_private.parse_uuid_safe(v_parts[2]);
    v_entity_id := app_private.parse_uuid_safe(v_parts[4]);
    IF v_class_id IS NULL OR v_entity_id IS NULL THEN
      RETURN false;
    END IF;
    IF p_op = 'select' THEN
      RETURN app_private.teaches_class(v_class_id)
        OR (
          app_private.enrolled_in_class(v_class_id)
          AND EXISTS (
            SELECT 1
            FROM public.assignments a
            JOIN public.assignment_classes ac ON ac.assignment_id = a.id
            WHERE a.id = v_entity_id
              AND ac.class_id = v_class_id
              AND a.status = 'published'::public.content_status
              AND a.deleted_at IS NULL
          )
        );
    ELSE
      RETURN app_private.teaches_class(v_class_id);
    END IF;
  END IF;

  IF p_bucket = 'submissions' THEN
    -- classes/{class_id}/assignments/{assignment_id}/students/{student_id}/{submission_id}/{uuid}.{ext}
    IF pg_catalog.array_length(v_parts, 1) <> 8
       OR v_parts[1] <> 'classes'
       OR v_parts[3] <> 'assignments'
       OR v_parts[5] <> 'students' THEN
      RETURN false;
    END IF;
    v_class_id := app_private.parse_uuid_safe(v_parts[2]);
    v_entity_id := app_private.parse_uuid_safe(v_parts[4]);
    v_student_id := app_private.parse_uuid_safe(v_parts[6]);
    v_submission_id := app_private.parse_uuid_safe(v_parts[7]);
    IF v_class_id IS NULL OR v_entity_id IS NULL OR v_student_id IS NULL OR v_submission_id IS NULL THEN
      RETURN false;
    END IF;

    IF p_op = 'select' THEN
      RETURN app_private.teaches_class(v_class_id)
        OR (
          app_private.current_role() = 'vit_student'::public.app_role
          AND v_student_id = auth.uid()
          AND EXISTS (
            SELECT 1
            FROM public.submissions s
            WHERE s.id = v_submission_id
              AND s.assignment_id = v_entity_id
              AND s.student_id = auth.uid()
              AND s.deleted_at IS NULL
          )
        );
    ELSIF p_op = 'insert' THEN
      -- Student may upload ONLY into their own draft submission inside an open deadline (or allow_late).
      RETURN (
        app_private.enrolled_in_class(v_class_id)
        AND v_student_id = auth.uid()
        AND EXISTS (
          SELECT 1
          FROM public.submissions s
          JOIN public.assignments a ON a.id = s.assignment_id
          JOIN public.assignment_classes ac ON ac.assignment_id = a.id
          WHERE s.id = v_submission_id
            AND s.assignment_id = v_entity_id
            AND s.student_id = auth.uid()
            AND s.status = 'draft'::public.submission_status
            AND s.deleted_at IS NULL
            AND ac.class_id = v_class_id
            AND a.status = 'published'::public.content_status
            AND a.deleted_at IS NULL
            AND (pg_catalog.now() <= a.due_at OR a.allow_late = true)
        )
      );
    ELSE
      -- UPDATE / DELETE denied for students and teachers (admin aal2 retention purge only).
      RETURN false;
    END IF;
  END IF;

  RETURN false;
END;
$$;

-- ============================================================================
-- 4. Audit, Security Event & Rate-Limit Helpers
-- ============================================================================

CREATE OR REPLACE FUNCTION app_private.log_audit(
  p_actor_id uuid,
  p_action text,
  p_entity text,
  p_entity_id text,
  p_before jsonb DEFAULT NULL,
  p_after jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.audit_log (actor_id, action, entity, entity_id, before_data, after_data)
  VALUES (p_actor_id, p_action, p_entity, p_entity_id, p_before, p_after);
$$;

CREATE OR REPLACE FUNCTION app_private.log_security_event(
  p_user_id uuid,
  p_event_type text,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.security_events (user_id, event_type, metadata)
  VALUES (p_user_id, p_event_type, COALESCE(p_metadata, '{}'::jsonb));
$$;

CREATE OR REPLACE FUNCTION app_private.check_rate_limit(
  p_bucket_key text,
  p_max_hits integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row app_private.rate_limits%ROWTYPE;
BEGIN
  INSERT INTO app_private.rate_limits AS rl (bucket_key, window_start, hits)
  VALUES (p_bucket_key, pg_catalog.now(), 1)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    hits = CASE
      WHEN rl.window_start + pg_catalog.make_interval(secs => p_window_seconds) <= pg_catalog.now() THEN 1
      ELSE rl.hits + 1
    END,
    window_start = CASE
      WHEN rl.window_start + pg_catalog.make_interval(secs => p_window_seconds) <= pg_catalog.now() THEN pg_catalog.now()
      ELSE rl.window_start
    END
  RETURNING * INTO v_row;

  RETURN v_row.hits <= p_max_hits;
END;
$$;

-- ============================================================================
-- 5. German A1 Objective Grading Helpers
-- ============================================================================

-- Defaults (locked user decisions):
--   case_sensitive = true (German noun capitalization required)
--   accept_ascii_umlauts = true (ae/oe/ue/ss accepted for ä/ö/ü/ß)
-- Always applies Unicode NFC normalization, trim, and internal whitespace collapse.
CREATE OR REPLACE FUNCTION app_private.normalize_german_answer(
  p_text text,
  p_case_sensitive boolean DEFAULT true,
  p_accept_ascii_umlauts boolean DEFAULT true
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_out text;
BEGIN
  IF p_text IS NULL THEN
    RETURN '';
  END IF;

  v_out := pg_catalog.normalize(p_text, NFC);
  v_out := pg_catalog.regexp_replace(pg_catalog.btrim(v_out), '\s+', ' ', 'g');

  IF NOT p_case_sensitive THEN
    v_out := pg_catalog.lower(v_out);
  END IF;

  IF p_accept_ascii_umlauts THEN
    v_out := pg_catalog.replace(v_out, 'ä', 'ae');
    v_out := pg_catalog.replace(v_out, 'ö', 'oe');
    v_out := pg_catalog.replace(v_out, 'ü', 'ue');
    v_out := pg_catalog.replace(v_out, 'ß', 'ss');
    IF p_case_sensitive THEN
      v_out := pg_catalog.replace(v_out, 'Ä', 'Ae');
      v_out := pg_catalog.replace(v_out, 'Ö', 'Oe');
      v_out := pg_catalog.replace(v_out, 'Ü', 'Ue');
      v_out := pg_catalog.replace(v_out, 'ẞ', 'SS');
    END IF;
  END IF;

  RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.grade_objective_question(
  p_type public.question_type,
  p_answer jsonb,
  p_correct jsonb,
  p_alternatives jsonb,
  p_marks numeric,
  p_config jsonb
)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_case_sensitive boolean;
  v_ascii_umlauts boolean;
  v_grading_mode text;
  v_norm_ans text;
  v_norm_key text;
  v_alt jsonb;
  v_correct_arr text[];
  v_answer_arr text[];
  v_matches integer;
  v_wrong integer;
  v_total integer;
  v_key text;
BEGIN
  IF p_answer IS NULL OR p_answer = 'null'::jsonb OR p_correct IS NULL THEN
    RETURN 0;
  END IF;

  v_case_sensitive := COALESCE((p_config ->> 'case_sensitive')::boolean, true);
  v_ascii_umlauts := COALESCE((p_config ->> 'accept_ascii_umlauts')::boolean, true);
  v_grading_mode := COALESCE(p_config ->> 'grading_mode', 'all_or_nothing');

  IF p_type IN ('mcq'::public.question_type, 'true_false'::public.question_type, 'listening'::public.question_type) THEN
    IF p_answer = p_correct OR (p_answer #>> '{}') = (p_correct #>> '{}') THEN
      RETURN p_marks;
    END IF;
    RETURN 0;
  END IF;

  IF p_type = 'fill_blank'::public.question_type THEN
    IF jsonb_typeof(p_answer) <> 'string' THEN
      RETURN 0;
    END IF;
    v_norm_ans := app_private.normalize_german_answer(p_answer #>> '{}', v_case_sensitive, v_ascii_umlauts);
    v_norm_key := app_private.normalize_german_answer(p_correct #>> '{}', v_case_sensitive, v_ascii_umlauts);
    IF v_norm_ans <> '' AND v_norm_ans = v_norm_key THEN
      RETURN p_marks;
    END IF;

    IF p_alternatives IS NOT NULL AND jsonb_typeof(p_alternatives) = 'array' THEN
      FOR v_alt IN SELECT * FROM pg_catalog.jsonb_array_elements(p_alternatives) LOOP
        IF jsonb_typeof(v_alt) = 'string'
           AND v_norm_ans = app_private.normalize_german_answer(v_alt #>> '{}', v_case_sensitive, v_ascii_umlauts) THEN
          RETURN p_marks;
        END IF;
      END LOOP;
    END IF;
    RETURN 0;
  END IF;

  IF p_type = 'multi_select'::public.question_type THEN
    IF jsonb_typeof(p_answer) <> 'array' OR jsonb_typeof(p_correct) <> 'array' THEN
      RETURN 0;
    END IF;
    SELECT ARRAY(SELECT DISTINCT e ORDER BY e) INTO v_correct_arr
    FROM pg_catalog.jsonb_array_elements_text(p_correct) AS e;
    SELECT ARRAY(SELECT DISTINCT e ORDER BY e) INTO v_answer_arr
    FROM pg_catalog.jsonb_array_elements_text(p_answer) AS e;

    v_total := COALESCE(pg_catalog.array_length(v_correct_arr, 1), 0);
    IF v_total = 0 THEN
      RETURN 0;
    END IF;

    IF v_answer_arr = v_correct_arr THEN
      RETURN p_marks;
    END IF;

    IF v_grading_mode = 'partial' THEN
      SELECT count(*) INTO v_matches
      FROM pg_catalog.unnest(v_answer_arr) a
      WHERE a = ANY(v_correct_arr);
      SELECT count(*) INTO v_wrong
      FROM pg_catalog.unnest(v_answer_arr) a
      WHERE NOT (a = ANY(v_correct_arr));
      RETURN GREATEST(0, pg_catalog.round(((v_matches - v_wrong)::numeric / v_total::numeric) * p_marks, 2));
    END IF;
    RETURN 0;
  END IF;

  IF p_type = 'reorder'::public.question_type THEN
    IF jsonb_typeof(p_answer) <> 'array' OR jsonb_typeof(p_correct) <> 'array' THEN
      RETURN 0;
    END IF;
    IF p_answer = p_correct THEN
      RETURN p_marks;
    END IF;
    IF v_grading_mode = 'partial' THEN
      v_total := pg_catalog.jsonb_array_length(p_correct);
      IF v_total = 0 THEN
        RETURN 0;
      END IF;
      SELECT count(*) INTO v_matches
      FROM pg_catalog.generate_series(0, v_total - 1) AS i
      WHERE (p_answer -> i) = (p_correct -> i);
      RETURN pg_catalog.round((v_matches::numeric / v_total::numeric) * p_marks, 2);
    END IF;
    RETURN 0;
  END IF;

  IF p_type = 'matching'::public.question_type THEN
    IF jsonb_typeof(p_answer) <> 'object' OR jsonb_typeof(p_correct) <> 'object' THEN
      RETURN 0;
    END IF;
    IF p_answer = p_correct THEN
      RETURN p_marks;
    END IF;
    IF v_grading_mode = 'partial' THEN
      v_total := 0;
      v_matches := 0;
      FOR v_key IN SELECT pg_catalog.jsonb_object_keys(p_correct) LOOP
        v_total := v_total + 1;
        IF (p_answer -> v_key) = (p_correct -> v_key) THEN
          v_matches := v_matches + 1;
        END IF;
      END LOOP;
      IF v_total = 0 THEN
        RETURN 0;
      END IF;
      RETURN pg_catalog.round((v_matches::numeric / v_total::numeric) * p_marks, 2);
    END IF;
    RETURN 0;
  END IF;

  -- Subjective types (short_answer, essay) are never auto-graded.
  RETURN NULL;
END;
$$;

-- ============================================================================
-- 6. Explicit Execute Grants (policy predicates only)
-- ============================================================================

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  app_private.parse_uuid_safe(text),
  app_private.parse_bool_safe(text, boolean),
  app_private.extract_exact_email_domain(text),
  app_private.current_uid(),
  app_private.jwt_session_id(),
  app_private.is_active_user(),
  app_private.current_role(),
  app_private.general_learner_enabled(),
  app_private.has_active_graded_attempt(uuid),
  app_private.is_session_active(),
  app_private.is_admin_aal2(),
  app_private.is_general_learner(),
  app_private.teaches_class(uuid),
  app_private.enrolled_in_class(uuid),
  app_private.can_read_student_profile(uuid),
  app_private.teaches_lesson(uuid),
  app_private.can_read_lesson(uuid),
  app_private.teaches_test(uuid),
  app_private.can_read_test(uuid),
  app_private.can_read_test_questions(uuid),
  app_private.teaches_assignment(uuid),
  app_private.can_read_assignment(uuid),
  app_private.teaches_attempt(uuid),
  app_private.owns_attempt(uuid),
  app_private.teaches_submission(uuid),
  app_private.owns_submission(uuid),
  app_private.can_access_storage_object(text, text, text)
TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  app_private.extract_exact_email_domain(text),
  app_private.get_setting_bool(text, boolean)
TO supabase_auth_admin;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO service_role;
