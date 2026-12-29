# DeutschHub — Phase 0 Audit (`docs/AUDIT.md`)

> **Phase 0 status:** Read-only audit only. No application code, migrations, or hosted resources were modified.  
> **Repository:** `C:\Users\agraw\.gemini\antigravity\scratch\german-frontend` (`https://github.com/German-Lessons/german-frontend`, branch `main` at `d0f53d3`).  
> **Important workspace note:** `AGENTS.md` and `docs/BACKEND_SPEC.md` were provided in chat and are **not yet saved as files** inside the repository. Also, `package.json` and `package-lock.json` have **unstaged local modifications** (adding `@fontsource-variable/manrope`, `@radix-ui/react-tabs`, `@radix-ui/react-tooltip`, `@supabase/ssr`, `@supabase/supabase-js`, and `read-excel-file`) that are not committed in `d0f53d3`, and an empty `supabase/migrations/` directory exists locally.

---

## 1. Tech Stack & Hosting Assumptions

| Area | Current State (committed `d0f53d3`) | Notes |
| --- | --- | --- |
| Framework | Next.js `^15.5.9` (installed `15.5.31`), App Router | Static + dynamic routes (`app/`), `next.config.mjs` sets `outputFileTracingRoot: process.cwd()`, `devIndicators: false`, `experimental.cpus: 3`. |
| Language | TypeScript `^5.9.3` (`strict: true`, `@/*` path alias) | `npm run typecheck` runs `tsc --noEmit`. |
| UI Runtime | React `^19.2.3`, `react-dom` `^19.2.3` | Mostly `"use client"` components hydrated from `components/provider.tsx`. |
| State Management | React Context (`useHub` in `components/provider.tsx`) + `sessionStorage` (`dh.v1`) | Whole classroom mutated via `structuredClone` inside `update()`. |
| Styling | Tailwind CSS `^3.4.17`, `app/globals.css`, `app/home.css`, `@fontsource-variable/inter` | Custom warm palette (`ink`, `wine`, `clay`, `sand`, `cream`, `paper`). |
| UI Primitives / Libs | Radix (`dialog`, `dropdown-menu`, `slot`), `lucide-react`, `framer-motion`, `recharts`, `react-hook-form`, `@hookform/resolvers`, `zod` `^4.1.12`, `sonner`, `class-variance-authority`, `clsx`, `tailwind-merge` | Unstaged `package.json` also lists `@supabase/supabase-js`, `@supabase/ssr`, `@radix-ui/react-tabs`, `@radix-ui/react-tooltip`, `@fontsource-variable/manrope`, `read-excel-file` (not yet used in code). |
| Testing | Playwright `^1.57.0` (`npm test`, Chrome channel, port `3011`, `workers: 1`) | 9 specs under `tests/` (no pgTAP or Deno tests yet). |
| Hosting Assumptions | No deployment config (`vercel.json`, `Dockerfile`, CSP/security headers) in repo | `next.config.mjs` defines no `headers()`. Vercel plugin lists no project for `german-frontend`. |
| `.gitignore` | Ignores `node_modules`, `.next`, `*.tsbuildinfo`, `.env*`, `next-env.d.ts`, `test-results`, `playwright-report`, `.tmp` | `.env*` is properly ignored. No `.env*` files exist in the repo. |
| Brand & Mascot Assets | `public/brand/*`, `app/icon.svg`, `app/apple-icon.png`, `public/assets/mascot/*` (6 WebPs), `public/berlin.png`, `public/features.png` | Purely local static assets. Login/signup use the canvas-based 16-bit pixel scene (`components/mascot-bicycle-scene.tsx`). |

---

## 2. Complete Route & Page Inventory

Total App Router pages: **37** (`app/**/page.tsx`) plus `app/layout.tsx`, `app/error.tsx`, `app/loading.tsx`, `app/not-found.tsx`, `app/icon.svg`, `app/apple-icon.png`.

