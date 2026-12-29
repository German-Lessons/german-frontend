"use client";
import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  Clock,
  NotebookPen,
  ClipboardList,
  ArrowRight,
} from "lucide-react";
import { openLessons, openExercises } from "@/lib/open-course";
import { Item, visible } from "@/lib/data";
import { useHub } from "../provider";
import { Filter, Filters, Tag, PageTitle, Bar, Empty, Pager } from "../shared";
import { Button } from "../ui/button";
import { DeutschHubMascot } from "../deutschhub-mascot";
import { Exercise } from "./quiz";
export function Catalog({
  kind,
  general = false,
}: {
  general?: boolean;
  kind: "lectures" | "tests" | "exercises";
}) {
  const { s } = useHub(),
    [q, search] = useState(""),
    [topic, choose] = useState(""),
    [status, filter] = useState(""),
    [page, setPage] = useState(0),
    [active, start] = useState<Item>();
  const all = general
      ? kind === "lectures"
        ? openLessons
        : openExercises
      : visible(s, kind),
    lesson = kind === "lectures",
    test = kind === "tests",
    Icon = lesson ? BookOpen : test ? ClipboardList : NotebookPen;
  function state(i: Item) {
    const a = s.attempts[(test ? "t" : "") + i.id],
      p = lesson ? s.progress[i.id] : a?.score != null ? 100 : a ? 5 : 0;
    return p === 100 ? "Completed" : p ? "In progress" : "Not started";
  }
  const items = all.filter(
    (i) =>
      (!status || state(i) === status) &&
      (!topic || i.topic === topic) &&
      (i.title + " " + i.topic).toLowerCase().includes(q.toLowerCase()),
  );
  if (active) return <Exercise item={active} close={() => start(undefined)} />;
  return (
    <>
      <PageTitle
        title={lesson ? "Lessons" : test ? "Practice tests" : "Exercises"}
        info={
          lesson
            ? "Build your skills one topic at a time."
            : test
              ? "Check your understanding with a timed test."
              : "Practice as often as you like."
        }
      >
        <DeutschHubMascot
          mode="badge"
          size="sm"
          variant={lesson ? "studying" : test ? "motivational" : "thinking"}
          context={lesson ? "lessons" : test ? "tests" : "exercises"}
          animation={lesson ? "idle" : test ? "idle" : "thinking"}
          interactive
          showTooltip
          className="hidden sm:inline-flex"
        />
      </PageTitle>
      {test && (
        <Link href="/student/graded-tests" className="link mb-5 inline-block">
          View graded tests
        </Link>
      )}
      {!lesson && !test && (
        <DeutschHubMascot
          mode="compact"
          size="md"
          variant="thinking"
          context="exercises"
          animation="thinking"
          interactive
          message="Denk gut nach!"
          subtext="Wähle eine Übung und probier es aus."
          className="mb-5"
        />
      )}
      <Filters
        search={q}
        set={(v) => {
          search(v);
          setPage(0);
        }}
      >
        <Filter
          label="topics"
          options={all.map((i) => i.topic)}
          value={topic}
          set={(v) => {
            choose(v);
            setPage(0);
          }}
        />
        <Filter
          label="statuses"
          options={["Not started", "In progress", "Completed"]}
          value={status}
          set={(v) => {
            filter(v);
            setPage(0);
          }}
        />
      </Filters>
      <div className="grid3">
        {items.slice(page * 6, page * 6 + 6).map((i) => {
          const st = state(i),
            p = s.progress[i.id] || 0,
            a = s.attempts[i.id];
          return (
            <article
              id={i.id}
              key={i.id}
              className="card card-hover group stack relative overflow-hidden"
            >
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,transparent,#bc693f,transparent)] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
              />
              <div className="row">
                <div className="iconbox group-hover:scale-110 group-hover:bg-wine group-hover:text-cream">
                  <Icon />
                </div>
                <Tag text={st} />
              </div>
              <div className="flex-1">
                <div className="eyebrow mb-2">{i.topic}</div>
                <h2>{i.title}</h2>
              </div>
              <div className="muted actions">
                {lesson
                  ? i.group.split(" ")[0]
                  : i.questions.length + " questions"}{" "}
                ·{" "}
                {lesson || test ? (
                  <>
                    <Clock size={15} />
                    {i.minutes} min
                  </>
                ) : (
                  i.difficulty
                )}
              </div>
              {lesson ? (
                <>
                  <Bar value={p} />
                  <span className="muted">{p}% complete</span>
                </>
              ) : (
                !test && (
                  <p className="muted">
                    {new Set(i.questions.map((q) => q.type)).size > 1
                      ? "Mixed practice"
                      : i.questions[0]?.type}{" "}
                    · {a?.count || 0} attempts
                  </p>
                )
              )}
              {lesson || test ? (
                <Button
                  asChild
                  variant={st === "Completed" ? "outline" : "default"}
                >
                  <Link
                    href={
                      (general ? "/learner/" : "/student/") +
                      (lesson ? "lessons/" : "tests/") +
                      i.id +
                      (test && st === "Completed" ? "/result" : "")
                    }
                  >
                    {st === "Completed"
                      ? test
                        ? "Review result"
                        : "Review lesson"
                      : st === "In progress"
                        ? "Continue"
                        : lesson
                          ? "Start lesson"
                          : "Start test"}{" "}
                    <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <Button onClick={() => start(i)}>
                  {st === "Completed"
                    ? "Review exercise"
                    : st === "In progress"
                      ? "Continue"
                      : "Start exercise"}
                  <ArrowRight />
                </Button>
              )}
            </article>
          );
        })}
        {!items.length && (
          <Empty
            title="No matches"
            detail="Try another search or change your filters."
          >
            <Button
              variant="outline"
              onClick={() => {
                search("");
                choose("");
                filter("");
                setPage(0);
              }}
            >
              Reset filters
            </Button>
          </Empty>
        )}
      </div>
      <Pager count={items.length} page={page} set={setPage} />
    </>
  );
}
