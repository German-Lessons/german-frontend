# DeutschHub — Fresh Database Schema & ER Diagram (`docs/ER_DIAGRAM.md`)

> **Phase 2 design document (approved direction: fresh schema matching `BACKEND_SPEC.md`).**  
> No SQL has been executed and no hosted database has been modified.  
> **Conventions:** All primary keys are `uuid` (`gen_random_uuid()`), timestamps are `timestamptz` (rendered in `Asia/Kolkata` on the client), every mutable table has `created_at` / `updated_at` maintained by trigger, soft-delete (`deleted_at timestamptz null`) is used on any record linked to marks/attempts/submissions, and every foreign key and RLS-filtered column is indexed.  
> **Non-exposed helper schema:** `app_private` holds all `SECURITY DEFINER` helper functions and triggers (`REVOKE ALL ON SCHEMA app_private FROM public, anon, authenticated;`). PostgREST exposes only `public`.

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| profiles : "id"
    AUTH_USERS ||--o{ session_activity : "user_id"
    AUTH_USERS ||--o{ notifications : "user_id"
    AUTH_USERS ||--o{ push_subscriptions : "user_id"

    terms ||--o{ classes : "term_id"
    classes ||--o{ class_teachers : "class_id"
    profiles ||--o{ class_teachers : "teacher_id"
    classes ||--o{ enrolments : "class_id"
    profiles ||--o{ enrolments : "student_id"
    classes ||--o{ exam_schedules : "class_id"

    topics ||--o{ lessons : "topic_id"
    lessons ||--o{ lesson_classes : "lesson_id"
    classes ||--o{ lesson_classes : "class_id"
    lessons ||--o{ lesson_resources : "lesson_id"
    lessons ||--o{ lesson_progress : "lesson_id"
    profiles ||--o{ lesson_progress : "student_id"

    topics ||--o{ tests : "topic_id"
    tests ||--o{ test_classes : "test_id"
    classes ||--o{ test_classes : "class_id"
    tests ||--o{ questions : "test_id"
    questions ||--o{ question_options : "question_id"
    questions ||--|| answer_keys : "question_id"
    tests ||--o{ test_attempts : "test_id"
    profiles ||--o{ test_attempts : "student_id"
    test_attempts ||--o{ responses : "attempt_id"
    questions ||--o{ responses : "question_id"
    test_attempts ||--o{ violations : "attempt_id"

    topics ||--o{ assignments : "topic_id"
    assignments ||--o{ assignment_classes : "assignment_id"
    classes ||--o{ assignment_classes : "class_id"
    assignments ||--|| assignment_rubrics : "assignment_id"
    assignments ||--o{ assignment_attachments : "assignment_id"
    assignments ||--o{ submissions : "assignment_id"
    profiles ||--o{ submissions : "student_id"
    submissions ||--o{ submission_files : "submission_id"
    submissions ||--o| grades : "submission_id"

    submissions ||--o{ evaluations : "submission_id"
    responses ||--o{ evaluations : "response_id"
    submissions ||--o{ ai_jobs : "submission_id"
    responses ||--o{ ai_jobs : "response_id"
```

---

## 2. Enums (`public`)

| Enum | Values |
| --- | --- |
| `app_role` | `'vit_student'`, `'general_learner'`, `'teacher'`, `'admin'` |
| `user_status` | `'pending_verification'`, `'active'`, `'deactivated'` |
| `enrolment_status` | `'pending'`, `'active'`, `'removed'` |
| `content_status` | `'draft'`, `'published'`, `'archived'` |
| `resource_type` | `'file'`, `'youtube_unlisted'`, `'link'` |
| `test_mode` | `'practice'`, `'graded'` |
| `question_type` | `'mcq'`, `'multi_select'`, `'true_false'`, `'fill_blank'`, `'matching'`, `'reorder'`, `'short_answer'`, `'essay'`, `'listening'` |
| `attempt_status` | `'in_progress'`, `'submitted'`, `'auto_submitted'`, `'reopened'`, `'graded'`, `'published'` |
| `violation_type` | `'fullscreen_exit'`, `'visibility_hidden'`, `'window_blur'`, `'copy_attempt'`, `'paste_attempt'`, `'context_menu'` |
| `submission_status` | `'draft'`, `'submitted'`, `'late'`, `'review_requested'`, `'graded'` |
| `eval_source` | `'ai'`, `'teacher'` |
| `job_status` | `'queued'`, `'processing'`, `'succeeded'`, `'failed'`, `'needs_review'`, `'cancelled'` |
| `exam_status` | `'scheduled'`, `'rescheduled'`, `'cancelled'`, `'completed'` |

---

## 3. Table Specifications (`public`)

### 3.1 Identity, Sessions & Classes

| Table | Key Columns & Constraints | Indexes |
| --- | --- | --- |
| `profiles` | `id uuid PK REFERENCES auth.users(id) ON DELETE CASCADE`, `full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100)`, `role app_role NOT NULL`, `status user_status NOT NULL DEFAULT 'pending_verification'`, `reg_no text UNIQUE NULL`, `programme text NULL`, `year smallint NULL CHECK (year IS NULL OR year BETWEEN 1 AND 6)`, `helper_lang text NOT NULL DEFAULT 'en' CHECK (helper_lang IN ('en','de'))`, `bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 350)`, `privacy_accepted_at timestamptz NULL`, `ai_consent_at timestamptz NULL`, `created_at`, `updated_at` | `(role, status)`, `(status)` |
| `teacher_allowlist` | `id uuid PK`, `email text NOT NULL UNIQUE` (stored lower-cased & trimmed, `CHECK (email = lower(email) AND split_part(email,'@',2) = 'vit.ac.in')`), `added_by uuid REFERENCES profiles(id)`, `notes text NOT NULL DEFAULT ''`, `created_at`, `updated_at` | `(email)` unique |
| `terms` | `id uuid PK`, `name text NOT NULL UNIQUE`, `starts_on date NOT NULL`, `ends_on date NOT NULL CHECK (ends_on > starts_on)`, `is_active boolean NOT NULL DEFAULT false`, `created_at`, `updated_at` | Partial unique index ensuring at most one `is_active = true` term |
| `classes` | `id uuid PK`, `term_id uuid NOT NULL REFERENCES terms(id)`, `class_number text NOT NULL`, `slot text NOT NULL` *(relabeled `Slot A1` / `Slot B2` / `Slot C1` — approved)*, `title text NOT NULL`, `join_code_hash text NULL` *(bcrypt/argon or SHA-256 + pepper via pgcrypto; never plaintext)*, `join_code_enabled boolean NOT NULL DEFAULT false`, `deleted_at timestamptz NULL`, `created_at`, `updated_at`, `UNIQUE (term_id, class_number)` | `(term_id)`, `(deleted_at)` |
| `class_teachers` | `class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE`, `teacher_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`, `assigned_by uuid REFERENCES profiles(id)`, `created_at`, `PRIMARY KEY (class_id, teacher_id)` | `(teacher_id, class_id)` |
| `enrolments` | `id uuid PK`, `class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE`, `student_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`, `status enrolment_status NOT NULL DEFAULT 'pending'`, `source text NOT NULL CHECK (source IN ('csv_import','join_code','admin'))`, `approved_by uuid NULL REFERENCES profiles(id)`, `created_at`, `updated_at`, `UNIQUE (class_id, student_id)` | `(student_id, status)`, `(class_id, status)` |
| `session_activity` | `session_id uuid PK`, `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `started_at timestamptz NOT NULL DEFAULT now()`, `last_seen_at timestamptz NOT NULL DEFAULT now()`, `expires_at timestamptz NOT NULL` *(max 12h server age)*, `revoked boolean NOT NULL DEFAULT false`, `revoked_reason text NULL`, `created_at`, `updated_at` | `(user_id, revoked)`, `(expires_at)` |

> **Column safety:** `profiles.role` and `profiles.status` are protected by both explicit column-level `UPDATE` grants (`full_name`, `programme`, `year`, `bio`, `helper_lang` only) AND a `BEFORE UPDATE` trigger in `app_private`. Users never read role from `auth.users.raw_user_meta_data`.

### 3.2 Learning Content

| Table | Key Columns & Constraints | Indexes |
| --- | --- | --- |
| `topics` | `id uuid PK`, `slug text NOT NULL UNIQUE`, `title text NOT NULL`, `level text NOT NULL DEFAULT 'A1' CHECK (level = 'A1')`, `position integer NOT NULL DEFAULT 0`, `created_at`, `updated_at` | `(position)` |
| `lessons` | `id uuid PK`, `topic_id uuid REFERENCES topics(id)`, `title text NOT NULL`, `notes text NOT NULL DEFAULT ''`, `vocab jsonb NOT NULL DEFAULT '[]'::jsonb`, `duration_minutes integer NOT NULL DEFAULT 10 CHECK (duration_minutes BETWEEN 1 AND 300)`, `status content_status NOT NULL DEFAULT 'draft'`, `is_open_a1 boolean NOT NULL DEFAULT false` *(for feature-flagged `general_learner` only)*, `created_by uuid NOT NULL REFERENCES profiles(id)`, `published_at timestamptz NULL`, `deleted_at timestamptz NULL`, `created_at`, `updated_at` | `(topic_id)`, `(status, is_open_a1)`, `(created_by)`, `(deleted_at)` |
| `lesson_classes` | `lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE`, `class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE`, `PRIMARY KEY (lesson_id, class_id)` | `(class_id, lesson_id)` |
| `lesson_resources` | `id uuid PK`, `lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE`, `type resource_type NOT NULL`, `title text NOT NULL`, `storage_path text NULL`, `external_url text NULL`, `mime text NULL`, `size_bytes bigint NULL`, `sha256 text NULL`, `position integer NOT NULL DEFAULT 0`, `created_at`, `CHECK ((type = 'file' AND storage_path IS NOT NULL AND external_url IS NULL) OR (type IN ('youtube_unlisted','link') AND external_url IS NOT NULL AND storage_path IS NULL))` | `(lesson_id, position)` |
| `lesson_progress` | `student_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`, `lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE`, `progress_pct smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100)`, `completed_at timestamptz NULL`, `created_at`, `updated_at`, `PRIMARY KEY (student_id, lesson_id)` | `(lesson_id)` |

### 3.3 Tests, Questions, Separated Answer Keys & Integrity

| Table | Key Columns & Constraints | Indexes |
| --- | --- | --- |
| `tests` | `id uuid PK`, `topic_id uuid REFERENCES topics(id)`, `title text NOT NULL`, `description text NOT NULL DEFAULT ''`, `mode test_mode NOT NULL`, `status content_status NOT NULL DEFAULT 'draft'`, `opens_at timestamptz NULL`, `closes_at timestamptz NULL`, `duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 300)`, `shuffle boolean NOT NULL DEFAULT false`, `desktop_only boolean NOT NULL DEFAULT true` *(enforced `true` for `mode='graded'` per approved decision)*, `version integer NOT NULL DEFAULT 1`, `locked_at timestamptz NULL`, `results_published_at timestamptz NULL`, `is_open_a1 boolean NOT NULL DEFAULT false`, `created_by uuid NOT NULL REFERENCES profiles(id)`, `deleted_at timestamptz NULL`, `created_at`, `updated_at`, `CHECK (closes_at IS NULL OR opens_at IS NULL OR closes_at > opens_at)` | `(mode, status)`, `(topic_id)`, `(created_by)`, `(deleted_at)` |
| `test_classes` | `test_id uuid NOT NULL REFERENCES tests(id) ON DELETE CASCADE`, `class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE`, `PRIMARY KEY (test_id, class_id)` | `(class_id, test_id)` |
| `questions` | `id uuid PK`, `test_id uuid NOT NULL REFERENCES tests(id) ON DELETE CASCADE`, `type question_type NOT NULL`, `prompt text NOT NULL`, `marks numeric(6,2) NOT NULL CHECK (marks > 0 AND marks <= 100)`, `position integer NOT NULL`, `difficulty text NOT NULL DEFAULT 'easy' CHECK (difficulty IN ('easy','medium','challenging'))`, `config jsonb NOT NULL DEFAULT '{}'::jsonb` *(e.g. `grading_mode: 'all_or_nothing' \| 'partial'`, `case_sensitive`, `accept_ascii_umlauts`, `media_path`)*, `deleted_at timestamptz NULL`, `created_at`, `updated_at` | `(test_id, position)` |
| `question_options` | `id uuid PK`, `question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE`, `text text NOT NULL`, `position integer NOT NULL` — **NO `is_correct` column ever** | `(question_id, position)` |
| `answer_keys` | `question_id uuid PK REFERENCES questions(id) ON DELETE CASCADE`, `correct jsonb NOT NULL`, `accepted_alternatives jsonb NOT NULL DEFAULT '[]'::jsonb`, `rubric text NOT NULL DEFAULT ''`, `explanation text NOT NULL DEFAULT ''`, `updated_by uuid REFERENCES profiles(id)`, `created_at`, `updated_at` — **ZERO student access** | PK on `question_id` |
| `test_attempts` | `id uuid PK`, `test_id uuid NOT NULL REFERENCES tests(id)`, `student_id uuid NOT NULL REFERENCES profiles(id)`, `mode test_mode NOT NULL`, `attempt_no integer NOT NULL CHECK (attempt_no >= 1)`, `status attempt_status NOT NULL DEFAULT 'in_progress'`, `active_session_id uuid NULL`, `started_at timestamptz NOT NULL DEFAULT now()`, `deadline_at timestamptz NOT NULL`, `submitted_at timestamptz NULL`, `submit_reason text NULL`, `question_order jsonb NOT NULL DEFAULT '[]'::jsonb`, `score numeric(7,2) NULL`, `max_score numeric(7,2) NOT NULL DEFAULT 0`, `reopened_by uuid NULL REFERENCES profiles(id)`, `reopen_reason text NULL`, `test_version integer NOT NULL DEFAULT 1`, `created_at`, `updated_at` | **Partial UNIQUE `(test_id, student_id) WHERE mode = 'graded'`**; UNIQUE `(test_id, student_id, attempt_no)`; `(student_id, status)`; `(status, deadline_at)` for pg_cron auto-submit |
| `responses` | `id uuid PK`, `attempt_id uuid NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE`, `question_id uuid NOT NULL REFERENCES questions(id)`, `answer jsonb NOT NULL DEFAULT 'null'::jsonb`, `auto_marks numeric(6,2) NULL`, `ai_marks numeric(6,2) NULL`, `teacher_marks numeric(6,2) NULL`, `final_marks numeric(6,2) NULL`, `feedback text NULL`, `saved_at timestamptz NOT NULL DEFAULT now()`, `created_at`, `updated_at`, `UNIQUE (attempt_id, question_id)` | `(attempt_id)`, `(question_id)` |
| `violations` | `id uuid PK`, `attempt_id uuid NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE`, `event_id text NOT NULL UNIQUE` *(client-supplied UUID for idempotency)*, `type violation_type NOT NULL`, `counted boolean NOT NULL DEFAULT true` *(false when deduplicated within 3 s window)*, `occurred_at timestamptz NOT NULL DEFAULT now()`, `details jsonb NOT NULL DEFAULT '{}'::jsonb` | `(attempt_id, occurred_at)`, `(attempt_id, counted)` |

> **Immutability:** Once a graded test has `locked_at IS NOT NULL` (on publish or first attempt), question edits require creating a new version or running an explicit, audited re-grade RPC.

### 3.4 Assignments, Submissions, Evaluations & Grades

| Table | Key Columns & Constraints | Indexes |
| --- | --- | --- |
| `assignments` | `id uuid PK`, `topic_id uuid REFERENCES topics(id)`, `title text NOT NULL`, `instructions text NOT NULL`, `due_at timestamptz NOT NULL`, `max_marks numeric(6,2) NOT NULL DEFAULT 100 CHECK (max_marks > 0 AND max_marks <= 1000)`, `allow_late boolean NOT NULL DEFAULT false` *(configurable per assignment)*, `allowed_types text[] NOT NULL DEFAULT ARRAY['pdf','jpg','png','webp','docx']`, `status content_status NOT NULL DEFAULT 'draft'`, `created_by uuid NOT NULL REFERENCES profiles(id)`, `deleted_at timestamptz NULL`, `created_at`, `updated_at` | `(topic_id)`, `(status, due_at)`, `(created_by)`, `(deleted_at)` |
| `assignment_rubrics` | `assignment_id uuid PK REFERENCES assignments(id) ON DELETE CASCADE`, `rubric jsonb NOT NULL DEFAULT '{}'::jsonb`, `marking_guidance text NOT NULL DEFAULT ''`, `updated_by uuid REFERENCES profiles(id)`, `created_at`, `updated_at` — **teacher/admin only (separated from `assignments` so RLS hides rubrics from students)** | PK on `assignment_id` |
| `assignment_classes` | `assignment_id uuid NOT NULL REFERENCES assignments(id) ON DELETE CASCADE`, `class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE`, `PRIMARY KEY (assignment_id, class_id)` | `(class_id, assignment_id)` |
| `assignment_attachments` | `id uuid PK`, `assignment_id uuid NOT NULL REFERENCES assignments(id) ON DELETE CASCADE`, `storage_path text NOT NULL`, `original_name text NOT NULL`, `mime text NOT NULL`, `size_bytes bigint NOT NULL`, `sha256 text NOT NULL`, `created_at` | `(assignment_id)` |
| `submissions` | `id uuid PK`, `assignment_id uuid NOT NULL REFERENCES assignments(id)`, `student_id uuid NOT NULL REFERENCES profiles(id)`, `version integer NOT NULL CHECK (version >= 1)`, `status submission_status NOT NULL DEFAULT 'draft'`, `submitted_at timestamptz NULL`, `is_late boolean NOT NULL DEFAULT false`, `review_request_note text NULL`, `deleted_at timestamptz NULL`, `created_at`, `updated_at`, `UNIQUE (assignment_id, student_id, version)` | `(student_id, assignment_id)`, `(assignment_id, status)`, `(deleted_at)` |
| `submission_files` | `id uuid PK`, `submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE CASCADE`, `storage_path text NOT NULL UNIQUE`, `original_name text NOT NULL`, `mime text NOT NULL`, `size_bytes bigint NOT NULL`, `sha256 text NOT NULL`, `verified_at timestamptz NULL`, `created_at` | `(submission_id)` |
| `evaluations` | `id uuid PK`, `submission_id uuid NULL REFERENCES submissions(id) ON DELETE CASCADE`, `response_id uuid NULL REFERENCES responses(id) ON DELETE CASCADE`, `source eval_source NOT NULL`, `extracted_text text NULL`, `per_criterion jsonb NULL`, `suggested_marks numeric(6,2) NULL CHECK (suggested_marks IS NULL OR suggested_marks >= 0)`, `confidence numeric(5,2) NULL CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 100)`, `flags text[] NOT NULL DEFAULT '{}'`, `feedback text NULL`, `model text NULL`, `prompt_version text NULL`, `created_by uuid NULL REFERENCES profiles(id)`, `created_at timestamptz NOT NULL DEFAULT now()`, `CHECK (num_nonnulls(submission_id, response_id) = 1)` | `(submission_id)`, `(response_id)`, `(source)` |
| `grades` | `id uuid PK`, `submission_id uuid NOT NULL UNIQUE REFERENCES submissions(id) ON DELETE CASCADE`, `final_marks numeric(6,2) NOT NULL CHECK (final_marks >= 0)`, `feedback text NOT NULL DEFAULT ''`, `approved_by uuid NOT NULL REFERENCES profiles(id)`, `published_at timestamptz NULL`, `created_at`, `updated_at` | `(published_at)`, `(approved_by)` |

### 3.5 Operations, Notifications, Audit & AI Queue

| Table | Key Columns & Constraints | Indexes |
| --- | --- | --- |
| `exam_schedules` | `id uuid PK`, `class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE`, `title text NOT NULL`, `starts_at timestamptz NOT NULL`, `ends_at timestamptz NOT NULL CHECK (ends_at > starts_at)`, `venue text NOT NULL`, `details text NOT NULL DEFAULT ''`, `status exam_status NOT NULL DEFAULT 'scheduled'`, `created_by uuid NOT NULL REFERENCES profiles(id)`, `deleted_at timestamptz NULL`, `created_at`, `updated_at` | `(class_id, starts_at)`, `(status)` |
| `notifications` | `id uuid PK`, `user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`, `type text NOT NULL`, `payload jsonb NOT NULL DEFAULT '{}'::jsonb`, `dedup_key text NULL UNIQUE` *(prevents duplicate 24h / 1h reminders)*, `read_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()` | `(user_id, read_at, created_at DESC)` |
| `push_subscriptions` | `id uuid PK`, `user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`, `endpoint text NOT NULL UNIQUE`, `p256dh text NOT NULL`, `auth_secret text NOT NULL`, `created_at`, `updated_at` | `(user_id)` |
| `audit_log` | `id uuid PK`, `actor_id uuid NULL REFERENCES profiles(id)`, `action text NOT NULL`, `entity text NOT NULL`, `entity_id text NULL`, `before_data jsonb NULL`, `after_data jsonb NULL`, `at timestamptz NOT NULL DEFAULT now()` — **append-only for EVERYONE (no UPDATE/DELETE grants or policies)** | `(actor_id, at DESC)`, `(entity, entity_id)`, `(at DESC)` |
| `security_events` | `id uuid PK`, `user_id uuid NULL`, `event_type text NOT NULL`, `ip_hash text NULL`, `metadata jsonb NOT NULL DEFAULT '{}'::jsonb`, `occurred_at timestamptz NOT NULL DEFAULT now()` *(no raw emails, passwords, tokens, or answer payloads)* | `(event_type, occurred_at DESC)`, `(user_id, occurred_at DESC)` |
| `ai_jobs` | `id uuid PK`, `submission_id uuid NULL REFERENCES submissions(id) ON DELETE CASCADE`, `response_id uuid NULL REFERENCES responses(id) ON DELETE CASCADE`, `status job_status NOT NULL DEFAULT 'queued'`, `attempts integer NOT NULL DEFAULT 0`, `max_attempts integer NOT NULL DEFAULT 3`, `error text NULL`, `cost_estimate_usd numeric(8,4) NULL`, `run_after timestamptz NOT NULL DEFAULT now()`, `created_at`, `updated_at`, `CHECK (num_nonnulls(submission_id, response_id) = 1)` | `(status, run_after)`, `(created_at)` |
| `app_settings` | `key text PK`, `value jsonb NOT NULL`, `description text NOT NULL DEFAULT ''`, `updated_by uuid REFERENCES profiles(id)`, `updated_at` — holds `general_learner_enabled` (`false`), `ai_evaluation_enabled` (`false`), `ai_daily_spend_cap_usd`, `student_idle_minutes` (`15`), `staff_idle_minutes` (`10`), `max_session_hours` (`12`) | PK on `key` |

---

## 4. Storage Buckets (all `public = false`, signed URLs only)

| Bucket | Path Scheme | Allowed MIME / Extensions | Max Size |
| --- | --- | --- | --- |
| `lesson-materials` | `classes/{class_id}/lessons/{lesson_id}/{random_uuid}.{ext}` | `pdf`, `jpg`, `png`, `webp`, `docx`, `mp3`, `m4a` | img 5 MB, doc 10 MB, audio 20 MB |
| `assignment-attachments` | `classes/{class_id}/assignments/{assignment_id}/{random_uuid}.{ext}` | `pdf`, `jpg`, `png`, `webp`, `docx`, `mp3`, `m4a` | img 5 MB, doc 10 MB, audio 20 MB |
| `submissions` | `classes/{class_id}/assignments/{assignment_id}/students/{student_id}/{submission_id}/{random_uuid}.{ext}` | `pdf`, `jpg`, `png`, `webp`, `docx`, `mp3`, `m4a` | img 5 MB, doc 10 MB, audio 20 MB |

- **Rejected everywhere:** `.html`, `.svg`, `.js`, `.exe`, `.zip`, `.mp4`, `.mov`, `.webm`.
- **Videos:** stored as unlisted YouTube URLs in `lesson_resources` (`type = 'youtube_unlisted'`), validated against an allowlist of YouTube embed domains.
- **Magic-byte validation** performed server-side inside `finalize_upload` Edge Function (never trusting extension or client `Content-Type` alone).

---

## 5. Planned Migration Sequence (Phase 3 — NOT created yet)

1. `0001_extensions_and_schemas.sql` — `pgcrypto`, `pg_cron`, `app_private` schema (revoked from `public`, `anon`, `authenticated`), `updated_at` trigger function.
2. `0002_enums_identity_classes.sql` — enums, `profiles`, `teacher_allowlist`, `terms`, `classes`, `class_teachers`, `enrolments`, `session_activity`, column-protection trigger.
3. `0003_learning_tests_assignments.sql` — `topics`, `lessons`, `lesson_classes`, `lesson_resources`, `lesson_progress`, `tests`, `test_classes`, `questions`, `question_options`, `answer_keys`, `test_attempts` (partial unique index), `responses`, `violations`, `assignments`, `assignment_rubrics`, `assignment_classes`, `assignment_attachments`, `submissions`, `submission_files`, `evaluations`, `grades`.
4. `0004_ops_indexes_settings.sql` — `exam_schedules`, `notifications`, `push_subscriptions`, `audit_log`, `security_events`, `ai_jobs`, `app_settings` + complete FK & policy indexes.
5. `0005_private_helpers.sql` — `app_private.*` helpers (`current_role`, `is_active_user`, `is_session_active`, `is_admin_aal2`, `teaches_class`, `enrolled_in_class`, `has_active_graded_attempt`, `log_audit`) with `SET search_path = ''`.
6. `0006_rls_and_grants.sql` — `ENABLE ROW LEVEL SECURITY` on every table, explicit `REVOKE ALL FROM anon, authenticated`, minimal grants matching `docs/RLS_MATRIX.md`.
7. `0007_auth_hook_and_rpcs.sql` — `before_user_created` hook + server RPCs (`docs/API.md`).
8. `0008_storage_buckets_and_policies.sql` — 3 private buckets + `storage.objects` policies.
9. `0009_cron_and_fake_seed.sql` — `pg_cron` auto-submit + 24h/1h deadline reminders; `supabase/seed.sql` clearly marked fake local dev data.
10. `supabase/scripts/bootstrap_first_admin.sql` — documented one-time owner script (NOT run automatically).
