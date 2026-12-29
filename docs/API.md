# DeutschHub — Server Function & API Contracts (`docs/API.md`)

> **Phase 2 design document — awaiting approval before Phase 3 implementation.**  
> All sensitive writes, scoring, timing, answer-key checks, file verification, role changes, and analytics run exclusively inside PostgreSQL RPCs or Supabase Edge Functions (TypeScript / Deno). Clients **never** send `score`, `deadline_at`, `role`, `status`, or `student_id`. All timestamps are server `now()` (`timestamptz`), rendered in `Asia/Kolkata`.  
> **Error contract:** Safe, non-leaking codes (`UNAUTHORIZED`, `FORBIDDEN`, `MFA_REQUIRED`, `SESSION_EXPIRED`, `NOT_FOUND`, `CONFLICT`, `DEADLINE_PASSED`, `DESKTOP_REQUIRED`, `RATE_LIMITED`, `VALIDATION_ERROR`, `UPLOAD_INVALID`). Never reveal whether an email/account exists.

---

## 1. Auth Hook & Session Lifecycle

### 1.1 `before_user_created` (Supabase Auth Hook — Postgres or Edge Function)
- **Trigger:** Supabase Auth **Before User Created** hook (server-verified).
- **Input:** `{ user: { email, app_metadata, ... } }`.
- **Rules:**
  - Extract exact lower-cased domain **after the last `@`** (`split_part(email, '@', ...)` / `email.slice(email.lastIndexOf('@') + 1).toLowerCase()`). Reject empty, whitespace, or multiple `@`.
  - `vitstudent.ac.in` (exact match, no subdomains, no suffix) → eligible for `vit_student`.
  - `vit.ac.in` (exact match) → MUST exist in `public.teacher_allowlist` (lower-cased exact match). Otherwise reject signup with safe generic error (`"Registration not permitted for this email"`).
  - Any other domain → allowed **only** when `app_settings.general_learner_enabled = true`; else reject.
  - Test vectors (must all fail): `a@vitstudent.ac.in.evil.com`, `a@evilvitstudent.ac.in`, `a@sub.vitstudent.ac.in`, unlisted `a@vit.ac.in`.
- **Note:** Google OAuth `hd` parameter is UX convenience only, never a security check. Linking Google + password for the same verified email resolves to one account & one role. Turnstile/hCaptcha token verified by Supabase Auth on password sign-up, sign-in, and reset.

### 1.2 `session_heartbeat()` (RPC)
- **Auth:** `authenticated` + `is_active_user()`.
- **Rate limit:** Client sends at most once per 60 s after real user input; server ignores calls faster than 30 s.
- **Behaviour:**
  - Reads JWT `session_id`.
  - If row missing and `now() < jwt_iat + max_session_hours (12h)`: creates row.
  - If `revoked = true`, `now() >= expires_at`, or `last_seen_at < now() - idle_interval` (15 min students, 10 min staff) **and no active graded attempt**: returns `{ active: false, reason: 'SESSION_EXPIRED' }` — **never revives an expired session**.
  - Otherwise updates `last_seen_at = now()` and returns `{ active: true, expires_at, idle_timeout_seconds }`.

---

## 2. Assessment & Integrity RPCs

### 2.1 `start_attempt(p_test_id uuid, p_client_env jsonb)` (RPC)
- **Auth:** `vit_student` (or `general_learner` for `is_open_a1` practice when flag ON) + `is_session_active()`.
- **Checks:**
  - Test exists, `status = 'published'`, `deleted_at IS NULL`, active enrolment in one of `test_classes`.
  - For `mode = 'graded'`:
    - `now()` within `[opens_at, closes_at]`.
    - `p_client_env.desktop_fullscreen_supported = true` (per approved decision: **graded tests are desktop/laptop only**; phones rejected with `DESKTOP_REQUIRED`).
    - Serialized by partial unique index `(test_id, student_id) WHERE mode = 'graded'` + `INSERT ... ON CONFLICT DO NOTHING` inside transaction: **10 parallel requests return either the single active attempt or `CONFLICT` — never 2 attempts**.
    - Locks `active_session_id` to caller's JWT `session_id` (second device cannot silently hijack).
    - Sets `deadline_at = LEAST(now() + make_interval(mins => duration_minutes), COALESCE(closes_at, 'infinity'))`.
