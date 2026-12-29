"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, RefreshCw, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Article = "der" | "die" | "das";

const WORDS: {
  article: Article;
  noun: string;
  english: string;
  example: string;
  exampleEn: string;
  hint: string;
}[] = [
  {
    article: "der",
    noun: "Bahnhof",
    english: "train station",
    example: "Ich gehe zum Bahnhof.",
    exampleEn: "I am going to the train station.",
    hint: "Masculine · used with mit dem Bahnhof",
  },
  {
    article: "die",
    noun: "Fahrkarte",
    english: "ticket",
    example: "Hast du die Fahrkarte?",
    exampleEn: "Do you have the ticket?",
    hint: "Feminine · plural: die Fahrkarten",
  },
  {
    article: "das",
    noun: "Fenster",
    english: "window",
    example: "Das Fenster ist offen.",
    exampleEn: "The window is open.",
    hint: "Neuter · plural: die Fenster",
  },
  {
    article: "der",
    noun: "Apfel",
    english: "apple",
    example: "Ich esse einen Apfel.",
    exampleEn: "I am eating an apple.",
    hint: "Masculine · accusative: einen Apfel",
  },
  {
    article: "die",
    noun: "Rechnung",
    english: "bill / receipt",
    example: "Die Rechnung, bitte!",
    exampleEn: "The bill, please!",
    hint: "Feminine · nouns ending in -ung take die",
  },
  {
    article: "das",
    noun: "Haus",
    english: "house",
    example: "Das Haus ist groß.",
    exampleEn: "The house is big.",
    hint: "Neuter · plural: die Häuser",
  },
];

const ARTICLE_STYLES: Record<Article, string> = {
  der: "bg-wine text-cream",
  die: "bg-clay text-cream",
  das: "bg-[#c9842c] text-cream",
};

function speakGerman(text: string, onEnd?: () => void) {
  if (
    typeof window === "undefined" ||
    !window.speechSynthesis ||
    !window.SpeechSynthesisUtterance
  ) {
    toast("Pronunciation preview only. German voice unavailable.", {
      id: "german-voice-fallback",
    });
    window.setTimeout(() => onEnd?.(), 600);
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = 0.85;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

export function WordOfDay({ className }: { className?: string }) {
  const [idx, setIdx] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const word = WORDS[idx];

  function play() {
    setSpeaking(true);
    speakGerman(`${word.article} ${word.noun}. ${word.example}`, () =>
      setSpeaking(false),
    );
  }

  return (
    <section
      className={cn(
        "card relative overflow-hidden flex flex-col gap-3",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-clay/10 blur-2xl"
      />
      <div className="row relative">
        <span className="eyebrow inline-flex items-center gap-1.5">
          <Sparkles size={13} /> Wort des Tages
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={play}
            aria-label={`Listen to ${word.article} ${word.noun}`}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg border border-sand px-2.5 py-1 text-xs font-semibold transition",
              speaking
                ? "bg-wine text-cream border-wine"
                : "bg-cream text-wine hover:bg-paper",
            )}
          >
            <Volume2 size={13} /> {speaking ? "Playing…" : "Listen"}
          </button>
          <button
            type="button"
            onClick={() => setIdx((i) => (i + 1) % WORDS.length)}
            aria-label="Next word"
            className="grid size-7 place-items-center rounded-lg border border-sand bg-cream text-ink/75 hover:bg-paper hover:text-wine"
          >
            <RefreshCw size={12} />
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={word.noun}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="space-y-2 relative"
        >
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span
              lang="de"
              className={cn(
                "rounded-lg px-2.5 py-0.5 text-sm font-bold tracking-wide",
                ARTICLE_STYLES[word.article],
              )}
            >
              {word.article}
            </span>
            <strong lang="de" className="text-2xl tracking-tight text-ink">
              {word.noun}
            </strong>
            <span className="text-sm text-ink/65">— {word.english}</span>
          </div>
          <div className="tile !py-2.5 !px-3.5 text-sm">
            <p lang="de" className="font-semibold text-wine">
              “{word.example}”
            </p>
            <p className="text-xs text-ink/65 mt-0.5">{word.exampleEn}</p>
          </div>
          <p className="text-xs text-clay font-medium">{word.hint}</p>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

const PHRASES = [
  { de: "Hallo!", en: "Hello!", tip: "Friendly greeting anytime" },
  { de: "Guten Morgen!", en: "Good morning!", tip: "Used before noon" },
  { de: "Wie geht's?", en: "How are you?", tip: "Casual check-in" },
  { de: "Danke schön!", en: "Thank you!", tip: "Polite everyday thanks" },
  { de: "Bis bald!", en: "See you soon!", tip: "Warm goodbye" },
];

export function PhraseBar() {
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const active = PHRASES[selected];

  function choose(i: number) {
    setSelected(i);
    setPlaying(true);
    speakGerman(PHRASES[i].de, () => setPlaying(false));
  }

  return (
    <section
      aria-label="Try German phrases"
      className="wrap py-7 sm:py-9 border-b border-clay/15"
    >
      <div className="rounded-2xl border border-sand bg-paper/85 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4 justify-between shadow-[0_6px_20px_-10px_rgba(60,21,12,0.12)]">
        <div className="min-w-0">
          <span className="eyebrow inline-flex items-center gap-1.5">
            <Volume2 size={13} /> Tap to hear German
          </span>
          <div className="flex flex-wrap gap-2 mt-2.5">
            {PHRASES.map((p, i) => (
              <button
                key={p.de}
                type="button"
                lang="de"
                onClick={() => choose(i)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-semibold border transition duration-200",
                  selected === i
                    ? "bg-wine text-cream border-wine shadow-sm scale-[1.03]"
                    : "bg-cream text-wine border-sand hover:border-clay/50 hover:bg-white",
                )}
              >
                {p.de}
              </button>
            ))}
          </div>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={active.de}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.18 }}
            className="flex items-center gap-3 rounded-xl border border-sand/90 bg-cream px-4 py-2.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => choose(selected)}
              aria-label={`Pronounce ${active.de}`}
              className={cn(
                "grid size-9 place-items-center rounded-full transition",
                playing
                  ? "bg-clay text-cream scale-105"
                  : "bg-clay/10 text-clay hover:bg-clay/20",
              )}
            >
              <Volume2 size={17} />
            </button>
            <div>
              <strong className="block text-sm text-ink">
                <span lang="de">{active.de}</span>{" "}
                <span className="font-normal text-ink/60">· {active.en}</span>
              </strong>
              <span className="block text-xs text-ink/65">{active.tip}</span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
