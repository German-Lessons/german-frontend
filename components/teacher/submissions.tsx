"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Evaluation } from "./evaluation";
import { Submission } from "@/lib/data";
import { notify } from "@/lib/services";
import { delay } from "@/lib/utils";
import { useHub } from "../provider";
import {
  PageTitle,
  Filters,
  Filter,
  Attachment,
  Empty,
  Tag,
  Pager,
} from "../shared";
import { Button } from "../ui/button";
import { Modal } from "../ui/dialog";
function Grade({
  sub,
  title,
  close,
}: {
  sub: Submission;
  title: string;
  close: () => void;
}) {
  const { update } = useHub(),
    [busy, wait] = useState(false);
  return (
    <Modal title={sub.name} open close={() => !busy && close()}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget),
            marks = Number(form.get("marks")),
            feedback = String(form.get("feedback")).trim();
          if (!feedback) {
            toast.error("Add feedback before saving.");
            return;
          }
          wait(true);
          await delay(300);
          update((d) => {
            const entry = d.submissions.find((x) => x.id === sub.id)!;
            Object.assign(entry, {
              status: "Graded",
              marks,
              feedback,
              manualReview: false,
            });
            d.activity.teacher.unshift("Graded " + title + " for " + sub.name);
            if (sub.id.startsWith("self"))
              notify(d, {
                role: "student",
                category: "Teacher feedback",
                text: title + " graded · " + marks + "/100",
                href: "assignments",
              });
          });
          toast.success("Grade saved · Sehr gut!");
          close();
        }}
      >
        <h3>{title}</h3>
        {sub.work && <p>{sub.work}</p>}
        {sub.manualReview && (
          <span className="tag">Manual review requested</span>
        )}
        <Attachment file={sub.file} work={sub.work} />
        <Evaluation
          initial={sub.marks}
          comment={sub.feedback}
          handwritten={/\.(pdf|jpg|png|jpeg|webp)$/i.test(sub.file)}
          request={() =>
            update((d) => {
              d.submissions.find((x) => x.id === sub.id)!.manualReview = true;
            })
          }
        />
        <Button disabled={busy}>{busy ? "Saving…" : "Save grade"}</Button>
      </form>
    </Modal>
  );
}
export function Submissions() {
  const { s } = useHub(),
    [q, search] = useState(""),
    [assignment, choose] = useState(() =>
      typeof window === "undefined"
        ? ""
        : new URLSearchParams(window.location.search).get("assignment") || "",
    ),
    [status, filter] = useState(""),
    [sub, set] = useState<Submission>(),
    [page, move] = useState(0);
  const title = (v: Submission) =>
    s.items.find((i) => i.kind === "assignments" && v.assignment === i.id)
      ?.title || "Assignment";
  const rows = s.submissions.filter(
    (v) =>
      (!assignment || v.assignment === assignment) &&
      (!status || v.status === status) &&
      (v.name + " " + title(v)).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        title="Submissions"
        info="Review student work and share feedback."
      />
      <Filters
        search={q}
        set={(v) => {
          search(v);
          move(0);
        }}
      >
        <select
          aria-label="Assignment"
          value={assignment}
          onChange={(e) => {
            choose(e.target.value);
            move(0);
          }}
        >
          <option value="">All assignments</option>
          {s.items
            .filter((i) => i.kind === "assignments")
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
        </select>
        <Filter
          label="statuses"
          options={["Pending", "Submitted", "Late", "Graded"]}
          value={status}
          set={(v) => {
            filter(v);
            move(0);
          }}
        />
      </Filters>
      {rows.length ? (
        <div className="card">
          <table className="w-full text-sm text-left block lg:table">
            <thead className="text-clay hidden lg:table-header-group">
              <tr>
                {["Student", "Assignment", "Status", "Marks", "Action"].map(
                  (h) => (
                    <th key={h} className="pb-4">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="block lg:table-row-group">
              {rows.slice(page * 6, page * 6 + 6).map((v) => (
                <tr
                  key={v.id}
                  className="flex flex-wrap items-center gap-3 py-4 lg:table-row border-t border-sand/75 first:border-none lg:first:border-solid transition-colors hover:bg-paper/75 [&_td]:pr-2 lg:[&_td]:py-4 lg:[&_td:first-child]:pl-2 lg:[&_td:last-child]:pr-2"
                >
                  <td className="font-semibold w-full lg:w-auto">{v.name}</td>
                  <td className="w-full lg:w-auto">{title(v)}</td>
                  <td>
                    <Tag text={v.status} />
                    {v.manualReview && (
                      <span className="tag">Needs manual review</span>
                    )}
                  </td>
                  <td>{v.marks != null ? v.marks + "/100" : "—"}</td>
                  <td>
                    <Button
                      disabled={!v.file}
                      variant="outline"
                      size="sm"
                      onClick={() => set(v)}
                    >
                      {v.file
                        ? v.status === "Graded"
                          ? "Review"
                          : "View work"
                        : "Awaiting work"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No matching submissions" />
      )}
      <Pager page={page} set={move} count={rows.length} />
      {sub && (
        <Grade sub={sub} title={title(sub)} close={() => set(undefined)} />
      )}
    </>
  );
}