| Route | File | Role | Purpose |
| --- | --- | --- | --- |
| `/` | `app/page.tsx` | Public | Marketing landing page, interactive `PhraseBar`, demo role picker modal |
| `/login` | `app/login/page.tsx` | Public | Email/password sign-in (fake), Google placeholder, reset modal, demo buttons |
| `/signup` | `app/signup/page.tsx` | Public | Student sign-up form (fake) |
| `/profile` | `app/profile/page.tsx` | Any (current `s.role`) | Renders `SharedProfile` inside `Portal role={s.role}` |
| `/student` | `app/student/page.tsx` | `vit_student` | Student dashboard (progress ring, stats, continue learning, deadlines, exams, notices, activity, `WordOfDay`) |
| `/student/lessons` | `app/student/lessons/page.tsx` | `vit_student` | Lesson catalog with search/topic/status filters |
| `/student/lessons/[id]` | `app/student/lessons/[id]/page.tsx` | `vit_student` | Lesson notes, attachments, timed vocab slide player, per-word `de-DE` TTS, completion confirmation |
| `/student/exercises` | `app/student/exercises/page.tsx` | `vit_student` | Practice exercise catalog + inline quiz runner |
| `/student/tests` | `app/student/tests/page.tsx` | `vit_student` | Practice tests catalog |
| `/student/tests/[id]` | `app/student/tests/[id]/page.tsx` | `vit_student` | Timed practice test runner |
| `/student/tests/[id]/result` | `app/student/tests/[id]/result/page.tsx` | `vit_student` | Practice test score, attempt history, answer review + explanations |
| `/student/graded-tests` | `app/student/graded-tests/page.tsx` | `vit_student` | Graded tests list (all mascots/chat suppressed) |
| `/student/graded-tests/[id]` | `app/student/graded-tests/[id]/page.tsx` | `vit_student` | Graded test rules, fullscreen/monitoring runner, locked submission, published result view (all mascots/chat suppressed) |
| `/student/assignments` | `app/student/assignments/page.tsx` | `vit_student` | Assignments list, instructions, file upload/resubmission, grades/feedback |
| `/student/exams` | `app/student/exams/page.tsx` | `vit_student` | Exam schedule (`Upcoming` / `Past`) |
| `/student/profile` | `app/student/profile/page.tsx` | `vit_student` | Student profile editor (`detail` read-only) |
| `/learner` | `app/learner/page.tsx` | `general_learner` | Open A1 course dashboard + `WordOfDay` |
| `/learner/lessons` | `app/learner/lessons/page.tsx` | `general_learner` | Open A1 lesson catalog |
| `/learner/lessons/[id]` | `app/learner/lessons/[id]/page.tsx` | `general_learner` | Open A1 lesson detail |
| `/learner/exercises` | `app/learner/exercises/page.tsx` | `general_learner` | Open A1 practice exercises |
| `/learner/profile` | `app/learner/profile/page.tsx` | `general_learner` | Learner profile editor |
| `/teacher` | `app/teacher/page.tsx` | `teacher` | Teacher dashboard (stats, quick actions, recent submissions, deadlines, activity, notices) |
| `/teacher/classes` | `app/teacher/classes/page.tsx` | `teacher` | Class cards, slot/class-number filters, roster, student profile preview modal |
| `/teacher/lectures` | `app/teacher/lectures/page.tsx` | `teacher` | Lecture CRUD, multi-file upload (local blob URL), publish/unpublish |
| `/teacher/assignments` | `app/teacher/assignments/page.tsx` | `teacher` | Assignment CRUD, attachments, publish/unpublish |
| `/teacher/submissions` | `app/teacher/submissions/page.tsx` | `teacher` | Submission queue, filter by assignment/status, mock AI/OCR evaluation panel, grade & feedback save |
| `/teacher/exercises` | `app/teacher/exercises/page.tsx` | `teacher` | Exercise CRUD, question builder, CSV/Excel preview importer, preview modal |
| `/teacher/tests` | `app/teacher/tests/page.tsx` | `teacher` | Practice test CRUD, question builder, importer, preview |
| `/teacher/graded-tests` | `app/teacher/graded-tests/page.tsx` | `teacher` | Graded test CRUD, question builder, importer, preview |
| `/teacher/monitoring` | `app/teacher/monitoring/page.tsx` | `teacher` | Graded attempt list, violation timeline, objective exact-match score, mock AI eval, save & publish results |
| `/teacher/analytics` | `app/teacher/analytics/page.tsx` | `teacher` | Cohort metrics, rings, Recharts bar/line charts, question accuracy, non-attempted list, records table |
| `/teacher/exams` | `app/teacher/exams/page.tsx` | `teacher` | Exam schedule CRUD, publish/unpublish |
| `/teacher/profile` | `app/teacher/profile/page.tsx` | `teacher` | Teacher profile editor |
| `/admin` | `app/admin/page.tsx` | `admin` | Restricted preview gate (`dh.adminPreview`), KPI metrics, activity & security logs preview |
| `/admin/users` | `app/admin/users/page.tsx` | `admin` | User search/filter, profile preview, mock activate/deactivate |
| `/admin/classes` | `app/admin/classes/page.tsx` | `admin` | Class list, roster, mock add/remove enrolment |
| `/admin/permissions` | `app/admin/permissions/page.tsx` | `admin` | Static role descriptions + teacher authorization list |
| `/admin/logs` | `app/admin/logs/page.tsx` | `admin` | Activity & security log table with status filter |
| `/admin/profile` | `app/admin/profile/page.tsx` | `admin` | Read-only admin profile view |

