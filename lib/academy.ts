import type { Item, Question, Role, State } from "./data";
export const roleNames: Record<Role, string> = {
  student: "VIT Student",
  teacher: "Teacher",
  learner: "General Learner",
  admin: "Administrator",
};
export type EventLog = { time: number; type: string };
export type ExamRun = {
  sample?: boolean;
  test: Item;
  name: string;
  started: number;
  answers: string[];
  events: EventLog[];
  submitted?: number;
  reason?: string;
  marks?: number;
  feedback?: string;
  released?: boolean;
  review?: string;
  simulated?: boolean;
};
export type Account = {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
};
export type RecordEntry = {
  time: number;
  user: string;
  action: string;
  status: string;
};
export type School = {
  accounts: Account[];
  groups: {
    name: string;
    code: string;
    slot: string;
    teacher: string;
    members: string[];
  }[];
  logs: RecordEntry[];
  runs: Record<string, ExamRun>;
  history: Record<string, { date: number; score: number; total: number }[]>;
};
export const when = (date: number) =>
  new Date(date).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
export function audit(
  d: State,
  user: string,
  action: string,
  status = "Success",
) {
  d.school.logs.unshift({ time: Date.now(), user, action, status });
}
export function signedIn(d: State, role: Role) {
  d.role = role;
  audit(d, d.profiles[role].name, roleNames[role] + " login");
}
export function makeSchool(names: string[], sample: Item): School {
  const first =
      "Sofia Leo Ana Noah Mia Aditi Omar Isha Hana Amir Nina Lukas Li Kay Mira Theo".split(
        " ",
      ),
    last = "Patel Kim Silva Klein Das Rao Ali Shah".split(" ");
  const accounts: Account[] = Array.from({ length: 64 }, (_, i) => ({
    id: "VIT" + (24001 + i),
    name: first[i % 16] + " " + last[(i + Math.floor(i / 16)) % 8],
    email: "student" + (i + 1) + "@example.com",
    role: "student",
    active: true,
  }));
  accounts[0].email = "sofia@example.com";
  for (const [id, name, role] of [
    ["t1", "Anna Weber", "teacher"],
    ["t2", "Felix Lang", "teacher"],
    ["l1", "Maya Chen", "learner"],
    ["l2", "Elias Costa", "learner"],
  ] as const)
    accounts.push({
      id,
      name,
      email: name.split(" ")[0].toLowerCase() + "@example.com",
      role,
      active: id !== "l2",
    });
  const groups = names.map((name, i) => ({
    name,
    code: "GER10" + (i + 1),
    slot: ["A1", "B2", "C1"][i],
    teacher: "Anna Weber",
    members: accounts
      .slice(i * 22, i === 2 ? 64 : (i + 1) * 22)
      .map((u) => u.id),
  }));
  const started = Date.now() - 4200000;
  return {
    accounts,
    groups,
    runs: {
      "sample-1": {
        sample: true,
        test: { ...sample, id: "sample-1" },
        name: "Leo Kim",
        started,
        submitted: started + 510000,
        reason: "Submitted by student",
        answers: [
          "Guten Morgen",
          "wohne",
          "Ich heiße Lea.",
          "Ich bin Leo. Ich wohne in Mainz. Ich spiele gern Tennis.",
        ],
        events: [{ type: "Window lost focus", time: started + 120000 }],
      },
    },
    history: {},
    logs: [
      ["Anna Weber", "Teacher login", "Success"],
      ["Leo Kim", "Test window lost focus", "Recorded"],
      ["Anna Weber", "Published Postcard from Berlin", "Published"],
      ["Administrator", "Deactivated Elias Costa", "Updated"],
    ].map(([user, action, status], i) => ({
      user,
      action,
      status,
      time: Date.now() - 3600000 * (i + 1),
    })),
  };
}
export const roster = (s: State) =>
  s.school.accounts.map((a) => {
    const p =
      a.id === "VIT24001"
        ? s.profiles.student
        : a.id === "t1"
          ? s.profiles.teacher
          : a.id === "l1"
            ? s.profiles.learner
            : null;
    return p ? { ...a, name: p.name, email: p.email } : a;
  });
