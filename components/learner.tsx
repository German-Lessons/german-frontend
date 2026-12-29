"use client";
import Link from "next/link";
import { CalendarDays, ArrowRight, BookOpen, NotebookPen } from "lucide-react";
import { useHub } from "./provider";
import { Button } from "./ui/button";
import { Bar } from "./shared";
import { Notices } from "./portal";
import { Mascot } from "./mascot";
import { openLessons, openExercises } from "@/lib/open-course";
import { today, dateLabel } from "@/lib/utils";
export function Learner() {
  const { s } = useHub(),
    p = s.profiles.learner;
  const progress = Math.round(
    openLessons.reduce((n, i) => n + (s.progress[i.id] || 0), 0) /
      openLessons.length,
  );
  const next =
    openLessons.find((i) => s.progress[i.id] !== 100) || openLessons[0];
  return (
    <div className="stack !gap-5">
      <section className="card row !bg-clay text-cream sm:!p-8">
        <div className="stack">
          <span className="font-semibold text-sm">General Learner · A1</span>
          <h1>Hallo, {p.name.split(" ")[0]}!</h1>
          <span>Learn German at your own pace.</span>
          <Button asChild variant="light" className="self-start">
            <Link href={"/learner/lessons/" + next.id}>
              Open lesson <ArrowRight />
            </Link>
          </Button>
        </div>
        <Mascot mood="study" className="w-28 hidden sm:block" />
      </section>
      <div className="grid2">
        <section className="card stack">
          <h2>Learning progress</h2>
          <strong className="text-3xl text-clay">{progress}%</strong>
          <Bar value={progress} />
          <p>
            {
              openExercises.filter((i) => s.attempts[i.id]?.score != null)
                .length
            }{" "}
            of {openExercises.length} exercises completed
          </p>
        </section>
        <section className="card stack">
          <h2>My profile</h2>
          <b>
            {p.name} · {p.detail}
          </b>
          <p>{p.bio}</p>
          <Link className="link" href="/learner/profile">
            Edit profile
          </Link>
        </section>
        {[openLessons, openExercises].map((list, k) => (
          <section className="card stack" key={k}>
            <h2 className="actions">
              {k ? (
                <>
                  <NotebookPen />
                  Practice exercises
                </>
              ) : (
                <>
                  <BookOpen />
                  Available lessons
                </>
              )}
            </h2>
            {list.map((i) => (
              <Link
                key={i.id}
                className="tile row hover:bg-sand/60 text-sm font-semibold"
                href={
                  k ? "/learner/exercises#" + i.id : "/learner/lessons/" + i.id
                }
              >
                {i.title}
                <ArrowRight size={16} />
              </Link>
            ))}
          </section>
        ))}
        <section className="card stack">
          <h2>Upcoming activities</h2>
          {["Practice greetings", "Read the café dialogue"].map((v, i) => (
            <Link
              className="actions text-sm"
              key={v}
              href={"/learner/lessons/open-" + i}
            >
              <CalendarDays size={18} />
              {dateLabel(today(i + 1))} · {v}
            </Link>
          ))}
        </section>
        <section className="card stack">
          <h2>Notifications</h2>
          <Notices role="learner" />
        </section>
      </div>
    </div>
  );
}
