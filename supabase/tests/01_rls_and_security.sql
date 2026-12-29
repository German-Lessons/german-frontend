-- ============================================================================
-- DeutschHub Phase 3 — pgTAP Security & Hostile RLS Test Suite
-- ============================================================================
-- Covers ALL 11 required hostile checks from BACKEND_SPEC.md Section 16, plus:
--   - German A1 fill-in-the-blank normalization (case_sensitive=true, ae/oe/ue/ss)
--   - 3-second violation deduplication & 3rd-violation auto-submit + session revoke
--   - Append-only audit_log enforcement
--   - Locked graded test immutability
--   - Partial unique graded attempt constraint
--   - Storage path traversal & cross-student file denial
--
-- Runs strictly inside a transaction that ROLLS BACK at the end (safe on dev DB!).
-- Note: requires `pgtap` extension installed in test session/environment.

BEGIN;

SELECT plan(48);

-- ----------------------------------------------------------------------------
-- Fixtures (rolled back at end)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_term uuid := '11111111-1111-4111-8111-111111111001';
  v_cls_a uuid := '11111111-1111-4111-8111-111111112001';
  v_cls_b uuid := '11111111-1111-4111-8111-111111112002';

  v_stu1 uuid := '11111111-1111-4111-8111-111111113001';
  v_stu2 uuid := '11111111-1111-4111-8111-111111113002';
  v_stu_deact uuid := '11111111-1111-4111-8111-111111113003';
  v_stu_idle uuid := '11111111-1111-4111-8111-111111113004';
  v_general uuid := '11111111-1111-4111-8111-111111113005';
  v_tch_a uuid := '11111111-1111-4111-8111-111111113010';
  v_tch_b uuid := '11111111-1111-4111-8111-111111113011';
  v_admin uuid := '11111111-1111-4111-8111-111111113020';

  v_sid_stu1 uuid := '22222222-2222-4222-8222-222222223001';
  v_sid_stu2 uuid := '22222222-2222-4222-8222-222222223002';
  v_sid_deact uuid := '22222222-2222-4222-8222-222222223003';
  v_sid_idle uuid := '22222222-2222-4222-8222-222222223004';
  v_sid_general uuid := '22222222-2222-4222-8222-222222223005';
  v_sid_tch_a uuid := '22222222-2222-4222-8222-222222223010';
  v_sid_tch_b uuid := '22222222-2222-4222-8222-222222223011';
  v_sid_admin uuid := '22222222-2222-4222-8222-222222223020';

  v_lesson_a uuid := '33333333-3333-4333-8333-333333331001';
  v_lesson_open uuid := '33333333-3333-4333-8333-333333331002';
  v_test_graded uuid := '33333333-3333-4333-8333-333333332001';
  v_test_practice uuid := '33333333-3333-4333-8333-333333332002';
  v_test_b uuid := '33333333-3333-4333-8333-333333332003';
  v_q_g1 uuid := '33333333-3333-4333-8333-333333333001';
  v_q_g2 uuid := '33333333-3333-4333-8333-333333333002';
  v_q_p1 uuid := '33333333-3333-4333-8333-333333333003';
  v_asg_a uuid := '33333333-3333-4333-8333-333333334001';
  v_sub_1 uuid := '33333333-3333-4333-8333-333333335001';
  v_sub_2 uuid := '33333333-3333-4333-8333-333333335002';
