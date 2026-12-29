-- DeutschHub Phase 3 — Migration 0006: Row-Level Security & Explicit Grants
-- Matches docs/RLS_MATRIX.md verbatim.
-- Rules:
--   1. RLS enabled on EVERY table in public.
--   2. Default deny: REVOKE ALL from public, anon, authenticated; explicit minimal grants only.
--   3. Every auth/helper call wrapped in (SELECT ...) to eliminate auth_rls_initplan lints.
--   4. Exactly ONE consolidated permissive policy per (table, command) TO authenticated
--      to eliminate multiple_permissive_policies lints.
--   5. Sensitive columns revoked from authenticated (join_code_hash, scores, marks, feedback);
--      served through role/publication-aware RPCs.

-- ============================================================================
-- 1. Enable RLS on Every Table in public
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_allowlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrolments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_rubrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.rate_limits ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. Default Deny — Revoke All Privileges from PUBLIC, anon, authenticated
-- ============================================================================

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Also lock down future tables created in public by default.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;

-- Read-only grants for Supabase Auth Hook role (hook_before_user_created).
GRANT SELECT ON TABLE public.teacher_allowlist, public.app_settings TO supabase_auth_admin;

-- ============================================================================
-- 3. Explicit Minimal Table & Column Grants for authenticated
-- ============================================================================

-- profiles: role/status/reg_no/consents NOT directly updatable.
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, programme, year, bio, helper_lang) ON TABLE public.profiles TO authenticated;

-- teacher_allowlist: admin aal2 only (RLS enforces).
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.teacher_allowlist TO authenticated;

-- terms
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.terms TO authenticated;

-- classes: NEVER expose join_code_hash to clients.
GRANT SELECT (id, term_id, class_number, slot, title, join_code_enabled, deleted_at, created_at, updated_at)
  ON TABLE public.classes TO authenticated;
GRANT INSERT (term_id, class_number, slot, title, join_code_enabled) ON TABLE public.classes TO authenticated;
GRANT UPDATE (slot, title, join_code_enabled, deleted_at) ON TABLE public.classes TO authenticated;
GRANT DELETE ON TABLE public.classes TO authenticated;

-- class_teachers
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.class_teachers TO authenticated;

-- enrolments: writes go through join_class / import_roster / approve RPCs (admin aal2 direct).
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.enrolments TO authenticated;

-- session_activity: read own only; writes exclusively via session_heartbeat / server revokes.
GRANT SELECT ON TABLE public.session_activity TO authenticated;

-- Learning
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.topics TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lessons TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.lesson_classes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lesson_resources TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.lesson_progress TO authenticated;

-- Tests & separated answer keys
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tests TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.test_classes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.question_options TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.answer_keys TO authenticated;

-- test_attempts & responses: column-level revocation of ALL mark/score/feedback columns.
-- Clients MUST read marks through role/publication-aware RPCs (get_my_attempt_results, get_class_attempts).
-- Direct I/U/D denied; writes exclusively via server RPCs.
GRANT SELECT (
  id, test_id, student_id, mode, attempt_no, status, started_at, deadline_at,
  submitted_at, submit_reason, question_order, test_version, created_at, updated_at
) ON TABLE public.test_attempts TO authenticated;

GRANT SELECT (
  id, attempt_id, question_id, answer, saved_at, created_at, updated_at
) ON TABLE public.responses TO authenticated;

-- violations: read only (writes via record_violation RPC).
GRANT SELECT (id, attempt_id, event_id, type, counted, occurred_at)
  ON TABLE public.violations TO authenticated;

-- Assignments, separated rubrics, submissions, evaluations, grades
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.assignment_rubrics TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.assignment_classes TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.assignment_attachments TO authenticated;
GRANT SELECT ON TABLE public.submissions TO authenticated;
GRANT SELECT ON TABLE public.submission_files TO authenticated;
GRANT SELECT ON TABLE public.evaluations TO authenticated;
GRANT SELECT ON TABLE public.grades TO authenticated;

-- Operations
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.exam_schedules TO authenticated;
GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.push_subscriptions TO authenticated;

-- audit_log & security_events: STRICTLY read-only for admin aal2; NO client I/U/D grants ever.
GRANT SELECT ON TABLE public.audit_log TO authenticated;
GRANT SELECT ON TABLE public.security_events TO authenticated;

-- ai_jobs: read-only for own-class teacher & admin aal2.
GRANT SELECT ON TABLE public.ai_jobs TO authenticated;

-- app_settings: admin aal2 only (safe flags via get_public_flags RPC).
GRANT SELECT, UPDATE (value, description) ON TABLE public.app_settings TO authenticated;

-- ============================================================================
-- 4. Consolidated RLS Policies (ONE policy per table + command TO authenticated)
-- ============================================================================

