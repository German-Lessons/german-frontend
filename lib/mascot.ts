import type { Role } from "./data";

export type MascotVariant =
  | "welcome"
  | "waving"
  | "studying"
  | "thinking"
  | "celebrating"
  | "motivational";

export type MascotContext =
  | "home"
  | "auth"
  | "dashboard"
  | "lessons"
  | "lesson-detail"
  | "exercises"
  | "tests"
  | "assignments"
  | "exams"
  | "teacher"
  | "admin"
  | "profile"
  | "empty"
  | "loading";

export type MascotSize = "xs" | "sm" | "md" | "lg" | "hero";
export type MascotAnimation =
  | "idle"
  | "welcome"
  | "celebrate"
  | "thinking"
  | "none";

export type MascotSvgMood = "flame" | "study" | "star" | "chat" | "thinking";

export type MascotAsset = {
  /** Optimized supplied illustration path, or null when only the matching SVG pose is available. */
  src: string | null;
  alt: string;
  label: string;
  /** CSS object-position keeping the robot character centered in compact crops. */
  focalPoint: string;
  svgMood: MascotSvgMood;
  /** Indicates whether this category uses a user-supplied raster illustration. */
  isSupplied: boolean;
};

export const MASCOT_ASSETS: Record<MascotVariant, MascotAsset> = {
  welcome: {
    src: "/assets/mascot/mascot-welcome/welcome-berlin.webp",
    alt: "DeutschHub robot mascot giving a thumbs-up while holding a Deutsch A1 book in front of the Brandenburg Gate",
    label: "Willkommen",
    focalPoint: "70% 52%",
    svgMood: "flame",
    isSupplied: true,
  },
  waving: {
    src: "/assets/mascot/mascot-waving/waving-cafe.webp",
    alt: "DeutschHub robot mascot waving hello beside a cozy Berlin café and the Brandenburg Gate",
    label: "Hallo!",
    focalPoint: "62% 52%",
    svgMood: "flame",
    isSupplied: true,
  },
  studying: {
    src: "/assets/mascot/mascot-studying/studying-desk.webp",
    alt: "DeutschHub robot mascot studying German at a wooden desk with a notebook, pretzel and A1 textbooks",
    label: "Lernen",
    focalPoint: "52% 48%",
    svgMood: "study",
    isSupplied: true,
  },
  thinking: {
    src: "/assets/mascot/mascot-thinking/thinking-vocab.webp",
    alt: "DeutschHub robot mascot thinking with a pencil and glowing lightbulb beside a thought bubble showing der Apfel, das Haus, der Hund and die Familie",
    label: "Nachdenken",
    focalPoint: "60% 48%",
    svgMood: "thinking",
    isSupplied: true,
  },
  celebrating: {
    src: "/assets/mascot/mascot-celebrating/celebrating-lesson.webp",
    alt: "DeutschHub robot mascot celebrating with raised arms and confetti under a Lektion abgeschlossen banner",
    label: "Geschafft!",
    focalPoint: "44% 52%",
    svgMood: "star",
    isSupplied: true,
  },
  motivational: {
    src: "/assets/mascot/mascot-motivational/du-schaffst-das.webp",
    alt: "DeutschHub robot mascot giving a thumbs-up and holding a sign reading Du schaffst das!",
    label: "Motivation",
    focalPoint: "58% 48%",
    svgMood: "flame",
    isSupplied: true,
  },
};

export const MASCOT_WELCOME_GREETINGS: Record<Role, string[]> = {
  student: [
    "Hallo! Schön, dass du da bist!",
    "Bereit für Deutsch?",
    "Willkommen zurück! Los geht's!",
    "Guten Tag! Heute lernen wir weiter!",
  ],
  learner: [
    "Hallo! Schön, dass du da bist!",
    "Bereit für deine nächste A1-Lektion?",
    "Willkommen! In deinem Tempo lernen.",
  ],
  teacher: [
    "Guten Tag! Schön, dass Sie da sind.",
    "Alles bereit für den Unterricht.",
    "Willkommen im Lehrerbereich!",
  ],
  admin: [
    "Guten Tag! Verwaltung bereit.",
    "Willkommen im Admin-Bereich.",
  ],
};