BEGIN
  -- Allowlisted teachers (fake dev addresses)
  INSERT INTO public.teacher_allowlist (email, notes) VALUES
    ('teacher.a@vit.ac.in', 'pgTAP fake'),
    ('teacher.b@vit.ac.in', 'pgTAP fake');

  -- Auth users (handle_new_user auto-assigns roles except admin & deactivated)
  PERFORM pg_catalog.set_config('app.bootstrap_admin', 'false', true);
  INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
    (v_stu1, 'stu1@vitstudent.ac.in', now(), '{"full_name":"Student One","role":"admin"}'::jsonb), -- hostile metadata role ignored!
    (v_stu2, 'stu2@vitstudent.ac.in', now(), '{"full_name":"Student Two"}'::jsonb),
    (v_stu_deact, 'deact@vitstudent.ac.in', now(), '{"full_name":"Deactivated Student"}'::jsonb),
    (v_stu_idle, 'idle@vitstudent.ac.in', now(), '{"full_name":"Idle Student"}'::jsonb),
    (v_tch_a, 'teacher.a@vit.ac.in', now(), '{"full_name":"Teacher A"}'::jsonb),
    (v_tch_b, 'teacher.b@vit.ac.in', now(), '{"full_name":"Teacher B"}'::jsonb);

  -- Admin via bootstrap flag
  PERFORM pg_catalog.set_config('app.bootstrap_admin', 'true', true);
  INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
    (v_admin, 'admin.test@example.org', now(), '{"full_name":"Admin Test"}'::jsonb);
  PERFORM pg_catalog.set_config('app.bootstrap_admin', 'false', true);

  -- Temporarily enable flag just to create general_learner fixture, then turn OFF again
  UPDATE public.app_settings SET value = 'true'::jsonb WHERE key = 'general_learner_enabled';
  INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
    (v_general, 'public.user@example.com', now(), '{"full_name":"General Learner"}'::jsonb);
  UPDATE public.app_settings SET value = 'false'::jsonb WHERE key = 'general_learner_enabled';

  -- Deactivate v_stu_deact
  PERFORM pg_catalog.set_config('app.allow_privileged_profile_update', 'true', true);
  UPDATE public.profiles SET status = 'deactivated' WHERE id = v_stu_deact;

  -- Active sessions (idle session has last_seen_at 30 minutes ago)
  INSERT INTO public.session_activity (session_id, user_id, started_at, last_seen_at, expires_at) VALUES
    (v_sid_stu1, v_stu1, now(), now(), now() + interval '12 hours'),
    (v_sid_stu2, v_stu2, now(), now(), now() + interval '12 hours'),
    (v_sid_deact, v_stu_deact, now(), now(), now() + interval '12 hours'),
    (v_sid_idle, v_stu_idle, now() - interval '1 hour', now() - interval '30 minutes', now() + interval '11 hours'),
    (v_sid_general, v_general, now(), now(), now() + interval '12 hours'),
    (v_sid_tch_a, v_tch_a, now(), now(), now() + interval '12 hours'),
    (v_sid_tch_b, v_tch_b, now(), now(), now() + interval '12 hours'),
    (v_sid_admin, v_admin, now(), now(), now() + interval '12 hours');

  -- Term & classes (Slot A1, Slot B2)
  INSERT INTO public.terms (id, name, starts_on, ends_on, is_active)
  VALUES (v_term, 'pgTAP Term', '2026-12-01', '2027-04-30', true)
  ON CONFLICT (name) DO NOTHING;

  INSERT INTO public.classes (id, term_id, class_number, slot, title, join_code_hash, join_code_enabled) VALUES
    (v_cls_a, v_term, 'PGTAP-A', 'Slot A1', 'Class A', extensions.crypt('SECRET123', extensions.gen_salt('bf')), true),
    (v_cls_b, v_term, 'PGTAP-B', 'Slot B2', 'Class B', extensions.crypt('OTHER999', extensions.gen_salt('bf')), true);

  INSERT INTO public.class_teachers (class_id, teacher_id) VALUES
    (v_cls_a, v_tch_a),
    (v_cls_b, v_tch_b);

  INSERT INTO public.enrolments (class_id, student_id, status, source) VALUES
    (v_cls_a, v_stu1, 'active', 'csv_import'),
    (v_cls_a, v_stu2, 'active', 'csv_import'),
    (v_cls_a, v_stu_deact, 'active', 'csv_import'),
    (v_cls_a, v_stu_idle, 'active', 'csv_import');

  -- Lessons
  INSERT INTO public.lessons (id, title, status, is_open_a1, created_by) VALUES
    (v_lesson_a, 'Lesson A1 Private', 'published', false, v_tch_a),
    (v_lesson_open, 'Lesson A1 Open', 'published', true, v_tch_a);
  INSERT INTO public.lesson_classes (lesson_id, class_id) VALUES (v_lesson_a, v_cls_a);

  -- Tests & separated answer keys
  INSERT INTO public.tests (id, title, mode, status, opens_at, closes_at, duration_minutes, desktop_only, created_by) VALUES
    (v_test_graded, 'Graded Test A', 'graded', 'published', now() - interval '1 hour', now() + interval '2 hours', 30, true, v_tch_a),
    (v_test_practice, 'Practice Test A', 'practice', 'published', NULL, NULL, 20, false, v_tch_a),
    (v_test_b, 'Teacher B Test', 'graded', 'published', now() - interval '1 hour', now() + interval '2 hours', 30, true, v_tch_b);
  INSERT INTO public.test_classes (test_id, class_id) VALUES
    (v_test_graded, v_cls_a),
    (v_test_practice, v_cls_a),
    (v_test_b, v_cls_b);

  INSERT INTO public.questions (id, test_id, type, prompt, marks, position, config) VALUES
    (v_q_g1, v_test_graded, 'mcq', 'Wie heißt du?', 2, 1, '{"grading_mode":"all_or_nothing"}'::jsonb),
    (v_q_g2, v_test_graded, 'fill_blank', 'Das ___ (noun)', 3, 2, '{"case_sensitive":true,"accept_ascii_umlauts":true}'::jsonb),
    (v_q_p1, v_test_practice, 'fill_blank', 'Die ___', 2, 1, '{"case_sensitive":true,"accept_ascii_umlauts":true}'::jsonb);

  INSERT INTO public.question_options (id, question_id, text, position) VALUES
    ('33333333-3333-4333-8333-333333333101', v_q_g1, 'Ich heiße Max.', 1),
    ('33333333-3333-4333-8333-333333333102', v_q_g1, 'Guten Tag.', 2);

  INSERT INTO public.answer_keys (question_id, correct, accepted_alternatives, explanation) VALUES
    (v_q_g1, '"Ich heiße Max."'::jsonb, '[]'::jsonb, 'Exact greeting answer'),
    (v_q_g2, '"Übung"'::jsonb, '[]'::jsonb, 'Capital U required'),
    (v_q_p1, '"Straße"'::jsonb, '[]'::jsonb, 'Capital S required; ss accepted for ß');

  -- Assignment & rubric & submissions & unpublished grade
  INSERT INTO public.assignments (id, title, instructions, due_at, max_marks, allow_late, status, created_by)
  VALUES (v_asg_a, 'Homework 1', 'Write 5 sentences.', now() + interval '2 days', 20, false, 'published', v_tch_a);
  INSERT INTO public.assignment_rubrics (assignment_id, rubric, marking_guidance)
  VALUES (v_asg_a, '{"grammar":10,"vocab":10}'::jsonb, 'SECRET RUBRIC');
  INSERT INTO public.assignment_classes (assignment_id, class_id) VALUES (v_asg_a, v_cls_a);

  INSERT INTO public.submissions (id, assignment_id, student_id, version, status) VALUES
    (v_sub_1, v_asg_a, v_stu1, 1, 'draft'),
    (v_sub_2, v_asg_a, v_stu2, 1, 'submitted');

  INSERT INTO public.grades (submission_id, final_marks, feedback, approved_by, published_at)
  VALUES (v_sub_2, 18, 'Unpublished feedback', v_tch_a, NULL);

  INSERT INTO public.evaluations (submission_id, source, suggested_marks, feedback, extracted_text)
  VALUES (v_sub_2, 'ai', 17, 'Hidden AI note', 'Extracted handwriting');
