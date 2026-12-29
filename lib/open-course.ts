import { newItem, type Item, type Question } from "./data";
const units = [
  [
    "Hallo!",
    "Greetings",
    "Use Hallo with friends and Guten Tag in a more formal setting.\n\nHallo, ich bin Lina. Wie heißt du?\nHello, I’m Lina. What’s your name?",
    "Hallo = hello\nGuten Morgen = good morning\nAuf Wiedersehen = goodbye",
  ],
  [
    "Im Café",
    "Food and drink",
    "Use ich möchte for polite requests. With der Kaffee, say einen Kaffee.\n\nIch möchte einen Kaffee, bitte.\nI would like a coffee, please.",
    "der Kaffee = coffee\nder Tee = tea\ndas Wasser = water",
  ],
  [
    "Meine Stadt",
    "Places",
    "Use wo to ask where something is.\n\nWo ist die Schule? Die Schule ist hier.\nWhere is the school? The school is here.",
    "die Schule = school\nder Park = park\ndas Haus = house",
  ],
];
export const openLessons = units.map(
  ([title, topic, description, words], i): Item => ({
    ...newItem("lectures"),
    id: "open-" + i,
    title,
    topic,
    description,
    words,
    published: true,
    group: "A1 · Open course",
    minutes: 5,
  }),
);
export const openExercises = openLessons.map((l, i): Item => {
  const terms = l.words.split("\n").map((w) => w.split(" = "));
  const questions = terms.map(([term, meaning], j): Question => ({
    type: "Multiple choice",
    text: "Which expression means “" + meaning + "”?",
    answer: term,
    options: [...terms.slice(1), terms[0]].map((t) => t[0]),
    marks: 1,
    explanation:
      term +
      " means “" +
      meaning +
      "”. " +
      (i ? "Learn the noun with its article." : "Try saying it aloud."),
  }));
  return {
    ...l,
    kind: "exercises",
    id: "practice-" + i,
    title: l.topic + " · Word check",
    questions,
    description: "Choose the German expression for each English word.",
  };
});