-- ---- profiles ----
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()))
    OR (SELECT app_private.can_read_student_profile(id))
  );

CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()))
  WITH CHECK (id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()));

-- ---- teacher_allowlist ----
CREATE POLICY teacher_allowlist_select_auth_admin ON public.teacher_allowlist
  FOR SELECT TO supabase_auth_admin
  USING (true);

CREATE POLICY teacher_allowlist_select ON public.teacher_allowlist
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

CREATE POLICY teacher_allowlist_insert ON public.teacher_allowlist
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY teacher_allowlist_update ON public.teacher_allowlist
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()))
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY teacher_allowlist_delete ON public.teacher_allowlist
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- terms ----
CREATE POLICY terms_select ON public.terms
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR ((SELECT app_private.current_role()) = 'teacher'::public.app_role AND (SELECT app_private.is_session_active()))
    OR (is_active = true AND (SELECT app_private.current_role()) = 'vit_student'::public.app_role AND (SELECT app_private.is_session_active()))
  );

CREATE POLICY terms_insert ON public.terms
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY terms_update ON public.terms
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()))
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY terms_delete ON public.terms
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- classes ----
CREATE POLICY classes_select ON public.classes
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (deleted_at IS NULL AND ((SELECT app_private.teaches_class(id)) OR (SELECT app_private.enrolled_in_class(id))))
  );

CREATE POLICY classes_insert ON public.classes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY classes_update ON public.classes
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(id)));

CREATE POLICY classes_delete ON public.classes
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- class_teachers ----
CREATE POLICY class_teachers_select ON public.class_teachers
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (teacher_id = (SELECT auth.uid()) AND (SELECT app_private.current_role()) = 'teacher'::public.app_role AND (SELECT app_private.is_session_active()))
  );

CREATE POLICY class_teachers_insert ON public.class_teachers
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY class_teachers_update ON public.class_teachers
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()))
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY class_teachers_delete ON public.class_teachers
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- enrolments ----
CREATE POLICY enrolments_select ON public.enrolments
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_class(class_id))
    OR (student_id = (SELECT auth.uid()) AND (SELECT app_private.current_role()) = 'vit_student'::public.app_role AND (SELECT app_private.is_session_active()))
  );

CREATE POLICY enrolments_insert ON public.enrolments
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY enrolments_update ON public.enrolments
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(class_id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(class_id)));

CREATE POLICY enrolments_delete ON public.enrolments
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- session_activity ----
CREATE POLICY session_activity_select ON public.session_activity
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
  );

-- ---- topics ----
CREATE POLICY topics_select ON public.topics
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR ((SELECT app_private.current_role()) IN ('vit_student'::public.app_role, 'teacher'::public.app_role) AND (SELECT app_private.is_session_active()))
    OR (SELECT app_private.is_general_learner())
  );

CREATE POLICY topics_insert ON public.topics
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY topics_update ON public.topics
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()))
  WITH CHECK ((SELECT app_private.is_admin_aal2()));

CREATE POLICY topics_delete ON public.topics
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- lessons ----
CREATE POLICY lessons_select ON public.lessons
  FOR SELECT TO authenticated
  USING ((SELECT app_private.can_read_lesson(id)));

CREATE POLICY lessons_insert ON public.lessons
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin_aal2())
    OR (
      (SELECT app_private.current_role()) = 'teacher'::public.app_role
      AND (SELECT app_private.is_session_active())
      AND created_by = (SELECT auth.uid())
    )
  );

CREATE POLICY lessons_update ON public.lessons
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_lesson(id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_lesson(id)));

CREATE POLICY lessons_delete ON public.lessons
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- lesson_classes ----
CREATE POLICY lesson_classes_select ON public.lesson_classes
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_class(class_id))
    OR (SELECT app_private.enrolled_in_class(class_id))
  );

CREATE POLICY lesson_classes_insert ON public.lesson_classes
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin_aal2())
    OR ((SELECT app_private.teaches_class(class_id)) AND (SELECT app_private.teaches_lesson(lesson_id)))
  );

CREATE POLICY lesson_classes_delete ON public.lesson_classes
  FOR DELETE TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_class(class_id))
  );

-- ---- lesson_resources ----
CREATE POLICY lesson_resources_select ON public.lesson_resources
  FOR SELECT TO authenticated
  USING ((SELECT app_private.can_read_lesson(lesson_id)));

CREATE POLICY lesson_resources_insert ON public.lesson_resources
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_lesson(lesson_id)));

CREATE POLICY lesson_resources_update ON public.lesson_resources
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_lesson(lesson_id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_lesson(lesson_id)));

CREATE POLICY lesson_resources_delete ON public.lesson_resources
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_lesson(lesson_id)));

-- ---- lesson_progress ----
CREATE POLICY lesson_progress_select ON public.lesson_progress
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (student_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()))
    OR (SELECT app_private.can_read_student_profile(student_id))
  );