---

## 3. Mock Data, Fake Auth, Browser Storage & Client-Side Security Findings

### 3.1 Fake Auth & Hard-Coded Users
- `lib/services.ts:12–43` — `auth.login()` accepts any email + ≥6-char password, rejects only `error@example.com`, derives role purely by email regex (`/^(anna|teacher)@/i`, `/^(maya|learner)@/i`, else `student`).
- `lib/services.ts:26–39` — `auth.demo()` returns the requested role after 300 ms; `auth.signup()` always returns `"student"`; `auth.reset()` is a no-op; `auth.google()` throws `"coming soon"`; `auth.logout()` is a no-op.
- `components/demo.tsx:16` — Direct role-switcher buttons (`Demo VIT Student`, `Demo General Learner`, `Demo Teacher`).
- `lib/academy.ts:68–95` — Seeds 64 fake students (`VIT24001`–`VIT24064`), 2 teachers (`Anna Weber`, `Felix Lang`), 2 learners (`Maya Chen`, `Elias Costa`), and 3 classes (`GER101`–`GER103` in `A1 · Berlin`, `A1 · Hamburg`, `A1 · Munich`).
- `lib/data.ts:313–337` — Hard-coded role profiles for `learner`, `admin`, `student`, `teacher`.
- `lib/schemas.ts:6` — Client password minimum is **6 characters** (conflicts with spec requirement of **10 characters**).

### 3.2 Browser Storage Usage
| Key | Storage | Location | Purpose | Backend Action |
| --- | --- | --- | --- | --- |
| `dh.v1` | `sessionStorage` | `lib/services.ts:53–54` | Entire serialized classroom `State` (users, items, answer keys, attempts, submissions, grades, logs) | Replace with Supabase queries/RPCs; keep only non-sensitive UI cache if needed |
| `dh.adminPreview` | `sessionStorage` | `components/portal.tsx:135, 206, 338` | Client-side boolean `"yes"` bypassing admin preview screen | Remove completely; enforce `admin` + `aal2` MFA on server |
| `dh.email` | `localStorage` | `lib/services.ts:22–23`, `components/auth.tsx:44` | "Remember me" pre-fill email | Review privacy/shared-device risk; optional remove |
| `dh.mascotMotion` | `localStorage` | `components/provider.tsx:29, 42` | UI animation preference (`on`/`off`) | Safe to keep (pure UI preference) |
| `dh.mascotGreeting.<role>` | `sessionStorage` | `components/deutschhub-mascot.tsx`, `lib/mascot.ts:271–274` | Greeting rotation index | Safe to keep |
| `dh.mascotWelcomeBubble.<role>` | `sessionStorage` | `components/deutschhub-mascot.tsx:460–463` | Once-per-session auto-bubble flag | Safe to keep |

### 3.3 Client-Side Role Checks & Access Control (Not Real Security)
- `lib/services.ts:45–46` — `canAccess(role)` simply checks `["teacher", "student", "learner", "admin"].includes(role)`.
- `components/portal.tsx:146–149` — `outsideCourse` only checks `s.role === "learner"` in React state, and lines `147–149` even auto-overwrite `s.role = role` when visiting `/student`, `/teacher`, or `/admin` directly!
- `components/portal.tsx:194–213` — Admin gate is only a client button setting `sessionStorage.setItem("dh.adminPreview", "yes")`. No MFA / `aal2` exists.
- `components/portal.tsx:215–227` — Active graded test lock only checks `s.school.runs` in client state.

### 3.4 Client-Side Grading, Scoring, Timing, Violations & Mock Services
- `lib/data.ts:454–461` — `correct(q, a)` normalizes strings (`trim`, `toLowerCase`, `ß -> ss`, strip `[.!?]+$`, collapse spaces) in the browser. Does **not** handle `ae/oe/ue`, Unicode NFC, per-question case sensitivity, or partial credit.
- `components/student/quiz.tsx:118, 234` — Computes practice scores and reveals answers/explanations directly in the browser.
- `lib/assessment.ts:5–40` — `begin()`, `finish()`, `record()` enforce single attempt, 3-violation auto-submit, and deadlines purely in client memory using `Date.now()`.
- `lib/assessment.ts:55–57` — `objectiveScore()` grades graded-test responses in the browser (used by `components/teacher/monitoring.tsx:36`).
- `lib/assessment.ts:61–67` — `mockEvaluation()` returns a static 82% score and static feedback (used by `components/teacher/evaluation.tsx:23`).
- `lib/services.ts:62–72` — `storage.upload()` creates ephemeral in-memory `URL.createObjectURL(file)` blobs lost on reload, 25 MB client cap (conflicts with spec limits: images 5 MB, PDF/DOCX 10 MB, audio 20 MB), no magic-byte check.
- `lib/services.ts:75–76` — `notify()` pushes objects into `s.notices` array.
- `lib/services.ts:81–93` — `tutor.reply()` returns 5 canned keyword responses.
- `lib/questions.ts:44–90` — `previewRows()` parses CSV in browser and shows **fake sample rows** for `.xlsx`/`.xls` files.
- `lib/academy.ts:253–296` — `report()` synthesizes cohort percentages deterministically using modulo arithmetic for seeded students.
- `components/teacher/analytics.tsx:91` — Uses `correct()` + deterministic modulo formula for per-question accuracy.
- `components/student/graded.tsx:231–289` — Monitors `blur`, `visibilitychange`, `fullscreenchange`, `copy`, `paste`, `contextmenu` with an **800 ms** dedup window (spec asks for **3 seconds**) and no file-picker exemption or single-active-session enforcement.

