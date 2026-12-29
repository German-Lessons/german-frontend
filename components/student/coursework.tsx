"use client";
import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays, MapPin, FileUp } from "lucide-react";
import { visible, personal, statusOf, Item } from "@/lib/data";
import { today, dateLabel } from "@/lib/utils";
import { notify, storage } from "@/lib/services";
import { useHub } from "../provider";
import { Button } from "../ui/button";
import { Dropzone } from "../dropzone";
import { Bar } from "../shared";
import { Confirm, Modal } from "../ui/dialog";
import { DeutschHubMascot } from "../deutschhub-mascot";
import { PageTitle, Tag, Empty, Attachment, Filter, Filters } from "../shared";
export function Schedule() {
  const { s } = useHub(),
    [view, set] = useState("Upcoming");
  const list = visible(s, "exams")
    .filter((i) => i.date >= today() === (view === "Upcoming"))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    <>
      <PageTitle
        title="Exam schedule"
        info="All times are local to your classroom."
      >
        <div className="actions">
          {["Upcoming", "Past"].map((v) => (
            <Button
              key={v}
              variant={view === v ? "default" : "outline"}
              onClick={() => set(v)}
            >
              {v}
            </Button>
          ))}
        </div>
      </PageTitle>
      <div className="stack">
        {list.map((i) => (
          <section
            key={i.id}
            className="card card-hover group row border-l-4 border-l-clay/70"
          >
            <div className="flex items-center gap-4">
              <div className="iconbox group-hover:scale-110 group-hover:bg-wine group-hover:text-cream">
                <CalendarDays />
              </div>
              <div>
                <h2>{i.title}</h2>
                <p className="muted">
                  {i.group} · {dateLabel(i.date)} · {i.time}
                </p>
              </div>
            </div>
            <span className="actions text-sm">
              <MapPin size={17} />
              {i.place}
            </span>
            <Tag text={view} />
          </section>
        ))}
        {!list.length && (
          <Empty title={"No " + view.toLowerCase() + " exams"} />
        )}
      </div>
    </>
  );
}
function Submit({ item, close }: { item: Item; close: () => void }) {
  const { s, update } = useHub(),
    [file, select] = useState<File>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [retry, resubmit] = useState(false),
    [ask, confirm] = useState(false),
    [progress, advance] = useState(0),
    sub = personal(s, item.id);
  async function upload() {
    if (!file) return;
    confirm(false);
    wait(true);
    advance(10);
    const timer = setInterval(() => advance((n) => Math.min(n + 15, 95)), 100);
    fail("");
    try {
      const key = await storage.upload(file);
      update((d) => {
        const name = d.profiles.student.name;
        d.submissions = d.submissions.filter((x) => x.id !== "self" + item.id);
        d.submissions.unshift({
          version: (sub?.version ?? (sub ? 1 : 0)) + 1,
          id: "self" + item.id,
          name,
          assignment: item.id,
          file: key,
          status: item.date < today() ? "Late" : "Submitted",
        });
        d.activity.student.unshift("Submitted " + item.title);
        notify(d, {
          role: "teacher",
          text: name + " submitted " + item.title,
          href: "submissions",
        });
      });
      resubmit(false);
      select(undefined);
      toast.success(sub ? "Assignment resubmitted" : "Assignment submitted");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      clearInterval(timer);
      wait(false);
    }
  }
  return (
    <Modal title={item.title} open close={() => !busy && close()}>
      <div className="stack">
        <div className="row">
          <Tag text={statusOf(s, item)} />
          <span className="muted">Due {dateLabel(item.date)}</span>
        </div>
        <span className="muted">
          {item.date < today()
            ? "Deadline passed"
            : item.date === today()
              ? "Due today"
              : Math.round(
                  (Date.parse(item.date) - Date.parse(today())) / 86400000,
                ) + " days left"}
        </span>
        <h3>Instructions</h3>
        <p>{item.description}</p>
        {item.attachments?.map((file) => (
          <Attachment key={file} file={file} />
        ))}
        {item.file && (
          <>
            <h3>Attached files</h3>
            <Attachment
              file={item.file}
              work={
                item.file === "Postcard prompts.txt"
                  ? "Wo bist du? Was hast du gesehen? Was machst du morgen?"
                  : undefined
              }
            />
          </>
        )}
        {sub && !retry ? (
          <>
            <DeutschHubMascot
              mode="compact"
              size="sm"
              variant={sub.marks != null ? "celebrating" : "welcome"}
              context="assignments"
              animation="celebrate"
              confetti={sub.marks == null}
              message={
                sub.marks != null
                  ? "Prima! Feedback ist da."
                  : "Super gemacht! Abgabe erhalten."
              }
              subtext={
                sub.marks != null
                  ? "Schau dir die Hinweise an."
                  : "Warte auf das Feedback."
              }
            />
            <h3>
              Your submission{" "}
              {sub.version && sub.version > 1 ? "· Version " + sub.version : ""}
            </h3>
            <Attachment file={sub.file} work={sub.work} />
            {sub.marks != null ? (
              <div className="tile">
                <h3>Grade · {sub.marks}/100</h3>
                <b>Teacher feedback</b>
                <p className="mt-2">{sub.feedback}</p>
              </div>
            ) : (
              <p className="muted">Submitted · Waiting for teacher feedback</p>
            )}
            {sub.marks == null && item.date >= today() && (
              <Button variant="outline" onClick={() => resubmit(true)}>
                Resubmit assignment
              </Button>
            )}
            <Button onClick={close}>Done</Button>
          </>
        ) : (
          <>
            <DeutschHubMascot
              mode="compact"
              size="sm"
              variant="studying"
              context="assignments"
              message="Schreib einfach los!"
              subtext="Lade deine Arbeit hier hoch."
            />
            {retry && (
              <span className="tag">Replacing previous submission</span>
            )}
            <Dropzone
              disabled={busy}
              label={retry ? "Upload replacement" : "Upload your work"}
              accept=".pdf,.doc,.docx,.txt,.png,.jpeg,.jpg,.webp,.odt"
              pick={(f) => {
                const ok =
                  /\.(pdf|docx?|txt|png|jpe?g|webp|odt)$/i.test(f.name) &&
                  f.size > 0 &&
                  f.size <= 25 * 1024 * 1024;
                select(ok ? f : undefined);
                fail(
                  ok
                    ? ""
                    : "Choose a non-empty PDF, document or image up to 25 MB.",
                );
              }}
            />
            {busy && (
              <div role="status">
                <p className="muted">Uploading · {progress}%</p>
                <Bar value={progress} />
              </div>
            )}
            <p className="muted">
              Demo files stay in this tab until reload. Use a sample file under
              25 MB.
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <Button disabled={!file || busy} onClick={() => confirm(true)}>
              <FileUp />
              {busy ? "Uploading…" : "Submit assignment"}
            </Button>
          </>
        )}
        {ask && (
          <Confirm
            close={() => confirm(false)}
            title={retry ? "Replace your work?" : "Submit your work?"}
            detail={(file?.name || "") + " · " + item.title}
            label="Confirm submission"
            onConfirm={upload}
          />
        )}
      </div>
    </Modal>
  );
}
export function Assignments() {
  const { s } = useHub(),
    [item, set] = useState<Item>(),
    [q, search] = useState(""),
    [status, filter] = useState("");
  const items = visible(s, "assignments").filter(
    (i) =>
      (!status || statusOf(s, i) === status) &&
      i.title.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        title="Assignments"
        info="Submit your work and review feedback."
      />
      <Filters search={q} set={search}>
        <Filter
          label="statuses"
          options={["Pending", "Submitted", "Late", "Graded"]}
          value={status}
          set={filter}
        />
      </Filters>
      <div className="stack">
        {items.map((i) => (
          <section key={i.id} className="card card-hover row">
            <div>
              <h2>{i.title}</h2>
              <p className="muted mt-1">
                {i.topic} · Due {dateLabel(i.date)}
              </p>
            </div>
            <div className="actions gap-4">
              <Tag text={statusOf(s, i)} />
              <Button variant="outline" onClick={() => set(i)}>
                {personal(s, i.id)?.marks != null
                  ? "View feedback"
                  : "View details"}
              </Button>
            </div>
          </section>
        ))}
        {!items.length && <Empty title="No matching assignments" />}
      </div>
      {item && <Submit item={item} close={() => set(undefined)} />}
    </>
  );
}