CREATE POLICY lesson_progress_insert ON public.lesson_progress
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT app_private.can_read_lesson(lesson_id))
    AND (SELECT app_private.current_role()) IN ('vit_student'::public.app_role, 'general_learner'::public.app_role)
  );

CREATE POLICY lesson_progress_update ON public.lesson_progress
  FOR UPDATE TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    AND (SELECT app_private.can_read_lesson(lesson_id))
    AND (SELECT app_private.current_role()) IN ('vit_student'::public.app_role, 'general_learner'::public.app_role)
  )
  WITH CHECK (
    student_id = (SELECT auth.uid())
    AND (SELECT app_private.can_read_lesson(lesson_id))
  );

-- ---- tests ----
CREATE POLICY tests_select ON public.tests
  FOR SELECT TO authenticated
  USING ((SELECT app_private.can_read_test(id)));

CREATE POLICY tests_insert ON public.tests
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin_aal2())
    OR (
      (SELECT app_private.current_role()) = 'teacher'::public.app_role
      AND (SELECT app_private.is_session_active())
      AND created_by = (SELECT auth.uid())
    )
  );

CREATE POLICY tests_update ON public.tests
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(id)));

CREATE POLICY tests_delete ON public.tests
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- test_classes ----
CREATE POLICY test_classes_select ON public.test_classes
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_class(class_id))
    OR (SELECT app_private.enrolled_in_class(class_id))
  );

CREATE POLICY test_classes_insert ON public.test_classes
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin_aal2())
    OR ((SELECT app_private.teaches_class(class_id)) AND (SELECT app_private.teaches_test(test_id)))
  );

CREATE POLICY test_classes_delete ON public.test_classes
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(class_id)));

-- ---- questions ----
CREATE POLICY questions_select ON public.questions
  FOR SELECT TO authenticated
  USING ((SELECT app_private.can_read_test_questions(test_id)));

CREATE POLICY questions_insert ON public.questions
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(test_id)));

CREATE POLICY questions_update ON public.questions
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(test_id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(test_id)));

CREATE POLICY questions_delete ON public.questions
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(test_id)));

-- ---- question_options (no is_correct column) ----
CREATE POLICY question_options_select ON public.question_options
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND (SELECT app_private.can_read_test_questions(q.test_id))
    )
  );

CREATE POLICY question_options_insert ON public.question_options
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(q.test_id)))
    )
  );

CREATE POLICY question_options_update ON public.question_options
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(q.test_id)))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(q.test_id)))
    )
  );

CREATE POLICY question_options_delete ON public.question_options
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_test(q.test_id)))
    )
  );

-- ---- answer_keys: ZERO student access, ZERO general_learner access, ZERO aal1 admin access ----
CREATE POLICY answer_keys_select ON public.answer_keys
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND (SELECT app_private.teaches_test(q.test_id))
    )
  );

CREATE POLICY answer_keys_insert ON public.answer_keys
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin_aal2())
    OR EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND (SELECT app_private.teaches_test(q.test_id))
    )
  );

CREATE POLICY answer_keys_update ON public.answer_keys
  FOR UPDATE TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND (SELECT app_private.teaches_test(q.test_id))
    )
  )
  WITH CHECK (
    (SELECT app_private.is_admin_aal2())
    OR EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND (SELECT app_private.teaches_test(q.test_id))
    )
  );

CREATE POLICY answer_keys_delete ON public.answer_keys
  FOR DELETE TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND (SELECT app_private.teaches_test(q.test_id))
    )
  );

-- ---- test_attempts (marks columns revoked; writes via RPC only) ----
CREATE POLICY test_attempts_select ON public.test_attempts
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_attempt(id))
    OR (student_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()))
  );

-- ---- responses (marks/feedback columns revoked; writes via RPC only) ----
CREATE POLICY responses_select ON public.responses
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_attempt(attempt_id))
    OR (SELECT app_private.owns_attempt(attempt_id))
  );

-- ---- violations (writes via record_violation RPC only) ----
CREATE POLICY violations_select ON public.violations
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_attempt(attempt_id))
    OR (SELECT app_private.owns_attempt(attempt_id))
  );

-- ---- assignments ----
CREATE POLICY assignments_select ON public.assignments
  FOR SELECT TO authenticated
  USING ((SELECT app_private.can_read_assignment(id)));

CREATE POLICY assignments_insert ON public.assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin_aal2())
    OR (
      (SELECT app_private.current_role()) = 'teacher'::public.app_role
      AND (SELECT app_private.is_session_active())
      AND created_by = (SELECT auth.uid())
    )
  );

CREATE POLICY assignments_update ON public.assignments
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(id)));

