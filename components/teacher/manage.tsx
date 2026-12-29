"use client";
import { useState } from "react";
import {
  Pencil,
  Trash2,
  Plus,
  Eye,
  Upload,
  FileText,
  CalendarDays,
} from "lucide-react";
import { toast } from "sonner";
import { Item, Kind, classes, labels, newItem } from "@/lib/data";
import { filename, notify } from "@/lib/services";
import { dateLabel } from "@/lib/utils";
import { useHub } from "../provider";
import {
  Filters,
  Filter,
  Empty,
  PageTitle,
  Tag,
  Pager,
  Attachment,
} from "../shared";
import { Button } from "../ui/button";
import { Confirm, Modal } from "../ui/dialog";
import Link from "next/link";
import { audit } from "@/lib/academy";
import { Editor } from "./editor";
import { Preview } from "./questions";
type Action = {
  mode: "preview" | "edit" | "delete" | "publish" | "unpublish";
  item: Item;
};
export function Manage({
  kind,
  graded = false,
}: {
  kind: Kind;
  graded?: boolean;
}) {
  const { s, update } = useHub(),
    [q, search] = useState(""),
    [group, choose] = useState(""),
    [topic, filter] = useState(""),
    [page, move] = useState(0),
    [action, act] = useState<Action>();
  const exam = kind === "exams",
    lecture = kind === "lectures",
    quiz = kind === "tests" || kind === "exercises",
    label = labels[kind].toLowerCase(),
    all = s.items.filter((i) => i.kind === kind && !!i.graded === graded);
  const list = all.filter(
    (i) =>
      (!group || i.group === group) &&
      (!topic || i.topic === topic) &&
      (i.title + " " + i.topic).toLowerCase().includes(q.toLowerCase()),
  );
  const start = Math.min(page, Math.max(0, Math.ceil(list.length / 6) - 1));
  function save(item: Item, remove = false) {
    const old = all.find((i) => item.id === i.id),
      publish = !remove && item.published && !old?.published;
    const verb = remove
      ? "Deleted"
      : publish
        ? "Published"
        : !item.published && old?.published
          ? "Unpublished"
          : old
            ? "Updated"
            : "Saved draft";
    update((d) => {
      const index = d.items.findIndex(
        (i) => i.kind === kind && i.id === item.id,
      );
      if (remove) {
        d.items.splice(index, 1);
        if (kind === "assignments")
          d.submissions = d.submissions.filter((v) => v.assignment !== item.id);
      } else if (index === -1) d.items.unshift(item);
      else d.items[index] = item;
      d.activity.teacher.unshift(verb + " · " + item.title);
      audit(d, d.profiles.teacher.name, verb + " · " + item.title);
      if (
        (publish || (exam && old?.published && item.published && !remove)) &&
        item.group === d.profiles.student.detail
      )
        notify(d, {
          role: "student",
          text:
            (publish ? labels[kind] + " published" : "Exam schedule changed") +
            " · " +
            item.title,
          category: graded
            ? "Graded tests"
            : exam
              ? publish
                ? "Exams"
                : "Schedule changes"
              : labels[kind] + "s",
          href: graded ? "graded-tests" : lecture ? "lessons" : kind,
        });
    });
    toast.success(
      verb +
        " · " +
        item.title +
        (publish && exam ? " · Mock notification sent to " + item.group : "") +
        (publish ? " · Prima!" : ""),
    );
    act(undefined);
    if (!old) {
      move(0);
      choose("");
      filter("");
      search("");
    }
  }
  const close = () => act(undefined);
  return (
    <>
      <PageTitle
        title={
          kind === "tests"
            ? graded
              ? "Graded tests"
              : "Practice tests"
            : exam
              ? "Exam schedule"
              : labels[kind] + "s"
        }
        info={all.length + " " + kind + " across your classes"}
      >
        <Button
          onClick={() =>
            act({ mode: "edit", item: { ...newItem(kind), graded } })
          }
        >
          {lecture ? <Upload /> : <Plus />}
          {lecture ? "Upload lecture" : exam ? "Add exam" : "Create " + label}
        </Button>
      </PageTitle>
      {kind === "tests" && (
        <div className="actions mb-4">
          <Link
            className="link"
            href={graded ? "/teacher/tests" : "/teacher/graded-tests"}
          >
            {graded ? "Practice tests" : "Graded tests"}
          </Link>
          {graded && (
            <Link className="link ml-4" href="/teacher/monitoring">
              Review and publish results
            </Link>
          )}
        </div>
      )}
      <Filters
        search={q}
        set={(v) => {
          search(v);
          move(0);
        }}
      >
        <Filter
          label="classes"
          options={classes}
          value={group}
          set={(v) => {
            choose(v);
            move(0);
          }}
        />
        {!exam && (
          <Filter
            label="topics"
            options={all.map((i) => i.topic)}
            value={topic}
            set={(v) => {
              filter(v);
              move(0);
            }}
          />
        )}
      </Filters>
      <div className="stack">
        {list.slice(start * 6, start * 6 + 6).map((i) => (
          <article className="card card-hover group row" key={i.id}>
            <div className="flex gap-4 items-center">
              <div className="iconbox hidden sm:flex group-hover:scale-105 group-hover:bg-wine group-hover:text-cream">
                {exam ? <CalendarDays /> : <FileText />}
              </div>
              <div>
                <div className="actions">
                  <h2 className="text-lg">{i.title}</h2>
                  <Tag text={i.published ? "Published" : "Draft"} />
                </div>
                <p className="muted mt-1">
                  {i.group} ·{" "}
                  {exam
                    ? dateLabel(i.date) + " · " + i.time + " · " + i.place
                    : i.topic}
                  {quiz
                    ? " · " + i.questions.length + " questions"
                    : kind === "assignments"
                      ? " · Due " + dateLabel(i.date)
                      : i.file
                        ? " · " + filename(i.file)
                        : ""}
                </p>
              </div>
            </div>
            <div className="actions">
              {kind === "assignments" && (
                <Link
                  className="link text-sm"
                  href={"/teacher/submissions?assignment=" + i.id}
                >
                  View submissions
                </Link>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  act({ mode: i.published ? "unpublish" : "publish", item: i })
                }
              >
                {i.published ? "Unpublish" : "Publish"}
              </Button>
              {!exam && (
                <Button
                  variant="ghost"
                  size="icon"
                  title="Preview"
                  aria-label={"Preview " + i.title}
                  onClick={() => act({ mode: "preview", item: i })}
                >
                  <Eye />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                title="Edit"
                aria-label={"Edit " + i.title}
                onClick={() => act({ mode: "edit", item: i })}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Delete"
                aria-label={"Delete " + i.title}
                onClick={() => act({ mode: "delete", item: i })}
              >
                <Trash2 />
              </Button>
            </div>
          </article>
        ))}
        {!list.length && (
          <Empty
            title={"No matching " + kind}
            detail="Try different filters or create a new item."
          />
        )}
      </div>
      <Pager count={list.length} page={start} set={move} />
      {action &&
        (action.mode === "edit" ? (
          <Editor initial={action.item} save={save} close={close} />
        ) : action.mode === "preview" ? (
          quiz ? (
            <Preview item={action.item} close={close} />
          ) : (
            <Modal open title={action.item.title} close={close}>
              <div className="stack">
                <p className="whitespace-pre-line">{action.item.description}</p>
                {action.item.attachments?.map((file) => (
                  <Attachment key={file} file={file} />
                ))}
                {action.item.file && (
                  <Attachment
                    file={action.item.file}
                    work={
                      action.item.file === "Postcard prompts.txt"
                        ? "Wo bist du? Was hast du gesehen? Was machst du morgen?"
                        : undefined
                    }
                  />
                )}
              </div>
            </Modal>
          )
        ) : (
          <Confirm
            title={
              { delete: "Delete", publish: "Publish", unpublish: "Unpublish" }[
                action.mode
              ] +
              " " +
              label +
              "?"
            }
            detail={
              action.item.title +
              " · " +
              (action.mode === "delete"
                ? "This removes the item" +
                  (kind === "assignments" ? " and its submissions" : "") +
                  " from the demo."
                : action.mode === "publish"
                  ? "Share with " + action.item.group + "?"
                  : "Hide this from students?")
            }
            close={close}
            onConfirm={() =>
              save(
                { ...action.item, published: action.mode === "publish" },
                action.mode === "delete",
              )
            }
          />
        ))}
    </>
  );
}
