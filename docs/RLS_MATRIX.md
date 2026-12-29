# DeutschHub — Row-Level Security Matrix (`docs/RLS_MATRIX.md`)

> **Phase 2 design document — awaiting approval before Phase 3 implementation.**  
> **Default deny:** Every table in `public` and `storage.objects` has `RLS` enabled. All default privileges are revoked from `public`, `anon`, and `authenticated`, then re-granted explicitly as listed below.  
> **Policy performance rule:** Every call to `auth.uid()` / `auth.jwt()` / `app_private.*` inside a policy is wrapped in `(SELECT ...)` so Postgres evaluates it once per statement (eliminates `auth_rls_initplan` lints). One consolidated permissive policy per `(table, command)` avoids `multiple_permissive_policies` warnings.

---

## 1. Private Helper Predicates (`app_private`, non-exposed schema)

All helpers are `SECURITY DEFINER`, `SET search_path = ''`, fully schema-qualified, `REVOKE EXECUTE FROM public, anon`, granted to `authenticated` only when referenced inside RLS policies.

| Helper | Contract |
| --- | --- |
| `app_private.current_uid()` | Returns `(SELECT auth.uid())` |
| `app_private.current_role()` | Returns `role` from `public.profiles` for `current_uid()` **only if** `status = 'active'`, else `NULL` |
| `app_private.is_active_user()` | `EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.status = 'active')` |
| `app_private.is_session_active()` | Checks `public.session_activity` matching JWT `session_id`: `revoked = false`, `now() < expires_at`, and (`last_seen_at > now() - idle_interval` **OR** user has an `in_progress` graded attempt whose `deadline_at > now()`) |
| `app_private.is_admin_aal2()` | `current_role() = 'admin' AND (SELECT auth.jwt() ->> 'aal') = 'aal2' AND is_session_active()` |
| `app_private.teaches_class(p_class_id)` | `current_role() = 'teacher' AND is_session_active() AND EXISTS (SELECT 1 FROM public.class_teachers WHERE class_id = p_class_id AND teacher_id = auth.uid())` |
| `app_private.enrolled_in_class(p_class_id)` | `current_role() = 'vit_student' AND is_session_active() AND EXISTS (SELECT 1 FROM public.enrolments WHERE class_id = p_class_id AND student_id = auth.uid() AND status = 'active')` |
| `app_private.general_learner_enabled()` | Reads `public.app_settings` key `'general_learner_enabled'` (`false` by default) |
| `app_private.has_active_graded_attempt()` | `EXISTS (SELECT 1 FROM public.test_attempts WHERE student_id = auth.uid() AND mode = 'graded' AND status = 'in_progress' AND deadline_at > now())` |

**Baseline rule for every table:**
- **`anon`:** **DENY ALL** (`SELECT/INSERT/UPDATE/DELETE` = none).
- **Deactivated user (`profiles.status != 'active'`):** **DENY ALL**.
- **Expired/revoked session (`NOT is_session_active()`):** **DENY ALL** sensitive reads/writes (except client calling sign-out; an expired session can **never** be revived by `session_heartbeat`).
- **`admin` at `aal1` (no TOTP MFA):** **DENY ALL** (treated identically to unauthorized).
- **`service_role`:** Edge Functions and `pg_cron` only; never leaves the server.

---

## 2. Table-by-Table RLS Matrix

Legend: **—** = Denied | **Own** = own rows only | **OwnC** = classes taught by teacher | **EnrPub** = actively enrolled classes, `status = 'published'` only | **Open** = `is_open_a1 = true AND status = 'published'` only when `general_learner_enabled()` | **Pub** = only when `published_at IS NOT NULL` / `results_published_at IS NOT NULL` | **RPC** = write only via audited server RPC / Edge Function | **All(A)** = all rows (audited).