### 3.5 Secrets & Answer Keys Scan
- **Worktree & git history secrets:** Scanned `app`, `components`, `lib`, `tests`, `docs`, and full git log for `service_role`, `SUPABASE_SERVICE`, `sk-`, `AIza`, `ghp_`, `AKIA`, `eyJ`. **No API keys, tokens, or `service_role` secrets found.**
- **CRITICAL — Answer keys in client bundle:**
  - All practice and graded test questions **and their `answer` keys / explanations** are shipped directly in `lib/data.ts`, `lib/academy.ts` (`starterTests`), and `lib/open-course.ts`.
  - Graded test `ExamRun` stores the full `test` object (including `answer` keys) inside `sessionStorage` (`dh.v1`).
  - `components/student/graded.tsx` receives the full `Item` with `answer` keys even during an active graded exam.
  - All of these must be moved strictly server-side (`test_answer_keys` / `answer_keys`) with zero student `SELECT` access.

### 3.6 Other Security Observations
- **No CSP / HSTS / `X-Content-Type-Options` / `Referrer-Policy` / `frame-ancestors` headers** in `next.config.mjs`.
- **No inactivity logout timer** or `session_activity` heartbeat anywhere in the frontend.
- **No Turnstile / hCaptcha**, no MFA (`aal2`) enrollment/challenge UI, no OAuth callback route (`app/auth/callback/route.ts`).
- **No privacy notice / DPDP consent UI**, including AI evaluation consent.
- **No raw `dangerouslySetInnerHTML`** observed in reviewed files (React escapes text by default).

---

## 4. Screen → Data → Backend Mapping

> **Important:** The live Supabase project `deutsch-a1-vit` (`xeljkvjxopvbduowgjrt`) already has **31 tables** whose names differ slightly from `docs/BACKEND_SPEC.md`. Both names are shown below until the team decides whether to keep/extend the live schema or align it with the spec.