export function starterTests(base: Item) {
  const questions: Question[] = [
    {
      type: "Multiple choice",
      text: "Which greeting means good morning?",
      options: ["Gute Nacht", "Guten Morgen", "Guten Abend"],
      answer: "Guten Morgen",
      marks: 1,
      explanation: "Der Morgen means morning.",
    },
    {
      type: "Fill in the blank",
      text: "Ich ___ in Berlin. (wohnen)",
      options: [],
      answer: "wohne",
      marks: 1,
      explanation: "With ich, use the ending -e.",
    },
    {
      type: "Short answer",
      text: "Write ‘My name is Lea’ using heißen.",
      options: [],
      answer: "Ich heiße Lea.",
      marks: 2,
      explanation: "Use ich heiße to introduce yourself.",
    },
    {
      type: "Essay",
      text: "Introduce yourself in three short German sentences. Include a name, a city and a hobby.",
      options: [],
      answer: "Ich bin Lea. Ich wohne in Berlin. Ich lese gern.",
      marks: 6,
      explanation: "Use one verb and a subject in each sentence.",
    },
  ];
  return ["Meine Vorstellung", "Mein Alltag", "Meine Familie"].map(
    (title, i): Item => ({
      ...base,
      id: "graded-" + (i + 1),
      title,
      graded: true,
      group: ["A1 · Berlin", "A1 · Hamburg", "A1 · Munich"][i],
      published: true,
      topic: "Introductions",
      minutes: 15,
      description:
        "Answer in German. Check the spelling of names and nouns before submitting.",
      questions: i
        ? [
            ...questions.slice(0, 3),
            {
              ...questions[3],
              text:
                i === 1
                  ? "Write three sentences about your daily routine."
                  : "Write three sentences about your family.",
              answer:
                i === 1
                  ? "Ich stehe früh auf. Ich lerne Deutsch. Ich lese gern."
                  : "Meine Familie ist klein. Ich habe einen Bruder. Er heißt Ben.",
            },
          ]
        : questions,
    }),
  );
}
const toA1Group = (name: string) =>
  name === "A2 · Berlin"
    ? "A1 · Berlin"
    : name === "B1 · Munich"
      ? "A1 · Munich"
      : name;
const toA1Text = (text: string) =>
  text
    .replaceAll("A2 · Berlin", "A1 · Berlin")
    .replaceAll("B1 · Munich", "A1 · Munich")
    .replaceAll("A2 oral assessment", "A1 oral assessment")
    .replaceAll("German A2", "German A1");
function normalizeToA1(state: State): State {
  return {
    ...state,
    profiles: {
      ...state.profiles,
      student: {
        ...state.profiles.student,
        detail: toA1Group(state.profiles.student.detail),
      },
    },
    school: {
      ...state.school,
      groups: state.school.groups.map((g) => ({
        ...g,
        name: toA1Group(g.name),
      })),
    },
    items: state.items.map((i) => ({
      ...i,
      group: toA1Group(i.group),
      title: toA1Text(i.title),
      topic: toA1Text(i.topic),
    })),
    activity: {
      ...state.activity,
      teacher: state.activity.teacher.map(toA1Text),
    },
  };
}
export function migrate(old: State, fresh: State): State {
  const base = old.school
    ? old
    : {
        ...old,
        school: fresh.school,
        activity: { ...fresh.activity, ...old.activity },
        profiles: { ...fresh.profiles, ...old.profiles },
        items: [...old.items, ...fresh.items.filter((i) => i.graded)],
        notices: [...old.notices, ...fresh.notices.filter((n) => n.category)],
      };
  return normalizeToA1(base);
}
// TODO Replace local summaries with Supabase PostgreSQL queries scoped by RLS and server-side role protection.
export function report(s: State, group: string, test: Item | undefined) {
  const room = s.school.groups.find((g) => g.name === group)!;
  return roster(s)
    .filter((u) => room.members.includes(u.id))
    .map((user, i) => {
      const offset =
        (test?.title.length || 0) + s.school.groups.indexOf(room) * 7;
      const run =
        user.id === "VIT24001" && test?.graded
          ? s.school.runs[test.id]
          : user.id === "VIT24002" && test?.id === "graded-1"
            ? s.school.runs["sample-1"]
            : undefined;
      const practice =
        user.id === "VIT24001" && test && !test.graded
          ? s.attempts["t" + test.id]
          : undefined;
      const score = run?.marks ?? practice?.score,
        max = (
          run?.test.questions ??
          practice?.questions ??
          test?.questions ??
          []
        ).reduce((n, q) => n + q.marks, 0);
      const attempted =
        user.id === "VIT24001"
          ? !!run?.submitted || practice?.score != null
          : !!run?.submitted ||
            (!!test && test.id.length <= 8 && (i + offset) % 6 !== 0);
      const percent = !attempted
        ? null
        : score != null
          ? Math.round((score * 100) / Math.max(1, max))
          : user.id === "VIT24001" || run
            ? null
            : 52 + ((i * 13 + offset * 3) % 48);
      return {
        user,
        percent,
        attempted,
        trend: [
          55 + (i % 21),
          57 + ((i + offset) % 24),
          62 + ((i + offset) % 20),
          percent,
        ],
        answers: run?.answers ?? practice?.answers,
      };
    });
}
