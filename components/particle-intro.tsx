"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "./brand";
import { ParticleIntroCanvas } from "./particle-intro-canvas";
import { useHub } from "./provider";

type Stage = 0 | 1 | 2;

export function ParticleIntro({
  replaySignal = 0,
  onDone,
}: {
  replaySignal?: number;
  onDone?: () => void;
}) {
  const { mascotMotion } = useHub();
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>(0);
  const [canvasHeight, setCanvasHeight] = useState(320);

  useEffect(() => {
    const updateH = () => {
      setCanvasHeight(
        Math.max(220, Math.min(360, Math.floor(window.innerHeight * 0.42))),
      );
    };
    updateH();
    window.addEventListener("resize", updateH);
    return () => window.removeEventListener("resize", updateH);
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced || !mascotMotion) return;
    setStage(0);
    setOpen(true);
  }, [mascotMotion]);

  useEffect(() => {
    if (replaySignal <= 0) return;
    setStage(0);
    setOpen(true);
  }, [replaySignal]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const t1 = window.setTimeout(() => setStage(1), 1100);
    const t2 = window.setTimeout(() => setStage(2), 3850);
    const t3 = window.setTimeout(() => {
      setOpen(false);
      onDone?.();
    }, 4700);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setOpen(false);
        onDone?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onDone]);

  const skip = () => {
    setOpen(false);
    onDone?.();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="DeutschHub welcome intro"
          initial={{ opacity: 1 }}
          animate={{ opacity: stage === 2 ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden px-4"
          style={{
            background:
              "radial-gradient(ellipse 95% 68% at 50% 62%, #682414 0%, #3a120a 36%, #1d0704 68%, #0d0302 100%)",
          }}
        >
          <motion.div
            aria-hidden
            animate={{
              rotate: [-4, 4],
              opacity: stage === 2 ? 0 : [0.22, 0.34, 0.24],
            }}
            transition={{ duration: 4.5, ease: "easeInOut" }}
            className="pointer-events-none absolute -top-[18%] left-1/2 -translate-x-1/2 w-[150vw] h-[110vh] blur-2xl"
            style={{
              background:
                "conic-gradient(from 165deg at 50% 58%, transparent 0deg, rgba(255,198,108,0.18) 12deg, transparent 26deg, rgba(255,152,68,0.14) 38deg, transparent 52deg, rgba(255,216,136,0.16) 66deg, transparent 84deg)",
            }}
          />

          <motion.div
            aria-hidden
            animate={{
              scale: stage === 1 ? 1.12 : 1,
              opacity: stage === 2 ? 0 : 0.6,
            }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            className="pointer-events-none absolute bottom-[12%] left-1/2 -translate-x-1/2 w-[min(92vw,960px)] h-[240px] rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(255,190,94,0.42) 0%, rgba(212,84,38,0.18) 52%, transparent 78%)",
            }}
          />

          <motion.svg
            aria-hidden
            viewBox="0 0 1440 220"
            preserveAspectRatio="xMidYMax slice"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: stage === 2 ? 0 : 0.2, y: 0 }}
            transition={{ duration: 1.1, ease: "easeOut" }}
            className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-[150px] sm:h-[210px] fill-[#120402]"
          >
            <path d="M0 220 L0 185 L85 185 L85 170 L140 170 L140 188 L220 188 L220 164 L255 164 L255 186 L340 186 L340 176 L410 176 L410 190 L520 190 L520 132 L548 132 L548 106 L588 106 L588 94 L622 94 L622 86 L678 86 L678 68 L700 68 L700 54 L740 54 L740 68 L762 68 L762 86 L818 86 L818 94 L852 94 L852 106 L892 106 L892 132 L920 132 L920 190 L1020 190 L1020 174 L1090 174 L1090 186 L1120 186 L1120 112 L1126 112 L1126 84 C1114 80 1114 60 1126 56 L1126 16 L1132 16 L1132 56 C1144 60 1144 80 1132 84 L1132 112 L1138 112 L1138 186 L1200 186 L1200 170 L1280 170 L1280 185 L1440 185 L1440 220 Z" />
            <g fill="#5b1e0f" opacity="0.55">
              <rect x="615" y="108" width="14" height="78" rx="1" />
              <rect x="650" y="108" width="14" height="78" rx="1" />
              <rect x="688" y="108" width="14" height="78" rx="1" />
              <rect x="738" y="108" width="14" height="78" rx="1" />
              <rect x="776" y="108" width="14" height="78" rx="1" />
              <rect x="811" y="108" width="14" height="78" rx="1" />
            </g>
          </motion.svg>

          <svg
            aria-hidden
            className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.045] mix-blend-screen"
          >
            <filter id="dh-film-grain">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.82"
                numOctaves="2"
                stitchTiles="stitch"
              />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#dh-film-grain)" />
          </svg>

          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: stage === 2 ? 0 : 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="absolute top-6 right-6 sm:right-10 z-20"
          >
            <button
              type="button"
              onClick={skip}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#ffe8c4]/25 bg-black/25 backdrop-blur-md px-4 py-2 text-xs font-medium tracking-wide text-[#fff4e8]/90 hover:border-[#ffd37a] hover:bg-[#ffd37a]/15 hover:text-[#fffdf7] transition-all"
            >
              Skip intro
              <ArrowRight className="size-3.5" />
            </button>
          </motion.div>

          <div className="relative z-10 w-full max-w-6xl flex flex-col items-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.72, y: 12 }}
              animate={{
                opacity: stage === 2 ? 0 : 1,
                scale: stage === 2 ? 0.92 : 1,
                y: 0,
              }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="relative mb-2 flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20"
            >
              <motion.div
                aria-hidden
                animate={{ rotate: 360 }}
                transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-full"
                style={{
                  border: "1px solid rgba(255, 224, 150, 0.22)",
                  borderTopColor: "rgba(255, 238, 190, 0.78)",
                  boxShadow: "0 0 28px rgba(255, 180, 78, 0.22)",
                }}
              />
              <BrandMark
                inverted
                className="w-9 h-9 sm:w-11 sm:h-11 drop-shadow-[0_0_24px_rgba(255,180,82,0.7)]"
              />
            </motion.div>

            <ParticleIntroCanvas
              text="DeutschHub"
              height={canvasHeight}
              dispersed={stage === 2}
            />

            <motion.div
              aria-hidden
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{
                scaleX: stage === 1 ? 1 : 0,
                opacity: stage === 1 ? 1 : 0,
              }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="h-[2px] w-48 sm:w-72 rounded-full -mt-5 sm:-mt-7 shadow-[0_0_16px_rgba(255,198,108,0.5)]"
              style={{
                background:
                  "linear-gradient(90deg, transparent 0%, #3c150c 14%, #d14226 44%, #ffbe58 76%, #fff4d6 100%)",
              }}
            />

            <motion.p
              lang="de"
              initial={{ opacity: 0, y: 12, letterSpacing: "0.34em" }}
              animate={{
                opacity: stage === 1 ? 1 : 0,
                y: stage === 1 ? 0 : 10,
                letterSpacing: stage === 1 ? "0.24em" : "0.34em",
              }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 text-[11px] sm:text-xs font-semibold uppercase text-[#ffe8cb]/90 text-center"
            >
              Dein Weg zu <span className="text-[#ffd37a]">Deutsch A1</span>
            </motion.p>
          </div>

          <div className="absolute bottom-7 inset-x-0 flex flex-col items-center gap-3 z-20 px-6">
            <div className="w-40 sm:w-52 h-[2px] rounded-full bg-[#fff4e8]/15 overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 3.9, ease: "linear" }}
                style={{ transformOrigin: "left" }}
                className="h-full w-full bg-[linear-gradient(90deg,#c93e23,#ff9f48,#fff3d2)] shadow-[0_0_10px_rgba(255,204,108,0.7)]"
              />
            </div>
            <p className="text-[11px] tracking-wide text-[#ffe8cb]/45">
              Move cursor for parallax &amp; swirl · Click for shockwave · Esc to skip
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