| Screen / Route | Data Needed | Spec Table(s) / RPC(s) | Live `deutsch-a1-vit` Table(s) |
| --- | --- | --- | --- |
| `/` Landing | Static copy + `PhraseBar` | None | None |
| `/login`, `/signup` | Auth session, role redirect, CAPTCHA, TOTP for admin | Supabase Auth + Before User Created hook + `teacher_allowlist` + `profiles` | `profiles`, `user_roles`, `teacher_allowlist`, `admin_allowlist`, `auth_rate_limits` |
| `/student` Dashboard | Profile, class, lesson progress, upcoming exams/assignments, notifications, activity | `profiles`, `enrolments`, `lessons`, `lesson_progress`, `assignments`, `submissions`, `exam_schedules`, `notifications`, `audit_log` | `profiles`, `class_enrollments`, `lessons`, `lesson_progress`, `assignments`, `assignment_submissions`, `exam_schedules`, `notifications`, `audit_logs` |
| `/student/lessons` | Published class lessons, topics, completion % | `lessons`, `lesson_classes`, `topics`, `lesson_progress` | `lessons`, `lesson_categories`, `lesson_progress` |
| `/student/lessons/[id]` | Lesson notes, signed resource URLs / YouTube URL, mark complete | `lessons`, `lesson_resources`, `lesson_progress`, Storage `lesson-materials` | `lessons`, `lesson_resources`, `lesson_progress` |
| `/student/exercises` | Published exercises, questions (no keys), attempt history | `tests`/`exercises`, `questions`, `question_options`, `start_attempt`, `check_practice_answer` | `tests`, `test_questions`, `question_options`, `test_attempts` |
| `/student/tests`, `[id]`, `[id]/result` | Practice tests, timed attempt, autosave, submit, review/explanations | `tests`, `questions`, `question_options`, `start_attempt`, `save_response`, `submit_attempt`, `check_practice_answer` | `tests`, `test_questions`, `question_options`, `test_attempts`, `test_responses`, `test_results` (`get_practice_attempt_review`) |
| `/student/graded-tests`, `[id]` | Graded tests, rules, single attempt, deadline, violations, published result | `tests` (`mode='graded'`), `start_attempt`, `save_response`, `record_violation`, `submit_attempt` | `tests`, `graded_test_locks`, `test_attempts`, `test_responses`, `test_results`, `assessment_violations` |
| `/student/assignments` | Assignments, attachments, signed URLs, upload/resubmit, published marks/feedback | `assignments`, `assignment_classes`, `submissions`, `submission_files`, `grades`, `create_submission`, `finalize_upload` | `assignments`, `assignment_resources`, `assignment_submissions`, `submission_files`, `assignment_marks`, `teacher_feedback` |
| `/student/exams` | Upcoming/past exam schedule for enrolled class | `exam_schedules` | `exam_schedules` |
| `/student/profile`, `/teacher/profile`, `/learner/profile`, `/admin/profile` | Own profile read/update (excluding `role`, `status`) | `profiles` | `profiles` |
| `/learner/*` | Open A1 course (behind feature flag, default OFF) | `lessons`/`tests` flagged open (or isolated public schema) | Not modeled distinctly yet |
| `/teacher` Dashboard | Classes, enrolled counts, pending submissions, deadlines, activity, notices | `classes`, `class_teachers`, `enrolments`, `submissions`, `assignments`, `notifications`, `audit_log` | `classes`, `class_enrollments`, `assignment_submissions`, `assignments`, `notifications`, `audit_logs` |
| `/teacher/classes` | Own classes, roster, student performance preview | `classes`, `class_teachers`, `enrolments`, `profiles`, `test_attempts`, `submissions`, `import_roster`, `join_class` | `classes`, `class_enrollments`, `profiles`, `test_attempts`, `assignment_submissions` |
| `/teacher/lectures`, `/teacher/assignments`, `/teacher/exercises`, `/teacher/tests`, `/teacher/graded-tests`, `/teacher/exams` | Teacher CRUD, publish/unpublish, resource upload, question builder & answer keys, CSV/XLSX import | `lessons`, `lesson_resources`, `assignments`, `tests`, `questions`, `question_options`, `answer_keys`, `exam_schedules`, `import_questions` | `lessons`, `lesson_resources`, `assignments`, `assignment_resources`, `tests`, `test_questions`, `question_options`, `test_answer_keys`, `exam_schedules` |
| `/teacher/submissions` | Submission list, signed file previews, AI suggestion (Phase 10), manual grade/feedback | `submissions`, `submission_files`, `evaluations`, `grades`, `approve_grade` | `assignment_submissions`, `submission_files`, `assignment_marks`, `teacher_feedback` |
| `/teacher/monitoring` | Graded attempts, violations timeline, reopen attempt, grade & publish results | `test_attempts`, `violations`, `responses`, `evaluations`, `publish_results` | `test_attempts`, `assessment_violations`, `test_responses`, `test_results` (`publish_test_results`) |
| `/teacher/analytics` | Class aggregates, per-question accuracy, trends, non-attempted | Analytics SQL RPCs scoped to teacher's classes | Missing dedicated analytics RPCs |
| `/admin` | KPI metrics, storage usage, recent logs | `profiles`, `classes`, `lessons`, `tests`, `audit_log`, `security_events` + storage metrics | `profiles`, `classes`, `lessons`, `tests`, `audit_logs` |
| `/admin/users` | User directory, role/status management | `profiles`, `admin_set_role`, `admin_set_status` | `profiles`, `user_roles` |
| `/admin/classes` | All classes, teacher assignment, enrolments | `classes`, `class_teachers`, `enrolments`, `terms` | `classes`, `academic_terms`, `class_enrollments` |
| `/admin/permissions` | Roles overview, teacher allowlist CRUD | `teacher_allowlist`, `profiles` | `teacher_allowlist`, `admin_allowlist`, `user_roles` |
| `/admin/logs` | Audit & security logs | `audit_log`, `security_events` | `audit_logs` |
| Floating Fino chat (`components/chat.tsx`) | Future AI endpoint (must refuse during active graded test) | Out of scope (Phase 11 interfaces only) | None |

---

## 5. Spec vs. Frontend Gaps & Conflicts

