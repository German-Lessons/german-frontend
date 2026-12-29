"use client";
import { useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, Clock } from "lucide-react";
import { ExamRun, when } from "@/lib/academy";
import { objectiveScore, points, publish } from "@/lib/assessment";
import { useHub } from "../provider";
import { Button } from "../ui/button";
import { Modal, Confirm } from "../ui/dialog";
import { PageTitle, Empty, Tag, Filters, Filter } from "../shared";
import { Evaluation } from "./evaluation";
function Review({ run, close }: { run: ExamRun; close: () => void }) {
  const { update } = useHub(),
    [confirm, ask] = useState(false),
    id = run.test.id;
  return (
    <Modal open wide title={run.name + " · " + run.test.title} close={close}>
      <div className="stack">
        <h3>Recorded activity · {run.events.length}</h3>
        <p className="muted">
          Started {when(run.started)} · {run.reason || "In progress"}
        </p>
        {run.events.map((e, i) => (
          <div className="tile row text-sm" key={i}>
            <b>
              {i + 1}. {e.type}
            </b>
            {when(e.time)}
          </div>
        ))}
        {!run.events.length && <p>No events recorded.</p>}
        {run.submitted && (
          <>
            <p>Submitted {when(run.submitted)}</p>
            <h3>
              Answers · {objectiveScore(run)} of {points(run)} exact-match
              points
            </h3>
            {run.test.questions.map((q, i) => (
              <section key={i} className="tile stack">
                <b>
                  {i + 1}. {q.text} · {q.marks} marks
                </b>
                <p>{run.answers[i] || "Skipped"}</p>
                <span className="muted">Model answer · {q.answer}</span>
              </section>
            ))}
            {run.released ? (
              <section className="tile">
                <h3>
                  Published · {run.marks}/{points(run)}
                </h3>
                <p>{run.feedback}</p>
              </section>
            ) : (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget),
                    marks = Number(form.get("marks")),
                    feedback = String(form.get("feedback")).trim();
                  if (!feedback)
                    return toast.error("Add feedback before saving.");
                  update((d) =>
                    Object.assign(d.school.runs[id], {
                      marks,
                      feedback,
                      review: "Evaluated",
                    }),
                  );
                  toast.success("Final evaluation saved");
                }}
              >
                <Evaluation
                  max={points(run)}
                  initial={run.marks}
                  comment={run.feedback}
                  request={() =>
                    update(
                      (d) => (d.school.runs[id].review = "Needs manual review"),
                    )
                  }
                />
                <Button>Save final evaluation</Button>
                {run.marks != null && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => ask(true)}
                  >
                    Publish result
                  </Button>
                )}
              </form>
            )}
          </>
        )}
        {confirm && (
          <Confirm
            title="Publish result?"
            detail={
              "Release the saved mark of " +
              run.marks +
              "/" +
              points(run) +
              " and saved feedback to " +
              run.name +
              "?"
            }
            label="Publish now"
            close={() => ask(false)}
            onConfirm={() => {
              update((d) => publish(d, id, run.marks!, run.feedback!));
              toast.success("Result published");
              close();
            }}
          />
        )}
      </div>
    </Modal>
  );
}
export function Monitoring() {
  const { s } = useHub(),
    [id, select] = useState(""),
    [q, search] = useState(""),
    [filter, set] = useState("");
  const runs = Object.values(s.school.runs).sort(
    (a, b) => b.started - a.started,
  );
  const state = (r: ExamRun) =>
    r.released
      ? "Published"
      : r.review ||
        (!r.submitted
          ? "In progress"
          : r.events.length >= 3
            ? "Auto-submitted"
            : "Result pending");
  const list = runs.filter(
    (r) =>
      (!filter || state(r) === filter) &&
      (r.test.title + r.name).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        title="Monitoring & results"
        info="Review graded attempts and release results."
      />
      <div className="card flex gap-4 mb-5 border-l-4 border-l-clay/70">
        <ShieldCheck className="shrink-0 text-clay" />
        <p className="text-sm">
          Recorded activity can have innocent explanations. Review the timeline
          and student work before making a decision.
        </p>
      </div>
      <Filters search={q} set={search}>
        <Filter
          label="statuses"
          options={runs.map(state)}
          value={filter}
          set={set}
        />
      </Filters>
      <div className="stack">
        {list.map((r) => (
          <article className="card card-hover row" key={r.test.id}>
            <div className="stack !gap-2">
              <div className="actions">
                <h2>{r.name}</h2>
                <Tag text={state(r)} />
              </div>
              <b>
                {r.test.title}
                {r.sample ? " · Sample" : ""}
              </b>
              <p className="actions muted">
                <Clock size={15} />
                {when(r.started)} · {r.events.length} violations ·{" "}
                {r.events.at(-1)?.type || "No events"}
              </p>
            </div>
            <Button onClick={() => select(r.test.id)}>Review attempt</Button>
          </article>
        ))}
        {!list.length && (
          <Empty
            title="No matching attempts"
            detail="Graded attempts and recorded activity will appear here."
          />
        )}
      </div>
      {id && s.school.runs[id] && (
        <Review run={s.school.runs[id]} close={() => select("")} />
      )}
    </>
  );
}
