"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import {
  MASCOT_ASSETS,
  MASCOT_MESSAGES,
  nextSessionGreeting,
  pickMessage,
  type MascotAnimation,
  type MascotContext,
  type MascotSize,
  type MascotVariant,
} from "@/lib/mascot";
import type { Role } from "@/lib/data";
import { cn } from "@/lib/utils";
import { Mascot } from "./mascot";
import { useHub } from "./provider";

const CONFETTI_PIECES = [
  { left: "8%", color: "#8e2020", tx: "-22px", rot: "190deg", delay: "0s" },
  { left: "16%", color: "#edae45", tx: "14px", rot: "250deg", delay: "0.06s" },
  { left: "24%", color: "#581609", tx: "-16px", rot: "210deg", delay: "0.1s" },
  { left: "34%", color: "#d9893b", tx: "24px", rot: "280deg", delay: "0.04s" },
  { left: "42%", color: "#fff0b4", tx: "-12px", rot: "160deg", delay: "0.12s" },
  { left: "51%", color: "#c2482c", tx: "18px", rot: "240deg", delay: "0.02s" },
  { left: "60%", color: "#edae45", tx: "-24px", rot: "260deg", delay: "0.08s" },
  { left: "68%", color: "#8e2020", tx: "12px", rot: "180deg", delay: "0.14s" },
  { left: "77%", color: "#f59943", tx: "-18px", rot: "230deg", delay: "0.05s" },
  { left: "85%", color: "#fff9f1", tx: "16px", rot: "200deg", delay: "0.11s" },
  { left: "92%", color: "#8c4022", tx: "-14px", rot: "220deg", delay: "0.07s" },
];

const BADGE_SIZES: Record<MascotSize, string> = {
  xs: "w-10",
  sm: "w-14",
  md: "w-20",
  lg: "w-28",
  hero: "w-32 sm:w-36",
};

const COMPACT_THUMB_SIZES: Record<MascotSize, string> = {
  xs: "w-16",
  sm: "w-24",
  md: "w-28 sm:w-36",
  lg: "w-36 sm:w-44",
  hero: "w-44 sm:w-56",
};

