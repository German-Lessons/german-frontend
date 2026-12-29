"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, CirclePlay, Menu, X, Plus } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Demo } from "@/components/demo";
import { Mascot } from "@/components/mascot";
import "./home.css";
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
    [menu, toggle] = useState(false);
  return (
    <div className="home bg-cream">
      <header className="sticky top-0 z-30 bg-cream/95 backdrop-blur border-b border-clay/15">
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
            <span className="speech" lang="de">
              Hallo!
            </span>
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
        <section
          id="features"
          className="bg-[#f6ede3] border-y border-clay/15 py-12 lg:py-14"
        >
          <div className="wrap">
            <div className="flex gap-3 sm:gap-5 items-center justify-center text-center mb-8">
              <Stars />
              <h2>Everything you need to learn</h2>
              <span className="-scale-x-100">
                <Stars />
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {features.map(([title, copy], i) => (
                <article
                  className="card text-center transition duration-200 hover:-translate-y-1 hover:shadow-md"
                  key={title}
                >
                  <div
                    aria-hidden
                    className="mx-auto w-20 h-20 mb-3 bg-[length:200%_200%]"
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
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="how" className="wrap py-20 text-center">
          <h2>How it works</h2>
          <div className="grid md:grid-cols-3 gap-10 mt-10">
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
              <div key={t}>
                <span className="iconbox font-bold mx-auto mb-4">0{i + 1}</span>
                <h3>{t}</h3>
                <p className="mt-2 max-w-xs mx-auto">{p}</p>
              </div>
            ))}
          </div>
        </section>
        <section
          id="teachers"
          className="wrap rounded-2xl bg-[#edddcc] p-8 sm:p-14 grid md:grid-cols-2 gap-8 items-center"
        >
          <div>
            <h2>A space for teachers</h2>
            <p className="mt-4">
              Plan lessons and follow your students’ progress from one
              classroom.
            </p>
            <Button className="mt-6" onClick={() => show(true)}>
              Explore the portals <ArrowRight />
            </Button>
          </div>
          <div className="stack">
            {[
              "Share materials with each class",
              "Build quizzes and schedule exams",
              "Grade assignments and give personal feedback",
            ].map((t) => (
              <div className="actions flex-nowrap" key={t}>
                <Check className="text-clay shrink-0" />
                {t}
              </div>
            ))}
          </div>
        </section>
        <section id="faq" className="wrap !max-w-3xl py-20">
          <h2 className="text-center mb-8">Frequently asked questions</h2>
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
            <details key={q} className="border-b border-sand py-5 group">
              <summary className="row font-semibold cursor-pointer list-none">
                {q}
                <Plus className="group-open:rotate-45 transition-transform" />
              </summary>
              <p className="mt-3">{a}</p>
            </details>
          ))}
        </section>
        <section className="bg-wine text-cream text-center py-14 px-4">
          <Mascot className="mx-auto mb-4" mood="star" />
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
        <Mascot className="w-20 mx-auto" />
        <p className="text-center my-5">
          Choose a portal to explore a sample classroom. No account needed.
        </p>
        <Demo />
      </Modal>
    </div>
  );
}
