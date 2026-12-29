"use client";
import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { questionError } from "@/lib/questions";
import { classes, Item, labels } from "@/lib/data";
import { filename, storage } from "@/lib/services";
import { uid } from "@/lib/utils";
import { Modal } from "../ui/dialog";
import { Button } from "../ui/button";
import { Preview, Questions, blank } from "./questions";
const formats =
  ".png,.jpg,.jpeg,.webp,.pdf,.txt,.mp3,.wav,.m4a,.ogg,.mp4,.webm,.mov";
export function Editor({
  initial,
  save,
  close,
}: {
  initial: Item;
  save: (item: Item) => void;
  close: () => void;
}) {
  const kind = initial.kind,
    exam = kind === "exams",
    lecture = kind === "lectures",
    quiz = kind === "tests" || kind === "exercises";
  const [item, set] = useState<Item>(() =>
    quiz && !initial.questions.length
      ? { ...initial, questions: [blank()] }
      : initial,
  );
  const [file, select] = useState<File>(),
    [extra, more] = useState<File[]>([]),
    [busy, wait] = useState(false),
    [preview, show] = useState(false),
    [error, fail] = useState("");
  function patch(fields: Partial<Item>) {
    set({ ...item, ...fields });
    fail("");
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const intent =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") || "save";
    if (busy) return;
    if (
      !item.title.trim() ||
      (!exam && !item.topic.trim()) ||
      (exam && !item.place.trim()) ||
      (kind === "assignments" && !item.description.trim())
    )
      return fail("Fill in all required fields.");
    if (
      lecture &&
      !item.description.trim() &&
      !item.file &&
      !file &&
      !item.attachments?.length
    )
      return fail("Attach a lecture file or add lesson notes.");
    if (
      lecture &&
      file &&
      !formats.split(",").some((ext) => file.name.toLowerCase().endsWith(ext))
    )
      return fail("Choose an image, PDF, plain text, audio or video file.");
    const invalid = item.questions.map(questionError).findIndex(Boolean);
    if (invalid >= 0) {
      const message =
        "Question " +
        (invalid + 1) +
        " · " +
        questionError(item.questions[invalid]);
      fail(message);
      toast.error(message);
      return;
    }
    if (intent === "preview") {
      show(true);
      return;
    }
    wait(true);
    try {
      const attachment = file ? await storage.upload(file) : item.file;
      const attachments = [
        ...(item.attachments || []),
        ...(await Promise.all(extra.map((f) => storage.upload(f)))),
      ];
      save({
        ...item,
        attachments,
        title: item.title.trim(),
        topic: exam ? item.title : item.topic.trim(),
        file: attachment,
        published:
          intent === "publish" || (intent === "save" && item.published),
        id: item.id || uid(),
      });
    } catch (e) {
      fail((e as Error).message);
      toast.error("Couldn’t save changes.");
    } finally {
      wait(false);
    }
  }
  return (
    <Modal
      wide
      title={
        (item.id ? "Edit " : lecture ? "Upload " : "Create ") +
        labels[kind].toLowerCase()
      }
      open
      close={() => !busy && close()}
    >
      <form onSubmit={submit} className="stack">
        <label className="field">
          {exam ? "Subject" : "Title"}
          <input
            required
            maxLength={100}
            value={item.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <div className="grid2">
          <label className="field">
            Class
            <select
              value={item.group}
              onChange={(e) => patch({ group: e.target.value })}
            >
              {classes.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {!exam ? (
            <>
              <label className="field">
                Topic
                <input
                  required
                  list="topics"
                  value={item.topic}
                  onChange={(e) => patch({ topic: e.target.value })}
                />
              </label>
              <datalist id="topics">
                {[
                  "Introductions",
                  "Travel",
                  "Food & drink",
                  "Daily routines",
                  "Grammar",
                  "Writing",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </datalist>
            </>
          ) : (
            <label className="field">
              Location or mode
              <input
                required
                placeholder="Room 101 or online"
                value={item.place}
                onChange={(e) => patch({ place: e.target.value })}
              />
            </label>
          )}
        </div>
        {(exam || kind === "assignments") && (
          <div className="grid2">
            <label className="field">
              {exam ? "Date" : "Deadline"}
              <input
                type="date"
                required
                value={item.date}
                onChange={(e) => patch({ date: e.target.value })}
              />
            </label>
            {exam && (
              <label className="field">
                Time
                <input
                  type="time"
                  required
                  value={item.time}
                  onChange={(e) => patch({ time: e.target.value })}
                />
              </label>
            )}
          </div>
        )}
        {(lecture || kind === "assignments") && (
          <>
            <label className="field">
              {lecture ? "Lesson notes" : "Description"}
              <textarea
                rows={4}
                required={!lecture}
                value={item.description}
                onChange={(e) => patch({ description: e.target.value })}
              />
            </label>
            {item.file && (
              <div className="row text-sm">
                {filename(item.file)}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => patch({ file: "" })}
                >
                  Remove
                </Button>
              </div>
            )}
            <label className="field">
              File attachment
              <input
                type="file"
                multiple
                accept={lecture ? formats : undefined}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (
                    lecture &&
                    files.some(
                      (f) =>
                        !formats
                          .split(",")
                          .some((ext) => f.name.toLowerCase().endsWith(ext)),
                    )
                  ) {
                    toast.error("Unsupported file type");
                    e.target.value = "";
                    select(undefined);
                    more([]);
                    return;
                  }
                  select(files[0]);
                  more(files.slice(1));
                }}
              />
            </label>
            {item.attachments?.map((key) => (
              <div key={key} className="row text-sm">
                {filename(key)}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    patch({
                      attachments: item.attachments?.filter((x) => x !== key),
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
            <span className="muted">
              {lecture
                ? "Images, PDF, video, audio or text. Select multiple files. "
                : ""}
              Local demo only · Up to 25 MB
            </span>
          </>
        )}
        {(lecture || quiz) && (
          <label className="field">
            {lecture ? "Duration" : "Time limit"} (minutes)
            <input
              required
              type="number"
              min="1"
              max="300"
              value={item.minutes || ""}
              onChange={(e) => patch({ minutes: +e.target.value })}
            />
          </label>
        )}
        {kind === "exercises" && (
          <label className="field">
            Difficulty
            <select
              value={item.difficulty}
              onChange={(e) => patch({ difficulty: e.target.value })}
            >
              {["Easy", "Medium", "Challenging"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
        {quiz && (
          <label className="field">
            Instructions
            <textarea
              value={item.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </label>
        )}
        {quiz && (
          <Questions
            questions={item.questions}
            set={(questions) => patch({ questions })}
          />
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions justify-end pt-3">
          {quiz && (
            <Button variant="ghost" value="preview">
              Preview
            </Button>
          )}
          <Button disabled={busy} variant="outline" value="draft">
            Save draft
          </Button>
          <Button value="publish" disabled={busy}>
            {busy
              ? file
                ? "Uploading…"
                : "Saving…"
              : item.published
                ? "Save changes"
                : "Publish"}
          </Button>
        </div>
      </form>
      {preview && <Preview item={item} close={() => show(false)} />}
    </Modal>
  );
}