export const MASCOT_MESSAGES: Record<MascotContext, string[]> = {
  home: [
    "Hallo! Bereit für Deutsch?",
    "Schritt für Schritt zum Ziel!",
    "Los geht's mit DeutschHub!",
  ],
  auth: [
    "Hallo! Schön, dass du da bist!",
    "Willkommen bei DeutschHub!",
    "Bereit für Deutsch?",
  ],
  dashboard: [
    "Hallo! Wie kann ich dir helfen?",
    "Zeit zum Lernen!",
    "Du machst das toll!",
    "Los geht's!",
  ],
  lessons: [
    "Wähle deine nächste Lektion!",
    "Jeden Tag ein bisschen Deutsch.",
    "Weiter so!",
  ],
  "lesson-detail": [
    "Lies langsam und klar.",
    "Sprich die Wörter laut!",
    "Du machst das toll!",
  ],
  exercises: [
    "Denk gut nach!",
    "Du schaffst das!",
    "Fehler sind ganz normal. Weiter!",
  ],
  tests: [
    "Du bist gut vorbereitet!",
    "Lies jede Frage genau.",
    "Viel Erfolg!",
  ],
  assignments: [
    "Schreib einfach los!",
    "Vergiss das Abgabedatum nicht.",
    "Zeig, was du kannst!",
  ],
  exams: [
    "Ruhig bleiben! Du schaffst das.",
    "Viel Erfolg bei der Prüfung!",
    "Gute Vorbereitung hilft.",
  ],
  teacher: [
    "Guten Tag! Alles bereit.",
    "Die Übersicht ist aktuell.",
    "Danke für Ihren Unterricht!",
  ],
  admin: [
    "Systemstatus: bereit.",
    "Alle Konten im Überblick.",
  ],
  profile: [
    "Dein Profil sieht gut aus!",
    "Hallo! Alles aktuell?",
  ],
  empty: [
    "Hier ist noch nichts.",
    "Bereit für etwas Neues?",
  ],
  loading: [
    "Moment bitte…",
    "Gleich geht es weiter…",
  ],
};

export const MASCOT_CELEBRATIONS = [
  "Super gemacht!",
  "Ausgezeichnet!",
  "Weiter so!",
  "Prima! Gut gemacht!",
];

export const MASCOT_ENCOURAGEMENTS = [
  "Fast richtig! Probier es noch einmal.",
  "Kein Problem! Lies die Erklärung.",
  "Du schaffst das! Weiter üben.",
];

/** Suppress every mascot surface on graded test routes and during active attempts. */
export function isMascotSuppressed(
  pathname: string,
  hasActiveGradedTest = false,
): boolean {
  return (
    hasActiveGradedTest ||
    pathname === "/student/graded-tests" ||
    pathname.startsWith("/student/graded-tests/")
  );
}

/** Resolve the default mascot context and illustration for any portal route. */
export function getMascotRouteConfig(
  pathname: string,
  role: Role,
): {
  context: MascotContext;
  variant: MascotVariant;
  subtle: boolean;
} {
  if (role === "admin") {
    return { context: "admin", variant: "welcome", subtle: true };
  }
  if (role === "teacher") {
    return {
      context: "teacher",
      variant: pathname.includes("monitoring") || pathname.includes("analytics")
        ? "thinking"
        : "waving",
      subtle: true,
    };
  }
  if (pathname.includes("/lessons/")) {
    return { context: "lesson-detail", variant: "studying", subtle: false };
  }
  if (pathname.includes("/lessons")) {
    return { context: "lessons", variant: "studying", subtle: false };
  }
  if (pathname.includes("/exercises")) {
    return { context: "exercises", variant: "thinking", subtle: false };
  }
  if (pathname.includes("/tests")) {
    return { context: "tests", variant: "motivational", subtle: false };
  }
  if (pathname.includes("/assignments")) {
    return { context: "assignments", variant: "motivational", subtle: false };
  }
  if (pathname.includes("/exams")) {
    return { context: "exams", variant: "motivational", subtle: false };
  }
  if (pathname.includes("/profile")) {
    return { context: "profile", variant: "welcome", subtle: false };
  }
  return {
    context: "dashboard",
    variant: role === "learner" ? "studying" : "waving",
    subtle: false,
  };
}

/** Pick a deterministic rotated message index stored per tab session so greetings vary across visits. */
export function nextSessionGreeting(role: Role): string {
  const pool = MASCOT_WELCOME_GREETINGS[role];
  try {
    const key = "dh.mascotGreeting." + role;
    const prev = Number(sessionStorage.getItem(key) || "-1");
    const next = (prev + 1) % pool.length;
    sessionStorage.setItem(key, String(next));
    return pool[next];
  } catch {
    return pool[0];
  }
}

export function pickMessage(list: string[], seed = 0): string {
  return list[Math.abs(seed) % list.length] || list[0];
}
