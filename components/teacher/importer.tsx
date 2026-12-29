"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Question } from "@/lib/data";
import { template, previewRows, questionError } from "@/lib/questions";
import { Button } from "../ui/button";
import { Modal } from "../ui/dialog";
import { Dropzone } from "../dropzone";
import { QuestionFields } from "./questions";
export function Importer({
  close,
  add,
}: {
  close: () => void;
  add: (rows: Question[]) => void;
}) {
  const [rows, set] = useState<Question[]>([]),
    [mock, simulate] = useState(false),
    [error, fail] = useState(""),
    [editing, edit] = useState(-1),
    [busy, wait] = useState(false);
  const errors = rows.map(questionError);
  async function pick(file: File) {
    wait(true);
    set([]);
    edit(-1);
    fail("");
    try {
      const result = await previewRows(file);
      set(result.rows);
      simulate(result.simulated);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <Modal title="Import questions" wide open close={close}>
      <div className="stack">
        <p className="muted">
          Use | between options. For matching, list prompts and answers in the
          same order. Excel files use sample rows in this preview.
        </p>
        <a
          className="link"
          download="DeutschHub-questions.csv"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(template)}
        >
          Download CSV template
        </a>
        <Dropzone
          label="Upload CSV or Excel"
          pick={pick}
          accept=".csv,.xlsx,.xls"
        />
        {busy && <p role="status">Checking rows…</p>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!!rows.length && (
          <>
            <h3>
              {mock ? "Excel demo · sample rows" : "Import preview"} ·{" "}
              {rows.length} rows
            </h3>
            <div className="overflow-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    {["Row", "Question", "Validation", "Edit"].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((q, i) => (
                    <tr key={i} className="border-t border-sand">
                      <td>{i + 1}</td>
                      <td className="py-3 pr-2">
                        {q.text || "Untitled"}
                        <p className="text-xs">
                          {q.type} · {q.marks || 0} marks
                        </p>
                      </td>
                      <td className="pr-2">{errors[i] || "Ready"}</td>
                      <td>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => edit(i)}
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {editing >= 0 && (
              <div className="tile stack">
                <b>Row {editing + 1}</b>
                <QuestionFields
                  q={rows[editing]}
                  change={(v) =>
                    set(
                      rows.map((r, i) => (i === editing ? { ...r, ...v } : r)),
                    )
                  }
                />
                <Button
                  type="button"
                  disabled={!!errors[editing]}
                  onClick={() => edit(-1)}
                >
                  Done editing
                </Button>
              </div>
            )}
          </>
        )}
        <div className="actions justify-end">
          <Button type="button" variant="ghost" onClick={close}>
            Cancel import
          </Button>
          <Button
            type="button"
            disabled={!rows.length || errors.some(Boolean) || busy}
            onClick={() => {
              add(rows);
              toast.success(rows.length + " questions imported · 0 errors");
              close();
            }}
          >
            Confirm import
          </Button>
        </div>
      </div>
    </Modal>
  );
}
