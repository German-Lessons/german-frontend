import { today } from "./utils";
import { makeSchool, starterTests, type School } from "./academy";
export type Role = "teacher" | "student" | "learner" | "admin";
export type Profile = {
  name: string;
  email: string;
  detail: string;
  bio: string;
};
export type Kind = "lectures" | "assignments" | "exams" | "exercises" | "tests";
export const classes = ["A1 · Berlin", "A1 · Hamburg", "A1 · Munich"];
export const types = [
  "Multiple choice",
  "Fill in the blank",
  "Short answer",
  "Essay",
  "True or false",
  "Matching",
  "Sentence rearrangement",
] as const;
export type Question = {
  explanation?: string;
  difficulty?: string;
  type: (typeof types)[number];
  text: string;
  options: string[];
  answer: string;
  marks: number;
};
export type Item = {
  graded?: boolean;
  attachments?: string[];
  id: string;
  kind: Kind;
  title: string;
  topic: string;
  group: string;
  published: boolean;
  description: string;
  date: string;
  time: string;
  place: string;
  minutes: number;
  file: string;
  questions: Question[];
  words: string;
  difficulty: string;
};
export type Submission = {
  manualReview?: boolean;
  version?: number;
  id: string;
  assignment: string;
  name: string;
  file: string;
  status: "Submitted" | "Late" | "Graded" | "Pending";
  marks?: number;
  feedback?: string;
  work?: string;
};
export type Attempt = {
  answers: string[];
  count: number;
  started?: number;
  score?: number;
  questions: Question[];
};
export type Notice = {
  time?: number;
  category?: string;
  role: Role;
  text: string;
  read: boolean;
  href: string;
};
export type State = {
  school: School;
  role: Role;
  profiles: Record<Role, Profile>;
  items: Item[];
  submissions: Submission[];
  progress: Record<string, number>;
  lessonVideo?: Record<string, "ended" | "confirmed" | "reviewing">;
  attempts: Record<string, Attempt>;
  notices: Notice[];
  activity: Record<Role, string[]>;
  chat: { user: boolean; text: string }[];
};
export const labels: Record<Kind, string> = {
  lectures: "Lecture",
  assignments: "Assignment",
  exercises: "Exercise",
  tests: "Test",
  exams: "Exam",
};
export const newItem = (kind: Kind): Item => ({
  kind,
  id: "",
  title: "",
  topic: "",
  group: classes[0],
  published: false,
  description: "",
  date: today(5),
  time: "10:00",
  place: "",
  minutes: 15,
  file: "",
  questions: [],
  words: "",
  difficulty: "Easy",
});
const question = (
  text: string,
  answer: string,
  options: string[] = [],
  type: Question["type"] = options.length ? types[0] : types[1],
): Question => ({
  type,
  text,
  answer,
  options,
  marks: type === "Short answer" ? 2 : 1,
});
const sets = [
  [
    question("Which article goes with Bahnhof?", "der", ["der", "die", "das"]),
    question("Wir fahren ___ dem Zug nach Berlin.", "mit"),
    question("Write “the ticket” in German.", "die Fahrkarte", [], types[2]),
  ],
  [
    question("Choose the correct greeting for the morning.", "Guten Morgen", [
      "Guten Abend",
      "Gute Nacht",
      "Guten Morgen",
    ]),
    question("Ich ___ Sofia.", "heiße"),
    question("Translate “See you soon” into German.", "Bis bald", [], types[2]),
  ],
  [
    question("Ich ___ gestern im Park gewesen.", "bin", ["habe", "bin", "war"]),
    question("Wir haben Pizza ___. (essen)", "gegessen"),
    question(
      "How do you say “I have slept”?",
      "Ich habe geschlafen",
      [],
      types[2],
    ),
  ],
  [
    question("Ich trinke ___ Kaffee.", "einen", ["ein", "einen", "eine"]),
    question("Ich möchte ___ Wasser, bitte. (a)", "ein"),
    question("Write “the bill” in German.", "die Rechnung", [], types[2]),
  ],
];
const lessons = [
  [
    "Hallo und willkommen",
    "Introductions",
    "Start a conversation with a greeting. Use “Guten Tag” in formal situations and “Hallo” with friends.\n\nHallo, ich heiße Lea. Wie heißt du?\nIch heiße Max. Schön, dich kennenzulernen!",
    "Guten Tag = Good day\nWie heißt du? = What is your name?\nBis bald = See you soon",
  ],
  [
    "Mein Tagesablauf",
    "Daily routines",
    "Separable verbs split in a main clause. The prefix goes to the end. Look at aufstehen in the first sentence.\n\nIch stehe um sieben Uhr auf. Dann frühstücke ich. Um acht Uhr fahre ich zur Schule.",
    "aufstehen = to get up\nfrühstücken = to eat breakfast\ndie Schule = school",
  ],
  [
    "Unterwegs in Berlin",
    "Travel",
    "Use mit followed by the dative case to talk about transport. Der Zug becomes dem Zug. Die U-Bahn becomes der U-Bahn.\n\nWie kommst du zum Bahnhof?\nIch fahre mit der U-Bahn zum Bahnhof. Dann fahre ich mit dem Zug nach Hamburg.\n\nTry saying how you get to school using mit dem Bus.",
    "der Bahnhof = train station\ndie Fahrkarte = ticket\nder Zug = train\ndie U-Bahn = subway",
  ],
  [
    "Im Café",
    "Food & drink",
    "Use ich möchte to make a polite request. For masculine nouns the article ein changes to einen.\n\nIch möchte einen Kaffee und ein Stück Kuchen, bitte. Was kostet das?\nSechs Euro, bitte.",
    "die Rechnung = bill\nder Kuchen = cake\nder Kaffee = coffee",
  ],
  [
    "Mein Wochenende",
    "Past tense",
    "Use haben or sein with a past participle to describe a past event. For movement from one place to another, use sein.\n\nAm Samstag bin ich nach Bonn gefahren. Dort habe ich meine Schwester besucht.",
    "gestern = yesterday\nbesuchen = to visit\nfahren = to travel",
  ],
  [
    "Eine neue Wohnung",
    "Home",
    "Use location words and the dative to describe where things are.\n\nDer Tisch steht neben dem Fenster. Die Lampe steht auf dem Tisch. Das Bild hängt an der Wand.",
    "das Fenster = window\ndie Wand = wall\nneben = next to",
  ],
];
export function seed(): State {
  const items: Item[] = [];
  const graded = starterTests(newItem("tests"));
  function add(
    kind: Kind,
    id: string,
    title: string,
    topic: string,
    data: Partial<Item>,
  ) {
    items.push({
      ...newItem(kind),
      id,
      title,
      topic,
      published: true,
      ...data,
    });
  }
  lessons.forEach(([title, topic, description, words], i) =>
    add("lectures", String(i + 1), title, topic, {
      description,
      words,
      minutes: [10, 15, 18, 12, 20, 15][i],
    }),
  );
  [0, 1, 2, 3].forEach((n, i) =>
    add(
      "exercises",
      "e" + i,
      ["At the station", "Meeting someone", "Perfect tense", "Ordering coffee"][
        i
      ],
      ["Travel", "Introductions", "Past tense", "Food & drink"][i],
      {
        questions: sets[n],
        difficulty: i === 2 ? "Challenging" : i === 0 ? "Medium" : "Easy",
      },
    ),
  );
  [0, 2, 3].forEach((n, i) =>
    add(
      "tests",
      String(i + 1),
      ["Getting around Berlin", "Das Perfekt", "Everyday conversations"][i],
      ["Travel", "Past tense", "Food & drink"][i],
      {
        questions: i === 2 ? [...sets[1], ...sets[3]] : sets[n],
        minutes: 10 + i * 5,
      },
    ),
  );
  [
    "Postcard from Berlin",
    "My morning routine",
    "A weekend in Bonn",
    "At the bakery",
    "Meet my family",
  ].forEach((title, i) =>
    add(
      "assignments",
      "a" + i,
      title,
      [
        "Travel",
        "Daily routines",
        "Past tense",
        "Food & drink",
        "Introductions",
      ][i],
      {
        description: [
          "Write a postcard to a friend in German. In 60–80 words, describe your journey to Berlin, two places you visited and your plans for tomorrow.",
          "Describe five things you do each morning. Include three separable verbs and times.",
          "Use the perfect tense to describe your weekend in six sentences.",
          "Write a dialogue between a customer and a baker. Include a polite request and a price.",
          "Introduce three family members. Include their hobbies and ages.",
        ][i],
        date: today([2, 5, -1, -3, -7][i]),
        file: i === 0 ? "Postcard prompts.txt" : "",
      },
    ),
  );
  [
    "Listening & comprehension",
    "A1 oral assessment",
    "Written German",
    "Reading skills",
  ].forEach((title, i) =>
    add("exams", "x" + i, title, "German A1", {
      date: today([4, 9, 16, -2][i]),
      time: ["10:30", "14:00", "09:00", "12:00"][i],
      place: i === 1 ? "Online · Live classroom" : "Room 20" + (i + 1),
    }),
  );
  add("lectures", "7", "Meine Familie", "Introductions", {
    group: classes[1],
    description:
      "Das ist meine Familie. Ich habe zwei Brüder und eine Schwester.",
  });
  add("tests", "4", "A letter home", "Writing", {
    group: classes[2],
    published: false,
    questions: [
      question(
        "Write a letter describing your new apartment.",
        "Liebe Mama, meine Wohnung ist hell und groß.",
        [],
        types[3],
      ),
    ],
  });
  return {
    role: "student",
    school: makeSchool(classes, graded[0]),
    profiles: {
      learner: {
        name: "Maya Chen",
        email: "maya@example.com",
        detail: "A1 · Beginner",
        bio: "I want to order food and meet friends in German.",
      },
      admin: {
        name: "Administrator",
        email: "",
        detail: "Platform operations",
        bio: "Account and classroom administration.",
      },
      student: {
        name: "Sofia Patel",
        email: "sofia@example.com",
        detail: "A1 · Berlin",
        bio: "I want to speak German with confidence when I travel.",
      },
      teacher: {
        name: "Anna Weber",
        email: "anna@example.com",
        detail: "German as a foreign language",
        bio: "I teach German through everyday conversations.",
      },
    },
    items: [...items, ...graded],
    progress: { "1": 100, "2": 100, "3": 45 },
    attempts: {
      e1: {
        count: 2,
        answers: sets[1].map((q) => q.answer),
        questions: sets[1],
        score: 4,
      },
    },
    chat: [],
    submissions: [
      {
        id: "s1",
        assignment: "a0",
        name: "Leo Kim",
        status: "Submitted",
        file: "Berlin.txt",
        work: "Liebe Mia, ich bin mit dem Zug nach Berlin gefahren. Gestern habe ich das Brandenburger Tor und den Fernsehturm besucht. Morgen gehe ich ins Museum. Viele Grüße, Leo",
      },
      {
        id: "s2",
        assignment: "a1",
        name: "Ana Silva",
        status: "Pending",
        file: "",
      },
      {
        id: "s3",
        assignment: "a2",
        name: "Noah Klein",
        status: "Late",
        file: "Bonn.txt",
        work: "Am Samstag bin ich nach Bonn gefahren. Ich habe meine Freunde getroffen. Wir haben im Park Fußball gespielt. Am Sonntag haben wir das Museum besucht.",
      },
      {
        id: "selfa3",
        assignment: "a3",
        name: "Sofia Patel",
        status: "Submitted",
        file: "Dialog.txt",
        work: "Guten Morgen! Ich möchte zwei Brötchen, bitte. Was kosten sie? Zwei Euro, bitte. Vielen Dank!",
      },
      {
        id: "selfa4",
        assignment: "a4",
        name: "Sofia Patel",
        status: "Graded",
        marks: 92,
        feedback:
          "Sehr gut! Your vocabulary is strong. Check the verb position after und.",
        file: "Familie.txt",
        work: "Mein Bruder heißt Arun und er spielt gern Tennis. Meine Mutter liest gern. Mein Vater ist Lehrer.",
      },
    ],
    notices: [
      {
        role: "learner",
        category: "Lessons",
        text: "Your A1 course is ready. Start with greetings.",
        href: "lessons",
        read: false,
      },
      {
        role: "student",
        category: "Deadlines",
        text: "Postcard from Berlin is due in two days.",
        href: "assignments",
        read: false,
      },
      {
        role: "student",
        read: false,
        text: "Anna graded Meet my family. You earned 92/100.",
        href: "assignments",
      },
      {
        role: "student",
        read: false,
        text: "Listening & comprehension is on the exam calendar.",
        href: "exams",
      },
      {
        role: "teacher",
        read: false,
        text: "Leo Kim submitted Postcard from Berlin.",
        href: "submissions",
      },
    ],
    activity: {
      learner: [],
      admin: [],
      student: [
        "Practiced Meeting someone",
        "Completed Mein Tagesablauf",
        "Completed Hallo und willkommen",
      ],
      teacher: [
        "Published Postcard from Berlin",
        "Graded Meet my family",
        "Added A1 oral assessment",
      ],
    },
  };
}
export const visible = (s: State, k: Kind) =>
  s.items.filter(
    (i) =>
      !i.graded &&
      i.kind === k &&
      i.published &&
      i.group === s.profiles.student.detail,
  );
export const personal = (s: State, id: string) =>
  s.submissions.find((x) => x.id === "self" + id && x.assignment === id);
export const statusOf = (s: State, i: Item) =>
  personal(s, i.id)?.status ?? (i.date < today() ? "Late" : "Pending");
export const total = (qs: Question[]) => qs.reduce((a, q) => a + q.marks, 0);
const normalize = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ");
export const correct = (q: Question, a = "") =>
  normalize(q.answer) === normalize(a);
