import type { Role, State, Notice } from "./data";
import { delay } from "./utils";
export interface AuthService {
  login(email: string, password: string, remember: boolean): Promise<Role>;
  demo(role: Role): Promise<Role>;
  signup(email: string, password: string): Promise<Role>;
  reset(email: string): Promise<void>;
  google(): Promise<void>;
  logout(): void;
}
// TODO Supabase Auth and Google OAuth. Never cache credentials in browser storage.
export const auth: AuthService = {
  async login(email, password, remember) {
    await delay();
    if (email.toLowerCase() === "error@example.com")
      throw Error("Sign-in failed. Try a demo account or another address.");
    const role = /^(anna|teacher)@/i.test(email)
      ? "teacher"
      : /^(maya|learner)@/i.test(email)
        ? "learner"
        : "student";
    if (remember) localStorage.setItem("dh.email", email);
    else localStorage.removeItem("dh.email");
    return role;
  },
  async demo(role) {
    await delay(300);
    return role;
  },
  async signup() {
    await delay();
    return "student";
  },
  async reset() {
    await delay();
  },
  async google() {
    throw Error("Google sign-in is coming soon. Choose a demo below.");
  },
  logout() {
    /* Demo sign-out returns to login and keeps the classroom available in this tab. */
  },
};
// TODO Replace with server-side session validation and real role-based permissions. Both portals support direct previews.
export const canAccess = (role: Role) =>
  ["teacher", "student", "learner", "admin"].includes(role);
export interface Repository {
  read(): State | null;
  save(data: State): void;
}
// TODO Replace this adapter with Supabase database queries and mutations.
export const repository: Repository = {
  read: () => JSON.parse(sessionStorage.getItem("dh.v1") || "null"),
  save: (data) => sessionStorage.setItem("dh.v1", JSON.stringify(data)),
};
export interface StorageService {
  upload(file: File): Promise<string>;
  url(key: string): string | undefined;
}
// TODO Supabase Storage uploads and signed download URLs. Local files live only until reload.
const urls = new Map<string, string>();
export const storage: StorageService = {
  async upload(file) {
    if (!file.size || file.size > 25 * 1024 * 1024)
      throw Error("Choose a non-empty file under 25 MB.");
    await delay(650);
    const key = crypto.randomUUID() + "/" + file.name;
    urls.set(key, URL.createObjectURL(file));
    return key;
  },
  url: (key) => urls.get(key),
};
export const filename = (s: string) => s.split("/").pop();
// TODO Connect realtime notifications and browser push notifications by signed-in user and class.
export const notify = (s: State, n: Omit<Notice, "read">) =>
  s.notices.unshift({ ...n, time: Date.now(), read: false });
// TODO Call a server-side AI chatbot API with the conversation history.
export interface TutorService {
  reply(question: string): Promise<string>;
}
export const tutor: TutorService = {
  async reply(question) {
    await delay(800);
    if (/article|der |die |das /i.test(question))
      return "Der, die and das all mean “the”. In the nominative, use der for masculine nouns, die for feminine nouns and das for neuter nouns. Learn the article with the noun, like der Zug, die Stadt and das Haus.";
    if (/hello|hallo|greet/i.test(question))
      return "Hallo! Say “Guten Morgen” in the morning, “Guten Tag” during the day and “Guten Abend” in the evening.";
    if (/past|perfekt/i.test(question))
      return "For the conversational past, pair haben or sein with a past participle. Try “Ich habe gelernt” (I studied) or “Ich bin gefahren” (I traveled).";
    if (/thank|danke/i.test(question))
      return "Gern geschehen! That means “You’re welcome.”";
    return "I can help with greetings, articles or the past tense in this demo. Try asking about der, die and das. AI integration coming soon.";
  },
};