| Table | `anon` | `vit_student` | `general_learner` (flag OFF by default) | `teacher` | `admin` (`aal1`) | `admin` (`aal2`) |
| --- | --- | --- | --- | --- | --- | --- |
| `profiles` | — | S: Own · U: Own cols (`full_name, programme, year, bio, helper_lang`) only | S: Own · U: Own safe cols | S: Own + students enrolled in OwnC · U: Own safe cols | — | S: All · U/D: **RPC** (`admin_set_role`, `admin_set_status`) |
| `teacher_allowlist` | — | — | — | — | — | S/I/U/D: All(A) |
| `terms` | — | S: Active term only | — | S: All | — | S/I/U/D: All(A) |
| `classes` | — | S: Enrolled classes (excludes `join_code_hash`) | — | S: OwnC · U: OwnC (limited cols) | — | S/I/U/D: All(A) |
| `class_teachers` | — | — | — | S: Own rows | — | S/I/U/D: All(A) |
| `enrolments` | — | S: Own · I: **RPC** (`join_class`) | — | S: OwnC · I/U: **RPC** (`import_roster`, approve/remove in OwnC) | — | S/I/U/D: All(A) |
| `session_activity` | — | S: Own · I/U: **RPC** (`session_heartbeat`) | S: Own · I/U: **RPC** | S: Own · I/U: **RPC** | — | S: All · U(revoke): **RPC** |
| `topics` | — | S: All | S: All (if flag ON) | S: All | — | S/I/U/D: All(A) |
| `lessons` | — | S: EnrPub | S: Open | S/I/U: OwnC (+ draft) · D: soft-delete OwnC | — | S/I/U/D: All(A) |
| `lesson_classes` | — | S: Own enrolled | — | S/I/D: OwnC | — | S/I/U/D: All(A) |
| `lesson_resources` | — | S: Parent EnrPub | S: Parent Open | S/I/U/D: Parent OwnC | — | S/I/U/D: All(A) |
| `lesson_progress` | — | S/I/U: Own (enrolled lesson only) | S/I/U: Own (open lesson only) | S: Students in OwnC | — | S: All |
| `tests` | — | S: EnrPub | S: Open (`mode='practice'`) | S/I/U: OwnC (locked graded tests immutable) | — | S/I/U/D: All(A) |
| `test_classes` | — | S: Own enrolled | — | S/I/D: OwnC | — | S/I/U/D: All(A) |
| `questions` | — | S: Parent EnrPub (via RPC for active graded) | S: Parent Open practice | S/I/U/D: Parent OwnC (respect `locked_at`) | — | S/I/U/D: All(A) |
| `question_options` | — | S: Parent EnrPub | S: Parent Open practice | S/I/U/D: Parent OwnC | — | S/I/U/D: All(A) |
| `answer_keys` | **—** | **—** *(NEVER)* | **—** *(NEVER)* | S/I/U/D: Parent OwnC (respect `locked_at`) | **—** | S: All · I/U/D: All(A) |
| `test_attempts` | — | S: Own (marks hidden until `results_published_at` for graded) · I/U: **RPC** only | S: Own practice · I/U: **RPC** only | S: Attempts in OwnC · U: **RPC** (`reopen_attempt`) | — | S: All |
| `responses` | — | S: Own (marks/feedback hidden until published for graded) · I/U: **RPC** only | S: Own practice · I/U: **RPC** only | S: Attempts in OwnC · U: **RPC** | — | S: All |
| `violations` | — | S: Own (count/type only; or hidden during active test) · I: **RPC** (`record_violation`) | — | S: Attempts in OwnC | — | S: All |
| `assignments` | — | S: EnrPub | — | S/I/U: OwnC (soft-delete) | — | S/I/U/D: All(A) |
| `assignment_rubrics` | **—** | **—** *(NEVER)* | **—** | S/I/U/D: Parent OwnC | **—** | S/I/U/D: All(A) |
| `assignment_classes` | — | S: Own enrolled | — | S/I/D: OwnC | — | S/I/U/D: All(A) |
| `assignment_attachments` | — | S: Parent EnrPub | — | S/I/D: Parent OwnC | — | S/I/U/D: All(A) |
| `submissions` | — | S: Own · I/U: **RPC** (`create_submission`, `request_review`) | — | S: Assignments in OwnC | — | S: All |
| `submission_files` | — | S: Own · I: **RPC** (`finalize_upload`) | — | S: Submissions in OwnC | — | S: All |
| `evaluations` | **—** | **—** *(AI marks never visible until teacher approves)* | **—** | S: OwnC · I/U: **RPC** (`approve_grade`) | **—** | S: All |
| `grades` | — | S: Own **Pub** (`published_at IS NOT NULL`) | — | S: OwnC · I/U: **RPC** (`approve_grade`, `publish_results`) | — | S: All |
| `exam_schedules` | — | S: Actively enrolled classes | — | S/I/U/D: OwnC | — | S/I/U/D: All(A) |
| `notifications` | — | S: Own · U: Own (`read_at` only) | S: Own · U: Own (`read_at` only) | S: Own · U: Own (`read_at` only) | — | S: Own · U: Own (`read_at` only) |
| `push_subscriptions` | — | S/I/D: Own | S/I/D: Own | S/I/D: Own | — | S/I/D: Own |
| `audit_log` | **—** | **—** | **—** | **—** *(or own actions via RPC? No direct table read)* | **—** | S: All *(NO I/U/D for ANY client role — append-only via `app_private.log_audit`)* |
| `security_events` | **—** | **—** | **—** | **—** | **—** | S: All *(NO client I/U/D)* |
| `ai_jobs` | **—** | **—** | **—** | S: OwnC jobs (read status only) | **—** | S: All |
| `app_settings` | — | S: Safe public flags via RPC only | S: Safe public flags via RPC only | S: Safe flags only | — | S/U: All(A) |