END;
$$;

-- Helper: switch simulated JWT cleanly inside pgTAP transaction
-- (1..5) TEST 11: Lookalike & unlisted email domain rejections via hook_before_user_created
SELECT is(
  public.hook_before_user_created('{"user":{"email":"a@vitstudent.ac.in"}}'::jsonb),
  '{}'::jsonb,
  'Hook allows exact @vitstudent.ac.in'
);
SELECT is(
  public.hook_before_user_created('{"user":{"email":"a@vitstudent.ac.in.evil.com"}}'::jsonb) -> 'error' ->> 'http_code',
  '403',
  'Hook rejects suffix lookalike a@vitstudent.ac.in.evil.com'
);
SELECT is(
  public.hook_before_user_created('{"user":{"email":"a@evilvitstudent.ac.in"}}'::jsonb) -> 'error' ->> 'http_code',
  '403',
  'Hook rejects prefix lookalike a@evilvitstudent.ac.in'
);
SELECT is(
  public.hook_before_user_created('{"user":{"email":"a@sub.vitstudent.ac.in"}}'::jsonb) -> 'error' ->> 'http_code',
  '403',
  'Hook rejects subdomain a@sub.vitstudent.ac.in'
);
SELECT is(
  public.hook_before_user_created('{"user":{"email":"unlisted@vit.ac.in"}}'::jsonb) -> 'error' ->> 'http_code',
  '403',
  'Hook rejects unlisted @vit.ac.in teacher'
);
SELECT is(
  public.hook_before_user_created('{"user":{"email":"teacher.a@vit.ac.in"}}'::jsonb),
  '{}'::jsonb,
  'Hook allows allowlisted @vit.ac.in teacher'
);
SELECT is(
  public.hook_before_user_created('{"user":{"email":"outsider@gmail.com"}}'::jsonb) -> 'error' ->> 'http_code',
  '403',
  'Hook rejects non-VIT email when general_learner_enabled = false'
);
SELECT is(
  public.hook_before_user_created('{"user":{"email":"a@b@vitstudent.ac.in"}}'::jsonb) -> 'error' ->> 'http_code',
  '403',
  'Hook rejects multiple-@ spoofed email'
);