### 5.1 Screens / Flows in `BACKEND_SPEC.md` Missing from the Frontend
1. **OAuth callback route** (`/auth/callback`) for Google sign-in and email confirmation.
2. **Email verification pending / confirm screen** for password sign-ups.
3. **Admin login & TOTP MFA enrollment/challenge flow** (`aal2`) — currently `/admin` has only a fake preview button.
4. **Teacher Google OAuth entry route** (spec says teachers sign in with Google from the teacher route).
5. **CAPTCHA widget (Turnstile / hCaptcha)** on sign-up, sign-in, and password reset.
6. **Inactivity logout warning modal** (60-second countdown, cross-tab sync, heartbeat RPC).
7. **Join-class code UI** (student) + **teacher approval queue** & **CSV roster import UI** (`/teacher/classes`).
8. **Terms / batch management UI** (`/admin` or `/admin/classes`).
9. **Teacher allowlist add/remove UI** (`/admin/permissions` is currently read-only).
10. **Storage usage indicator** on `/admin` (free plan 1 GB cap).
11. **Privacy notice & DPDP/AI consent screens/toggles**.
12. **Teacher "reopen graded attempt with written reason" UI** on `/teacher/monitoring`.
13. **Teacher grading options UI** (partial marks vs all-or-nothing, case-sensitivity, `ae/oe/ue/ss` tolerance, accepted alternatives, rubric table).
14. **Graded test version lock / re-grade confirmation** when editing a published graded test.
15. **Announcements UI** (table `public.announcements` exists in live DB, no UI screen).

### 5.2 Frontend Screens / Features Not in `BACKEND_SPEC.md`
1. **16-bit pixel bicycle mascot scene & global mascot system** (`lib/mascot.ts`, `components/deutschhub-mascot.tsx`, `components/mascot-bicycle-scene.tsx`).
2. **Interactive `PhraseBar` on `/` and `WordOfDay` on `/student` & `/learner`**.
3. **Teacher `Evaluation` mock AI/OCR panel** (frontend already previews it in Phase 1; spec pushes AI evaluation to Phase 10 behind a feature flag).
4. **Direct `/profile` route** (relies on client `s.role`).
5. **Student `demo.tsx` role switcher** (must be disabled/removed before production launch).
6. **Client-side `.xlsx` mock preview rows** (`lib/questions.ts`).

### 5.3 Critical Conflicts with `BACKEND_SPEC.md`
1. **Live database drift:** `deutsch-a1-vit` (`xeljkvjxopvbduowgjrt`) already has **31 tables & 9 applied migrations** (`001a`–`004`), while local `supabase/migrations/` is **empty**. Several table names differ from the spec, and `session_activity`, `ai_jobs`, `evaluations`, `push_subscriptions`, `security_events`, `app_settings`, `class_teachers`, and many-to-many join tables are absent.
2. **Live security advisor warnings on `xeljkvjxopvbduowgjrt`:**
   - **18× `authenticated_security_definer_function_executable` (`WARN`)** — helper and RPC `SECURITY DEFINER` functions live in `public` and are directly callable by `authenticated` via `/rest/v1/rpc/...` (spec Section 6 requires keeping helpers in a non-exposed schema). Remediation: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
   - **1× `auth_leaked_password_protection` (`WARN`)** — disabled. Remediation: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
3. **Live performance advisor findings on `xeljkvjxopvbduowgjrt`:**
   - `unindexed_foreign_keys` (INFO: 29), `auth_rls_initplan` (WARN: 30), `unused_index` (INFO: 7), `multiple_permissive_policies` (WARN: 80).