> **Column note on `classes.join_code_hash`:** Never expose `join_code_hash` to `vit_student` — revoke column-level `SELECT` on `join_code_hash` from `authenticated` (expose safe columns via view with `security_invoker = true` or RPC).  
> **Column note on `test_attempts` & `responses`:** Because RLS filters rows rather than columns, **graded-test `score`, `auto_marks`, `ai_marks`, `teacher_marks`, `final_marks`, and `feedback` must be served through student-safe views/RPCs** (or nulled in student RPC responses until `tests.results_published_at IS NOT NULL`), AND direct `SELECT` on `responses` / `test_attempts` columns containing unpublished marks must be revoked from `vit_student`!

---

## 3. Storage Bucket Policies (`storage.objects`)

All buckets have `public = false`. Downloads always use short-lived signed URLs (`expiresIn <= 120`–`300` seconds).

| Bucket | `SELECT` (for `createSignedUrl`) | `INSERT` | `UPDATE` / `DELETE` |
| --- | --- | --- | --- |
| `lesson-materials` | `vit_student` enrolled in `split_part(name,'/',2)::uuid` (lesson published) · `teacher` teaching that class · `admin (aal2)` | `teacher` teaching that class · `admin (aal2)` (after RPC issues path) | `teacher` teaching that class · `admin (aal2)` |
| `assignment-attachments` | `vit_student` enrolled in class (assignment published) · `teacher` teaching class · `admin (aal2)` | `teacher` teaching class · `admin (aal2)` | `teacher` teaching class · `admin (aal2)` |
| `submissions` | Owning `vit_student` (`split_part(name,'/',6)::uuid = auth.uid()`) · `teacher` teaching class · `admin (aal2)` | **RPC/Edge Function signed upload URL only** (or strict path check matching own `submission_id` & open deadline) | **Denied for students after submit/deadline**; `admin (aal2)` only for retention purge |

---

## 4. Direct Mapping to Required Hostile Tests (Section 16)

Every row in this matrix will be verified with **real client JWTs** (pgTAP + Deno/Playwright integration tests):
1. `vit_student` cannot `SELECT` `answer_keys`, `assignment_rubrics`, `evaluations`, `audit_log`, `security_events`, or another student's `test_attempts`/`responses`/`submissions`/`grades`/`notifications`.
2. `vit_student` cannot `UPDATE` own `profiles.role`, `profiles.status`, `test_attempts.score`, `test_attempts.deadline_at`, `test_attempts.status`, or `INSERT`/`UPDATE` `responses`/`violations`/`grades` directly.
3. `vit_student` cannot start a second graded attempt (including 10 concurrent `start_attempt` requests).
4. `save_response` after `deadline_at` fails server-side.
5. `teacher` A cannot read/update/delete `teacher` B's classes, lessons, tests, answer keys, submissions, or grades by swapping UUIDs.
6. `admin` with `aal1` receives 0 rows / `403` on every admin table and RPC.
7. `anon` receives 0 rows / `401` on every table and RPC.
8. Deactivated user (`status = 'deactivated'`) or idle-expired/revoked session is refused immediately even with an unexpired JWT.
9. `general_learner` sees 0 VIT classes, lessons, tests, assignments, or exam schedules (and 0 open data when `general_learner_enabled = false`).
10. Signed URLs expire; student B cannot request a signed URL for student A's file path.
11. Lookalike email domains (`a@vitstudent.ac.in.evil.com`, `a@evilvitstudent.ac.in`, `a@sub.vitstudent.ac.in`, unlisted `a@vit.ac.in`) are rejected by `before_user_created`.