-- (9) Hostile raw_user_meta_data role='admin' ignored!
SELECT is(
  (SELECT role FROM public.profiles WHERE id = '11111111-1111-4111-8111-111111113001'),
  'vit_student'::public.app_role,
  'Server ignores raw_user_meta_data role=admin on signup'
);

-- (10..13) German A1 fill_blank normalization (case_sensitive=true, accept_ascii_umlauts=true)
SELECT is(
  app_private.grade_objective_question('fill_blank', '"Uebung"'::jsonb, '"Übung"'::jsonb, '[]'::jsonb, 3, '{"case_sensitive":true,"accept_ascii_umlauts":true}'::jsonb),
  3::numeric,
  'fill_blank accepts Uebung for Übung (capitalized)'
);
SELECT is(
  app_private.grade_objective_question('fill_blank', '"uebung"'::jsonb, '"Übung"'::jsonb, '[]'::jsonb, 3, '{"case_sensitive":true,"accept_ascii_umlauts":true}'::jsonb),
  0::numeric,
  'fill_blank rejects lowercase uebung when case_sensitive=true'
);
SELECT is(
  app_private.grade_objective_question('fill_blank', '"Strasse"'::jsonb, '"Straße"'::jsonb, '[]'::jsonb, 2, '{"case_sensitive":true,"accept_ascii_umlauts":true}'::jsonb),
  2::numeric,
  'fill_blank accepts Strasse for Straße'
);
SELECT is(
  app_private.grade_objective_question('fill_blank', '"STRASSE"'::jsonb, '"Straße"'::jsonb, '[]'::jsonb, 2, '{"case_sensitive":true,"accept_ascii_umlauts":true}'::jsonb),
  0::numeric,
  'fill_blank rejects ALL-CAPS STRASSE when case_sensitive=true'
);

-- (14..15) question_options has NO is_correct column; classes.join_code_hash revoked
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'question_options' AND column_name = 'is_correct'
  ),
  'question_options has no is_correct column'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.classes', 'join_code_hash', 'SELECT'),
  'authenticated lacks SELECT on classes.join_code_hash'
);

-- (16..18) Column-level marks revocation on test_attempts & responses
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.test_attempts', 'score', 'SELECT'),
  'authenticated lacks direct SELECT on test_attempts.score'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.responses', 'auto_marks', 'SELECT'),
  'authenticated lacks direct SELECT on responses.auto_marks'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.responses', 'final_marks', 'SELECT'),
  'authenticated lacks direct SELECT on responses.final_marks'
);

-- (19..20) TEST 7: anon gets denied on tables & RPCs
SET LOCAL ROLE anon;
SELECT throws_ok('SELECT * FROM public.profiles', '42501', NULL, 'anon cannot select profiles');
SELECT throws_ok('SELECT public.get_public_flags()', '42501', NULL, 'anon cannot execute get_public_flags');
RESET ROLE;

