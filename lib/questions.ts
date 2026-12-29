import { types, type Question } from "./data";
export const blank = (): Question => ({
  type: "Multiple choice",
  text: "",
  answer: "",
  marks: 1,
  options: ["", "", ""],
  difficulty: "Easy",
  explanation: "",
});
export function questionError(q: Question) {
  if (!types.includes(q.type)) return "Choose a supported question type.";
  if (!q.text.trim() || !q.answer.trim()) return "Add a question and answer.";
  if (!Number.isInteger(q.marks) || q.marks < 1 || q.marks > 100)
    return "Enter 1 to 100 marks.";
  if (
    q.type === "Multiple choice" ||
    q.type === "True or false" ||
    q.type === "Matching"
  ) {
    if (
      q.options.length < 2 ||
      q.options.some((o) => !o.trim()) ||
      new Set(q.options.map((o) => o.trim())).size !== q.options.length
    )
      return "Enter at least two different options.";
    if (q.type === "Matching") {
      const answers = q.answer.split("|").map((v) => v.trim());
      if (
        answers.length !== q.options.length ||
        answers.some((x) => !x) ||
        new Set(answers).size !== answers.length
      )
        return "Provide one unique match for each prompt.";
    } else if (!q.options.includes(q.answer)) return "Choose a correct option.";
  }
  if (
    q.type === "Sentence rearrangement" &&
    q.answer.trim().split(/\s+/).length < 2
  )
    return "Use at least two words.";
  return "";
}
export const template =
  "type,question,options,answer,marks,difficulty,explanation\r\nMultiple choice,Which article goes with Haus?,der|die|das,das,1,Easy,Haus is neuter.\r\nTrue or false,Der Apfel means apple.,True|False,True,1,Easy,Der Apfel means the apple.\r\nFill in the blank,Ich ___ Lea. (heißen),,heiße,1,Easy,Use the first person singular.";
// TODO Replace preview parsing with server-validated spreadsheet ingestion and transactional insertion.
export async function previewRows(file: File) {
  if (
    !file.size ||
    file.size > 2 * 1024 * 1024 ||
    !/\.(csv|xlsx?)$/i.test(file.name)
  )
    throw Error("Choose a non-empty CSV or Excel file up to 2 MB.");
  const simulated = !/\.csv$/i.test(file.name);
  const lines = (simulated ? template : await file.text())
    .trim()
    .split(/\r?\n/);
  if (
    !/^type,question,options,answer,marks/i.test(lines.shift() || "") ||
    !lines.length ||
    lines.length > 100
  )
    throw Error("Use the template headings and include 1–100 question rows.");
  const rows = lines.map((line) => {
    const [
      type,
      text = "",
      options = "",
      answer = "",
      marks = "",
      difficulty = "Easy",
      explanation = "",
    ] = line
      .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
      .map((c) => c.trim().replace(/^"|"$/g, "").replaceAll('""', '"'));
    return {
      type: type as Question["type"],
      text,
      options:
        type === "True or false"
          ? ["True", "False"]
          : options
            ? options.split("|").map((v) => v.trim())
            : [],
      answer,
      marks: Number(marks),
      difficulty,
      explanation,
    };
  });
  return { rows, simulated };
}
export const explanation = (q: Question) =>
  q.explanation ||
  (
    {
      der: "Bahnhof is masculine. In the nominative, use der Bahnhof.",
      mit: "Use mit with the dative to describe how you travel.",
      "die Fahrkarte": "Fahrkarte is feminine, so its article is die.",
      "Guten Morgen":
        "Use Guten Morgen in the morning and Guten Abend in the evening.",
      heiße: "Use ich heiße to introduce yourself.",
      "Bis bald": "Bis means until and bald means soon.",
      bin: "Sein takes sein as the auxiliary in the perfect tense.",
      gegessen: "Gegessen is the past participle of essen.",
      "Ich habe geschlafen": "Use haben with the participle geschlafen.",
      einen: "Kaffee is masculine and the direct object takes the accusative.",
      ein: "Wasser is neuter, so ein stays the same in the accusative.",
      "die Rechnung": "Rechnung is feminine. Nouns ending in -ung take die.",
    } as Record<string, string>
  )[q.answer] ||
  "Compare your response with the model answer. Check the spelling, articles and word order.";
