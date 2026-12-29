import { Question } from "@/lib/data";
import { Button } from "../ui/button";
export function SpecialAnswer({
  q,
  value,
  set,
}: {
  q: Question;
  value: string;
  set: (value: string) => void;
}) {
  if (q.type === "Matching") {
    const answers = q.answer
        .split("|")
        .map((x) => x.trim())
        .sort(),
      selected = value.split("|");
    return (
      <div className="stack">
        {q.options.map((word, i) => (
          <label className="field" key={i}>
            {word}
            <select
              value={selected[i] || ""}
              onChange={(e) => {
                const parts = q.options.map((_, j) =>
                  i === j ? e.target.value : selected[j] || "",
                );
                set(parts.some(Boolean) ? parts.join("|") : "");
              }}
            >
              <option value="">Choose a match</option>
              {answers.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
    );
  }
  const sentence = q.answer.trim().split(/\s+/).reverse(),
    chosen = value ? value.split(" ") : [],
    used = [...chosen];
  return (
    <div className="stack">
      <div className="tile" aria-live="polite">
        {value || "Select the words in order."}
      </div>
      <div className="actions">
        {sentence.map((word, i) => {
          const index = used.indexOf(word);
          if (index !== -1) used.splice(index, 1);
          return (
            <Button
              type="button"
              key={i}
              variant="outline"
              disabled={index !== -1}
              onClick={() => set([...chosen, word].join(" "))}
            >
              {word}
            </Button>
          );
        })}
        <Button
          type="button"
          variant="ghost"
          disabled={!value}
          onClick={() => set(chosen.slice(0, -1).join(" "))}
        >
          Undo
        </Button>
      </div>
    </div>
  );
}