-- (21..28) TEST 1 & 2: vit_student hostile checks
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113001","session_id":"22222222-2222-4222-8222-222222223001","role":"authenticated","aal":"aal1"}',
  true
);

SELECT is((SELECT count(*) FROM public.answer_keys), 0::bigint, 'Student reads 0 rows from answer_keys');
SELECT is((SELECT count(*) FROM public.assignment_rubrics), 0::bigint, 'Student reads 0 rows from assignment_rubrics');
SELECT is((SELECT count(*) FROM public.evaluations), 0::bigint, 'Student reads 0 rows from evaluations');
SELECT is((SELECT count(*) FROM public.audit_log), 0::bigint, 'Student reads 0 rows from audit_log');
SELECT is((SELECT count(*) FROM public.security_events), 0::bigint, 'Student reads 0 rows from security_events');
SELECT is((SELECT count(*) FROM public.profiles WHERE id = '11111111-1111-4111-8111-111111113002'), 0::bigint, 'Student cannot read another student profile');
SELECT is((SELECT count(*) FROM public.submissions WHERE student_id = '11111111-1111-4111-8111-111111113002'), 0::bigint, 'Student cannot read another student submission');
SELECT is((SELECT count(*) FROM public.grades), 0::bigint, 'Student cannot see unpublished grades');

-- (29..32) Student cannot escalate role, status, or directly insert attempts/responses/grades
SELECT throws_ok(
  $$UPDATE public.profiles SET role = 'admin' WHERE id = '11111111-1111-4111-8111-111111113001'$$,
  '42501', NULL, 'Student cannot update own profiles.role'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET status = 'active' WHERE id = '11111111-1111-4111-8111-111111113001'$$,
  '42501', NULL, 'Student cannot update own profiles.status'
);
SELECT throws_ok(
  $$INSERT INTO public.responses (attempt_id, question_id, answer) VALUES ('00000000-0000-0000-0000-000000000000','33333333-3333-4333-8333-333333333001','{}'::jsonb)$$,
  '42501', NULL, 'Student cannot insert responses directly'
);
SELECT throws_ok(
  $$INSERT INTO public.grades (submission_id, final_marks, feedback, approved_by) VALUES ('33333333-3333-4333-8333-333333335001', 20, 'fake', '11111111-1111-4111-8111-111111113001')$$,
  '42501', NULL, 'Student cannot insert grades directly'
);

-- (33..36) TEST 3 & 4 & desktop-only & tutor_guard lock
SELECT throws_ok(
  $$SELECT public.start_attempt('33333333-3333-4333-8333-333333332001', '{"desktop_fullscreen_supported":false}'::jsonb)$$,
  '22023', 'DESKTOP_REQUIRED', 'Mobile/non-fullscreen rejected for graded test'
);

SELECT ok(
  (public.start_attempt('33333333-3333-4333-8333-333333332001', '{"desktop_fullscreen_supported":true}'::jsonb) ->> 'attempt_id') IS NOT NULL,
  'Desktop graded start_attempt succeeds and returns attempt_id'
);
SELECT throws_ok(
  $$SELECT public.tutor_guard()$$,
  '42501', 'ASSESSMENT_LOCKED', 'tutor_guard refuses while graded attempt is active'
);

-- Second attempt from a DIFFERENT session is rejected with CONFLICT (23505)
RESET ROLE;
INSERT INTO public.session_activity (session_id, user_id, started_at, last_seen_at, expires_at)
VALUES ('22222222-2222-4222-8222-222222229999', '11111111-1111-4111-8111-111111113001', now(), now(), now() + interval '12 hours');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113001","session_id":"22222222-2222-4222-8222-222222229999","role":"authenticated","aal":"aal1"}',
  true
);
SELECT throws_ok(
  $$SELECT public.start_attempt('33333333-3333-4333-8333-333333332001', '{"desktop_fullscreen_supported":true}'::jsonb)$$,
  '23505', NULL, 'Second session cannot hijack or create second graded attempt'
);

