# DeutschHub

A German learning prototype with a shared mock classroom. Built with Next.js 15 App Router, TypeScript, React, Tailwind CSS, customized shadcn/ui primitives with Radix, Lucide, Framer Motion, Recharts, React Hook Form and Zod. Inter and the original illustrations are served locally.

## Run locally

Use Node.js 22 or 24 and npm. No environment variables or accounts are needed.

```sh
npm ci
npm run dev
```

Visit [localhost:3000](http://localhost:3000). Select **Try demo** and pick **Demo VIT Student**, **Demo General Learner** or **Demo Teacher**. To use another account, log out from the profile menu and sign in again in the same tab. Open **Log in** to try form validation. Any valid address and six-character sample password work, with `teacher@example.com` opening the teacher portal and `error@example.com` simulating failure. Use fictional information. Remember me stores only the email on this device. Password reset and Google sign-in are placeholders.

## Walkthrough

1. As a student, open the next lesson, play the vocabulary slides, mark it complete and try a timed test. Revisit the results to review answers.
2. Open **Assignments** and attach a small sample file to **Postcard from Berlin**.
3. Log out, sign in as a teacher and open **Submissions**. Review the work, enter a mark out of 100 and save feedback.
4. Create a test, assignment or exam for **A1 · Berlin**. Drafts stay in the teacher portal until published.
5. Log out and sign in as a student to see the notification, published material and feedback. Open Fino to try a sample conversation.

## Phase 2 demonstration

| Workspace | Starting point | What to try |
| --- | --- | --- |
| VIT Student | `/student` | Practice tests with explanations and history, graded tests, assignment feedback and resubmission |
| General Learner | `/learner` | Independent A1 lessons, open practice, personal goals and activity reminders |
| Teacher | `/teacher` | Classes, content, practice and graded tests, monitoring, publication and analytics |
| Administrator | `/admin` | Direct local preview for authorized reviewers only. Acknowledge the restricted preview to manage accounts, enrolment and logs. |

The shared login maps `learner@example.com` to General Learner. There is no public admin login, credential or registration. The access screens are visual demonstrations. All records and answer keys are held client-side, so use fictional data only.

- **Graded assessments** — Start a test from **Graded tests** as a VIT Student. The demo requests fullscreen and offers an explicitly labelled simulation where browser support is unavailable. Switching tabs, losing focus, exiting fullscreen, copying, pasting and right-clicking can record activity while the player is mounted. Simultaneous focus and visibility changes are grouped. Three recorded events submit the attempt. Timing uses the original start time. Monitoring is a deterrent. A teacher must consider the context.
- **Publish a result** — After submission, return to the dashboard, log out and enter the teacher demo in the same tab. Under **Monitoring**, open the attempt, review the timeline, edit the mock suggestion and save a final evaluation. Publish the saved result. Sign back in as the student to open the notification. The sample attempt for Leo is separate from the demo student's work.
- **Import** — In the teacher test editor, download the CSV template, add rows and preview them. CSV supports one question per line and pipe-separated options. Matching pairs use the same order in the options and answer columns. Excel uploads show example rows only. Confirming appends editable questions to the form. Save or publish to keep them.
- **Assignments** — Students can replace ungraded work through the deadline. Teachers can request review, override sample suggestions and save grades. The OCR and AI feedback shown in the review panel are static examples. No files are processed externally.
- **Analytics** — Charts combine representative cohort records with the current tab’s attempts. Student and teacher account status and enrolment changes update mock lists only. All security, notification and event handling is local.

The new interfaces are in `lib/academy.ts`, `lib/assessment.ts`, `lib/questions.ts` and `lib/open-course.ts`. Replace the mock event and scoring functions with server-side enforcement, access policies and audited storage before any real assessment. Keep answer keys server-side. Browser push, OCR and AI require separate providers and explicit permission handling.

## Development and verification

```sh
npm run typecheck
npm run build
npm test
npm start
```

The Playwright suite uses locally installed Chrome and starts the production build on port 3011. Build again after source changes. Run one Next.js server per checkout at a time to avoid sharing generated files between builds.

## Code map

| Path | Responsibility |
| --- | --- |
| `app/` | Public, student and teacher routes, shared layouts, loading, error and missing pages |
| `components/ui/` | Reusable button, dialog and confirmation components |
| `components/provider.tsx` | Classroom state and browser-session hydration |
| `components/portal.tsx` | Role navigation, notifications, menus and portal boundary |
| `components/student/` | Catalog, media, exercise and test attempts, assignments and exam schedule |
| `components/teacher/` | Content management, editor, question builder and grading |
| `lib/data.ts` | Domain types, classroom fixtures, selectors and mock evaluation |
| `lib/schemas.ts` | Auth and profile validation |
| `lib/services.ts` | Integration boundaries and implementation TODOs |
| `docs/artwork.md` | Local images and generation prompts |

## Connecting backend services

- Replace `auth` with Supabase Auth, OAuth callbacks and password recovery. Replace `canAccess` with server-side role and enrollment checks. Enforce authorization on each operation and with database row policies. Direct portal URLs are open for demos.
- Replace `repository` with async queries and mutations at the provider boundary. Split fixtures into profiles, classes, enrollments, content, attempts and submissions. Move scoring and timing to the server and keep answer keys out of student payloads.
- Replace `storage` with private Supabase Storage uploads and short-lived signed URLs. Validate type, size and ownership server-side. The demo uses local object URLs, with a 25 MB cap. Reloading discards file contents and retains their names.
- Replace `notify` with authorized server events and subscribe to realtime updates for the active class. The seeded active-student count is illustrative.
- Replace `tutor.reply` with a server-side AI endpoint. Keep secrets off the client. Fino currently selects predefined replies.
- The vocabulary video is a timed slide simulation. Pronunciation uses the browser’s German speech voice where available. Uploaded audio and video use native playback. Sample scoring compares normalized strings, including essays, and is intended only for demonstration.

The mock classroom is shared between roles in the same tab. Reloading restores the latest answers, grades, chat history and changes from session storage. Close the tab and open a fresh session to reset. There is no account isolation, persistent backend, external AI request or real notification delivery.