4. **Unstaged `package.json` / `package-lock.json`:** Already contain `@supabase/ssr`, `@supabase/supabase-js`, `@radix-ui/react-tabs`, `@radix-ui/react-tooltip`, `@fontsource-variable/manrope`, `read-excel-file` (uncommitted).
5. **Standing rule #12 (strings file):** *"All user-facing text is simple, correct German A1 and lives in one strings file."* Today, UI strings are inline English across components (with German A1 phrases inline in `lib/mascot.ts`, `components/word-of-day.tsx`, and `components/mascot-bicycle-scene.tsx`). No central strings file exists yet.
6. **Password rule:** `lib/schemas.ts:6` enforces **6 chars**; spec requires **10 chars**.
7. **Violation deduplication window:** `components/student/graded.tsx` uses **800 ms**; spec requires **3 seconds** + server count + file-picker exemption + single active session per attempt.
8. **File upload limits & video hosting:** Frontend allows **25 MB** and local video/text uploads (`editor.tsx` includes `.mov`, `.webm`, `.mp4`, `.txt`, `.png` etc.); spec requires **images 5 MB, PDF/DOCX 10 MB, audio 20 MB**, allowlist `pdf, jpg, png, webp, mp3, m4a, docx` (no html/svg/video files), and **unlisted YouTube URLs** for videos.
9. **General learner feature flag:** Frontend currently enables `/learner` unconditionally; spec says default **OFF** until confirmed.
10. **Admin access:** Frontend has no admin login/MFA flow (only a preview button); spec requires email/password + mandatory TOTP `aal2`.
11. **Course level vs. timetable slot:** Course level is now **A1 only** across the UI, while `lib/academy.ts:100` uses `slot: ["A1", "B2", "C1"]` as VIT timetable slots (keep or clarify naming so users don't confuse slot labels with CEFR levels).
12. **Team/data layer path:** Spec mentions `src/lib/api/*` (or equivalent); this repo uses root `lib/` (no `src/`).

---

## 6. Proposed Frontend Changes (for later phases — NOT applied yet)

| Phase | File(s) | Proposed Change | Reason Backend Needs It | Visual Impact |
| --- | --- | --- | --- | --- |
| 3–4 | `lib/supabase/*`, `lib/api/*`, `lib/types/database.ts` | Add Supabase client/server helpers, typed API layer, generated DB types | Replace direct mock repository access | **none** |
| 4 | `components/provider.tsx`, `lib/services.ts` | Swap `sessionStorage` state & fake `auth` for Supabase Auth session + async queries | Real authentication, persistence, server-verified roles | **none** |
| 4 | `app/auth/callback/route.ts` (new) | Handle OAuth / email-confirmation redirects | Required for Google OAuth & confirmed email sign-ups | **none** |
| 4 | `components/auth.tsx`, `lib/schemas.ts` | 10-char password rule, CAPTCHA widget, real Google OAuth button, safe auth errors, email-confirm notice, remove/flag Demo buttons for prod | Section 3 Auth & anti-abuse requirements | **small** |
| 4 | `app/admin/layout.tsx` / `components/portal.tsx` | Remove `dh.adminPreview` bypass; add real admin login + TOTP MFA challenge (`aal2`) screen; add idle-timeout warning modal | Sections 3, 4 & 6 security enforcement | **small** |
| 4 | `components/portal.tsx` | Enforce server-side role/active status redirect UX; hide `/learner` behind feature flag | Section 3 role separation | **small** |
| 4 | `components/academy.tsx` | Add teacher CSV roster import + join-code approval & admin allowlist/storage-usage views | Sections 5, 12 & 15 | **small** |
| 5 | `components/teacher/editor.tsx`, `components/student/lesson.tsx` | Enforce allowlist & size caps, client image compression, YouTube unlisted URL field, signed download URLs | Section 11 Storage security | **small** |
| 6 | `components/student/quiz.tsx`, `components/student/graded.tsx` | Strip answer keys from student payloads; call RPCs (`start_attempt`, `save_response`, `submit_attempt`, `check_practice_answer`, `record_violation`); 3 s dedup + single-session check | Sections 6, 7 & 8 integrity | **small** |
| 6 | `components/teacher/monitoring.tsx` | Add audited "Reopen attempt" dialog with reason; fetch violations/scores from RPC | Section 8 | **small** |
| 6–7 | `components/teacher/questions.tsx`, `components/teacher/importer.tsx` | Per-question grading tolerance options (case, `ae/oe/ue/ss`, alternatives, partial credit); server dry-run CSV/XLSX import | Sections 9 & 12 | **small** |
| 7 | `components/student/coursework.tsx`, `components/teacher/submissions.tsx`, `components/teacher/evaluation.tsx` | Signed uploads/downloads via `create_submission`/`finalize_upload`; hide mock AI panel behind feature flag until Phase 10 | Sections 10 & 11 | **small** |
| 8 | `components/notifications.tsx` | Subscribe to Realtime `notifications` table under RLS | Section 13 | **none** |
| 9–12 | `next.config.mjs` | Add CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors` | Section 14 | **none** |
| 12 | Central strings file (`lib/strings.ts`) | Only if team confirms German-only vs English toggle (rule #12 / decision #7) | Consistency with standing rules | **large** (text across every screen) |

---

## 7. Plugin & Tooling Status (Section 20 — Read-Only Verification)

| Plugin / CLI | Status | Read-Only Test Performed | Notes |
| --- | --- | --- | --- |
| **Supabase MCP** (`supabase_mcp`) | **Connected & working** | `list_projects`, `list_tables`, `list_migrations`, `get_advisors` (`security`, `performance`) | Found 1 project: `deutsch-a1-vit` (`xeljkvjxopvbduowgjrt`, `ap-south-1`, PG `17.12`, `ACTIVE_HEALTHY`, **31 tables & 9 migrations already applied**). Confirm if this is the **dev** project before any writes. |
| **Context7 MCP** (`context7_context7`) | **Connected & working** | `resolve-library-id` for `@supabase/supabase-js` | Resolved `/supabase/supabase-js` (1020 snippets). |
| **Google Developer Knowledge MCP** | **Connected & working** | `search_documents` for `"OAuth 2.0 Google sign-in web application setup"` | Returned official Google doc chunks. |
| **GitHub plugin** | **Connected (`gamerboyadarsh-dot`)** | `list_plugin_accounts`, `gh` shim found | Scopes: `repo, read:org, gist, workflow`. Remember: PRs only from Phase 1+; no direct push to `main` without approval. |
| **Vercel MCP** (`vercel-plugin_vercel`) | **Connected & working** | `list_projects` | Returned 5 unrelated projects; no `deutschhub` / `german-frontend` Vercel project yet. |
| **Modern Web Guidance** | **Skill available** | Verified in installed skills list | Can be read when needed in Phases 3, 6, 7, 8, 12. |
| **Chrome DevTools** | **Skill available (no MCP server attached)** | Checked `<mcp_servers>` | Use built-in `browser` subagent and local Playwright (`channel: "chrome"`) unless DevTools MCP is attached. |
| **SonarQube** | **Not configured** | `sonar` CLI not found; no MCP server attached | Skills installed (`sonar-*`); needs `sonarqube-cli` + login if team wants scans. |
| **Gemini API** | **Not configured** | `gemini-api` CLI not found; no MCP tools attached | Not needed until Phase 10. |
| **Local CLIs (`supabase`, `deno`)** | **NOT installed on PATH** | Checked via `Get-Command` | Install before Phase 3 local dev, migrations, pgTAP, and Deno Edge Function tests. |
| **Stripe MCP** | Waiting on sign-in | Reported by `list_plugin_accounts` | **Do NOT use** (out of scope per Section 20). |
| **Disallowed plugins** | Ignored per Section 20 | — | Firebase, Auth0, MongoDB Atlas, Canva, Figma, Stitch, Mobbin, Flutter/Dart, Android CLI, etc. not used. |

---

## 8. Blocking Questions & Decisions Needed Before Phase 1/2

### Conflicts to resolve first
1. **Existing Supabase project `deutsch-a1-vit` (`xeljkvjxopvbduowgjrt`):** Is this your **development** project (safe for additive migrations), and should we **sync its 9 existing migrations into local `supabase/migrations/` and reconcile its 31 table names with `BACKEND_SPEC.md`** — OR do you want a clean schema matching `BACKEND_SPEC.md` word-for-word? *(Also confirm whether the existing 4 profiles / test rows are purely fake dev data.)*
2. **Unstaged `package.json` & `package-lock.json`:** Keep those pre-added dependencies (`@supabase/ssr`, `@supabase/supabase-js`, `read-excel-file`, `@radix-ui/react-tabs`, `@radix-ui/react-tooltip`, `@fontsource-variable/manrope`) or restore them to `d0f53d3`?
3. **Should `AGENTS.md` and `docs/BACKEND_SPEC.md` be committed into the repo** during the next phase (so every teammate & agent reads the same source of truth)?

### Decisions from Section 19 of `BACKEND_SPEC.md`
4. Is the **`general_learner`** role wanted by the teacher (default OFF behind a feature flag)?
5. **Graded tests on phones:** desktop/laptop only, or relaxed monitoring rules on mobile (notably iOS Safari without page fullscreen)?
6. **Partial marking & late submission rules:** all-or-nothing vs partial credit for multi-select/matching/reorder; default late policy; case sensitivity and `ae/oe/ue/ss` tolerance defaults for German A1 fill-in-the-blank?
7. **First admin & allowlisted teachers:** Who are the exact emails to add (do NOT paste passwords/secrets in chat)?
8. **VIT Google OAuth:** Do `@vitstudent.ac.in` and `@vit.ac.in` Google accounts permit sign-in to third-party OAuth apps? (Should be tested first before locking auth design.)
9. **Budget for hosting & AI:** Free tier limits vs paid Supabase/AI budget, plus how to handle **under-18 users** for DPDP/AI processing?
10. **UI language (Standing Rule #12 vs current English UI):** German-only A1 everywhere (refactoring existing English UI into one strings file = **large** impact), or keep English UI with German A1 learning content + an optional helper toggle for warnings/errors?
11. **Missing tooling / hosting:** Will you deploy on **Vercel**? Should we set up **SonarQube** and install local **`supabase` CLI** + **`deno`**?
12. **File/video limits:** Confirm switching teacher lecture uploads from `.mp4/.webm/.mov/.txt` (25 MB) to spec allowlist (`pdf, jpg, png, webp, mp3, m4a, docx`; 5/10/20 MB) + **unlisted YouTube URLs** for videos.
13. **VIT timetable slots:** `lib/academy.ts:100` uses `slot: ["A1", "B2", "C1"]` (timetable slots, not CEFR levels). Keep as-is or relabel (e.g. `Slot A1`, `Slot B2`, `Slot C1`) for clarity?