export function MascotConfetti({ active }: { active: boolean }) {
  const { mascotMotion } = useHub();
  if (!active || !mascotMotion) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-32 overflow-hidden rounded-2xl z-10"
    >
      {CONFETTI_PIECES.map((piece, i) => (
        <span
          key={i}
          className="mascot-confetti-piece absolute top-0 block size-2 rounded-[2px]"
          style={
            {
              left: piece.left,
              backgroundColor: piece.color,
              animationDelay: piece.delay,
              "--tx": piece.tx,
              "--rot": piece.rot,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

function MascotSparkles({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <>
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="mascot-sparkle pointer-events-none absolute -top-1.5 -right-1.5 size-4 fill-[#e99137]"
      >
        <path d="M7 1h2v5h5v2H9v5H7V8H2V6h5z" />
      </svg>
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="mascot-sparkle pointer-events-none absolute -bottom-1 -left-1.5 size-3 fill-[#f5c26b]"
        style={{ animationDelay: "1.4s" }}
      >
        <path d="M7 1h2v5h5v2H9v5H7V8H2V6h5z" />
      </svg>
    </>
  );
}

export function DeutschHubMascot({
  variant = "welcome",
  context = "dashboard",
  mode = "scene",
  size = "md",
  animation = "idle",
  interactive = false,
  message,
  subtext,
  showSpeech = false,
  showTooltip = false,
  confetti = false,
  priority = false,
  className,
}: {
  variant?: MascotVariant;
  context?: MascotContext;
  mode?: "scene" | "compact" | "badge";
  size?: MascotSize;
  animation?: MascotAnimation;
  interactive?: boolean;
  message?: string;
  subtext?: string;
  showSpeech?: boolean;
  showTooltip?: boolean;
  confetti?: boolean;
  priority?: boolean;
  className?: string;
}) {
  const { mascotMotion } = useHub();
  const asset = MASCOT_ASSETS[variant];
  const pool = MASCOT_MESSAGES[context];
  const [bubbleOpen, setBubbleOpen] = useState(showSpeech);
  const [msgIndex, setMsgIndex] = useState(0);
  const [cycled, setCycled] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const [confettiOn, setConfettiOn] = useState(confetti);
  const bubbleId = useId();

  useEffect(() => {
    setBubbleOpen(showSpeech);
  }, [showSpeech]);

  useEffect(() => {
    if (!confetti || !mascotMotion) {
      setConfettiOn(false);
      return;
    }
    setConfettiOn(true);
    const t = window.setTimeout(() => setConfettiOn(false), 2100);
    return () => window.clearTimeout(t);
  }, [confetti, mascotMotion]);

  const activeMessage =
    !cycled && message ? message : pickMessage(pool, msgIndex);
  const animateIdle = mascotMotion && animation !== "none";
  const idleClass = !animateIdle
    ? undefined
    : animation === "thinking"
      ? "mascot-think"
      : "mascot-float";

  function handleClick() {
    if (!interactive) return;
    setPulseKey((k) => k + 1);
    if (bubbleOpen) {
      setCycled(true);
      setMsgIndex((i) => (i + 1) % pool.length);
    } else {
      setBubbleOpen(true);
    }
  }

  const entrance =
    !mascotMotion || animation === "none"
      ? undefined
      : animation === "welcome" || animation === "celebrate"
        ? {
            initial: { opacity: 0.7, y: 12, scale: 0.96 },
            animate: { opacity: 1, y: 0, scale: 1 },
            transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
          }
        : {
            initial: { opacity: 0.8, y: 6 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.3 },
          };

  if (mode === "badge") {
    const core = (
      <span
        className={cn(
          "relative inline-flex items-center justify-center rounded-2xl transition-transform duration-200",
          interactive && "cursor-pointer group-hover:scale-105 group-active:scale-95",
          idleClass,
        )}
      >
        {animateIdle && (animation === "celebrate" || animation === "welcome") && (
          <MascotSparkles active />
        )}
        <Mascot
          mood={asset.svgMood}
          paused={!animateIdle}
          className={cn(BADGE_SIZES[size], "select-none")}
        />
      </span>
    );

    return (
      <motion.div
        {...entrance}
        className={cn("relative inline-flex flex-col items-center", className)}
      >
        <div className="relative group inline-flex items-center justify-center">
          {interactive ? (
            <button
              type="button"
              onClick={handleClick}
              aria-label={`DeutschHub Maskottchen · ${asset.label}`}
              aria-expanded={bubbleOpen}
              aria-controls={bubbleOpen ? bubbleId : undefined}
              className="rounded-2xl p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bc693f]"
            >
              <motion.span
                key={pulseKey}
                initial={pulseKey && mascotMotion ? { scale: 0.92 } : false}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 18 }}
                className="inline-flex"
              >
                {core}
              </motion.span>
            </button>
          ) : (
            core
          )}
          {interactive && showTooltip && !bubbleOpen && (
            <span
              aria-hidden
              className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-cream opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100 hidden sm:block z-20"
            >
              Klick mich!
            </span>
          )}
        </div>

        <AnimatePresence>
          {bubbleOpen && (
            <motion.div
              id={bubbleId}
              role="status"
              initial={mascotMotion ? { opacity: 0, y: 6, scale: 0.95 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={mascotMotion ? { opacity: 0, y: 4, scale: 0.96 } : undefined}
              transition={{ duration: 0.2 }}
              className="relative mt-2 max-w-[240px] rounded-xl border border-sand bg-cream px-3 py-2 text-center text-xs font-semibold text-ink shadow-md"
            >
              <span lang="de">{activeMessage}</span>
              {interactive && (
                <button
                  type="button"
                  aria-label="Nachricht schließen"
                  onClick={() => setBubbleOpen(false)}
                  className="ml-2 inline-flex align-middle text-ink/60 hover:text-wine"
                >
                  <X size={13} />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }

  if (mode === "compact") {
    return (
      <motion.div
        {...entrance}
        className={cn(
          "relative flex items-center gap-3.5 rounded-2xl border border-sand/90 bg-paper/90 p-3 sm:p-4 overflow-hidden min-w-0",
          interactive && "cursor-pointer hover:border-clay/50 hover:shadow-sm transition",
          className,
        )}
        onClick={interactive ? handleClick : undefined}
        role={interactive ? "button" : undefined}
        tabIndex={interactive ? 0 : undefined}
        onKeyDown={
          interactive
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleClick();
                }
              }
            : undefined
        }
        aria-label={interactive ? `DeutschHub Maskottchen · ${activeMessage}` : undefined}
      >
        <MascotConfetti active={confettiOn} />
        <div
          className={cn(
            "relative shrink-0 overflow-hidden rounded-xl border border-sand/80 bg-cream",
            asset.src ? cn(COMPACT_THUMB_SIZES[size], "aspect-[16/10]") : "p-2",
            animateIdle && animation === "thinking" && "mascot-think",
          )}
        >
          {asset.src ? (
            <img
              src={asset.src}
              alt={asset.alt}
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              className="h-full w-full object-cover"
              style={{ objectPosition: asset.focalPoint }}
            />
          ) : (
            <Mascot
              mood={asset.svgMood}
              paused={!animateIdle}
              className="w-12"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p lang="de" className="text-sm font-bold text-wine leading-snug">
            {activeMessage}
          </p>
          {subtext && <p className="muted !text-xs mt-0.5">{subtext}</p>}
          {interactive && (
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-clay">
              <Sparkles size={12} /> Tipp wechseln
            </span>
          )}
        </div>
      </motion.div>
    );
  }

  // mode === "scene": showcases the full supplied 16:9 DeutschHub illustration without cropping
  return (
    <motion.figure
      {...entrance}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-sand/90 bg-cream shadow-sm",
        className,
      )}
    >
      <MascotConfetti active={confettiOn} />
      <div
        className={cn(
          "relative aspect-[16/9] w-full overflow-hidden bg-[#f8e6d2]",
          interactive && "group cursor-pointer",
        )}
        onClick={interactive ? handleClick : undefined}
        role={interactive ? "button" : undefined}
        tabIndex={interactive ? 0 : undefined}
        onKeyDown={
          interactive
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleClick();
                }
              }
            : undefined
        }
        aria-label={interactive ? `DeutschHub Maskottchen · ${asset.label}` : undefined}
      >
        {asset.src ? (
          <img
            src={asset.src}
            alt={asset.alt}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className={cn(
              "h-full w-full object-cover transition-transform duration-500",
              interactive && "group-hover:scale-[1.02]",
              idleClass,
            )}
            style={{ objectPosition: asset.focalPoint }}
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-paper">
            <Mascot
              mood={asset.svgMood}
              paused={!animateIdle}
              className={cn("w-28", idleClass)}
            />
          </div>
        )}
        {animateIdle && (animation === "celebrate" || animation === "welcome") && (
          <div
            aria-hidden
            className="mascot-aura pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_55%_45%,rgba(245,153,67,0.22),transparent_62%)]"
          />
        )}
      </div>
      {(message || showSpeech || subtext) && (
        <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-sand/70 bg-cream px-4 py-3">
          <div className="min-w-0">
            <span lang="de" className="block text-sm font-bold text-wine">
              {activeMessage}
            </span>
            {subtext && <span className="block text-xs text-ink/70">{subtext}</span>}
          </div>
          {interactive && (
            <button
              type="button"
              onClick={() => {
                setCycled(true);
                setMsgIndex((i) => (i + 1) % pool.length);
              }}
              aria-label="Next greeting"
              title="Show next German greeting"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sand px-2.5 py-1 text-xs font-semibold text-wine hover:bg-paper"
            >
              <RefreshCw size={12} /> Next tip
            </button>
          )}
        </figcaption>
      )}
    </motion.figure>
  );
}

export function FloatingMascot({
  role,
  variant = "waving",
  context = "dashboard",
  subtle = false,
  onOpenChat,
}: {
  role: Role;
  variant?: MascotVariant;
  context?: MascotContext;
  subtle?: boolean;
  onOpenChat?: () => void;
}) {
  const { mascotMotion, setMascotMotion } = useHub();
  const [open, setOpen] = useState(false);
  const [msgIndex, setMsgIndex] = useState(0);
  const [greeting, setGreeting] = useState<string | null>(null);
  const [autoGreeting, setAutoGreeting] = useState(false);
  const [bounceKey, setBounceKey] = useState(0);
  const bubbleId = useId();
  const asset = MASCOT_ASSETS[variant];
  const messages = MASCOT_MESSAGES[context];

  // Auto-open a gentle German greeting once per tab session on desktop dashboards (student & learner only).
  useEffect(() => {
    if (subtle || context !== "dashboard" || window.innerWidth < 640) return;
    const seenKey = "dh.mascotWelcomeBubble." + role;
    try {
      if (sessionStorage.getItem(seenKey)) return;
      sessionStorage.setItem(seenKey, "1");
    } catch {
      return;
    }
    setGreeting(nextSessionGreeting(role));
    setAutoGreeting(true);
    setOpen(true);
  }, [subtle, context, role]);

  useEffect(() => {
    if (!autoGreeting || !open) return;
    const timer = window.setTimeout(() => {
      setOpen(false);
      setAutoGreeting(false);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [autoGreeting, open]);

  useEffect(() => {
    setMsgIndex(0);
    setGreeting(null);
  }, [context]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const currentText = greeting ?? pickMessage(messages, msgIndex);
  const animateIdle = mascotMotion;

  return (
    <div
      data-mascot-floating
      className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-20 flex flex-col items-end gap-2.5 max-w-[calc(100vw-1.5rem)] pointer-events-none"
    >
      <AnimatePresence>
        {open && (
          <motion.div
            id={bubbleId}
            role="region"
            aria-label="DeutschHub Maskottchen Nachricht"
            initial={mascotMotion ? { opacity: 0, y: 10, scale: 0.94 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={mascotMotion ? { opacity: 0, y: 8, scale: 0.95 } : undefined}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onMouseEnter={() => setAutoGreeting(false)}
            onFocusCapture={() => setAutoGreeting(false)}
            className="pointer-events-auto w-[min(calc(100vw-1.5rem),19rem)] overflow-hidden rounded-2xl border border-sand bg-cream shadow-xl"
          >
            {asset.src ? (
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#f8e6d2]">
                <img
                  src={asset.src}
                  alt={asset.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                  style={{ objectPosition: asset.focalPoint }}
                />
                <button
                  type="button"
                  aria-label="Nachricht schließen"
                  onClick={() => setOpen(false)}
                  className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-cream/95 text-ink shadow hover:bg-cream"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <div className="relative flex items-center justify-center bg-paper py-4">
                <Mascot
                  mood={asset.svgMood}
                  paused={!animateIdle}
                  className="w-20"
                />
                <button
                  type="button"
                  aria-label="Nachricht schließen"
                  onClick={() => setOpen(false)}
                  className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-cream text-ink shadow hover:bg-sand/40"
                >
                  <X size={15} />
                </button>
              </div>
            )}

            <div className="space-y-3 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p
                  lang="de"
                  className="text-sm font-bold leading-snug text-wine"
                >
                  {currentText}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setGreeting(null);
                      setMsgIndex((i) => (i + 1) % messages.length);
                      setBounceKey((k) => k + 1);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-sand px-2.5 py-1.5 text-xs font-semibold text-wine hover:bg-paper"
                  >
                    <RefreshCw size={12} /> Nächster Tipp
                  </button>
                  <button
                    type="button"
                    aria-label={
                      mascotMotion
                        ? "Animationen pausieren"
                        : "Animationen aktivieren"
                    }
                    aria-pressed={!mascotMotion}
                    title={
                      mascotMotion
                        ? "Animationen pausieren"
                        : "Animationen aktivieren"
                    }
                    onClick={() => setMascotMotion(!mascotMotion)}
                    className="grid size-7 place-items-center rounded-lg border border-sand text-ink/75 hover:bg-paper hover:text-wine"
                  >
                    {mascotMotion ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                </div>

                {onOpenChat && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenChat();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-wine px-2.5 py-1.5 text-xs font-semibold text-cream hover:bg-clay transition"
                  >
                    <MessageCircle size={13} />
                    Chat with Fino
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="group relative pointer-events-auto">
        {!open && (
          <span
            aria-hidden
            className="pointer-events-none absolute right-full top-1/2 mr-2.5 -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-cream opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100 hidden sm:block"
          >
            {subtle ? "DeutschHub Begleiter" : "Hallo! Klick mich!"}
          </span>
        )}
        <motion.button
          type="button"
          key={bounceKey}
          aria-label="DeutschHub Maskottchen"
          aria-expanded={open}
          aria-controls={open ? bubbleId : undefined}
          onClick={() => {
            setAutoGreeting(false);
            setBounceKey((k) => k + 1);
            setOpen((v) => !v);
          }}
          initial={mascotMotion ? { opacity: 0, scale: 0.85, y: 12 } : false}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          whileHover={mascotMotion ? { scale: 1.07, y: -2 } : undefined}
          whileTap={mascotMotion ? { scale: 0.94 } : undefined}
          transition={{ type: "spring", stiffness: 360, damping: 20 }}
          className={cn(
            "relative grid place-items-center rounded-full border-2 border-cream shadow-xl transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bc693f] focus-visible:outline-offset-2",
            subtle
              ? "size-11 sm:size-12 bg-cream/95 text-wine hover:bg-paper border-clay/35"
              : "size-12 sm:size-[60px] bg-wine hover:bg-clay",
          )}
        >
          {animateIdle && !subtle && !open && (
            <span
              aria-hidden
              className="mascot-aura pointer-events-none absolute -inset-1 rounded-full bg-clay/35 -z-10"
            />
          )}
          <span
            className={cn(
              "inline-flex items-center justify-center",
              animateIdle && !open && "mascot-float",
            )}
          >
            <Mascot
              mood={asset.svgMood}
              paused={!animateIdle || open}
              className={subtle ? "w-8 sm:w-9" : "w-9 sm:w-11"}
            />
          </span>
          {animateIdle && !subtle && !open && <MascotSparkles active />}
        </motion.button>
      </div>
    </div>
  );
}