CREATE POLICY assignments_delete ON public.assignments
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- assignment_rubrics: ZERO student access ----
CREATE POLICY assignment_rubrics_select ON public.assignment_rubrics
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(assignment_id)));

CREATE POLICY assignment_rubrics_insert ON public.assignment_rubrics
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(assignment_id)));

CREATE POLICY assignment_rubrics_update ON public.assignment_rubrics
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(assignment_id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(assignment_id)));

CREATE POLICY assignment_rubrics_delete ON public.assignment_rubrics
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(assignment_id)));

-- ---- assignment_classes ----
CREATE POLICY assignment_classes_select ON public.assignment_classes
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_class(class_id))
    OR (SELECT app_private.enrolled_in_class(class_id))
  );

CREATE POLICY assignment_classes_insert ON public.assignment_classes
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT app_private.is_admin_aal2())
    OR ((SELECT app_private.teaches_class(class_id)) AND (SELECT app_private.teaches_assignment(assignment_id)))
  );

CREATE POLICY assignment_classes_delete ON public.assignment_classes
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(class_id)));

-- ---- assignment_attachments ----
CREATE POLICY assignment_attachments_select ON public.assignment_attachments
  FOR SELECT TO authenticated
  USING ((SELECT app_private.can_read_assignment(assignment_id)));

CREATE POLICY assignment_attachments_insert ON public.assignment_attachments
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(assignment_id)));

CREATE POLICY assignment_attachments_delete ON public.assignment_attachments
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_assignment(assignment_id)));

-- ---- submissions (writes via create_submission / request_review RPCs) ----
CREATE POLICY submissions_select ON public.submissions
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_submission(id))
    OR (student_id = (SELECT auth.uid()) AND deleted_at IS NULL AND (SELECT app_private.current_role()) = 'vit_student'::public.app_role AND (SELECT app_private.is_session_active()))
  );

-- ---- submission_files (writes via finalize_upload Edge Function) ----
CREATE POLICY submission_files_select ON public.submission_files
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_submission(submission_id))
    OR (SELECT app_private.owns_submission(submission_id))
  );

-- ---- evaluations: ZERO student access ----
CREATE POLICY evaluations_select ON public.evaluations
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (submission_id IS NOT NULL AND (SELECT app_private.teaches_submission(submission_id)))
    OR (
      response_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.responses r
        WHERE r.id = response_id
          AND (SELECT app_private.teaches_attempt(r.attempt_id))
      )
    )
  );

-- ---- grades: students see own ONLY after published_at IS NOT NULL ----
CREATE POLICY grades_select ON public.grades
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_submission(submission_id))
    OR (published_at IS NOT NULL AND (SELECT app_private.owns_submission(submission_id)))
  );

-- ---- exam_schedules ----
CREATE POLICY exam_schedules_select ON public.exam_schedules
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (SELECT app_private.teaches_class(class_id))
    OR (deleted_at IS NULL AND (SELECT app_private.enrolled_in_class(class_id)))
  );

CREATE POLICY exam_schedules_insert ON public.exam_schedules
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(class_id)));

CREATE POLICY exam_schedules_update ON public.exam_schedules
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(class_id)))
  WITH CHECK ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(class_id)));

CREATE POLICY exam_schedules_delete ON public.exam_schedules
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()) OR (SELECT app_private.teaches_class(class_id)));

-- ---- notifications ----
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()));

CREATE POLICY notifications_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()));

-- ---- push_subscriptions ----
CREATE POLICY push_subscriptions_select ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()));

CREATE POLICY push_subscriptions_insert ON public.push_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()));

CREATE POLICY push_subscriptions_update ON public.push_subscriptions
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()));

CREATE POLICY push_subscriptions_delete ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_session_active()));

-- ---- audit_log: admin aal2 SELECT only; append-only for everyone ----
CREATE POLICY audit_log_select ON public.audit_log
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- security_events: admin aal2 SELECT only ----
CREATE POLICY security_events_select ON public.security_events
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

-- ---- ai_jobs: admin aal2 + own-class teacher SELECT only ----
CREATE POLICY ai_jobs_select ON public.ai_jobs
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_admin_aal2())
    OR (submission_id IS NOT NULL AND (SELECT app_private.teaches_submission(submission_id)))
    OR (
      response_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.responses r
        WHERE r.id = response_id
          AND (SELECT app_private.teaches_attempt(r.attempt_id))
      )
    )
  );

-- ---- app_settings ----
CREATE POLICY app_settings_select_auth_admin ON public.app_settings
  FOR SELECT TO supabase_auth_admin
  USING (key = 'general_learner_enabled');

CREATE POLICY app_settings_select ON public.app_settings
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_admin_aal2()));

CREATE POLICY app_settings_update ON public.app_settings
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_admin_aal2()))
  WITH CHECK ((SELECT app_private.is_admin_aal2()));
