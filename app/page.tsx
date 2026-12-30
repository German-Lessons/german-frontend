"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, CirclePlay, Menu, X, Plus } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Demo } from "@/components/demo";
import { DeutschHubMascot } from "@/components/deutschhub-mascot";
import { PhraseBar } from "@/components/word-of-day";
import { ParticleIntro } from "@/components/particle-intro";
import { HeroMascotFx } from "@/components/hero-mascot-fx";
import "./home.css";
const HERO_GREETINGS = ["Hallo!", "Guten Tag!", "Los geht's!", "Willkommen!"];
const nav = [
  ["Features", "features"],
  ["How it works", "how"],
  ["For teachers", "teachers"],
  ["FAQ", "faq"],
];
const features = [
  [
    "Guided lessons",
    "Build your German step by step with vocabulary, audio and everyday examples.",
  ],
  [
    "Interactive practice",
    "Try exercises and timed tests with instant answer reviews.",
  ],
  [
    "Progress tracking",
    "See what you’ve mastered and pick up where you left off.",
  ],
  [
    "Learning assistant",
    "Ask Fino about tricky grammar or practice everyday greetings.",
  ],
];
function Stars() {
  return (
    <svg aria-hidden viewBox="0 0 36 32" className="w-7 sm:w-9 fill-clay">
      <path d="M21 1h3v7h4v4h6v3h-6v4h-4v7h-3v-7h-4v-4h-6v-3h6V8h4zM6 19h3v4h4v3H9v4H6v-4H2v-3h4z" />
    </svg>
  );
}
export default function Home() {
  const [demo, show] = useState(false),
    [menu, toggle] = useState(false),
    [greetIdx, setGreetIdx] = useState(0);
  return (
    <div className="home bg-cream">
      <ParticleIntro />
      <header className="sticky top-0 z-30 bg-cream/90 backdrop-blur-md border-b border-clay/15 shadow-[0_1px_12px_-6px_rgba(60,21,12,0.14)]">
        <div className="wrap flex items-center justify-between h-[74px] lg:h-[82px]">
          <Brand />
          <nav
            className={
              menu
                ? "absolute top-full left-0 right-0 bg-cream p-6 shadow-lg grid gap-5"
                : "hidden lg:flex gap-9"
            }
          >
            {nav.map(([text, id]) => (
              <a
                key={id}
                href={"#" + id}
                onClick={() => toggle(false)}
                className="font-medium text-[15px] hover:text-clay"
              >
                {text}
              </a>
            ))}
            {menu && <Link href="/signup">Sign up</Link>}
          </nav>
          <div className="flex items-center gap-1 sm:gap-3">
            <Button
              asChild
              variant="ghost"
              className="px-3 sm:px-4 text-[15px]"
            >
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild className="hidden sm:inline-flex text-[15px]">
              <Link href="/signup">
                Sign up <ArrowRight />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Toggle menu"
              aria-expanded={menu}
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div
            className="scene"
            role="img"
            aria-label="Fino the flame robot waves beside the Brandenburg Gate in Berlin"
          >
            <HeroMascotFx />
            <button
              type="button"
              lang="de"
              aria-label="Change German greeting"
              onClick={() => setGreetIdx((i) => (i + 1) % HERO_GREETINGS.length)}
              className="speech cursor-pointer hover:scale-105 active:scale-95 transition-transform"
            >
              {HERO_GREETINGS[greetIdx]}
            </button>
          </div>
          <div className="wrap relative pointer-events-none">
            <motion.div
              initial={{ opacity: 0.6, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="heroCopy pointer-events-auto"
            >
              <div className="inline-flex items-center gap-2.5 rounded-full border border-clay/20 bg-[#f6e6d4] px-4 py-2 text-[13px] font-semibold text-wine">
                <span className="flag" />
                German learning platform
              </div>
              <h1>
                Learn German.
                <br />
                <span className="text-clay">At your pace.</span>
              </h1>
              <p>
                From your first <em>Hallo</em> to confident conversations. Learn
                with guided lessons, interactive exercises, and a little help
                from Fino.
              </p>
              <div className="flex gap-3 sm:gap-4 mt-8">
                <Button asChild size="lg">
                  <Link href="/signup">
                    Get started free <ArrowRight />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => show(true)}
                  className="border-wine/65 bg-cream/70"
                >
                  <CirclePlay className="!size-5" />
                  Try demo
                </Button>
              </div>
            </motion.div>
          </div>
        </section>
        <PhraseBar />
        <section
          id="features"
          className="bg-[#f6ede3] border-b border-clay/15 py-12 lg:py-16"
        >
          <div className="wrap">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.35 }}
              className="flex gap-3 sm:gap-5 items-center justify-center text-center mb-9"
            >
              <Stars />
              <h2>Everything you need to learn</h2>
              <span className="-scale-x-100">
                <Stars />
              </span>
            </motion.div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {features.map(([title, copy], i) => (
                <motion.article
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: i * 0.06 }}
                  className="card card-hover group text-center relative overflow-hidden"
                  key={title}
                >
                  <div
                    aria-hidden
                    className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,transparent,#bc693f,transparent)] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  />
                  <div
                    aria-hidden
                    className="mx-auto w-20 h-20 mb-3 bg-[length:200%_200%] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-2"
                    style={{
                      backgroundImage: "url(/features.png)",
                      backgroundPosition:
                        (i % 2 ? "right" : "left") +
                        " " +
                        (i > 1 ? "bottom" : "top"),
                    }}
                  />
                  <h3 className="text-xl mb-2">{title}</h3>
                  <p className="text-[15px]">{copy}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>
        <section id="how" className="wrap py-20 text-center">
          <h2>How it works</h2>
          <div className="grid md:grid-cols-3 gap-8 mt-10 relative">
            <div
              aria-hidden
              className="hidden md:block absolute top-11 left-[18%] right-[18%] border-t-2 border-dashed border-clay/30"
            />
            {[
              [
                "Join your class",
                "Create a student profile to see lessons and upcoming deadlines.",
              ],
              [
                "Learn by doing",
                "Read a dialogue, listen to the words and try them in an exercise.",
              ],
              [
                "Get feedback",
                "Review your answers, read teacher comments and try again.",
              ],
            ].map(([t, p], i) => (
              <motion.div
                key={t}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.35, delay: i * 0.08 }}
                className="relative group"
              >
                <span className="iconbox font-bold mx-auto mb-4 bg-cream border-2 border-clay/30 text-wine shadow-sm group-hover:scale-110 group-hover:bg-wine group-hover:text-cream transition-all duration-200">
                  0{i + 1}
                </span>
                <h3>{t}</h3>
                <p className="mt-2 max-w-xs mx-auto">{p}</p>
              </motion.div>
            ))}
          </div>
        </section>
        <motion.section
          id="teachers"
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="wrap rounded-3xl border border-clay/15 bg-[linear-gradient(135deg,#f3e5d6_0%,#e7d1bb_100%)] p-8 sm:p-14 grid md:grid-cols-2 gap-8 items-center shadow-[0_14px_38px_-18px_rgba(60,21,12,0.18)]"
        >
          <div>
            <span className="eyebrow">For educators</span>
            <h2 className="mt-2">A space for teachers</h2>
            <p className="mt-4">
              Plan lessons and follow your students’ progress from one
              classroom.
            </p>
            <Button className="mt-6" onClick={() => show(true)}>
              Explore the portals <ArrowRight />
            </Button>
          </div>
          <div className="stack !gap-3">
            {[
              "Share materials with each class",
              "Build quizzes and schedule exams",
              "Grade assignments and give personal feedback",
            ].map((t) => (
              <div
                className="actions flex-nowrap rounded-xl bg-cream/80 border border-sand px-4 py-3 text-sm font-semibold text-ink shadow-sm"
                key={t}
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-clay/15 text-clay">
                  <Check size={14} />
                </span>
                {t}
              </div>
            ))}
          </div>
        </motion.section>
        <section id="faq" className="wrap !max-w-3xl py-20">
          <h2 className="text-center mb-8">Frequently asked questions</h2>
          <div className="stack !gap-3">
            {[
              [
                "Can I start as a beginner?",
                "Yes. Start with introductions, then move through the guided lessons at your own pace.",
              ],
              [
                "How can I try both portals?",
                "Select Try demo and choose a role. To use the other portal, log out and sign in with the corresponding account.",
              ],
              [
                "Is my work saved?",
                "This preview keeps classroom data in your current tab. Files are temporary, and Fino uses sample responses.",
              ],
            ].map(([q, a]) => (
              <details
                key={q}
                className="rounded-2xl border border-sand bg-paper/70 px-5 py-4 group open:bg-cream open:border-clay/40 open:shadow-sm transition-all"
              >
                <summary className="row font-semibold cursor-pointer list-none">
                  {q}
                  <Plus className="shrink-0 text-clay group-open:rotate-45 transition-transform" />
                </summary>
                <p className="mt-3 text-sm">{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="bg-[radial-gradient(circle_at_50%_0%,#8c4022_0%,#581609_55%,#3c150c_100%)] text-cream text-center py-16 px-4">
          <DeutschHubMascot
            className="mx-auto mb-4"
            mode="badge"
            size="md"
            variant="celebrating"
            context="home"
            animation="idle"
            interactive
            showTooltip
          />
          <h2>Ready for your first lesson?</h2>
          <Button variant="light" size="lg" className="mt-6" asChild>
            <Link href="/signup">
              Sign up as a student <ArrowRight />
            </Link>
          </Button>
        </section>
      </main>
      <footer className="wrap row py-8">
        <Brand />
        <span className="muted">© 2026 DeutschHub</span>
        <Link className="font-semibold" href="/login">
          Log in
        </Link>
      </footer>
      <Modal title="Explore DeutschHub" open={demo} close={() => show(false)}>
        <DeutschHubMascot
          mode="compact"
          size="md"
          variant="welcome"
          context="home"
          animation="welcome"
          message="Hallo! Schön, dass du da bist!"
          subtext="Wähle ein Demo-Portal."
          className="mb-5"
        />
        <p className="text-center mb-5">
          Choose a portal to explore a sample classroom. No account needed.
        </p>
        <Demo />
      </Modal>
    </div>
  );
}