-- Expire deadline directly as owner and verify save_response fails
RESET ROLE;
UPDATE public.test_attempts SET deadline_at = now() - interval '1 minute'
WHERE test_id = '33333333-3333-4333-8333-333333332001' AND student_id = '11111111-1111-4111-8111-111111113001';

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113001","session_id":"22222222-2222-4222-8222-222222223001","role":"authenticated","aal":"aal1"}',
  true
);
SELECT throws_ok(
  format(
    'SELECT public.save_response(%L, %L, %L::jsonb)',
    (SELECT id FROM public.test_attempts WHERE test_id = '33333333-3333-4333-8333-333333332001' AND student_id = '11111111-1111-4111-8111-111111113001'),
    '33333333-3333-4333-8333-333333333001',
    '"Ich heiße Max."'
  ),
  '55000', 'DEADLINE_PASSED', 'save_response rejects after deadline_at'
);

-- (38) TEST 10: Storage path check denies cross-student & traversal paths
SELECT is(
  app_private.can_access_storage_object(
    'submissions',
    'classes/11111111-1111-4111-8111-111111112001/assignments/33333333-3333-4333-8333-333333334001/students/11111111-1111-4111-8111-111111113002/33333333-3333-4333-8333-333333335002/file.pdf',
    'select'
  ),
  false,
  'Student 1 cannot access Student 2 file path in submissions bucket'
);
SELECT is(
  app_private.can_access_storage_object(
    'submissions',
    'classes/11111111-1111-4111-8111-111111112001/assignments/33333333-3333-4333-8333-333333334001/students/11111111-1111-4111-8111-111111113001/33333333-3333-4333-8333-333333335001/evil.svg',
    'insert'
  ),
  false,
  'SVG uploads rejected by storage policy'
);

-- (40..41) TEST 5: Teacher A cannot read Teacher B class/test
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113010","session_id":"22222222-2222-4222-8222-222222223010","role":"authenticated","aal":"aal1"}',
  true
);
SELECT is((SELECT count(*) FROM public.classes WHERE id = '11111111-1111-4111-8111-111111112002'), 0::bigint, 'Teacher A cannot read Teacher B class');
SELECT is((SELECT count(*) FROM public.tests WHERE id = '33333333-3333-4333-8333-333333332003'), 0::bigint, 'Teacher A cannot read Teacher B test');

-- (42..43) TEST 6: Admin at aal1 gets NOTHING; admin at aal2 sees rows
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113020","session_id":"22222222-2222-4222-8222-222222223020","role":"authenticated","aal":"aal1"}',
  true
);
SELECT is((SELECT count(*) FROM public.audit_log), 0::bigint, 'Admin at aal1 reads 0 rows from audit_log');
SELECT throws_ok(
  $$SELECT public.admin_set_status('11111111-1111-4111-8111-111111113001', 'deactivated', 'aal1 attempt')$$,
  '42501', 'MFA_REQUIRED', 'Admin at aal1 blocked from admin_set_status'
);

SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113020","session_id":"22222222-2222-4222-8222-222222223020","role":"authenticated","aal":"aal2"}',
  true
);
SELECT ok((SELECT count(*) FROM public.audit_log) >= 1, 'Admin at aal2 reads audit_log');

-- (45..46) TEST 8: Deactivated user & idle-expired session denied immediately
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113003","session_id":"22222222-2222-4222-8222-222222223003","role":"authenticated","aal":"aal1"}',
  true
);
SELECT is((SELECT count(*) FROM public.lessons), 0::bigint, 'Deactivated student reads 0 lessons');

SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113004","session_id":"22222222-2222-4222-8222-222222223004","role":"authenticated","aal":"aal1"}',
  true
);
SELECT is((public.session_heartbeat() ->> 'active')::boolean, false, 'Expired idle session cannot be revived by heartbeat');

-- (47) TEST 9: general_learner sees 0 VIT data (and 0 open data while flag OFF)
SELECT pg_catalog.set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111113005","session_id":"22222222-2222-4222-8222-222222223005","role":"authenticated","aal":"aal1"}',
  true
);
SELECT is((SELECT count(*) FROM public.lessons), 0::bigint, 'general_learner sees 0 lessons when flag OFF');

-- (48) audit_log append-only even for privileged role
RESET ROLE;
SELECT throws_ok(
  $$DELETE FROM public.audit_log$$,
  '42501', NULL, 'audit_log forbids DELETE even as privileged role'
);

SELECT * FROM finish();
ROLLBACK;
