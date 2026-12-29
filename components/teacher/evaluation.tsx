"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Sparkles, AlertTriangle } from "lucide-react";
import { mockEvaluation } from "@/lib/assessment";
import { Button } from "../ui/button";
export function Evaluation({
  max = 100,
  initial,
  comment,
  handwritten = false,
  request,
}: {
  max?: number;
  initial?: number;
  comment?: string;
  handwritten?: boolean;
  request: () => void;
}) {
  const [marks, set] = useState(initial?.toString() || ""),
    [feedback, write] = useState(comment || ""),
    [status, change] = useState("Needs manual review");
  const tip = mockEvaluation(max);
  return (
    <>
      <div className="tile stack">
        <h3 className="actions">
          <Sparkles size={18} />
          AI evaluation · Mock
        </h3>
        <div className="row">
          <span className="tag">{status}</span>
          <span className="muted">Confidence {tip.confidence}%</span>
        </div>
        {handwritten && (
          <p className="actions text-sm font-semibold">
            <AlertTriangle size={18} />
            OCR preview · Some handwriting may be unreadable. Check the
            original.
          </p>
        )}
        <p className="text-sm">Evaluation criteria · {tip.criteria}</p>
        <b>
          Suggested marks · {tip.marks}/{max}
        </b>
        <p className="text-sm">{tip.feedback}</p>
        <details>
          <summary className="cursor-pointer text-sm font-semibold">
            Language feedback
          </summary>
          <ul className="mt-3 text-sm space-y-2">
            <li>Grammar · Check der, die and das.</li>
            <li>Vocabulary · Use a different verb in the final sentence.</li>
            <li>Sentence structure · Put the verb second in a statement.</li>
          </ul>
        </details>
        <div className="actions">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              set(String(tip.marks));
              write(tip.feedback);
              change("Approved for editing");
            }}
          >
            Approve AI evaluation
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              change("Suggestion rejected");
              set(initial?.toString() || "");
              write(comment || "");
            }}
          >
            Reject suggestion
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              change("Manual review requested");
              request();
              toast.success("Manual review requested");
            }}
          >
            Request manual review
          </Button>
        </div>
      </div>
      <label className="field">
        Marks out of {max}
        <input
          type="number"
          required
          min={0}
          max={max}
          value={marks}
          name="marks"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label className="field">
        Feedback
        <textarea
          name="feedback"
          rows={4}
          required
          value={feedback}
          onChange={(e) => write(e.target.value)}
        />
      </label>
    </>
  );
}
