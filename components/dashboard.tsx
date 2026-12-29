"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PieChart, Pie, Cell } from "recharts";
import {
  BookOpen,
  NotebookPen,
  CalendarDays,
  ClipboardList,
  ArrowRight,
  Files,
  FolderCheck,
  Users,
  School,
  ChevronRight,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { visible, personal, Role, classes, Item } from "@/lib/data";
import { today, dateLabel } from "@/lib/utils";
import { useHub } from "./provider";
import { Notices } from "./portal";
import { Empty, Tag, Bar } from "./shared";
import { Button } from "./ui/button";
import { DeutschHubMascot } from "./deutschhub-mascot";
import { WordOfDay } from "./word-of-day";
import { nextSessionGreeting } from "@/lib/mascot";
function Card({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card">
      <div className="row mb-5">
        <h2>{title}</h2>
        {href && (
          <Link
            className="text-sm font-semibold text-clay hover:underline actions"
            href={href}
          >
            View all <ArrowRight size={16} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
type Stat = [string, number | string, LucideIcon, string];
function Stats({ rows }: { rows: Stat[] }) {
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5">
      {rows.map(([title, value, Icon, href]) => (
        <Link
          className="card card-hover group !p-4 sm:!p-5 flex flex-col items-start sm:flex-row gap-3 sm:items-center"
          key={title}
          href={href}
        >
          <div className="iconbox group-hover:scale-110 group-hover:bg-wine group-hover:text-cream">
            <Icon size={22} />
          </div>
          <div>
            <strong className="text-2xl tracking-tight">{value}</strong>
            <div className="muted !text-[13px]">{title}</div>
          </div>
        </Link>
      ))}
    </div>
  );
}
function Deadlines({ items, href }: { items: Item[]; href: string }) {
  return items.length ? (
    <div className="lines">
      {items.slice(0, 3).map((i) => (
        <Link
          key={i.id}
          className="row-hover row text-sm hover:text-clay"
          href={href}
        >
          <div>
            <b>{i.title}</b>
            <p className="mt-1">
              {i.kind === "exams" ? i.time + " · " + i.place : i.group}
            </p>
          </div>
          <span className="tag">{dateLabel(i.date)}</span>
        </Link>
      ))}
    </div>
  ) : (
    <Empty title="You’re all caught up" />
  );
}
function Activity({ role }: { role: Role }) {
  const { s } = useHub();
  return (
    <Card title="Recent activity">
      <div className="lines">
        {s.activity[role].slice(0, 4).map((t, i) => (
          <div key={i} className="flex items-center gap-3 text-sm">
            <CheckCircle2 className="text-clay shrink-0" size={18} />
            {t}
          </div>
        ))}
      </div>
    </Card>
  );
}
const upcoming = (items: Item[]) =>
  items
    .filter((i) => i.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date));
export function Student() {
  const { s } = useHub(),
    lessons = visible(s, "lectures"),
    lesson = lessons.find((i) => s.progress[i.id] !== 100),
    completed = lessons.filter((i) => s.progress[i.id] === 100).length;
  const progress = Math.round(
    lessons.reduce((sum, i) => sum + (s.progress[i.id] || 0), 0) /
      (lessons.length || 1),
  );
  const exams = upcoming(visible(s, "exams")),
    work = upcoming(
      visible(s, "assignments").filter((i) => !personal(s, i.id)),
    );
  const [greeting, setGreeting] = useState("Hallo! Schön, dass du da bist!");
  useEffect(() => {
    setGreeting(nextSessionGreeting("student"));
  }, []);
  return (
    <div className="stack !gap-5">
      <div className="grid xl:grid-cols-[1.65fr_1fr] gap-5">
        <section className="rounded-2xl bg-[radial-gradient(circle_at_88%_18%,#9c4928_0%,#581609_56%,#3c150c_100%)] text-cream p-6 sm:p-8 flex items-center justify-between gap-3 relative overflow-hidden shadow-[0_14px_34px_-16px_rgba(60,21,12,0.45)]">
          <div className="relative z-10">
            <span className="inline-flex items-center rounded-full bg-cream/15 border border-cream/20 px-3 py-1 text-xs font-semibold text-sand backdrop-blur-sm">
              {s.profiles.student.detail} · Student dashboard
            </span>
            <h1 className="mt-3">
              Hallo, {s.profiles.student.name.split(" ")[0]}!
            </h1>
            <p className="text-cream/85 mt-2 mb-5">
              {lesson ? greeting : "Ausgezeichnet! Du hast alle Lektionen geschafft."}
            </p>
            <Button asChild variant="light" className="px-3">
              <Link
                href={
                  lesson
                    ? "/student/lessons/" + lesson.id
                    : "/student/exercises"
                }
              >
                {lesson ? "Continue learning" : "Practice now"}
                <ArrowRight />
              </Link>
            </Button>
          </div>
          <DeutschHubMascot
            mode="badge"
            variant="waving"
            context="dashboard"
            animation="welcome"
            size="hero"
            interactive
            showTooltip
            className="shrink-0 max-[360px]:hidden"
          />
        </section>
        <section className="card flex gap-4 items-center justify-center !p-4 max-[370px]:flex-col">
          <div className="relative">
            <PieChart width={116} height={116}>
              <Pie
                data={[{ v: progress }, { v: 100 - progress }]}
                dataKey="v"
                innerRadius={44}
                outerRadius={55}
                startAngle={90}
                endAngle={-270}
                stroke="none"
                isAnimationActive={false}
              >
                <Cell fill="#8C4022" />
                <Cell fill="#eadcd0" />
              </Pie>
            </PieChart>
            <strong className="absolute inset-0 grid place-items-center text-2xl">
              {progress}%
            </strong>
          </div>
          <div className="min-w-0">
            <h2 className="text-lg">Course progress</h2>
            <p className="muted mt-1">
              {completed} of {lessons.length} lessons complete
            </p>
            <Link
              href="/student/lessons"
              className="actions text-sm font-semibold text-clay mt-4"
            >
              All lessons <ChevronRight size={16} />
            </Link>
          </div>
        </section>
      </div>
      <Stats
        rows={[
          ["Lessons completed", completed, BookOpen, "/student/lessons"],
          [
            "Exercises attempted",
            visible(s, "exercises").filter((i) => s.attempts[i.id]).length,
            NotebookPen,
            "/student/exercises",
          ],
          ["Upcoming exams", exams.length, CalendarDays, "/student/exams"],
          ["Assignments due", work.length, Files, "/student/assignments"],
        ]}
      />
      <div className="grid2">
        <Card title="Continue learning" href="/student/lessons">
          {lesson ? (
            <div className="stack">
              <div className="eyebrow">
                {lesson.topic} · {lesson.minutes} min
              </div>
              <h3>{lesson.title}</h3>
              <Bar value={s.progress[lesson.id] || 0} />
              <div className="row">
                <span className="muted">
                  {s.progress[lesson.id] || 0}% complete
                </span>
                <Button asChild size="sm">
                  <Link href={"/student/lessons/" + lesson.id}>
                    Open lesson <ArrowRight />
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <Empty success title="All lessons completed" />
          )}
        </Card>
        <Card title="Assignment deadlines" href="/student/assignments">
          <Deadlines items={work} href="/student/assignments" />
        </Card>
        <Card title="Upcoming exams" href="/student/exams">
          <Deadlines items={exams} href="/student/exams" />
        </Card>
        <Card title="Recent notifications">
          <Notices role="student" />
        </Card>
        <Activity role="student" />
        <Card title="More practice">
          <div className="stack">
            <Link
              href="/student/tests"
              className="tile flex gap-4 items-center font-semibold hover:bg-sand/50 transition"
            >
              <ClipboardList />
              Take a test <ArrowRight className="ml-auto" />
            </Link>
            <DeutschHubMascot
              mode="compact"
              variant="motivational"
              context="dashboard"
              animation="idle"
              size="sm"
              priority
              interactive
              message="Du schaffst das!"
              subtext="Weiter üben, Schritt für Schritt."
            />
          </div>
        </Card>
      </div>
      <WordOfDay />
    </div>
  );
}
export function Teacher() {
  const { s } = useHub(),
    work = upcoming(
      s.items.filter((i) => i.kind === "assignments" && i.published),
    ),
    waiting = s.submissions.filter(
      (x) => x.status === "Late" || x.status === "Submitted",
    );
  return (
    <div className="stack !gap-5">
      <section className="row">
        <div className="flex items-center gap-4">
          <DeutschHubMascot
            mode="badge"
            variant="waving"
            context="teacher"
            animation="welcome"
            size="sm"
            interactive
            showTooltip
            className="hidden sm:inline-flex"
          />
          <div>
            <span className="eyebrow">Teacher dashboard</span>
            <h1 className="mt-2">
              Guten Tag, {s.profiles.teacher.name.split(" ")[0]}!
            </h1>
            <p className="mt-2">
              You have {waiting.length} submissions to review.
            </p>
          </div>
        </div>
        <Button asChild>
          <Link href="/teacher/submissions">
            <FolderCheck />
            Review submissions
          </Link>
        </Button>
      </section>
      <Stats
        rows={[
          ["Total classes", classes.length, School, "/teacher/classes"],
          [
            "Active students",
            s.school.accounts.filter((u) => u.role === "student" && u.active)
              .length,
            Users,
            "/teacher/classes",
          ],
          [
            "Pending review",
            waiting.length,
            FolderCheck,
            "/teacher/submissions",
          ],
          [
            "Upcoming deadlines",
            work.length,
            CalendarDays,
            "/teacher/assignments",
          ],
        ]}
      />
      <section className="rounded-2xl bg-[radial-gradient(circle_at_92%_10%,#5c2416_0%,#3c150c_72%)] text-cream p-6 shadow-[0_12px_28px_-14px_rgba(60,21,12,0.4)]">
        <h2 className="mb-4">Quick actions</h2>
        <div className="flex flex-wrap gap-3">
          {(
            [
              ["Lectures", BookOpen],
              ["Assignments", Files],
              ["Exercises", NotebookPen],
              ["Tests", ClipboardList],
              ["Exams", CalendarDays],
            ] as const
          ).map(([name, Icon]) => (
            <Button asChild key={name} variant="light" className="flex-1">
              <Link href={"/teacher/" + name.toLowerCase()}>
                <Icon />
                {name}
              </Link>
            </Button>
          ))}
        </div>
      </section>
      <div className="grid2">
        <Card title="Recent submissions" href="/teacher/submissions">
          <div className="lines">
            {!s.submissions.some((x) => x.file) && (
              <Empty title="No submissions yet" />
            )}
            {s.submissions
              .filter((x) => x.file)
              .slice(0, 4)
              .map((x) => (
                <Link
                  key={x.id}
                  href="/teacher/submissions"
                  className="row-hover row text-sm hover:text-clay"
                >
                  <div>
                    <b>{x.name}</b>
                    <p>{s.items.find((i) => i.id === x.assignment)?.title}</p>
                  </div>
                  <Tag text={x.status} />
                </Link>
              ))}
          </div>
        </Card>
        <Card title="Upcoming deadlines" href="/teacher/assignments">
          <Deadlines items={work} href="/teacher/assignments" />
        </Card>
        <Activity role="teacher" />
        <Card title="Notifications">
          <Notices role="teacher" />
        </Card>
      </div>
    </div>
  );
}
