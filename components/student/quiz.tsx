"use client";
import { SpecialAnswer } from "./special-answer";
import { explanation } from "@/lib/questions";
import { when } from "@/lib/academy";
import { useState, useEffect, useId } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, RotateCcw, CheckCircle2, XCircle } from "lucide-react";
import { Attempt, Item, Question, total, correct, visible } from "@/lib/data";
import { useHub } from "../provider";
import { PageTitle, Bar, Empty } from "../shared";
import { Button } from "../ui/button";
import { Confirm } from "../ui/dialog";
import { DeutschHubMascot } from "../deutschhub-mascot";
import { pickMessage, MASCOT_ENCOURAGEMENTS } from "@/lib/mascot";
import { toast } from "sonner";
export function Answer({
  question: q,
  answer,
  set,
}: {
  question: Question;
  answer: string;
  set: (v: string) => void;
}) {
  const group = useId();
  return (
    <fieldset className="stack">
      <legend className="font-bold text-xl mb-4">{q.text}</legend>
      {q.type === "Matching" || q.type === "Sentence rearrangement" ? (
        <SpecialAnswer q={q} value={answer} set={set} />
      ) : q.type === "Multiple choice" || q.type === "True or false" ? (
        q.options.map((o, i) => (
          <label
            key={i}
            className={
              "actions !flex-nowrap p-4 rounded-xl border cursor-pointer transition-all duration-150 " +
              (answer === o
                ? "bg-[linear-gradient(135deg,#f6e7d6,#efd8bf)] border-clay shadow-[0_4px_12px_-6px_rgba(140,64,34,0.35)] translate-x-0.5"
                : "border-sand bg-[#fffdf9] hover:bg-paper hover:border-clay/45 hover:translate-x-0.5")
            }
          >
            <input
              type="radio"
              name={group}
              checked={answer === o}
              onChange={() => set(o)}
            />
            {o}
          </label>
        ))
      ) : q.type === "Essay" ? (
        <textarea
          aria-label="Your answer"
          rows={6}
          placeholder="Your answer"
          value={answer}
          onChange={(e) => set(e.target.value)}
        />
      ) : (
        <input
          aria-label="Your answer"
          placeholder="Your answer"
          value={answer}
          onChange={(e) => set(e.target.value)}
        />
      )}
    </fieldset>
  );
}
function fresh(item: Item, count = 0): Attempt {
  return {
    count,
    questions: item.questions,
    answers: item.questions.map(() => ""),
    started: Date.now(),
  };
}
function Quiz({
  item,
  close,
  result,
}: {
  item: Item;
  close?: () => void;
  result?: boolean;
}) {
  const { s, update } = useHub(),
    [index, jump] = useState(0),
    [ask, confirm] = useState(false),
    [now, tick] = useState(Date.now),
    router = useRouter();
  const test = item.kind === "tests",
    key = (test ? "t" : "") + item.id,
    a = s.attempts[key],
    done = a?.score != null,
    qs = a?.questions || item.questions,
    q = qs[index],
    n = a?.answers.filter((x) => x.trim()).length || 0;
  const left = Math.max(
    0,
    Math.ceil(((a?.started || now) + item.minutes * 60000 - now) / 1000),
  );
  const url = "/student/tests/" + item.id;
  function restart() {
    const attempt = fresh(item, a?.count);
    update((d) => (d.attempts[key] = attempt));
    jump(0);
    tick(Date.now());
    if (test && result) router.replace(url);
  }
  function submit() {
    if (!a || done) return;
    update((d) => {
      const attempt = d.attempts[key];
      if (attempt.score != null) return;
      attempt.score = qs.reduce(
        (sum, q, j) => sum + (correct(q, a.answers[j]) ? q.marks : 0),
        0,
      );
      attempt.count++;
      (d.school.history[key] ??= []).unshift({
        date: Date.now(),
        score: attempt.score,
        total: total(qs),
      });
      d.activity[
        item.id.startsWith("practice-") ? "learner" : "student"
      ].unshift("Finished " + item.title);
    });
    confirm(false);
    toast.success(test ? "Test submitted" : "Exercise completed");
    if (test) router.replace(url + "/result");
  }
  useEffect(() => {
    if (!a && !result) restart();
  }, [!!a, result]);
  useEffect(() => {
    if (!test || done || result) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [test, done, result]);
  useEffect(() => {
    if (!left && test && !result && !done) submit();
  }, [left, test, result, done]);
  if (result && !done)
    return (
      <Empty title="No result yet">
        <Link className="link" href={url}>
          {a ? "Resume" : "Start"} test
        </Link>
      </Empty>
    );
  if (!a)
    return (
      <p role="status" className="card animate-pulse">
        Preparing questions…
      </p>
    );
  if (!q)
    return (
      <Empty
        title="Questions unavailable"
        detail="Please return to the list and choose another activity."
      />
    );
  if (done) {
    const maxScore = total(qs);
    const strong = (a.score ?? 0) * 2 >= maxScore;
    return (
      <div className="stack max-w-3xl mx-auto">
        <div className="card text-center stack items-center">
          <DeutschHubMascot
            mode="scene"
            variant={strong ? "celebrating" : "motivational"}
            context={test ? "tests" : "exercises"}
            animation={strong ? "celebrate" : "welcome"}
            confetti={strong}
            interactive
            message={
              a.score === maxScore
                ? "Super gemacht! Alles richtig!"
                : strong
                  ? "Super gemacht! Weiter so!"
                  : "Du schaffst das! Weiter üben."
            }
            className="w-full max-w-lg"
          />
          <h1>{a.score === maxScore ? "Ausgezeichnet!" : "Gut gemacht!"}</h1>
          <p>
            {item.title} · Attempt {a.count}
          </p>
          <strong className="text-4xl text-clay">
            {a.score} / {maxScore}
          </strong>
          <div className="actions">
            <Button variant="outline" asChild>
              <a href="#review">Review answers</a>
            </Button>
            <Button onClick={restart}>
              <RotateCcw />
              Try again
            </Button>
            <Button
              variant="outline"
              onClick={close || (() => router.push("/student/tests"))}
            >
              Back to {test ? "tests" : "exercises"}
            </Button>
          </div>
        </div>
        <section className="card stack">
          <h2>Performance history</h2>
          {(
            s.school.history[key] || [
              { date: 0, score: a.score, total: total(qs) },
            ]
          ).map((v, i) => (
            <div className="row text-sm" key={i}>
              <span>
                Attempt {a.count - i} ·{" "}
                {v.date ? when(v.date) : "Earlier practice"}
              </span>
              <b>{Math.round((100 * v.score) / v.total)}%</b>
            </div>
          ))}
        </section>
        <h2 id="review">Answer review</h2>
        <p className="muted">
          This demo checks written responses against a sample answer. Other
          translations may also be valid.
        </p>
        {qs.map((v, j) => {
          const ok = correct(v, a.answers[j]);
          return (
            <section
              key={j}
              className={
                "card stack border-l-4 " +
                (ok ? "border-l-[#5f7c3e]" : "border-l-clay")
              }
            >
              <h3 className="flex gap-3">
                {ok ? (
                  <CheckCircle2 className="shrink-0" />
                ) : (
                  <XCircle className="text-clay shrink-0" />
                )}
                {j + 1}. {v.text}
              </h3>
              <p>
                Your answer · {a.answers[j] || "Skipped"} ({ok ? v.marks : 0}/
                {v.marks})
              </p>
              {!ok && <strong>Sample answer · {v.answer}</strong>}
              <p>
                <b>{ok ? "Correct" : "Incorrect"}</b> · {explanation(v)}
              </p>
              {!ok && (
                <p lang="de" className="text-xs font-semibold text-clay">
                  {pickMessage(MASCOT_ENCOURAGEMENTS, j)}
                </p>
              )}
            </section>
          );
        })}
      </div>
    );
  }
  return (
    <div className="max-w-3xl mx-auto">
      <PageTitle
        title={item.title}
        info={n + " of " + qs.length + " answered · Saved in this tab"}
      >
        <div className="actions">
          <DeutschHubMascot
            mode="badge"
            size="xs"
            variant="thinking"
            context={test ? "tests" : "exercises"}
            animation="thinking"
            interactive
            className="hidden sm:inline-flex"
          />
          {test ? (
            <span className="actions font-semibold tabular-nums">
              <Clock />
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </span>
          ) : (
            <Button variant="outline" onClick={close}>
              Save & exit
            </Button>
          )}
        </div>
      </PageTitle>
      <div className="card stack">
        <p className="muted">
          {item.description ||
            "Answer each question, then submit to review your score. You can try again as often as you like."}
        </p>
        <Bar value={Math.round((n / qs.length) * 100)} />
        <div className="actions">
          {qs.map((_, j) => (
            <Button
              key={j}
              size="icon"
              aria-label={"Question " + (j + 1)}
              variant={
                index === j
                  ? "default"
                  : a.answers[j].trim()
                    ? "outline"
                    : "ghost"
              }
              onClick={() => jump(j)}
            >
              {j + 1}
            </Button>
          ))}
        </div>
        <div className="muted">
          {q.type} · {q.marks} {q.marks === 1 ? "mark" : "marks"}
        </div>
        <Answer
          key={index}
          question={q}
          answer={a.answers[index]}
          set={(v) => update((d) => (d.attempts[key].answers[index] = v))}
        />
        <div className="row mt-4">
          <Button
            disabled={!index}
            variant="outline"
            onClick={() => jump(index - 1)}
          >
            Previous
          </Button>
          {index < qs.length - 1 && (
            <Button onClick={() => jump(index + 1)}>Next</Button>
          )}
        </div>
      </div>
      <div className="actions justify-end mt-5">
        <Button onClick={() => confirm(true)}>
          Submit {test ? "test" : "exercise"}
        </Button>
      </div>
      {ask && (
        <Confirm
          title="Submit answers?"
          detail={
            n === qs.length
              ? "All questions answered. Submit to see your results?"
              : qs.length -
                n +
                " unanswered. Skipped questions will receive zero marks."
          }
          label="Submit answers"
          close={() => confirm(false)}
          onConfirm={submit}
        />
      )}
    </div>
  );
}
export function Exercise({ item, close }: { item: Item; close: () => void }) {
  return <Quiz item={item} close={close} />;
}
export function Test({ id, result }: { id: string; result?: boolean }) {
  const { s } = useHub(),
    item = visible(s, "tests").find((i) => i.id === id);
  return item ? (
    <Quiz key={id} item={item} result={result} />
  ) : (
    <Empty title="Test unavailable">
      <Link href="/student/tests">Return to tests</Link>
    </Empty>
  );
}
