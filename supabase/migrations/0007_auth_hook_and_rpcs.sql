-- DeutschHub Phase 3 — Migration 0007: Auth Hook, Profile Trigger & Server RPCs
-- Matches docs/API.md contracts.
-- Security rules:
--   - All times come from server now(). Clients never pass score, deadline, role, status, or student_id.
--   - Every RPC revokes EXECUTE from PUBLIC and anon, and explicitly checks auth.uid(),
--     profiles.status = 'active', session activity, role, and resource ownership.
--   - Errors use safe codes and never reveal whether an email/account exists.

-- ============================================================================
-- 1. Before User Created Auth Hook (non-SECURITY DEFINER, supabase_auth_admin only)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.hook_before_user_created(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_email text;
  v_domain text;
  v_is_allowlisted boolean;
  v_general_enabled boolean;
BEGIN
  v_email := event -> 'user' ->> 'email';
  v_domain := app_private.extract_exact_email_domain(v_email);

  IF v_domain IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'error', pg_catalog.jsonb_build_object(
        'http_code', 403,
        'message', 'Registration not permitted for this email'
      )
    );
  END IF;

  -- Exact match only: rejects subdomains, prefixes, and suffixes.
  IF v_domain = 'vitstudent.ac.in' THEN
    RETURN '{}'::jsonb;
  END IF;

  IF v_domain = 'vit.ac.in' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.teacher_allowlist ta
      WHERE ta.email = pg_catalog.lower(v_email)
    ) INTO v_is_allowlisted;

    IF v_is_allowlisted THEN
      RETURN '{}'::jsonb;
    END IF;

    RETURN pg_catalog.jsonb_build_object(
      'error', pg_catalog.jsonb_build_object(
        'http_code', 403,
        'message', 'Registration not permitted for this email'
      )
    );
  END IF;

  SELECT COALESCE(
    (
      SELECT CASE pg_catalog.jsonb_typeof(s.value)
        WHEN 'boolean' THEN (s.value #>> '{}')::boolean
        ELSE false
      END
      FROM public.app_settings s
      WHERE s.key = 'general_learner_enabled'
    ),
    false
  ) INTO v_general_enabled;

  IF v_general_enabled THEN
    RETURN '{}'::jsonb;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'error', pg_catalog.jsonb_build_object(
      'http_code', 403,
      'message', 'Registration not permitted for this email'
    )
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) TO supabase_auth_admin;

-- ============================================================================
-- 2. auth.users -> public.profiles Trigger (server-determined role only)
-- ============================================================================

CREATE OR REPLACE FUNCTION app_private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_domain text;
  v_role public.app_role;
  v_status public.user_status;
  v_raw_name text;
  v_full_name text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Activate pending_verification once email is confirmed; NEVER reactivate deactivated users.
    IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
      PERFORM pg_catalog.set_config('app.allow_privileged_profile_update', 'true', true);
      UPDATE public.profiles p
      SET status = 'active'::public.user_status
      WHERE p.id = NEW.id
        AND p.status = 'pending_verification'::public.user_status;
    END IF;
    RETURN NEW;
  END IF;

  -- TG_OP = 'INSERT': derive role strictly from verified exact domain + allowlist.
  -- NEVER read role from raw_user_meta_data.
  IF pg_catalog.current_setting('app.bootstrap_admin', true) = 'true'
     AND CURRENT_USER IN ('postgres', 'supabase_admin') THEN
    v_role := 'admin'::public.app_role;
  ELSE
    v_domain := app_private.extract_exact_email_domain(NEW.email);
    IF v_domain IS NULL THEN
      RAISE EXCEPTION 'Registration not permitted for this email'
        USING ERRCODE = '42501';
    END IF;

    IF v_domain = 'vitstudent.ac.in' THEN
      v_role := 'vit_student'::public.app_role;
    ELSIF v_domain = 'vit.ac.in' AND EXISTS (
      SELECT 1 FROM public.teacher_allowlist ta WHERE ta.email = pg_catalog.lower(NEW.email)
    ) THEN
      v_role := 'teacher'::public.app_role;
    ELSIF app_private.get_setting_bool('general_learner_enabled', false) THEN
      v_role := 'general_learner'::public.app_role;
    ELSE
      RAISE EXCEPTION 'Registration not permitted for this email'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  v_status := CASE
    WHEN NEW.email_confirmed_at IS NOT NULL THEN 'active'::public.user_status
    ELSE 'pending_verification'::public.user_status
  END;

  v_raw_name := COALESCE(
    NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data ->> 'name'), ''),
    NULLIF(pg_catalog.split_part(NEW.email, '@', 1), ''),
    'Learner'
  );
  v_full_name := pg_catalog.left(v_raw_name, 100);
  IF pg_catalog.char_length(v_full_name) < 2 THEN
    v_full_name := 'Learner';
  END IF;

  PERFORM pg_catalog.set_config('app.allow_privileged_profile_update', 'true', true);
  INSERT INTO public.profiles (id, full_name, role, status)
  VALUES (NEW.id, v_full_name, v_role, v_status)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION app_private.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_on_auth_user_created_or_confirmed ON auth.users;
CREATE TRIGGER trg_on_auth_user_created_or_confirmed
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION app_private.handle_new_user();

-- ============================================================================
-- 3. Session Heartbeat, Consent & Safe Flags
-- ============================================================================

CREATE OR REPLACE FUNCTION public.session_heartbeat()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_sid uuid;
  v_role public.app_role;
  v_idle_mins integer;
  v_max_hours integer;
  v_iat_epoch numeric;
  v_started_at timestamptz;
  v_row public.session_activity%ROWTYPE;
BEGIN
  v_uid := auth.uid();
  v_sid := app_private.jwt_session_id();
  IF v_uid IS NULL OR v_sid IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('active', false, 'reason', 'UNAUTHORIZED');
  END IF;

  v_role := app_private.current_role();
  IF v_role IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('active', false, 'reason', 'FORBIDDEN');
  END IF;

  v_idle_mins := CASE
    WHEN v_role IN ('teacher'::public.app_role, 'admin'::public.app_role)
      THEN GREATEST(1, app_private.get_setting_int('staff_idle_minutes', 10))
    ELSE GREATEST(1, app_private.get_setting_int('student_idle_minutes', 15))
  END;
  v_max_hours := GREATEST(1, app_private.get_setting_int('max_session_hours', 12));

  SELECT * INTO v_row
  FROM public.session_activity sa
  WHERE sa.session_id = v_sid
    AND sa.user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Allow initial registration only if the JWT itself is within max_session_hours.
    BEGIN
      v_iat_epoch := (auth.jwt() ->> 'iat')::numeric;
    EXCEPTION WHEN OTHERS THEN
      v_iat_epoch := NULL;
    END;
    v_started_at := COALESCE(
      CASE WHEN v_iat_epoch IS NOT NULL THEN pg_catalog.to_timestamp(v_iat_epoch) ELSE NULL END,
      pg_catalog.now()
    );
    IF pg_catalog.now() >= v_started_at + pg_catalog.make_interval(hours => v_max_hours) THEN
      RETURN pg_catalog.jsonb_build_object('active', false, 'reason', 'SESSION_EXPIRED');
    END IF;

    INSERT INTO public.session_activity (session_id, user_id, started_at, last_seen_at, expires_at)
    VALUES (
      v_sid,
      v_uid,
      pg_catalog.now(),
      pg_catalog.now(),
      v_started_at + pg_catalog.make_interval(hours => v_max_hours)
    )
    ON CONFLICT (session_id) DO NOTHING
    RETURNING * INTO v_row;

    -- Handle race or pre-existing row owned by someone else.
    IF NOT FOUND THEN
      SELECT * INTO v_row FROM public.session_activity sa WHERE sa.session_id = v_sid;
      IF v_row.user_id IS DISTINCT FROM v_uid THEN
        RETURN pg_catalog.jsonb_build_object('active', false, 'reason', 'FORBIDDEN');
      END IF;
    END IF;
  END IF;

  -- Never revive a revoked or expired session!
  IF v_row.revoked = true OR pg_catalog.now() >= v_row.expires_at THEN
    RETURN pg_catalog.jsonb_build_object('active', false, 'reason', 'SESSION_EXPIRED');
  END IF;

  IF v_row.last_seen_at <= (pg_catalog.now() - pg_catalog.make_interval(mins => v_idle_mins))
     AND NOT (v_role = 'vit_student'::public.app_role AND app_private.has_active_graded_attempt(v_uid)) THEN
    UPDATE public.session_activity
    SET revoked = true, revoked_reason = 'idle_timeout'
    WHERE session_id = v_sid AND user_id = v_uid;
    RETURN pg_catalog.jsonb_build_object('active', false, 'reason', 'SESSION_EXPIRED');
  END IF;

  -- Rate-limit writes to at most once every 30 seconds.
  IF v_row.last_seen_at < pg_catalog.now() - interval '30 seconds' THEN
    UPDATE public.session_activity
    SET last_seen_at = pg_catalog.now()
    WHERE session_id = v_sid AND user_id = v_uid;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'active', true,
    'expires_at', v_row.expires_at,
    'idle_timeout_seconds', v_idle_mins * 60
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_consent(
  p_privacy boolean,
  p_ai boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  UPDATE public.profiles p
  SET
    privacy_accepted_at = CASE
      WHEN p_privacy = true AND p.privacy_accepted_at IS NULL THEN pg_catalog.now()
      ELSE p.privacy_accepted_at
    END,
    ai_consent_at = CASE
      WHEN p_ai = true THEN COALESCE(p.ai_consent_at, pg_catalog.now())
      WHEN p_ai = false THEN NULL
      ELSE p.ai_consent_at
    END
  WHERE p.id = v_uid;

  RETURN pg_catalog.jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_public_flags()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT app_private.is_active_user() THEN
    RAISE EXCEPTION 'UNAUTHORIZED' USING ERRCODE = '42501';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'general_learner_enabled', app_private.get_setting_bool('general_learner_enabled', false),
    'ai_evaluation_enabled', app_private.get_setting_bool('ai_evaluation_enabled', false),
    'student_idle_minutes', app_private.get_setting_int('student_idle_minutes', 15),
    'staff_idle_minutes', app_private.get_setting_int('staff_idle_minutes', 10)
  );