- **Returns:** `{ attempt_id, test_version, mode, started_at, deadline_at, active_session_id, questions: [{ id, type, prompt, marks, position, config_public, options: [{ id, text, position }] }], saved_responses }`. **Zero `answer_keys` or `rubric` fields ever returned.**
- **Side effects:** Writes `audit_log` for graded start. Sets `tests.locked_at` on first graded attempt if not yet locked.

### 2.2 `save_response(p_attempt_id uuid, p_question_id uuid, p_answer jsonb)` (RPC)
- **Auth:** Owning student + `is_session_active()` (or valid `in_progress` deadline for graded).
- **Checks:** Attempt `status IN ('in_progress','reopened')`, `now() <= deadline_at`, matching `active_session_id` (for graded), `question_id` belongs to `attempt.test_id`, payload validated against `question.type` & max length.
- **Returns:** `{ saved_at }`. Fails with `DEADLINE_PASSED` after deadline.

### 2.3 `submit_attempt(p_attempt_id uuid, p_reason text default 'student_submit')` (RPC)
- **Auth:** Owning student (or `service_role` cron job / internal 3rd violation trigger).
- **Idempotency:** Row-locked `SELECT ... FOR UPDATE`; if already submitted/auto_submitted/graded/published, returns existing status without double-grading.
- **Transaction:**
  - Sets `status`, `submitted_at = now()`, `submit_reason`.
  - Grades objective questions (`mcq`, `true_false`, `multi_select`, `matching`, `reorder`, `fill_blank`) against `answer_keys` using server normalization (`trim`, collapse spaces, Unicode `NFC`, per-question `case_sensitive`, `accept_ascii_umlauts` (`ae/oe/ue/ss`), `accepted_alternatives`, `grading_mode: 'all_or_nothing' | 'partial'`).
  - Queues subjective questions (`short_answer`, `essay`) into `ai_jobs` **only if** `ai_evaluation_enabled = true` and student consented (`ai_consent_at IS NOT NULL`).
  - Writes `audit_log` and notifies teacher (for graded tests).
- **Returns:**
  - For `mode = 'practice'`: `{ status, score, max_score, submitted_at }`.
  - For `mode = 'graded'`: `{ status, submitted_at, results_published: false }` (**no score or feedback until teacher publishes**).

### 2.4 `check_practice_answer(p_attempt_id uuid, p_question_id uuid, p_answer jsonb)` (RPC)
- **Auth:** Owning student.
- **Strict guard:** Refuses (`FORBIDDEN`) if `test.mode != 'practice'` or if student has an active graded attempt (`has_active_graded_attempt()`).
- **Returns:** `{ is_correct, marks_awarded, max_marks, explanation }` (never leaks keys for graded tests).

### 2.5 `record_violation(p_attempt_id uuid, p_event_id text, p_type violation_type, p_details jsonb)` (RPC)
- **Auth:** Owning student, matching `active_session_id`, attempt `in_progress`.
- **Idempotency:** Unique `event_id` returns existing count cleanly.
- **Deduplication:** Events within **3 seconds** of the last counted violation are stored with `counted = false`.
- **Escalation:** Counted violation #1 and #2 → warning `{ warning_no, auto_submitted: false }`. Counted violation #3 → calls `submit_attempt(p_attempt_id, 'third_violation')`, revokes `session_activity` row, logs `security_events`, notifies teacher, returns `{ warning_no: 3, auto_submitted: true, sign_out: true }`.
- **Honest UX note:** Frontend reminds teachers that these measures deter cheating and cannot detect a second device.

### 2.6 `auto_submit_expired_attempts()` (pg_cron job, every 1 min)
- `service_role` / `app_private` only. Finds `test_attempts WHERE status = 'in_progress' AND deadline_at < now()` and invokes `submit_attempt(id, 'deadline_expired')`. Handles closed tabs, dead batteries, lost networks.

### 2.7 `reopen_attempt(p_attempt_id uuid, p_extra_minutes integer, p_reason text)` (RPC)
- **Auth:** `teacher` teaching the class (or `admin` `aal2`).
- **Validation:** Non-empty written `p_reason` (min 10 chars), `p_extra_minutes BETWEEN 1 AND 180`.
- **Behaviour:** Sets `status = 'reopened'`, new `deadline_at = now() + extra`, logs `before`/`after` in `audit_log`, notifies student.

