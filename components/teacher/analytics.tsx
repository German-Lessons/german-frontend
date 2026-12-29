"use client";
import { useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";
import { classes, correct } from "@/lib/data";
import { report } from "@/lib/academy";
import { useHub } from "../provider";
import { Metrics } from "../academy";
import { PageTitle, Filter, Empty, Bar as Progress, Tag } from "../shared";
const color = "#8c4022",
  wine = "#581609",
  sand = "#d9c8ba";
function Ring({
  done,
  total,
  title,
}: {
  done: number;
  total: number;
  title: string;
}) {
  return (
    <section className="card card-hover flex flex-wrap items-center gap-4">
      <div className="relative">
        <PieChart width={118} height={118}>
          <Pie
            isAnimationActive={false}
            data={[{ v: done }, { v: total - done || (!total ? 1 : 0) }]}
            dataKey="v"
            outerRadius={56}
            innerRadius={45}
            startAngle={90}
            endAngle={-270}
            stroke="none"
          >
            <Cell fill={color} />
            <Cell fill={sand} />
          </Pie>
        </PieChart>
        <b className="absolute inset-0 grid place-items-center">
          {total ? Math.round((done * 100) / total) + "%" : "—"}
        </b>
      </div>
      <div>
        <h2 className="text-lg">{title}</h2>
        <p>
          {done} of {total}
        </p>
      </div>
    </section>
  );
}
export function Analytics() {
  const { s } = useHub(),
    [group, select] = useState(classes[0]),
    [topic, choose] = useState(""),
    [id, set] = useState("");
  const all = s.items.filter(
      (i) => i.kind === "tests" && i.published && i.group === group,
    ),
    tests = all.filter((i) => !topic || i.topic === topic),
    test = tests.find((i) => i.id === id) || tests[0];
  const rows = report(s, group, test),
    scored = rows.filter((r) => r.percent != null),
    marks = scored.map((r) => r.percent!),
    attempts = rows.filter((r) => r.attempted);
  const average = (n: number[]) =>
    Math.round(n.reduce((a, b) => a + b, 0) / Math.max(n.length, 1));
  const trend = ["Week 1", "Week 2", "Week 3", "Current"].map((name, i) => ({
    name,
    Average: average(scored.map((r) => r.trend[i]!)),
  }));
  const questions = (test?.questions || []).map((q, i) => ({
    name: q.text,
    number: i + 1,
    accuracy: Math.round(
      (attempts.filter((r, j) =>
        r.answers
          ? correct(q, r.answers[i])
          : (i * 23 + j * 13 + q.text.length) % 100 < [83, 67, 53, 72][i % 4],
      ).length *
        100) /
        Math.max(1, attempts.length),
    ),
  }));
  const submissions = s.submissions.filter((x) =>
    s.items.some(
      (i) =>
        i.kind === "assignments" && i.group === group && x.assignment === i.id,
    ),
  );
  const axis = { fontSize: 11, fill: wine };
  return (
    <>
      <PageTitle
        title="Class analytics"
        info="Sample cohort data with local assessment and assignment activity."
      />
      <div className="grid sm:grid-cols-3 gap-3 mb-5">
        <label className="field">
          Class
          <select
            value={group}
            onChange={(e) => {
              select(e.target.value);
              set("");
              choose("");
            }}
          >
            {classes.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Topic
          <Filter
            label="topics"
            options={all.map((i) => i.topic)}
            value={topic}
            set={(v) => {
              choose(v);
              set("");
            }}
          />
        </label>
        <label className="field">
          Assessment
          <select value={test?.id || ""} onChange={(e) => set(e.target.value)}>
            {tests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} · {t.graded ? "Graded" : "Practice"}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!test || !rows.length ? (
        <Empty
          title="No assessment data"
          detail="Choose an enrolled class with a published test."
        />
      ) : (
        <div className="stack !gap-5">
          <Metrics
            rows={[
              ["Class average", marks.length ? average(marks) + "%" : "—"],
              ["Highest mark", marks.length ? Math.max(...marks) + "%" : "—"],
              ["Lowest mark", marks.length ? Math.min(...marks) + "%" : "—"],
            ]}
          />
          <div className="grid2">
            <Ring
              title="Test completion"
              done={attempts.length}
              total={rows.length}
            />
            <Ring
              title="Assignment submissions"
              done={submissions.filter((v) => v.file).length}
              total={submissions.length}
            />
          </div>
          {!!marks.length ? (
            <div className="grid2">
              <section className="card stack">
                <h2>Student comparison</h2>
                <p className="muted">
                  Scores in percent · First six graded students
                </p>
                <ResponsiveContainer width="100%" height={244}>
                  <BarChart
                    data={scored
                      .slice(0, 6)
                      .map((r) => ({
                        name: r.user.name.split(" ")[0],
                        Score: r.percent,
                      }))}
                    layout="vertical"
                  >
                    <CartesianGrid horizontal={false} stroke={sand} />
                    <XAxis type="number" domain={[0, 100]} tick={axis} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={axis}
                      width={50}
                    />
                    <Tooltip />
                    <Bar dataKey="Score" radius={[0, 6, 6, 0]} fill={color} />
                  </BarChart>
                </ResponsiveContainer>
              </section>
              <section className="card stack">
                <h2>Improvement over time</h2>
                <p className="muted">Mean score by week · Percent</p>
                <ResponsiveContainer width="100%" height={244}>
                  <LineChart data={trend} margin={{ top: 8, right: 20 }}>
                    <CartesianGrid vertical={false} stroke={sand} />
                    <XAxis dataKey="name" tick={axis} />
                    <YAxis domain={[0, 100]} tick={axis} width={32} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="Average"
                      stroke={wine}
                      strokeWidth={3}
                      dot={{ r: 5, fill: color }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </section>
            </div>
          ) : (
            <Empty title="No marked attempts yet" />
          )}
          <div className="grid2">
            <section className="card stack">
              <h2>Question accuracy</h2>
              {!!attempts.length && questions.length ? (
                <>
                  <p className="tile text-sm">
                    Most difficult ·{" "}
                    {
                      [...questions].sort((a, b) => a.accuracy - b.accuracy)[0]
                        .name
                    }
                  </p>
                  {questions.map((v) => (
                    <div className="stack !gap-2" key={v.number}>
                      <div className="row text-sm">
                        <span className="flex-1">
                          {v.number}. {v.name}
                        </span>
                        <b>{v.accuracy}%</b>
                      </div>
                      <Progress value={v.accuracy} />
                    </div>
                  ))}
                </>
              ) : (
                <p>No attempts yet.</p>
              )}
            </section>
            <section className="card stack">
              <h2>Not attempted · {rows.length - attempts.length}</h2>
              {rows
                .filter((r) => !r.attempted)
                .map((r) => (
                  <div className="row text-sm" key={r.user.id}>
                    {r.user.name}
                    <span className="tag">{r.user.id}</span>
                  </div>
                ))}
              {rows.length === attempts.length && (
                <p>Everyone has attempted the test.</p>
              )}
            </section>
          </div>
          <section className="card stack">
            <h2>Assessment records</h2>
            <div className="overflow-auto max-h-96">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-cream">
                  <tr>
                    <th>Student</th>
                    <th>Status</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.user.id}
                      className="border-t border-sand/70 transition-colors hover:bg-paper/75"
                    >
                      <td className="py-3 pl-2">{r.user.name}</td>
                      <td>
                        <Tag
                          text={r.attempted ? "Submitted" : "Not attempted"}
                        />
                      </td>
                      <td>{r.percent == null ? "—" : r.percent + "%"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