END;
$$;

-- ============================================================================
-- 4. Assessment & Integrity RPCs
-- ============================================================================

CREATE OR REPLACE FUNCTION app_private.submit_attempt_internal(
  p_attempt_id uuid,
  p_reason text,
  p_actor_id uuid,
  p_bypass_auth boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_attempt public.test_attempts%ROWTYPE;
  v_test public.tests%ROWTYPE;
  v_q RECORD;
  v_resp_answer jsonb;
  v_auto_marks numeric(6,2);
  v_total_auto numeric(7,2) := 0;
  v_max_score numeric(7,2) := 0;
  v_new_status public.attempt_status;
  v_ai_enabled boolean;
  v_student_ai_consent boolean;
  v_teacher RECORD;
  v_resp_id uuid;
BEGIN
  SELECT * INTO v_attempt
  FROM public.test_attempts ta
  WHERE ta.id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF NOT p_bypass_auth AND v_attempt.student_id IS DISTINCT FROM p_actor_id THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  -- Idempotent: return existing terminal status without double-grading.
  IF v_attempt.status NOT IN ('in_progress'::public.attempt_status, 'reopened'::public.attempt_status) THEN
    SELECT * INTO v_test FROM public.tests t WHERE t.id = v_attempt.test_id;
    IF v_attempt.mode = 'practice'::public.test_mode OR v_test.results_published_at IS NOT NULL THEN
      RETURN pg_catalog.jsonb_build_object(
        'status', v_attempt.status,
        'score', v_attempt.score,
        'max_score', v_attempt.max_score,
        'submitted_at', v_attempt.submitted_at,
        'results_published', true
      );
    END IF;
    RETURN pg_catalog.jsonb_build_object(
      'status', v_attempt.status,
      'submitted_at', v_attempt.submitted_at,
      'results_published', false
    );
  END IF;

  SELECT * INTO v_test FROM public.tests t WHERE t.id = v_attempt.test_id;
  v_ai_enabled := app_private.get_setting_bool('ai_evaluation_enabled', false);
  SELECT (p.ai_consent_at IS NOT NULL) INTO v_student_ai_consent
  FROM public.profiles p WHERE p.id = v_attempt.student_id;

  -- Grade all objective questions atomically.
  FOR v_q IN
    SELECT q.id, q.type, q.marks, q.config, ak.correct, ak.accepted_alternatives
    FROM public.questions q
    LEFT JOIN public.answer_keys ak ON ak.question_id = q.id
    WHERE q.test_id = v_attempt.test_id
      AND q.deleted_at IS NULL
    ORDER BY q.position
  LOOP
    v_max_score := v_max_score + v_q.marks;
    SELECT r.answer INTO v_resp_answer
    FROM public.responses r
    WHERE r.attempt_id = v_attempt.id
      AND r.question_id = v_q.id;

    v_auto_marks := app_private.grade_objective_question(
      v_q.type,
      v_resp_answer,
      v_q.correct,
      v_q.accepted_alternatives,
      v_q.marks,
      v_q.config
    );

    INSERT INTO public.responses (attempt_id, question_id, answer, auto_marks, final_marks, saved_at)
    VALUES (
      v_attempt.id,
      v_q.id,
      COALESCE(v_resp_answer, 'null'::jsonb),
      v_auto_marks,
      v_auto_marks,
      pg_catalog.now()
    )
    ON CONFLICT (attempt_id, question_id) DO UPDATE
    SET
      auto_marks = EXCLUDED.auto_marks,
      final_marks = COALESCE(public.responses.teacher_marks, EXCLUDED.auto_marks, public.responses.ai_marks)
    RETURNING id INTO v_resp_id;

    IF v_auto_marks IS NOT NULL THEN
      v_total_auto := v_total_auto + v_auto_marks;
    ELSIF v_ai_enabled AND v_student_ai_consent AND v_resp_answer IS NOT NULL AND v_resp_answer <> 'null'::jsonb THEN
      INSERT INTO public.ai_jobs (response_id, status)
      VALUES (v_resp_id, 'queued'::public.job_status);
    END IF;
  END LOOP;

  v_new_status := CASE
    WHEN p_reason IN ('deadline_expired', 'third_violation') THEN 'auto_submitted'::public.attempt_status
    ELSE 'submitted'::public.attempt_status
  END;

  UPDATE public.test_attempts
  SET
    status = v_new_status,
    submitted_at = pg_catalog.now(),
    submit_reason = pg_catalog.left(COALESCE(NULLIF(p_reason, ''), 'student_submit'), 64),
    score = v_total_auto,
    max_score = v_max_score
  WHERE id = v_attempt.id;

  IF v_attempt.mode = 'graded'::public.test_mode THEN
    PERFORM app_private.log_audit(
      p_actor_id,
      'attempt_submitted',
      'test_attempts',
      v_attempt.id::text,
      pg_catalog.jsonb_build_object('status', v_attempt.status),
      pg_catalog.jsonb_build_object('status', v_new_status, 'reason', p_reason)
    );

    FOR v_teacher IN
      SELECT DISTINCT ct.teacher_id
      FROM public.test_classes tc
      JOIN public.class_teachers ct ON ct.class_id = tc.class_id
      JOIN public.enrolments e ON e.class_id = tc.class_id AND e.student_id = v_attempt.student_id
      WHERE tc.test_id = v_attempt.test_id
    LOOP
      INSERT INTO public.notifications (user_id, type, payload, dedup_key)
      VALUES (
        v_teacher.teacher_id,
        'graded_attempt_submitted',
        pg_catalog.jsonb_build_object(
          'test_id', v_attempt.test_id,
          'attempt_id', v_attempt.id,
          'reason', p_reason
        ),
        'attempt_submit:' || v_attempt.id::text || ':' || v_teacher.teacher_id::text
      )
      ON CONFLICT (dedup_key) DO NOTHING;
    END LOOP;

    RETURN pg_catalog.jsonb_build_object(
      'status', v_new_status,
      'submitted_at', pg_catalog.now(),
      'results_published', false
    );
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'status', v_new_status,
    'score', v_total_auto,
    'max_score', v_max_score,
    'submitted_at', pg_catalog.now(),
    'results_published', true
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.start_attempt(
  p_test_id uuid,
  p_client_env jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sid uuid := app_private.jwt_session_id();
  v_role public.app_role;
  v_test public.tests%ROWTYPE;
  v_attempt public.test_attempts%ROWTYPE;
  v_next_no integer;
  v_deadline timestamptz;
  v_q_order jsonb;
  v_questions jsonb;
  v_saved jsonb;
  v_desktop_ok boolean;
  v_inserted boolean := false;
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  v_role := app_private.current_role();
  IF v_role NOT IN ('vit_student'::public.app_role, 'general_learner'::public.app_role) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_test
  FROM public.tests t
  WHERE t.id = p_test_id
    AND t.status = 'published'::public.content_status
    AND t.deleted_at IS NULL;

  IF NOT FOUND OR NOT app_private.can_read_test(p_test_id) THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_test.mode = 'graded'::public.test_mode THEN
    IF v_role <> 'vit_student'::public.app_role THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    IF v_test.opens_at IS NOT NULL AND pg_catalog.now() < v_test.opens_at THEN
      RAISE EXCEPTION 'CONFLICT: test has not opened yet' USING ERRCODE = '55000';
    END IF;
    IF v_test.closes_at IS NOT NULL AND pg_catalog.now() > v_test.closes_at THEN
      RAISE EXCEPTION 'DEADLINE_PASSED' USING ERRCODE = '55000';
    END IF;

    -- Approved decision: graded tests are laptop/desktop only.
    v_desktop_ok := app_private.parse_bool_safe(p_client_env ->> 'desktop_fullscreen_supported', false);
    IF NOT v_desktop_ok THEN
      RAISE EXCEPTION 'DESKTOP_REQUIRED' USING ERRCODE = '22023';
    END IF;

    v_deadline := LEAST(
      pg_catalog.now() + pg_catalog.make_interval(mins => v_test.duration_minutes),
      COALESCE(v_test.closes_at, 'infinity'::timestamptz)
    );

    -- Build deterministic or shuffled question order (zero answer keys).
    IF v_test.shuffle THEN
      SELECT COALESCE(pg_catalog.jsonb_agg(q.id ORDER BY pg_catalog.random()), '[]'::jsonb)
      INTO v_q_order
      FROM public.questions q
      WHERE q.test_id = v_test.id AND q.deleted_at IS NULL;
    ELSE
      SELECT COALESCE(pg_catalog.jsonb_agg(q.id ORDER BY q.position, q.created_at), '[]'::jsonb)
      INTO v_q_order
      FROM public.questions q
      WHERE q.test_id = v_test.id AND q.deleted_at IS NULL;
    END IF;

    -- Atomic single-graded-attempt guard (safe under 10+ parallel requests).
    INSERT INTO public.test_attempts (
      test_id, student_id, mode, attempt_no, status, active_session_id,
      started_at, deadline_at, question_order, test_version
    )
    VALUES (
      v_test.id, v_uid, 'graded'::public.test_mode, 1, 'in_progress'::public.attempt_status, v_sid,
      pg_catalog.now(), v_deadline, v_q_order, v_test.version
    )
    ON CONFLICT (test_id, student_id) WHERE mode = 'graded' DO NOTHING
    RETURNING * INTO v_attempt;

    IF FOUND THEN
      v_inserted := true;
    ELSE
      SELECT * INTO v_attempt
      FROM public.test_attempts ta
      WHERE ta.test_id = v_test.id
        AND ta.student_id = v_uid
        AND ta.mode = 'graded'::public.test_mode;

      -- Allow idempotent resume ONLY from same active session while attempt is still open.
      IF v_attempt.status NOT IN ('in_progress'::public.attempt_status, 'reopened'::public.attempt_status)
         OR pg_catalog.now() > v_attempt.deadline_at
         OR (v_attempt.active_session_id IS NOT NULL AND v_attempt.active_session_id IS DISTINCT FROM v_sid) THEN
        RAISE EXCEPTION 'CONFLICT: graded attempt already exists or is locked to another session'
          USING ERRCODE = '23505';
      END IF;

      -- If reopened by teacher, bind current session once.
      IF v_attempt.active_session_id IS NULL THEN
        UPDATE public.test_attempts
        SET active_session_id = v_sid
        WHERE id = v_attempt.id
        RETURNING * INTO v_attempt;
      END IF;
    END IF;

    IF v_inserted THEN
      UPDATE public.tests
      SET locked_at = COALESCE(locked_at, pg_catalog.now())
      WHERE id = v_test.id;

      PERFORM app_private.log_audit(
        v_uid,
        'graded_attempt_started',
        'test_attempts',
        v_attempt.id::text,
        NULL,
        pg_catalog.jsonb_build_object('test_id', v_test.id, 'deadline_at', v_attempt.deadline_at)
      );
    END IF;
  ELSE
    -- Practice mode: allow multiple attempts, serialize numbering per (test, student).
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_test.id::text || ':' || v_uid::text, 0));

    SELECT COALESCE(max(ta.attempt_no), 0) + 1 INTO v_next_no
    FROM public.test_attempts ta
    WHERE ta.test_id = v_test.id
      AND ta.student_id = v_uid;

    IF v_test.shuffle THEN
      SELECT COALESCE(pg_catalog.jsonb_agg(q.id ORDER BY pg_catalog.random()), '[]'::jsonb)
      INTO v_q_order
      FROM public.questions q
      WHERE q.test_id = v_test.id AND q.deleted_at IS NULL;
    ELSE
      SELECT COALESCE(pg_catalog.jsonb_agg(q.id ORDER BY q.position, q.created_at), '[]'::jsonb)
      INTO v_q_order
      FROM public.questions q
      WHERE q.test_id = v_test.id AND q.deleted_at IS NULL;
    END IF;

    v_deadline := pg_catalog.now() + pg_catalog.make_interval(mins => v_test.duration_minutes);

    INSERT INTO public.test_attempts (
      test_id, student_id, mode, attempt_no, status, active_session_id,
      started_at, deadline_at, question_order, test_version
    )
    VALUES (
      v_test.id, v_uid, 'practice'::public.test_mode, v_next_no, 'in_progress'::public.attempt_status, v_sid,
      pg_catalog.now(), v_deadline, v_q_order, v_test.version
    )
    RETURNING * INTO v_attempt;
  END IF;

  -- Return questions WITHOUT answer_keys or rubric fields.
  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', q.id,
        'type', q.type,
        'prompt', q.prompt,
        'marks', q.marks,
        'position', q.position,
        'difficulty', q.difficulty,
        'config_public', pg_catalog.jsonb_build_object(
          'case_sensitive', COALESCE((q.config ->> 'case_sensitive')::boolean, true),
          'accept_ascii_umlauts', COALESCE((q.config ->> 'accept_ascii_umlauts')::boolean, true),
          'media_path', q.config ->> 'media_path'
        ),
        'options', COALESCE(
          (
            SELECT pg_catalog.jsonb_agg(
              pg_catalog.jsonb_build_object('id', qo.id, 'text', qo.text, 'position', qo.position)
              ORDER BY qo.position
            )
            FROM public.question_options qo
            WHERE qo.question_id = q.id
          ),
          '[]'::jsonb
        )
      )
      ORDER BY q.position, q.created_at
    ),
    '[]'::jsonb
  ) INTO v_questions
  FROM public.questions q
  WHERE q.test_id = v_test.id
    AND q.deleted_at IS NULL;

  SELECT COALESCE(
    pg_catalog.jsonb_object_agg(r.question_id::text, r.answer),
    '{}'::jsonb
  ) INTO v_saved
  FROM public.responses r
  WHERE r.attempt_id = v_attempt.id;

  RETURN pg_catalog.jsonb_build_object(
    'attempt_id', v_attempt.id,
    'test_version', v_attempt.test_version,
    'mode', v_attempt.mode,
    'started_at', v_attempt.started_at,
    'deadline_at', v_attempt.deadline_at,
    'active_session_id', v_attempt.active_session_id,
    'question_order', v_attempt.question_order,
    'questions', v_questions,
    'saved_responses', v_saved
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.save_response(
  p_attempt_id uuid,
  p_question_id uuid,
  p_answer jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sid uuid := app_private.jwt_session_id();
  v_attempt public.test_attempts%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  IF p_answer IS NOT NULL AND pg_catalog.octet_length(p_answer::text) > 16384 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: answer payload too large' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_attempt
  FROM public.test_attempts ta
  WHERE ta.id = p_attempt_id
  FOR SHARE;

  IF NOT FOUND OR v_attempt.student_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF v_attempt.status NOT IN ('in_progress'::public.attempt_status, 'reopened'::public.attempt_status) THEN
    RAISE EXCEPTION 'CONFLICT: attempt is closed' USING ERRCODE = '55000';
  END IF;

  IF pg_catalog.now() > v_attempt.deadline_at THEN
    RAISE EXCEPTION 'DEADLINE_PASSED' USING ERRCODE = '55000';
  END IF;

  IF v_attempt.mode = 'graded'::public.test_mode
     AND v_attempt.active_session_id IS NOT NULL
     AND v_attempt.active_session_id IS DISTINCT FROM v_sid THEN
    RAISE EXCEPTION 'FORBIDDEN: session mismatch' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.questions q
    WHERE q.id = p_question_id
      AND q.test_id = v_attempt.test_id
      AND q.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: question does not belong to attempt' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.responses (attempt_id, question_id, answer, saved_at)
  VALUES (p_attempt_id, p_question_id, COALESCE(p_answer, 'null'::jsonb), pg_catalog.now())
  ON CONFLICT (attempt_id, question_id) DO UPDATE
  SET answer = EXCLUDED.answer, saved_at = pg_catalog.now();

  RETURN pg_catalog.jsonb_build_object('saved_at', pg_catalog.now());
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_attempt(
  p_attempt_id uuid,
  p_reason text DEFAULT 'student_submit'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  -- Clamp client-supplied reason to safe enum-like label.
  RETURN app_private.submit_attempt_internal(
    p_attempt_id,
    CASE WHEN p_reason = 'student_submit' THEN 'student_submit' ELSE 'student_submit' END,
    v_uid,
    false
  );
END;
$$;

-- Safe read RPCs for marks/scores (column-level SELECT is revoked from authenticated).
CREATE OR REPLACE FUNCTION public.get_my_attempts(p_test_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  RETURN COALESCE(
    (
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', ta.id,
          'test_id', ta.test_id,
          'mode', ta.mode,
          'attempt_no', ta.attempt_no,
          'status', ta.status,
          'started_at', ta.started_at,
          'deadline_at', ta.deadline_at,
          'submitted_at', ta.submitted_at,
          'results_published', (ta.mode = 'practice'::public.test_mode OR t.results_published_at IS NOT NULL),
          'score', CASE WHEN ta.mode = 'practice'::public.test_mode OR t.results_published_at IS NOT NULL THEN ta.score ELSE NULL END,
          'max_score', CASE WHEN ta.mode = 'practice'::public.test_mode OR t.results_published_at IS NOT NULL THEN ta.max_score ELSE NULL END
        )
        ORDER BY ta.started_at DESC
      )
      FROM public.test_attempts ta
      JOIN public.tests t ON t.id = ta.test_id
      WHERE ta.student_id = v_uid
        AND (p_test_id IS NULL OR ta.test_id = p_test_id)
    ),
    '[]'::jsonb
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_attempt_results(p_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_attempt public.test_attempts%ROWTYPE;
  v_published boolean;
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_attempt FROM public.test_attempts ta WHERE ta.id = p_attempt_id;
  IF NOT FOUND OR v_attempt.student_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT (v_attempt.mode = 'practice'::public.test_mode OR t.results_published_at IS NOT NULL)
  INTO v_published
  FROM public.tests t WHERE t.id = v_attempt.test_id;

  IF NOT v_published THEN
    RETURN pg_catalog.jsonb_build_object(
      'attempt_id', v_attempt.id,
      'status', v_attempt.status,
      'submitted_at', v_attempt.submitted_at,
      'results_published', false
    );
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'attempt_id', v_attempt.id,
    'status', v_attempt.status,
    'submitted_at', v_attempt.submitted_at,
    'results_published', true,
    'score', v_attempt.score,
    'max_score', v_attempt.max_score,
    'responses', COALESCE(
      (
        SELECT pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'question_id', r.question_id,
            'answer', r.answer,
            'final_marks', r.final_marks,
            'feedback', r.feedback
          )
        )
        FROM public.responses r
        WHERE r.attempt_id = v_attempt.id
      ),
      '[]'::jsonb
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_class_attempts(p_class_id uuid, p_test_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (app_private.is_admin_aal2() OR app_private.teaches_class(p_class_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  RETURN COALESCE(
    (
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'attempt_id', ta.id,
          'student_id', ta.student_id,
          'student_name', p.full_name,
          'attempt_no', ta.attempt_no,
          'status', ta.status,
          'started_at', ta.started_at,
          'submitted_at', ta.submitted_at,
          'submit_reason', ta.submit_reason,
          'score', ta.score,
          'max_score', ta.max_score,
          'violation_count', (
            SELECT count(*) FROM public.violations v
            WHERE v.attempt_id = ta.id AND v.counted = true
          )
        )
        ORDER BY p.full_name, ta.attempt_no DESC
      )
      FROM public.test_attempts ta
      JOIN public.enrolments e ON e.student_id = ta.student_id AND e.class_id = p_class_id
      JOIN public.profiles p ON p.id = ta.student_id
      WHERE ta.test_id = p_test_id
    ),
    '[]'::jsonb
  );
END;
$$;

-- Practice mode instant check ONLY; strictly blocked during active graded attempts.
CREATE OR REPLACE FUNCTION public.check_practice_answer(
  p_attempt_id uuid,
  p_question_id uuid,
  p_answer jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_attempt public.test_attempts%ROWTYPE;
  v_q RECORD;
  v_marks numeric(6,2);
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  IF app_private.has_active_graded_attempt(v_uid) THEN
    RAISE EXCEPTION 'ASSESSMENT_LOCKED' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_attempt FROM public.test_attempts ta WHERE ta.id = p_attempt_id;
  IF NOT FOUND OR v_attempt.student_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF v_attempt.mode <> 'practice'::public.test_mode THEN
    RAISE EXCEPTION 'FORBIDDEN: practice mode only' USING ERRCODE = '42501';
  END IF;

  SELECT q.id, q.type, q.marks, q.config, ak.correct, ak.accepted_alternatives, ak.explanation
  INTO v_q
  FROM public.questions q
  JOIN public.answer_keys ak ON ak.question_id = q.id
  WHERE q.id = p_question_id
    AND q.test_id = v_attempt.test_id
    AND q.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  v_marks := app_private.grade_objective_question(
    v_q.type, p_answer, v_q.correct, v_q.accepted_alternatives, v_q.marks, v_q.config
  );

  RETURN pg_catalog.jsonb_build_object(
    'is_correct', (v_marks IS NOT NULL AND v_marks = v_q.marks),
    'marks_awarded', COALESCE(v_marks, 0),
    'max_marks', v_q.marks,
    'explanation', v_q.explanation
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_violation(
  p_attempt_id uuid,
  p_event_id text,
  p_type public.violation_type,
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sid uuid := app_private.jwt_session_id();
  v_attempt public.test_attempts%ROWTYPE;
  v_existing public.violations%ROWTYPE;
  v_last_counted timestamptz;
  v_counted boolean;
  v_count integer;
  v_teacher RECORD;
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  IF p_event_id IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_event_id)) NOT BETWEEN 8 AND 100 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: invalid event_id' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_attempt
  FROM public.test_attempts ta
  WHERE ta.id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND OR v_attempt.student_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF v_attempt.mode <> 'graded'::public.test_mode THEN
    RETURN pg_catalog.jsonb_build_object('warning_no', 0, 'counted', false, 'auto_submitted', false);
  END IF;

  IF v_attempt.active_session_id IS NOT NULL AND v_attempt.active_session_id IS DISTINCT FROM v_sid THEN
    RAISE EXCEPTION 'FORBIDDEN: session mismatch' USING ERRCODE = '42501';
  END IF;

  -- Idempotency check on event_id.
  SELECT * INTO v_existing FROM public.violations v WHERE v.event_id = p_event_id;
  IF FOUND THEN
    SELECT count(*) INTO v_count
    FROM public.violations v WHERE v.attempt_id = p_attempt_id AND v.counted = true;
    RETURN pg_catalog.jsonb_build_object(
      'warning_no', v_count,
      'counted', v_existing.counted,
      'auto_submitted', (v_count >= 3),
      'sign_out', (v_count >= 3)
    );
  END IF;

  IF v_attempt.status NOT IN ('in_progress'::public.attempt_status, 'reopened'::public.attempt_status) THEN
    SELECT count(*) INTO v_count
    FROM public.violations v WHERE v.attempt_id = p_attempt_id AND v.counted = true;
    RETURN pg_catalog.jsonb_build_object('warning_no', v_count, 'counted', false, 'auto_submitted', true);
  END IF;

  -- 3-second deduplication window based on last counted violation.
  SELECT max(v.occurred_at) INTO v_last_counted
  FROM public.violations v
  WHERE v.attempt_id = p_attempt_id AND v.counted = true;

  v_counted := (v_last_counted IS NULL OR pg_catalog.now() - v_last_counted >= interval '3 seconds');

  INSERT INTO public.violations (attempt_id, event_id, type, counted, occurred_at, details)
  VALUES (p_attempt_id, pg_catalog.btrim(p_event_id), p_type, v_counted, pg_catalog.now(), COALESCE(p_details, '{}'::jsonb));

  SELECT count(*) INTO v_count
  FROM public.violations v
  WHERE v.attempt_id = p_attempt_id AND v.counted = true;

  IF v_counted AND v_count >= 3 THEN
    PERFORM app_private.submit_attempt_internal(p_attempt_id, 'third_violation', v_uid, true);

    UPDATE public.session_activity
    SET revoked = true, revoked_reason = 'third_violation'
    WHERE session_id = v_sid AND user_id = v_uid;

    PERFORM app_private.log_security_event(
      v_uid,
      'graded_test_third_violation',
      pg_catalog.jsonb_build_object('attempt_id', p_attempt_id, 'type', p_type)
    );

    FOR v_teacher IN
      SELECT DISTINCT ct.teacher_id
      FROM public.test_classes tc
      JOIN public.class_teachers ct ON ct.class_id = tc.class_id
      JOIN public.enrolments e ON e.class_id = tc.class_id AND e.student_id = v_uid
      WHERE tc.test_id = v_attempt.test_id
    LOOP
      INSERT INTO public.notifications (user_id, type, payload, dedup_key)
      VALUES (
        v_teacher.teacher_id,
        'violation_auto_submit',
        pg_catalog.jsonb_build_object('attempt_id', p_attempt_id, 'test_id', v_attempt.test_id),
        'violation3:' || p_attempt_id::text || ':' || v_teacher.teacher_id::text
      )
      ON CONFLICT (dedup_key) DO NOTHING;
    END LOOP;

    RETURN pg_catalog.jsonb_build_object(
      'warning_no', v_count,
      'counted', true,
      'auto_submitted', true,
      'sign_out', true
    );
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'warning_no', v_count,
    'counted', v_counted,
    'auto_submitted', false,
    'sign_out', false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reopen_attempt(
  p_attempt_id uuid,
  p_extra_minutes integer,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_attempt public.test_attempts%ROWTYPE;
  v_new_deadline timestamptz;
BEGIN
  IF v_uid IS NULL OR NOT (app_private.is_admin_aal2() OR app_private.teaches_attempt(p_attempt_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_extra_minutes IS NULL OR p_extra_minutes NOT BETWEEN 1 AND 180 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: extra_minutes must be 1..180' USING ERRCODE = '22023';
  END IF;
  IF p_reason IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_reason)) < 10 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: written reason (min 10 chars) required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_attempt FROM public.test_attempts ta WHERE ta.id = p_attempt_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  v_new_deadline := pg_catalog.now() + pg_catalog.make_interval(mins => p_extra_minutes);

  UPDATE public.test_attempts
  SET
    status = 'reopened'::public.attempt_status,
    deadline_at = v_new_deadline,
    active_session_id = NULL,
    reopened_by = v_uid,
    reopen_reason = pg_catalog.btrim(p_reason)
  WHERE id = p_attempt_id;

  PERFORM app_private.log_audit(
    v_uid,
    'attempt_reopened',
    'test_attempts',
    p_attempt_id::text,
    pg_catalog.jsonb_build_object('status', v_attempt.status, 'deadline_at', v_attempt.deadline_at),
    pg_catalog.jsonb_build_object('status', 'reopened', 'deadline_at', v_new_deadline, 'reason', pg_catalog.btrim(p_reason))
  );

  INSERT INTO public.notifications (user_id, type, payload)
  VALUES (
    v_attempt.student_id,
    'attempt_reopened',
    pg_catalog.jsonb_build_object('attempt_id', p_attempt_id, 'test_id', v_attempt.test_id, 'deadline_at', v_new_deadline)
  );

  RETURN pg_catalog.jsonb_build_object('status', 'reopened', 'deadline_at', v_new_deadline);
END;
$$;

-- ============================================================================
-- 5. Assignments, Grades, Publish & Review RPCs
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_submission(
  p_assignment_id uuid,
  p_files jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_assignment public.assignments%ROWTYPE;
  v_class_id uuid;
  v_is_late boolean;
  v_next_ver integer;
  v_sub_id uuid;
  v_file jsonb;
  v_ext text;
  v_mime text;
  v_size bigint;
  v_max_size bigint;
  v_targets jsonb := '[]'::jsonb;
  v_path text;
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;

  IF app_private.current_role() <> 'vit_student'::public.app_role THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_assignment
  FROM public.assignments a
  WHERE a.id = p_assignment_id
    AND a.status = 'published'::public.content_status
    AND a.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT ac.class_id INTO v_class_id
  FROM public.assignment_classes ac
  JOIN public.enrolments e ON e.class_id = ac.class_id
  WHERE ac.assignment_id = p_assignment_id
    AND e.student_id = v_uid
    AND e.status = 'active'::public.enrolment_status
  LIMIT 1;

  IF v_class_id IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  v_is_late := (pg_catalog.now() > v_assignment.due_at);
  IF v_is_late AND NOT v_assignment.allow_late THEN
    RAISE EXCEPTION 'DEADLINE_PASSED' USING ERRCODE = '55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.submissions s
    JOIN public.grades g ON g.submission_id = s.id
    WHERE s.assignment_id = p_assignment_id
      AND s.student_id = v_uid
      AND g.published_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'CONFLICT: assignment already graded' USING ERRCODE = '55000';
  END IF;

  IF p_files IS NULL OR jsonb_typeof(p_files) <> 'array' OR pg_catalog.jsonb_array_length(p_files) NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: provide 1 to 5 files' USING ERRCODE = '22023';
  END IF;

  -- Serialize submission versioning per (assignment, student).
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_assignment_id::text || ':' || v_uid::text, 1));
  SELECT COALESCE(max(s.version), 0) + 1 INTO v_next_ver
  FROM public.submissions s
  WHERE s.assignment_id = p_assignment_id AND s.student_id = v_uid;

  INSERT INTO public.submissions (assignment_id, student_id, version, status, is_late)
  VALUES (p_assignment_id, v_uid, v_next_ver, 'draft'::public.submission_status, v_is_late)
  RETURNING id INTO v_sub_id;

  FOR v_file IN SELECT * FROM pg_catalog.jsonb_array_elements(p_files) LOOP
    v_ext := pg_catalog.lower(COALESCE(v_file ->> 'ext', ''));
    v_mime := pg_catalog.lower(COALESCE(v_file ->> 'mime', ''));
    v_size := COALESCE((v_file ->> 'size_bytes')::bigint, 0);

    IF NOT (v_ext = ANY(v_assignment.allowed_types)) THEN
      RAISE EXCEPTION 'UPLOAD_INVALID: file type not allowed' USING ERRCODE = '22023';
    END IF;

    v_max_size := CASE
      WHEN v_ext IN ('jpg', 'png', 'webp') THEN 5242880
      WHEN v_ext IN ('pdf', 'docx') THEN 10485760
      WHEN v_ext IN ('mp3', 'm4a') THEN 20971520
      ELSE 0
    END;

    IF v_size <= 0 OR v_size > v_max_size THEN
      RAISE EXCEPTION 'UPLOAD_INVALID: file size out of range' USING ERRCODE = '22023';
    END IF;

    IF NOT (
      (v_ext = 'pdf' AND v_mime = 'application/pdf')
      OR (v_ext = 'jpg' AND v_mime = 'image/jpeg')
      OR (v_ext = 'png' AND v_mime = 'image/png')
      OR (v_ext = 'webp' AND v_mime = 'image/webp')
      OR (v_ext = 'docx' AND v_mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
      OR (v_ext = 'mp3' AND v_mime = 'audio/mpeg')
      OR (v_ext = 'm4a' AND v_mime IN ('audio/mp4', 'audio/x-m4a'))
    ) THEN
      RAISE EXCEPTION 'UPLOAD_INVALID: mime mismatch' USING ERRCODE = '22023';
    END IF;

    v_path := pg_catalog.format(
      'classes/%s/assignments/%s/students/%s/%s/%s.%s',
      v_class_id, p_assignment_id, v_uid, v_sub_id, pg_catalog.gen_random_uuid(), v_ext
    );

    v_targets := v_targets || pg_catalog.jsonb_build_object(
      'storage_path', v_path,
      'bucket', 'submissions',
      'mime', v_mime,
      'max_bytes', v_max_size
    );
  END LOOP;

  RETURN pg_catalog.jsonb_build_object(
    'submission_id', v_sub_id,
    'version', v_next_ver,
    'is_late', v_is_late,
    'upload_targets', v_targets
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_grade(
  p_submission_id uuid DEFAULT NULL,
  p_response_id uuid DEFAULT NULL,
  p_final_marks numeric DEFAULT NULL,
  p_feedback text DEFAULT NULL,
  p_publish boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_max numeric(6,2);
  v_student_id uuid;
  v_before jsonb;
  v_attempt_id uuid;
  v_new_total numeric(7,2);
BEGIN
  IF v_uid IS NULL OR pg_catalog.num_nonnulls(p_submission_id, p_response_id) <> 1 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: provide exactly one target' USING ERRCODE = '22023';
  END IF;
  IF p_final_marks IS NULL OR p_final_marks < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: invalid marks' USING ERRCODE = '22023';
  END IF;
  IF p_feedback IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_feedback)) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: feedback required' USING ERRCODE = '22023';
  END IF;

  IF p_submission_id IS NOT NULL THEN
    IF NOT (app_private.is_admin_aal2() OR app_private.teaches_submission(p_submission_id)) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    SELECT a.max_marks, s.student_id INTO v_max, v_student_id
    FROM public.submissions s
    JOIN public.assignments a ON a.id = s.assignment_id
    WHERE s.id = p_submission_id;

    IF p_final_marks > v_max THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: marks exceed max_marks' USING ERRCODE = '22023';
    END IF;

    SELECT pg_catalog.to_jsonb(g) INTO v_before
    FROM public.grades g WHERE g.submission_id = p_submission_id;

    INSERT INTO public.grades (submission_id, final_marks, feedback, approved_by, published_at)
    VALUES (
      p_submission_id, p_final_marks, pg_catalog.btrim(p_feedback), v_uid,
      CASE WHEN p_publish THEN pg_catalog.now() ELSE NULL END
    )
    ON CONFLICT (submission_id) DO UPDATE
    SET
      final_marks = EXCLUDED.final_marks,
      feedback = EXCLUDED.feedback,
      approved_by = v_uid,
      published_at = CASE WHEN p_publish THEN COALESCE(public.grades.published_at, pg_catalog.now()) ELSE public.grades.published_at END;

    UPDATE public.submissions SET status = 'graded'::public.submission_status WHERE id = p_submission_id;

    PERFORM app_private.log_audit(
      v_uid, 'grade_approved', 'grades', p_submission_id::text, v_before,
      pg_catalog.jsonb_build_object('final_marks', p_final_marks, 'published', p_publish)
    );

    IF p_publish THEN
      INSERT INTO public.notifications (user_id, type, payload, dedup_key)
      VALUES (
        v_student_id, 'grade_published',
        pg_catalog.jsonb_build_object('submission_id', p_submission_id),
        'grade_pub:' || p_submission_id::text
      )
      ON CONFLICT (dedup_key) DO NOTHING;
    END IF;

    RETURN pg_catalog.jsonb_build_object('ok', true, 'submission_id', p_submission_id, 'published', p_publish);
  END IF;

  -- Response-level mark override / approval.
  SELECT r.attempt_id, q.marks, pg_catalog.to_jsonb(r) INTO v_attempt_id, v_max, v_before
  FROM public.responses r
  JOIN public.questions q ON q.id = r.question_id
  WHERE r.id = p_response_id;

  IF v_attempt_id IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
  IF NOT (app_private.is_admin_aal2() OR app_private.teaches_attempt(v_attempt_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  IF p_final_marks > v_max THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: marks exceed question marks' USING ERRCODE = '22023';
  END IF;

  UPDATE public.responses
  SET
    teacher_marks = p_final_marks,
    final_marks = p_final_marks,
    feedback = pg_catalog.btrim(p_feedback)
  WHERE id = p_response_id;

  SELECT COALESCE(sum(r.final_marks), 0) INTO v_new_total
  FROM public.responses r WHERE r.attempt_id = v_attempt_id;

  UPDATE public.test_attempts
  SET score = v_new_total, status = 'graded'::public.attempt_status
  WHERE id = v_attempt_id;

  PERFORM app_private.log_audit(
    v_uid, 'response_grade_approved', 'responses', p_response_id::text, v_before,
    pg_catalog.jsonb_build_object('teacher_marks', p_final_marks, 'attempt_score', v_new_total)
  );

  RETURN pg_catalog.jsonb_build_object('ok', true, 'response_id', p_response_id, 'attempt_score', v_new_total);
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_results(p_test_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_count integer;
  v_stu RECORD;
BEGIN
  IF v_uid IS NULL OR NOT (app_private.is_admin_aal2() OR app_private.teaches_test(p_test_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  UPDATE public.tests
  SET results_published_at = COALESCE(results_published_at, pg_catalog.now())
  WHERE id = p_test_id;

  UPDATE public.test_attempts
  SET status = 'published'::public.attempt_status
  WHERE test_id = p_test_id
    AND mode = 'graded'::public.test_mode
    AND status IN ('submitted'::public.attempt_status, 'auto_submitted'::public.attempt_status, 'graded'::public.attempt_status);
  GET DIAGNOSTICS v_count = ROW_COUNT;

  FOR v_stu IN
    SELECT DISTINCT ta.student_id FROM public.test_attempts ta WHERE ta.test_id = p_test_id
  LOOP
    INSERT INTO public.notifications (user_id, type, payload, dedup_key)
    VALUES (
      v_stu.student_id, 'test_results_published',
      pg_catalog.jsonb_build_object('test_id', p_test_id),
      'test_pub:' || p_test_id::text || ':' || v_stu.student_id::text
    )
    ON CONFLICT (dedup_key) DO NOTHING;
  END LOOP;

  PERFORM app_private.log_audit(
    v_uid, 'results_published', 'tests', p_test_id::text, NULL,
    pg_catalog.jsonb_build_object('attempts_published', v_count)
  );

  RETURN pg_catalog.jsonb_build_object('ok', true, 'attempts_published', v_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.request_review(p_submission_id uuid, p_note text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sub public.submissions%ROWTYPE;
  v_teacher RECORD;
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;
  IF p_note IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_note)) NOT BETWEEN 5 AND 1000 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: review note must be 5..1000 chars' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_sub FROM public.submissions s WHERE s.id = p_submission_id FOR UPDATE;
  IF NOT FOUND OR v_sub.student_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  UPDATE public.submissions
  SET status = 'review_requested'::public.submission_status, review_request_note = pg_catalog.btrim(p_note)
  WHERE id = p_submission_id;

  FOR v_teacher IN
    SELECT DISTINCT ct.teacher_id
    FROM public.assignment_classes ac
    JOIN public.class_teachers ct ON ct.class_id = ac.class_id
    JOIN public.enrolments e ON e.class_id = ac.class_id AND e.student_id = v_uid
    WHERE ac.assignment_id = v_sub.assignment_id
  LOOP
    INSERT INTO public.notifications (user_id, type, payload, dedup_key)
    VALUES (
      v_teacher.teacher_id, 'review_requested',
      pg_catalog.jsonb_build_object('submission_id', p_submission_id, 'assignment_id', v_sub.assignment_id),
      'rev_req:' || p_submission_id::text || ':' || v_teacher.teacher_id::text
    )
    ON CONFLICT (dedup_key) DO NOTHING;
  END LOOP;

  PERFORM app_private.log_audit(v_uid, 'review_requested', 'submissions', p_submission_id::text, NULL,
    pg_catalog.jsonb_build_object('status', 'review_requested'));

  RETURN pg_catalog.jsonb_build_object('ok', true, 'status', 'review_requested');
END;
$$;

-- ============================================================================
-- 6. Classes, Analytics, Admin & Tutor Guard RPCs
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_class_join_code(
  p_class_id uuid,
  p_code text,
  p_enabled boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT (app_private.is_admin_aal2() OR app_private.teaches_class(p_class_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  IF p_enabled AND (p_code IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_code)) NOT BETWEEN 6 AND 32) THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: join code must be 6..32 chars' USING ERRCODE = '22023';
  END IF;

  UPDATE public.classes
  SET
    join_code_hash = CASE
      WHEN p_code IS NOT NULL AND pg_catalog.btrim(p_code) <> ''
        THEN extensions.crypt(pg_catalog.btrim(p_code), extensions.gen_salt('bf'))
      ELSE join_code_hash
    END,
    join_code_enabled = p_enabled
  WHERE id = p_class_id;

  PERFORM app_private.log_audit(v_uid, 'join_code_updated', 'classes', p_class_id::text, NULL,
    pg_catalog.jsonb_build_object('enabled', p_enabled));

  RETURN pg_catalog.jsonb_build_object('ok', true, 'enabled', p_enabled);
END;
$$;

CREATE OR REPLACE FUNCTION public.join_class(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_class_id uuid;
  v_clean_code text;
BEGIN
  IF v_uid IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;
  IF app_private.current_role() <> 'vit_student'::public.app_role THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  -- Server-side rate limit: 5 attempts per 10 minutes per user.
  IF NOT app_private.check_rate_limit('join_class:' || v_uid::text, 5, 600) THEN
    RAISE EXCEPTION 'RATE_LIMITED' USING ERRCODE = 'P0001';
  END IF;

  v_clean_code := pg_catalog.btrim(COALESCE(p_code, ''));
  IF pg_catalog.char_length(v_clean_code) NOT BETWEEN 6 AND 32 THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT c.id INTO v_class_id
  FROM public.classes c
  WHERE c.join_code_enabled = true
    AND c.deleted_at IS NULL
    AND c.join_code_hash IS NOT NULL
    AND c.join_code_hash = extensions.crypt(v_clean_code, c.join_code_hash)
  LIMIT 1;

  IF v_class_id IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- Always pending: teacher must approve (students never self-enrol as active).
  INSERT INTO public.enrolments (class_id, student_id, status, source)
  VALUES (v_class_id, v_uid, 'pending'::public.enrolment_status, 'join_code')
  ON CONFLICT (class_id, student_id) DO NOTHING;

  RETURN pg_catalog.jsonb_build_object('ok', true, 'class_id', v_class_id, 'status', 'pending');
END;
$$;

CREATE OR REPLACE FUNCTION public.get_class_analytics(
  p_class_id uuid,
  p_test_id uuid,
  p_mode public.test_mode DEFAULT 'graded'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_stats jsonb;
  v_questions jsonb;
  v_not_attempted jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT (app_private.is_admin_aal2() OR app_private.teaches_class(p_class_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  WITH class_attempts AS (
    SELECT ta.student_id, ta.attempt_no, ta.score, ta.max_score, ta.submitted_at,
           row_number() OVER (PARTITION BY ta.student_id ORDER BY ta.attempt_no DESC) AS rn_latest,
           row_number() OVER (PARTITION BY ta.student_id ORDER BY ta.score DESC NULLS LAST, ta.attempt_no DESC) AS rn_best
    FROM public.test_attempts ta
    JOIN public.enrolments e ON e.student_id = ta.student_id AND e.class_id = p_class_id AND e.status = 'active'::public.enrolment_status
    WHERE ta.test_id = p_test_id
      AND ta.mode = p_mode
      AND ta.status IN ('submitted'::public.attempt_status, 'auto_submitted'::public.attempt_status, 'graded'::public.attempt_status, 'published'::public.attempt_status)
  )
  SELECT pg_catalog.jsonb_build_object(
    'latest', (
      SELECT pg_catalog.jsonb_build_object(
        'count', count(*),
        'average', pg_catalog.round(avg(score), 2),
        'highest', max(score),
        'lowest', min(score)
      ) FROM class_attempts WHERE rn_latest = 1
    ),
    'best', (
      SELECT pg_catalog.jsonb_build_object(
        'count', count(*),
        'average', pg_catalog.round(avg(score), 2),
        'highest', max(score),
        'lowest', min(score)
      ) FROM class_attempts WHERE rn_best = 1
    )
  ) INTO v_stats;

  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'question_id', q.id,
        'position', q.position,
        'marks', q.marks,
        'avg_marks', pg_catalog.round(stats.avg_marks, 2),
        'accuracy_pct', pg_catalog.round(stats.accuracy_pct, 2)
      )
      ORDER BY q.position
    ),
    '[]'::jsonb
  ) INTO v_questions
  FROM public.questions q
  LEFT JOIN LATERAL (
    SELECT
      avg(r.final_marks) AS avg_marks,
      (avg(COALESCE(r.final_marks, 0)) / NULLIF(q.marks, 0)) * 100 AS accuracy_pct
    FROM public.responses r
    JOIN public.test_attempts ta ON ta.id = r.attempt_id
    JOIN public.enrolments e ON e.student_id = ta.student_id AND e.class_id = p_class_id AND e.status = 'active'::public.enrolment_status
    WHERE r.question_id = q.id
      AND ta.test_id = p_test_id
      AND ta.mode = p_mode
  ) stats ON true
  WHERE q.test_id = p_test_id AND q.deleted_at IS NULL;

  SELECT COALESCE(
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('student_id', p.id, 'full_name', p.full_name)),
    '[]'::jsonb
  ) INTO v_not_attempted
  FROM public.enrolments e
  JOIN public.profiles p ON p.id = e.student_id
  WHERE e.class_id = p_class_id
    AND e.status = 'active'::public.enrolment_status
    AND NOT EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.test_id = p_test_id AND ta.student_id = e.student_id AND ta.mode = p_mode
    );

  RETURN pg_catalog.jsonb_build_object(
    'aggregates', v_stats,
    'per_question', v_questions,
    'not_attempted', v_not_attempted
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_role(
  p_user_id uuid,
  p_new_role public.app_role,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_old_role public.app_role;
  v_admin_count integer;
BEGIN
  IF NOT app_private.is_admin_aal2() THEN
    RAISE EXCEPTION 'MFA_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_reason)) < 5 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: reason required' USING ERRCODE = '22023';
  END IF;

  SELECT p.role INTO v_old_role FROM public.profiles p WHERE p.id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_old_role = 'admin'::public.app_role AND p_new_role <> 'admin'::public.app_role THEN
    SELECT count(*) INTO v_admin_count
    FROM public.profiles p
    WHERE p.role = 'admin'::public.app_role AND p.status = 'active'::public.user_status;
    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'CONFLICT: cannot remove the last active admin' USING ERRCODE = '55000';
    END IF;
  END IF;

  PERFORM pg_catalog.set_config('app.allow_privileged_profile_update', 'true', true);
  UPDATE public.profiles SET role = p_new_role WHERE id = p_user_id;

  -- Force immediate re-login with updated permissions.
  UPDATE public.session_activity
  SET revoked = true, revoked_reason = 'role_changed'
  WHERE user_id = p_user_id AND revoked = false;

  PERFORM app_private.log_audit(
    v_actor, 'admin_set_role', 'profiles', p_user_id::text,
    pg_catalog.jsonb_build_object('role', v_old_role),
    pg_catalog.jsonb_build_object('role', p_new_role, 'reason', pg_catalog.btrim(p_reason))
  );

  RETURN pg_catalog.jsonb_build_object('ok', true, 'user_id', p_user_id, 'role', p_new_role);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_status(
  p_user_id uuid,
  p_status public.user_status,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_old_status public.user_status;
BEGIN
  IF NOT app_private.is_admin_aal2() THEN
    RAISE EXCEPTION 'MFA_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF p_user_id = v_actor AND p_status = 'deactivated'::public.user_status THEN
    RAISE EXCEPTION 'CONFLICT: cannot deactivate your own admin account' USING ERRCODE = '55000';
  END IF;
  IF p_reason IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_reason)) < 5 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: reason required' USING ERRCODE = '22023';
  END IF;

  SELECT p.status INTO v_old_status FROM public.profiles p WHERE p.id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_catalog.set_config('app.allow_privileged_profile_update', 'true', true);
  UPDATE public.profiles SET status = p_status WHERE id = p_user_id;

  IF p_status = 'deactivated'::public.user_status THEN
    UPDATE public.session_activity
    SET revoked = true, revoked_reason = 'user_deactivated'
    WHERE user_id = p_user_id AND revoked = false;
  END IF;

  PERFORM app_private.log_audit(
    v_actor, 'admin_set_status', 'profiles', p_user_id::text,
    pg_catalog.jsonb_build_object('status', v_old_status),
    pg_catalog.jsonb_build_object('status', p_status, 'reason', pg_catalog.btrim(p_reason))
  );

  RETURN pg_catalog.jsonb_build_object('ok', true, 'user_id', p_user_id, 'status', p_status);
END;
$$;

-- Phase 11 stub: chatbot / hint gate (no chatbot built).
CREATE OR REPLACE FUNCTION public.tutor_guard()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT app_private.is_session_active() THEN
    RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = '42501';
  END IF;
  IF app_private.has_active_graded_attempt(auth.uid()) THEN
    RAISE EXCEPTION 'ASSESSMENT_LOCKED' USING ERRCODE = '42501';
  END IF;
  RETURN pg_catalog.jsonb_build_object('allowed', true, 'enabled', false);
END;
$$;

-- ============================================================================
-- 7. Internal Cron Workers (service_role / pg_cron only)
-- ============================================================================

CREATE OR REPLACE FUNCTION app_private.auto_submit_expired_attempts()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row RECORD;
  v_count integer := 0;
BEGIN
  FOR v_row IN
    SELECT ta.id
    FROM public.test_attempts ta
    WHERE ta.status IN ('in_progress'::public.attempt_status, 'reopened'::public.attempt_status)
      AND ta.deadline_at < pg_catalog.now()
    ORDER BY ta.deadline_at
    LIMIT 200
  LOOP
    PERFORM app_private.submit_attempt_internal(v_row.id, 'deadline_expired', NULL, true);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.send_deadline_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inserted integer := 0;
  v_rows integer;
BEGIN
  -- Assignment 24h reminders
  INSERT INTO public.notifications (user_id, type, payload, dedup_key)
  SELECT DISTINCT
    e.student_id,
    'assignment_due_24h',
    pg_catalog.jsonb_build_object('assignment_id', a.id, 'title', a.title, 'due_at', a.due_at),
    'asg_24h:' || a.id::text || ':' || e.student_id::text
  FROM public.assignments a
  JOIN public.assignment_classes ac ON ac.assignment_id = a.id
  JOIN public.enrolments e ON e.class_id = ac.class_id AND e.status = 'active'::public.enrolment_status
  WHERE a.status = 'published'::public.content_status
    AND a.deleted_at IS NULL
    AND a.due_at > pg_catalog.now() + interval '23 hours'
    AND a.due_at <= pg_catalog.now() + interval '24 hours 15 minutes'
  ON CONFLICT (dedup_key) DO NOTHING;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_inserted := v_inserted + v_rows;

  -- Assignment 1h reminders
  INSERT INTO public.notifications (user_id, type, payload, dedup_key)
  SELECT DISTINCT
    e.student_id,
    'assignment_due_1h',
    pg_catalog.jsonb_build_object('assignment_id', a.id, 'title', a.title, 'due_at', a.due_at),
    'asg_1h:' || a.id::text || ':' || e.student_id::text
  FROM public.assignments a
  JOIN public.assignment_classes ac ON ac.assignment_id = a.id
  JOIN public.enrolments e ON e.class_id = ac.class_id AND e.status = 'active'::public.enrolment_status
  WHERE a.status = 'published'::public.content_status
    AND a.deleted_at IS NULL
    AND a.due_at > pg_catalog.now() + interval '45 minutes'
    AND a.due_at <= pg_catalog.now() + interval '1 hour 15 minutes'
  ON CONFLICT (dedup_key) DO NOTHING;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_inserted := v_inserted + v_rows;

  -- Exam schedule 24h reminders
  INSERT INTO public.notifications (user_id, type, payload, dedup_key)
  SELECT DISTINCT
    e.student_id,
    'exam_due_24h',
    pg_catalog.jsonb_build_object('exam_id', es.id, 'title', es.title, 'starts_at', es.starts_at, 'venue', es.venue),
    'exam_24h:' || es.id::text || ':' || e.student_id::text
  FROM public.exam_schedules es
  JOIN public.enrolments e ON e.class_id = es.class_id AND e.status = 'active'::public.enrolment_status
  WHERE es.status IN ('scheduled'::public.exam_status, 'rescheduled'::public.exam_status)
    AND es.deleted_at IS NULL
    AND es.starts_at > pg_catalog.now() + interval '23 hours'
    AND es.starts_at <= pg_catalog.now() + interval '24 hours 15 minutes'
  ON CONFLICT (dedup_key) DO NOTHING;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_inserted := v_inserted + v_rows;

  -- Exam schedule 1h reminders
  INSERT INTO public.notifications (user_id, type, payload, dedup_key)
  SELECT DISTINCT
    e.student_id,
    'exam_due_1h',
    pg_catalog.jsonb_build_object('exam_id', es.id, 'title', es.title, 'starts_at', es.starts_at, 'venue', es.venue),
    'exam_1h:' || es.id::text || ':' || e.student_id::text
  FROM public.exam_schedules es
  JOIN public.enrolments e ON e.class_id = es.class_id AND e.status = 'active'::public.enrolment_status
  WHERE es.status IN ('scheduled'::public.exam_status, 'rescheduled'::public.exam_status)
    AND es.deleted_at IS NULL
    AND es.starts_at > pg_catalog.now() + interval '45 minutes'
    AND es.starts_at <= pg_catalog.now() + interval '1 hour 15 minutes'
  ON CONFLICT (dedup_key) DO NOTHING;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_inserted := v_inserted + v_rows;

  RETURN v_inserted;
END;
$$;

-- ============================================================================
-- 8. Explicit Function Grants (zero anon / PUBLIC access)
-- ============================================================================

REVOKE EXECUTE ON FUNCTION
  public.session_heartbeat(),
  public.record_consent(boolean, boolean),
  public.get_public_flags(),
  public.start_attempt(uuid, jsonb),
  public.save_response(uuid, uuid, jsonb),
  public.submit_attempt(uuid, text),
  public.get_my_attempts(uuid),
  public.get_my_attempt_results(uuid),
  public.get_class_attempts(uuid, uuid),
  public.check_practice_answer(uuid, uuid, jsonb),
  public.record_violation(uuid, text, public.violation_type, jsonb),
  public.reopen_attempt(uuid, integer, text),
  public.create_submission(uuid, jsonb),
  public.approve_grade(uuid, uuid, numeric, text, boolean),
  public.publish_results(uuid),
  public.request_review(uuid, text),
  public.set_class_join_code(uuid, text, boolean),
  public.join_class(text),
  public.get_class_analytics(uuid, uuid, public.test_mode),
  public.admin_set_role(uuid, public.app_role, text),
  public.admin_set_status(uuid, public.user_status, text),
  public.tutor_guard()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.session_heartbeat(),
  public.record_consent(boolean, boolean),
  public.get_public_flags(),
  public.start_attempt(uuid, jsonb),
  public.save_response(uuid, uuid, jsonb),
  public.submit_attempt(uuid, text),
  public.get_my_attempts(uuid),
  public.get_my_attempt_results(uuid),
  public.get_class_attempts(uuid, uuid),
  public.check_practice_answer(uuid, uuid, jsonb),
  public.record_violation(uuid, text, public.violation_type, jsonb),
  public.reopen_attempt(uuid, integer, text),
  public.create_submission(uuid, jsonb),
  public.approve_grade(uuid, uuid, numeric, text, boolean),
  public.publish_results(uuid),
  public.request_review(uuid, text),
  public.set_class_join_code(uuid, text, boolean),
  public.join_class(text),
  public.get_class_analytics(uuid, uuid, public.test_mode),
  public.admin_set_role(uuid, public.app_role, text),
  public.admin_set_status(uuid, public.user_status, text),
  public.tutor_guard()
TO authenticated;

REVOKE EXECUTE ON FUNCTION
  app_private.submit_attempt_internal(uuid, text, uuid, boolean),
  app_private.auto_submit_expired_attempts(),
  app_private.send_deadline_reminders()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  app_private.submit_attempt_internal(uuid, text, uuid, boolean),
  app_private.auto_submit_expired_attempts(),
  app_private.send_deadline_reminders()
TO service_role;
