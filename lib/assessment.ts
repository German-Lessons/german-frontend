import { audit, ExamRun } from "./academy";
import { Item, State, correct, total } from "./data";
import { notify } from "./services";
// TODO Enforce single attempts, timeouts and server-side role protection with Supabase Auth and RLS. Never send graded keys to student clients.
export function begin(d: State, test: Item, simulated: boolean) {
  if (
    d.school.runs[test.id] ||
    Object.values(d.school.runs).some((r) => !r.submitted)
  )
    return;
  d.school.runs[test.id] = {
    test,
    name: d.profiles.student.name,
    started: Date.now(),
    answers: test.questions.map(() => ""),
    events: [],
    simulated,
  };
}
export function finish(d: State, id: string, reason: string) {
  const r = d.school.runs[id];
  if (!r || r.submitted) return;
  r.submitted = Date.now();
  r.reason = reason;
  d.activity.student.unshift("Submitted " + r.test.title);
  notify(d, {
    role: "teacher",
    category: "Graded tests",
    href: "monitoring",
    text: r.name + " submitted " + r.test.title,
  });
  audit(d, r.name, r.test.title + " · " + reason, "Submitted");
}
// TODO Replace the local event log with server-side monitoring-event storage and enforcement.
export function record(d: State, id: string, type: string, time: number) {
  const r = d.school.runs[id];
  if (!r || r.submitted) return;
  r.events.push({ time, type });
  audit(d, r.name, r.test.title + " · " + type, "Recorded");
  if (r.events.length >= 3) finish(d, id, "Third warning · Auto-submitted");
}
export function publish(d: State, id: string, marks: number, feedback: string) {
  const r = d.school.runs[id];
  if (!r?.submitted || r.released) return;
  Object.assign(r, { marks, feedback, released: true });
  if (!r.sample)
    notify(d, {
      role: "student",
      href: "graded-tests/" + id,
      category: "Results",
      text: "Results published · " + r.test.title,
    });
  audit(d, d.profiles.teacher.name, "Published results · " + r.test.title);
}
export const objectiveScore = (r: ExamRun) =>
  r.test.questions.reduce(
    (a, q, i) => a + (correct(q, r.answers[i]) ? q.marks : 0),
    0,
  );
// TODO Request OCR and AI evaluation from server services after teacher opt-in. This fixture never reads a file.
export const mockEvaluation = (max: number) => ({
  marks: Math.round(max * 0.82),
  feedback:
    "Your main idea is clear. Check the verb position and use an article with each noun.",
  criteria: "Task completion 40% · Accuracy 35% · Vocabulary 25%",
  confidence: 74,
});
export const points = (r: ExamRun) => total(r.test.questions);