---

## 3. Assignments, Files & Grading RPCs / Edge Functions

### 3.1 `create_submission(p_assignment_id uuid, p_files jsonb)` (RPC / Edge Function)
- **Auth:** `vit_student` actively enrolled in assignment's class + `is_session_active()`.
- **Checks:** Assignment `published`, not soft-deleted; deadline check (`now() <= due_at` OR `allow_late = true`); no published grade yet; validates declared file metadata (`mime`, `size_bytes`, extension allowlist: images ≤ 5 MB, PDF/DOCX ≤ 10 MB, audio ≤ 20 MB; max files per submission).
- **Returns:** `{ submission_id, version, is_late, upload_targets: [{ storage_path, signed_upload_url }] }` (random UUID filenames under `classes/{class_id}/assignments/{assignment_id}/students/{uid}/{submission_id}/{uuid}.{ext}`).

### 3.2 `finalize_upload(p_submission_id uuid)` (Edge Function)
- **Auth:** Owning `vit_student` (verifies JWT).
- **Checks:** Fetches object header bytes from Storage using server client and verifies **file magic bytes** (rejects spoofed `.html`/`.svg`/`.exe` renamed to `.pdf`/`.jpg`/`.png`/`.webp`/`.docx`/`.mp3`/`.m4a`), computes SHA-256, checks actual byte size against limits, deletes rejected files immediately.
- **Commits:** Inserts `submission_files` with `verified_at = now()`, sets `submissions.status = 'submitted' | 'late'`, notifies teacher, logs `audit_log`. Optionally queues `ai_jobs` when flag ON + consented.

### 3.3 `get_signed_file_url(p_bucket text, p_path text)` (Edge Function)
- Verifies JWT, active status, session active, and ownership/class enrolment/teacher assignment matching `docs/RLS_MATRIX.md`. Issues short-lived signed URL (`expiresIn = 120` s). Denies cross-student / cross-teacher access with `403`.

### 3.4 `approve_grade(p_submission_id uuid | p_response_id uuid, p_final_marks numeric, p_feedback text, p_publish boolean)` (RPC)
- **Auth:** `teacher` teaching the class.
- **Checks:** `0 <= p_final_marks <= max_marks`, non-empty feedback.
- **Behaviour:** Sets `teacher_marks` / `grades.final_marks` (`final_marks = teacher_marks ?? auto_marks ?? approved_ai_marks`), optional `published_at = now()`, writes `audit_log` with `before`/`after` (captures any AI override), notifies student on publication.

### 3.5 `publish_results(p_test_id uuid)` (RPC)
- **Auth:** `teacher` teaching the test's class.
- **Behaviour:** Sets `tests.results_published_at = now()`, marks graded attempts `'published'`, notifies all attempted students, writes `audit_log`.

### 3.6 `request_review(p_submission_id uuid, p_note text)` (RPC)
- **Auth:** Owning `vit_student`. Sets `status = 'review_requested'`, stores note, notifies teacher, logs `audit_log`.

---

## 4. Classes, Imports, Analytics, Admin & Reminders

