"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Clock,
  AlertTriangle,
  Maximize,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { when, ExamRun } from "@/lib/academy";
import { begin, record, finish, points } from "@/lib/assessment";
import { Item } from "@/lib/data";
import { useHub } from "../provider";
import { PageTitle, Empty, Bar, Tag } from "../shared";
import { Button } from "../ui/button";
import { Confirm, Modal } from "../ui/dialog";
import { Answer } from "./quiz";
export function GradedList() {
  const { s } = useHub(),
    list = s.items.filter(
      (i) => i.graded && i.published && i.group === s.profiles.student.detail,
    );
  for (const r of Object.values(s.school.runs))
    if (!r.sample && !list.some((i) => i.id === r.test.id)) list.push(r.test);
  return (
    <>
      <PageTitle
        title="Graded tests"
        info="One attempt per assessment. Your teacher will release your result."
      >
        <Link className="link" href="/student/tests">
          Practice tests
        </Link>
      </PageTitle>
      <div className="grid2">
        {list.map((i) => {
          const run = s.school.runs[i.id];
          return (
            <article key={i.id} className="card stack">
              <div className="row">
                <span className="iconbox">
                  <ShieldCheck />
                </span>
                <Tag
                  text={
                    run?.released
                      ? "Published"
                      : run?.submitted
                        ? "Result pending"
                        : run
                          ? "In progress"
                          : "One attempt"
                  }
                />
              </div>
              <h2>{i.title}</h2>
              <p>
                {i.topic} · {i.questions.length} questions · {i.minutes} min
              </p>
              <Button asChild>
                <Link href={"/student/graded-tests/" + i.id}>
                  {run?.submitted
                    ? "View submission"
                    : run
                      ? "Resume test"
                      : "Read test rules"}
                </Link>
              </Button>
            </article>
          );
        })}
        {!list.length && (
          <Empty hideMascot title="No graded tests scheduled" />
        )}
      </div>
    </>
  );
}
async function fullscreen() {
  if (!document.fullscreenEnabled) return false;
  try {
    await document.documentElement.requestFullscreen();
    return true;
  } catch {
    return false;
  }
}
export function Graded({ id }: { id: string }) {
  const { s } = useHub(),
    run = s.school.runs[id],
    test =
      run?.test ||
      s.items.find(
        (i) =>
          i.graded &&
          i.id === id &&
          i.group === s.profiles.student.detail &&
          i.published,
      );
  if (run?.sample || !test?.questions.length)
    return (
      <Empty hideMascot title="Test unavailable">
        <Link className="link" href="/student/graded-tests">
          All graded tests
        </Link>
      </Empty>
    );
  if (!run) return <Rules test={test} />;
  if (!run.submitted) return <Active run={run} />;
  return (
    <div className="max-w-2xl mx-auto">
      <Empty
        hideMascot
        title={
          run.events.length >= 3
            ? "Third warning · Test auto-submitted"
            : "Submission successful"
        }
        success={run.events.length < 3}
        detail={test.title}
      >
        <div className="tag">Attempt locked</div>
        <p>
          {run.reason} · {when(run.submitted)}
        </p>
        {run.released ? (
          <div className="tile stack w-full">
            <h2>
              Published result · {run.marks} / {points(run)}
            </h2>
            <p>{run.feedback}</p>
          </div>
        ) : (
          <>
            <h2>Result pending</h2>
            <p>
              Your teacher must review and publish your result before you can
              see your marks.
            </p>
          </>
        )}
        <Button asChild>
          <Link href="/student">Return to dashboard</Link>
        </Button>
      </Empty>
    </div>
  );
}
function Rules({ test }: { test: Item }) {
  const { update } = useHub(),
    [agreed, set] = useState(false),
    [busy, wait] = useState(false),
    [fallback, show] = useState(false);
  return (
    <div className="max-w-2xl mx-auto">
      <PageTitle title={test.title} info={test.description} />
      <section className="card stack">
        <h2 className="actions">
          <ShieldCheck />
          Test rules
        </h2>
        <ul className="space-y-3 list-disc pl-5 text-sm leading-relaxed">
          <li>
            One attempt only. You have {test.minutes} minutes for{" "}
            {test.questions.length} questions.
          </li>
          <li>Stay in fullscreen. Do not switch tabs or leave the window.</li>
          <li>No chatbot, hints, copying, pasting or right-clicking.</li>
          <li>
            Confirm submission when you finish. Time expiry or a third recorded
            violation submits and locks your answers automatically.
          </li>
        </ul>
        <p className="tile muted">
          This demo records browser activity in this tab. Your teacher reviews
          the context. Events alone do not establish misconduct.
        </p>
        <label className="actions !flex-nowrap">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => set(e.target.checked)}
          />
          I understand the rules and the one-attempt limit.
        </label>
        <Button
          disabled={!agreed || busy}
          onClick={async () => {
            wait(true);
            const ok = await fullscreen();
            wait(false);
            if (ok) update((d) => begin(d, test, false));
            else show(true);
          }}
        >
          <Maximize />
          {busy ? "Opening fullscreen…" : "Start test"}
        </Button>
        {fallback && (
          <Confirm
            title="Fullscreen unavailable"
            detail="Your browser could not enter fullscreen. You can preview the test with simulated fullscreen. Other activity checks remain enabled."
            label="Start simulation"
            close={() => show(false)}
            onConfirm={() => update((d) => begin(d, test, true))}
          />
        )}
      </section>
    </div>
  );
}
function Active({ run: r }: { run: ExamRun }) {
  const { update } = useHub(),
    [index, jump] = useState(0),
    [now, tick] = useState(Date.now),
    [ask, confirm] = useState(false),
    [warning, warn] = useState(""),
    [outside, flag] = useState(false);
  const { test, answers } = r,
    id = test.id,
    q = test.questions[index],
    left = Math.max(
      0,
      Math.ceil((r.started + test.minutes * 60000 - now) / 1000),
    ),
    count = answers.filter((a) => a.trim()).length;
  const dispatch = useRef(update);
  dispatch.current = update;
  useEffect(() => {
    let away = false,
      lastAway = 0;
    const seen = new WeakSet<Event>();
    function log(type: string, event: Event) {
      if (seen.has(event)) return;
      seen.add(event);
      const time = Date.now();
      dispatch.current((d) => record(d, id, type, time));
      confirm(false);
      warn(type);
    }
    function loss(e: Event) {
      if (away) return;
      away = true;
      if (Date.now() - lastAway < 800) return;
      lastAway = Date.now();
      log(document.hidden ? "Tab switched" : "Window lost focus", e);
    }
    function focus() {
      if (!document.hidden && document.hasFocus()) away = false;
    }
    function visibility(e: Event) {
      if (document.hidden) loss(e);
      else focus();
    }
    function screen(e: Event) {
      flag(!document.fullscreenElement);
      if (!document.fullscreenElement && Date.now() - lastAway > 800) {
        lastAway = Date.now();
        log("Exited fullscreen", e);
      }
    }
    function blocked(e: Event) {
      e.preventDefault();
      log(
        e.type === "contextmenu"
          ? "Right-click attempt"
          : e.type === "copy"
            ? "Copy attempt"
            : "Paste attempt",
        e,
      );
    }
    const controller = new AbortController(),
      opt = { signal: controller.signal };
    window.addEventListener("blur", loss, opt);
    window.addEventListener("focus", focus, opt);
    document.addEventListener("visibilitychange", visibility, opt);
    if (!r.simulated) {
      document.addEventListener("fullscreenchange", screen, opt);
      flag(!document.fullscreenElement);
    }
    for (const t of ["copy", "paste", "contextmenu"])
      document.addEventListener(t, blocked, opt);
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => {
      controller.abort();
      clearInterval(timer);
      // Wait for React's development remount before exiting an active session.
      queueMicrotask(() => {
        if (
          document.fullscreenElement &&
          !document.querySelector("[data-active-assessment]")
        )
          document.exitFullscreen().catch(() => {});
      });
    };
  }, [id, r.simulated]);
  useEffect(() => {
    if (!left) dispatch.current((d) => finish(d, id, "Time expired"));
  }, [left, id]);
  async function restore() {
    if (!(await fullscreen()))
      toast.error("Please allow fullscreen to continue.");
  }
  return (
    <div data-active-assessment className="max-w-3xl mx-auto stack">
      <header className="row">
        <h1 className="text-2xl">{test.title}</h1>
        <b className="actions tabular-nums">
          <Clock />
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </b>
      </header>
      <div className="row text-sm">
        <span className="actions">
          <ShieldCheck size={17} />
          Monitoring active{r.simulated ? " · Simulated fullscreen" : ""}
        </span>
        <span className="tag">Recorded activity · {r.events.length}/3</span>
      </div>
      <div className="card stack">
        <div className="row muted">
          <span>
            {count} of {answers.length} answered
          </span>
          <span className="actions">
            <Check size={15} />
            Autosaved in this tab
          </span>
        </div>
        <Bar value={Math.round((count * 100) / answers.length)} />
        <div className="actions">
          {answers.map((a, j) => (
            <Button
              key={j}
              aria-label={"Question " + (j + 1)}
              size="icon"
              variant={index === j ? "default" : a ? "outline" : "ghost"}
              onClick={() => jump(j)}
            >
              {j + 1}
            </Button>
          ))}
        </div>
        <span className="muted">
          {q.type} · {q.marks} marks
        </span>
        <Answer
          key={index}
          question={q}
          answer={answers[index]}
          set={(value) =>
            update((d) => {
              const attempt = d.school.runs[id];
              if (!attempt.submitted) attempt.answers[index] = value;
            })
          }
        />
        <div className="row">
          <Button
            variant="outline"
            disabled={!index}
            onClick={() => jump(index - 1)}
          >
            Previous
          </Button>
          {index < answers.length - 1 && (
            <Button onClick={() => jump(index + 1)}>Next</Button>
          )}
        </div>
      </div>
      <Button className="self-end" onClick={() => confirm(true)}>
        Submit test
      </Button>
      {ask && (
        <Confirm
          title="Submit test?"
          label="Submit answers"
          detail={
            count +
            " of " +
            answers.length +
            " answered. Submission locks this attempt."
          }
          close={() => confirm(false)}
          onConfirm={() => update((d) => finish(d, id, "Submitted by student"))}
        />
      )}
      {(warning || outside) && (
        <Modal
          open
          title={
            warning
              ? (r.events.length === 1 ? "First" : "Second") +
                " violation warning"
              : "Return to fullscreen"
          }
          close={() => {
            if (!outside) warn("");
          }}
        >
          <div className="stack">
            <AlertTriangle className="text-clay" />
            {warning && (
              <p>
                {warning} recorded. A third event will automatically submit your
                test.
              </p>
            )}
            <Button
              onClick={() => {
                if (outside) restore();
                warn("");
              }}
            >
              {outside ? "Return to fullscreen" : "Continue test"}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
