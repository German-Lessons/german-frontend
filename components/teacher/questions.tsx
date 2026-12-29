"use client";
import { useState } from "react";
import { Question, types, Item, total } from "@/lib/data";
import { Button } from "../ui/button";
import { Modal } from "../ui/dialog";
import { Answer } from "../student/quiz";
import { blank } from "@/lib/questions";
export { blank };
import { Importer } from "./importer";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
export function QuestionFields({
  q,
  change,
}: {
  q: Question;
  change: (v: Partial<Question>) => void;
}) {
  const choice = q.type === "Multiple choice",
    bool = q.type === "True or false",
    match = q.type === "Matching";
  return (
    <>
      <div className="grid grid-cols-[1fr_78px] gap-3">
        <label className="field">
          Type
          <select
            aria-label="Type of question"
            value={q.type}
            onChange={(e) =>
              change({
                type: e.target.value as Question["type"],
                options:
                  e.target.value === "True or false"
                    ? ["True", "False"]
                    : blank().options,
                answer: "",
              })
            }
          >
            {!types.includes(q.type) && <option>{q.type}</option>}
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Marks
          <input
            type="number"
            required
            min={1}
            max={100}
            value={q.marks || ""}
            onChange={(e) => change({ marks: +e.target.value })}
          />
        </label>
      </div>
      <label className="field">
        Question text
        <input
          required
          value={q.text}
          onChange={(e) => change({ text: e.target.value })}
        />
      </label>
      {(choice || match) && (
        <>
          {q.options.map((o, k) => (
            <div key={k} className="flex gap-2 items-end">
              <label className="field flex-1">
                {match ? "Prompt" : "Option"} {k + 1}
                <input
                  required
                  value={o}
                  onChange={(e) =>
                    change({
                      options: q.options.map((v, j) =>
                        j === k ? e.target.value : v,
                      ),
                      answer: choice && q.answer === o ? "" : q.answer,
                    })
                  }
                />
              </label>
              {match && (
                <label className="field flex-1">
                  Match {k + 1}
                  <input
                    required
                    value={q.answer.split("|")[k] || ""}
                    onChange={(e) =>
                      change({
                        answer: q.options
                          .map((_, j) =>
                            k === j
                              ? e.target.value.replaceAll("|", "")
                              : q.answer.split("|")[j] || "",
                          )
                          .join("|"),
                      })
                    }
                  />
                </label>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={"Remove option " + (k + 1)}
                disabled={q.options.length <= 2}
                onClick={() =>
                  change({
                    options: q.options.filter((_, j) => k !== j),
                    answer: match
                      ? q.answer
                          .split("|")
                          .filter((_, j) => j !== k)
                          .join("|")
                      : q.answer === o
                        ? ""
                        : q.answer,
                  })
                }
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => change({ options: [...q.options, ""] })}
          >
            {match ? "Add pair" : "Add option"}
          </Button>
        </>
      )}
      {choice || bool ? (
        <label className="field">
          Correct answer
          <select
            required
            value={q.answer}
            onChange={(e) => change({ answer: e.target.value })}
          >
            <option value="">Choose an answer</option>
            {q.options.map((o, i) => o && <option key={i}>{o}</option>)}
          </select>
        </label>
      ) : (
        !match && (
          <label className="field">
            {q.type === "Essay"
              ? "Sample answer"
              : q.type === "Sentence rearrangement"
                ? "Correct sentence in word order"
                : "Correct answer"}
            <textarea
              required
              value={q.answer}
              onChange={(e) => change({ answer: e.target.value })}
            />
          </label>
        )
      )}
      <label className="field">
        Difficulty
        <select
          value={q.difficulty || "Easy"}
          onChange={(e) => change({ difficulty: e.target.value })}
        >
          {["Easy", "Medium", "Challenging"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="field">
        Explanation
        <textarea
          value={q.explanation || ""}
          onChange={(e) => change({ explanation: e.target.value })}
        />
      </label>
    </>
  );
}
export function Questions({
  questions,
  set,
}: {
  questions: Question[];
  set: (q: Question[]) => void;
}) {
  const [importing, show] = useState(false);
  function move(i: number, j: number) {
    const next = [...questions];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  }
  function edit(i: number, v: Partial<Question>) {
    set(questions.map((x, j) => (i === j ? { ...x, ...v } : x)));
  }
  return (
    <div className="stack">
      <div className="row">
        <h3>Questions</h3>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => show(true)}
        >
          Import questions
        </Button>
        {importing && (
          <Importer
            close={() => show(false)}
            add={(rows) =>
              set(
                questions.length === 1 &&
                  !questions[0].text &&
                  !questions[0].answer
                  ? rows
                  : [...questions, ...rows],
              )
            }
          />
        )}
        <span className="tag">{total(questions)} marks</span>
      </div>
      {questions.map((q, i) => (
        <div className="tile stack" key={i}>
          <div className="row">
            <b>Question {i + 1}</b>
            <div className="actions ml-auto">
              <Button
                aria-label="Move question up"
                type="button"
                variant="ghost"
                size="icon"
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp />
              </Button>
              <Button
                aria-label="Move question down"
                type="button"
                variant="ghost"
                size="icon"
                disabled={i === questions.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown />
              </Button>
            </div>
            <Button
              type="button"
              aria-label={"Delete question " + (i + 1)}
              disabled={questions.length === 1}
              variant="ghost"
              size="icon"
              onClick={() => set(questions.filter((_, j) => i !== j))}
            >
              <Trash2 />
            </Button>
          </div>
          <QuestionFields q={q} change={(v) => edit(i, v)} />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={() => set([...questions, blank()])}
      >
        <Plus /> Add question
      </Button>
    </div>
  );
}
export function Preview({ item, close }: { item: Item; close: () => void }) {
  const [answers, set] = useState<Record<number, string>>({});
  return (
    <Modal title={"Preview · " + item.title} close={close} open wide>
      <div className="stack">
        <p>{item.description}</p>
        <p>
          {item.questions.length} questions · {total(item.questions)} marks ·{" "}
          {item.minutes} min
        </p>
        {item.questions.map((q, i) => (
          <div className="tile" key={i}>
            <div className="muted mb-2">
              {i + 1} · {q.type} · {q.marks} marks
            </div>
            <Answer
              question={q}
              answer={answers[i] || ""}
              set={(v) => set({ ...answers, [i]: v })}
            />
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer">Show answer</summary>
              {q.answer}
            </details>
          </div>
        ))}
        <Button onClick={close}>Close preview</Button>
      </div>
    </Modal>
  );
}