| Operation | Auth | Contract Summary |
| --- | --- | --- |
| `join_class(p_code text)` (RPC) | `vit_student` | Rate-limited (5/10 min per user/IP). Matches `classes.join_code_hash`. Creates `enrolments(status = 'pending', source = 'join_code')` for **teacher approval** — students never auto-enrol. |
| `import_questions(p_test_id, p_file_path, p_dry_run)` (Edge Fn) | `teacher` (own class) | Server CSV/XLSX parse (size ≤ 2 MB, ≤ 100 rows). Dry run returns row/column errors. Confirm commits inside one DB transaction. Respects `tests.locked_at`. |
| `import_roster(p_class_id, p_file_path, p_dry_run)` (Edge Fn) | `teacher` (own class) / `admin (aal2)` | Server CSV/XLSX parse. Dry run validates email domain (`vitstudent.ac.in`), duplicates, reg_no. Commit upserts `enrolments` in one transaction. |
| `export_csv_safe(p_scope, p_id)` (Edge Fn) | `teacher` (own class) / `admin (aal2)` | Neutralizes spreadsheet formula injection (prefix cells starting with `= + - @ \t \r` with `'`). |
| `get_class_analytics(p_class_id, p_test_id, p_mode)` (RPC) | `teacher` (own class) / `admin (aal2)` | Returns `average`, `highest`, `lowest`, per-question accuracy, not-attempted list, progress over time. Explicitly returns **both `latest` and `best`** aggregates for practice attempts. |
| `admin_set_role(p_user_id, p_new_role, p_reason)` (RPC) | `admin` (`aal2`) | Prevents self-demotion of last admin, updates `profiles.role`, revokes target's `session_activity`, writes `audit_log` (`before`/`after`). |
| `admin_set_status(p_user_id, p_status, p_reason)` (RPC) | `admin` (`aal2`) | Deactivation revokes all active `session_activity` rows immediately, writes `audit_log`. |
| `send_deadline_reminders()` (`pg_cron`, every 15 min) | `service_role` | Inserts `notifications` for assignments/exams due in `24h` and `1h` using `dedup_key` unique constraint (zero duplicates). |
| `ai_evaluate_job(job_id)` (Edge Fn — **Phase 10**, flag OFF) | `service_role` | Provider interface (swappable model). Sends **zero PII** (no name, email, reg_no). Daily spend cap from `app_settings`. Strict JSON schema output (`extracted_text`, `per_criterion`, `total` clamped `0..max`, simple German feedback, `confidence`, `flags`). Prompt-injection/low-confidence/blank/wrong-language → `needs_review`. No tools or direct write beyond `evaluations`. |
| `tutor_guard` (Edge Fn stub — **Phase 11**, no chatbot) | `vit_student` | Interface only. Refuses (`403 ASSESSMENT_LOCKED`) whenever `app_private.has_active_graded_attempt()` is true. |

---

## 5. Security Headers, Rate Limits & CORS

- **Edge Functions CORS:** Exact production + local dev origin allowlist (never `*`).
- **Rate limits:** Supabase Auth built-in limits + custom per-user / per-IP buckets for `join_class`, `create_submission`, `finalize_upload`, `get_signed_file_url`, `import_*`, `tutor_guard`.
- **Web headers (`next.config.mjs`, Phase 12):** `Content-Security-Policy` (tested with YouTube embeds, Turnstile, Google OAuth), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'`.

---

## 6. Open Decisions & Confirmations Needed Before Phase 3

| # | Topic | Status / Locked Default |
| --- | --- | --- |
| 1 | **Target Supabase project for the fresh schema** | **Approved:** new dev project `deutschhub-dev` (`ap-south-1`, org `vdfvqucbapwbibwnhmwj`); leave `xeljkvjxopvbduowgjrt` untouched. |
| 2 | **Docker / container runtime** | Neither `docker`, `podman`, nor `nerdctl` is installed yet (needed for local `supabase start` & SonarQube MCP). |
| 3 | **SonarQube CLI install** | **Approved** — installing in Phase 3. |
| 4 | **`general_learner` role** | Feature flag `general_learner_enabled = false` in `app_settings` (default OFF). |
| 5 | **Partial marking & late submission defaults** | Columns support both: `grading_mode = 'all_or_nothing'` default, `allow_late = false` default (overridable per question/assignment by teacher). |
| 6 | **German fill-in-the-blank tolerance defaults** | **Locked:** `case_sensitive = true` (capitalization required for German nouns), `accept_ascii_umlauts = true` (`ae/oe/ue/ss`), configurable per question. |
| 7 | **First admin & allowlisted teacher emails** | Deferred by user — `supabase/scripts/bootstrap_first_admin.sql` uses safe `<ADMIN_EMAIL>` / `<TEACHER_EMAIL>` placeholders. |
| 8 | **VIT Google OAuth third-party policy** | Pending real test with `@vitstudent.ac.in` & `@vit.ac.in` accounts. |
| 9 | **VIT timetable slot labels** | **Locked:** `Slot A1` / `Slot B2` / `Slot C1` (applied to UI in Phase 4). |
| 10 | **Under-18 / DPDP / AI budget** | `ai_evaluation_enabled = false`, consent column `ai_consent_at` ready (confirm before Phase 10). |
| 11 | **CAPTCHA provider** | **Locked:** **Cloudflare Turnstile** (free, privacy-friendly, low friction, native Supabase Auth support). |
