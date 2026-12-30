"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles, Type } from "lucide-react";
import { useHub } from "./provider";

interface Particle {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  size: number;
  baseSize: number;
  colorIdx: number;
  spring: number;
  friction: number;
  phase: number;
  swirl: number;
  life: number;
  exiting: boolean;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  colorIdx: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

export const PARTICLE_PRESETS = [
  "DeutschHub",
  "Hallo!",
  "Guten Tag!",
  "Deutsch A1",
  "Los geht's!",
  "Willkommen!",
];

// Luminous warm sunset / German-flag-inspired palette for dark espresso canvas
const ESPRESSO_PALETTE: { core: string; glow: string }[] = [
  { core: "#FFF7EC", glow: "rgba(255, 224, 178, 0.52)" }, // warm cream
  { core: "#FFD37A", glow: "rgba(255, 198, 92, 0.56)" },  // sunlit gold
  { core: "#FF9142", glow: "rgba(255, 128, 52, 0.52)" },  // brand flame orange
  { core: "#E25C2A", glow: "rgba(218, 80, 34, 0.45)" },   // terracotta ember
  { core: "#C93E23", glow: "rgba(181, 55, 32, 0.4)" },    // German crimson
];

// Rich warm ink palette for light cream canvas
const CREAM_PALETTE: { core: string; glow: string }[] = [
  { core: "#3C150C", glow: "rgba(60, 21, 12, 0.22)" },
  { core: "#6E2314", glow: "rgba(110, 35, 20, 0.22)" },
  { core: "#B53720", glow: "rgba(181, 55, 32, 0.24)" },
  { core: "#C95F28", glow: "rgba(201, 95, 40, 0.24)" },
  { core: "#DA8B2A", glow: "rgba(218, 139, 42, 0.26)" },
];

function createSpriteAtlas(palette: { core: string; glow: string }[]) {
  return palette.map(({ core, glow }) => {
    const s = 32;
    const c = document.createElement("canvas");
    c.width = s;
    c.height = s;
    const gctx = c.getContext("2d");
    if (gctx) {
      // Crisp bright pinpoint core with tight subtle halo (never muddy/blobby!)
      const grad = gctx.createRadialGradient(
        s / 2,
        s / 2,
        0,
        s / 2,
        s / 2,
        s / 2,
      );
      grad.addColorStop(0, core);
      grad.addColorStop(0.24, core);
      grad.addColorStop(0.46, glow);
      grad.addColorStop(0.76, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, s, s);
    }
    return c;
  });
}

function shuffleInPlace<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function ParticleText({
  text,
  theme = "espresso",
  height = 240,
  dispersed = false,
  className = "",
  densityScale = 1,
  initialBurst = "vortex",
  showAmbient = true,
  fontScale = 0.6,
  forceMotion = false,
}: {
  text: string;
  theme?: "espresso" | "cream";
  height?: number;
  dispersed?: boolean;
  className?: string;
  densityScale?: number;
  initialBurst?: "vortex" | "center" | "gentle";
  showAmbient?: boolean;
  fontScale?: number;
  forceMotion?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const textRef = useRef(text);
  const dispersedRef = useRef(dispersed);
  const morphRef = useRef<((nextText: string, burst?: boolean) => void) | null>(
    null,
  );
  const { mascotMotion } = useHub();

  useEffect(() => {
    dispersedRef.current = dispersed;
    if (dispersed) {
      const canvas = canvasRef.current;
      const cx = (canvas?.clientWidth || 720) / 2;
      const cy = height / 2;
      for (const p of particlesRef.current) {
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dist = Math.max(12, Math.sqrt(dx * dx + dy * dy));
        const speed = 4 + Math.random() * 14;
        p.vx += (dx / dist) * speed + (Math.random() - 0.5) * 4;
        p.vy += (dy / dist) * speed - 2.5 + (Math.random() - 0.5) * 4;
      }
    }
  }, [dispersed, height]);

  useEffect(() => {
    if (textRef.current !== text) {
      textRef.current = text;
      morphRef.current?.(text, true);
    }
  }, [text]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const animateEnabled = forceMotion
      ? !prefersReduced
      : mascotMotion && !prefersReduced;

    const palette = theme === "espresso" ? ESPRESSO_PALETTE : CREAM_PALETTE;
    const sprites = createSpriteAtlas(palette);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let rafId = 0;
    let isVisible = true;
    let width = Math.max(260, canvas.parentElement?.clientWidth || 720);
    let time = 0;
    const shockwaves: Shockwave[] = [];
    let motes: AmbientMote[] = [];

    const mouse = { x: -9999, y: -9999, radius: theme === "espresso" ? 115 : 100 };

    const sizeCanvas = () => {
      width = Math.max(260, canvas.parentElement?.clientWidth || 720);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      motes = showAmbient
        ? Array.from({ length: width < 520 ? 18 : 34 }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.28,
            vy: -0.18 - Math.random() * 0.35,
            r: 0.9 + Math.random() * 1.9,
            phase: Math.random() * Math.PI * 2,
            colorIdx: Math.floor(Math.random() * 3),
          }))
        : [];
    };

    const sampleTargets = (rawText: string) => {
      const clean = rawText.trim() || "DeutschHub";
      const off = document.createElement("canvas");
      const offCtx = off.getContext("2d", { willReadFrequently: true });
      if (!offCtx) return [];

      off.width = Math.floor(width);
      off.height = Math.floor(height);

      let fontSize = Math.min(Math.floor(height * fontScale), 150);
      const fontFamily = '"Inter Variable", Inter, system-ui, sans-serif';
      offCtx.font = `900 ${fontSize}px ${fontFamily}`;
      const measured = offCtx.measureText(clean).width;
      const maxW = width * 0.88;
      if (measured > maxW && measured > 0) {
        fontSize = Math.max(26, Math.floor(fontSize * (maxW / measured)));
      }

      offCtx.clearRect(0, 0, off.width, off.height);
      offCtx.font = `900 ${fontSize}px ${fontFamily}`;
      offCtx.textAlign = "center";
      offCtx.textBaseline = "middle";
      offCtx.fillStyle = "#ffffff";
      offCtx.fillText(clean, off.width / 2, off.height / 2);

      const img = offCtx.getImageData(0, 0, off.width, off.height).data;
      // Clean adaptive step gives crisp, legible, glittering star-point typography (never overlapping blobs!)
      const baseStep = width < 480 ? 3.8 : width < 900 ? 4.2 : 4.6;
      const step = Math.max(3.5, baseStep / densityScale);
      const targets: { x: number; y: number; colorIdx: number }[] = [];

      for (let y = 0; y < off.height; y += step) {
        for (let x = 0; x < off.width; x += step) {
          const px = Math.floor(x);
          const py = Math.floor(y);
          const alpha = img[(py * off.width + px) * 4 + 3];
          if (alpha > 128) {
            // Subtle organic jitter eliminates the stiff LED dot-matrix look while keeping crisp edges
            const jx = x + (Math.random() - 0.5) * step * 0.36;
            const jy = y + (Math.random() - 0.5) * step * 0.36;
            const gradRatio = Math.min(
              0.999,
              Math.max(0, (x / Math.max(1, off.width)) * 0.85 + (y / Math.max(1, off.height)) * 0.15),
            );
            const colorIdx = Math.min(
              palette.length - 1,
              Math.floor(gradRatio * palette.length),
            );
            targets.push({ x: jx, y: jy, colorIdx });
          }
        }
      }

      const maxParticles = width < 520 ? 1100 : 2600;
      if (targets.length > maxParticles) {
        shuffleInPlace(targets);
        return targets.slice(0, maxParticles);
      }
      return targets;
    };

    const morphTo = (nextText: string, isMorph = false) => {
      const targets = sampleTargets(nextText);
      shuffleInPlace(targets);
      const existing = particlesRef.current.filter((p) => !p.exiting);
      const next: Particle[] = [];
      const cx = width / 2;
      const cy = height / 2;

      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        const reuse = existing[i];
        if (reuse && isMorph) {
          // Smooth swirling handoff from previous phrase into the next!
          const dx = reuse.x - cx;
          const dy = reuse.y - cy;
          const dist = Math.max(18, Math.sqrt(dx * dx + dy * dy));
          const swirlSpeed = 2.5 + Math.random() * 4.5;
          reuse.baseX = t.x;
          reuse.baseY = t.y;
          reuse.colorIdx = t.colorIdx;
          reuse.vx += (-dy / dist) * swirlSpeed * reuse.swirl + (Math.random() - 0.5) * 2.2;
          reuse.vy += (dx / dist) * swirlSpeed * reuse.swirl + (Math.random() - 0.5) * 2.2;
          reuse.exiting = false;
          reuse.life = 1;
          next.push(reuse);
        } else {
          // Dramatic entrance origin (spiral vortex, center bloom, or gentle settle)
          let sx = t.x;
          let sy = t.y;
          if (animateEnabled) {
            if (initialBurst === "vortex") {
              const angle = Math.random() * Math.PI * 2;
              const dist = Math.max(width, height) * (0.28 + Math.random() * 0.42);
              sx = cx + Math.cos(angle) * dist;
              sy = cy + Math.sin(angle) * dist;
            } else if (initialBurst === "center") {
              sx = cx + (Math.random() - 0.5) * 50;
              sy = cy + (Math.random() - 0.5) * 50;
            } else {
              sx = t.x + (Math.random() - 0.5) * 140;
              sy = t.y + (Math.random() - 0.5) * 90;
            }
          }
          const baseSize = 1.05 + Math.random() * 0.72;
          next.push({
            x: sx,
            y: sy,
            baseX: t.x,
            baseY: t.y,
            vx: animateEnabled && initialBurst === "vortex" ? (Math.random() - 0.5) * 6 : 0,
            vy: animateEnabled && initialBurst === "vortex" ? (Math.random() - 0.5) * 6 : 0,
            size: baseSize,
            baseSize,
            colorIdx: t.colorIdx,
            spring: 0.068 + Math.random() * 0.048,
            friction: 0.78 + Math.random() * 0.075,
            phase: Math.random() * Math.PI * 2,
            swirl: Math.random() > 0.5 ? 1 : -1,
            life: isMorph ? 0.15 : 1,
            exiting: false,
          });
        }
      }

      // Gracefully scatter any surplus particles from the longer previous word
      if (isMorph && existing.length > targets.length) {
        for (let i = targets.length; i < existing.length; i++) {
          const p = existing[i];
          const angle = Math.random() * Math.PI * 2;
          p.exiting = true;
          p.vx += Math.cos(angle) * (2 + Math.random() * 4);
          p.vy += Math.sin(angle) * (2 + Math.random() * 4) - 1;
          next.push(p);
        }
      }

      particlesRef.current = next;
      if (isMorph && animateEnabled) {
        shockwaves.push({
          x: cx,
          y: cy,
          r: 12,
          maxR: Math.max(width * 0.42, 220),
          alpha: theme === "espresso" ? 0.42 : 0.25,
        });
      }
      if (!animateEnabled) drawStatic();
    };

    morphRef.current = morphTo;

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      const list = particlesRef.current;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.exiting) continue;
        ctx.fillStyle = palette[p.colorIdx].core;
        ctx.beginPath();
        ctx.arc(p.baseX, p.baseY, p.baseSize, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const renderFrame = () => {
      if (!isVisible) {
        rafId = 0;
        return;
      }

      time += 0.025;
      ctx.clearRect(0, 0, width, height);

      // Ambient drifting golden embers for depth
      if (showAmbient) {
        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          m.x += m.vx + Math.sin(time * 0.6 + m.phase) * 0.14;
          m.y += m.vy;
          if (m.y < -12) {
            m.y = height + 12;
            m.x = Math.random() * width;
          }
          if (m.x < -12) m.x = width + 12;
          if (m.x > width + 12) m.x = -12;

          const pulse = 0.22 + (Math.sin(time * 1.4 + m.phase) * 0.5 + 0.5) * 0.45;
          ctx.globalAlpha = theme === "espresso" ? pulse : pulse * 0.55;
          const r = m.r * 2.5;
          ctx.drawImage(sprites[m.colorIdx], m.x - r, m.y - r, r * 2, r * 2);
        }
        ctx.globalAlpha = 1;
      }

      // Expanding golden shockwave rings on click / phrase morph
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.09 + 2;
        sw.alpha *= 0.92;
        if (sw.alpha < 0.015 || sw.r >= sw.maxR) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.strokeStyle =
          theme === "espresso"
            ? `rgba(255, 200, 110, ${sw.alpha})`
            : `rgba(181, 55, 32, ${sw.alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      const list = particlesRef.current;
      const rSq = mouse.radius * mouse.radius;
      const isDispersed = dispersedRef.current;

      // Keep source-over for crisp readable letters (avoid washed-out additive blobs!)
      ctx.globalCompositeOperation = "source-over";

      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];

        if (p.exiting) {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.life -= 0.032;
          if (p.life <= 0.02) {
            list.splice(i, 1);
            continue;
          }
        } else if (isDispersed) {
          p.vx *= 0.985;
          p.vy *= 0.985;
          p.x += p.vx;
          p.y += p.vy;
          p.life = Math.max(0, p.life - 0.024);
        } else {
          // Gentle alive breathing shimmer on settled letters
          const driftX = Math.cos(time + p.phase) * 0.3;
          const driftY = Math.sin(time * 1.15 + p.phase) * 0.35;

          const mdx = mouse.x - p.x;
          const mdy = mouse.y - p.y;
          const distSq = mdx * mdx + mdy * mdy;

          if (distSq < rSq && distSq > 0.2) {
            const dist = Math.sqrt(distSq);
            const force = (mouse.radius - dist) / mouse.radius;
            const nx = mdx / dist;
            const ny = mdy / dist;
            // Radial push + subtle tangential swirl = liquid gold feel
            p.vx -= nx * force * 6.8 + ny * force * 2.6 * p.swirl;
            p.vy -= ny * force * 6.8 - nx * force * 2.6 * p.swirl;
          }

          p.vx += (p.baseX + driftX - p.x) * p.spring;
          p.vy += (p.baseY + driftY - p.y) * p.spring;
          p.vx *= p.friction;
          p.vy *= p.friction;
          p.x += p.vx;
          p.y += p.vy;
          p.life = Math.min(1, p.life + 0.06);
        }

        // Settled letters render as razor-sharp glittering constellation dots;
        // fast-moving particles (cursor swirl / click burst / morph) light up with a golden glow halo!
        const speed = Math.min(14, Math.abs(p.vx) + Math.abs(p.vy));
        const twinkle = 0.78 + Math.sin(time * 2.4 + p.phase) * 0.2;
        const isMoving = speed > 1.35 || p.exiting || isDispersed;

        if (isMoving) {
          const glowR = (p.baseSize + Math.min(1.6, speed * 0.14)) * 2.55;
          ctx.globalAlpha = p.life * (theme === "espresso" ? Math.min(0.95, 0.55 + speed * 0.04) : 0.75);
          const sprite =
            theme === "espresso" && speed > 3.8 ? sprites[1] : sprites[p.colorIdx];
          ctx.drawImage(sprite, p.x - glowR, p.y - glowR, glowR * 2, glowR * 2);
        }

        ctx.globalAlpha = p.life * (theme === "espresso" ? Math.min(1, twinkle + speed * 0.025) : 0.96);
        ctx.fillStyle =
          theme === "espresso" && speed > 4.2
            ? "#FFF7EC"
            : palette[p.colorIdx].core;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.baseSize + Math.min(0.55, speed * 0.04), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      rafId = requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (animateEnabled && isVisible && !rafId) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };

    const handlePointerLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!animateEnabled) return;
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      shockwaves.push({
        x: cx,
        y: cy,
        r: 8,
        maxR: Math.max(200, Math.min(width * 0.45, 340)),
        alpha: theme === "espresso" ? 0.6 : 0.35,
      });
      for (const p of particlesRef.current) {
        if (p.exiting) continue;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dist = Math.max(14, Math.sqrt(dx * dx + dy * dy));
        const power = Math.min(26, 1100 / dist);
        p.vx += (dx / dist) * power + (Math.random() - 0.5) * 4;
        p.vy += (dy / dist) * power + (Math.random() - 0.5) * 4;
      }
    };

    const handleResize = () => {
      sizeCanvas();
      morphTo(textRef.current, false);
    };

    const handleVisibility = () => {
      isVisible = !document.hidden;
      if (isVisible) startLoop();
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting) && !document.hidden;
        if (isVisible) startLoop();
      },
      { threshold: 0.05 },
    );

    sizeCanvas();
    morphTo(textRef.current, false);
    if (animateEnabled) startLoop();
    else drawStatic();

    io.observe(canvas);
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    canvas.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      morphRef.current = null;
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [theme, height, densityScale, initialBurst, showAmbient, fontScale, mascotMotion, forceMotion]);

  return (
    <div className={`relative w-full select-none ${className}`}>
      <span className="sr-only">{text}</span>
      <canvas
        ref={canvasRef}
        aria-hidden
        className="block w-full touch-none cursor-crosshair"
        style={{ height }}
      />
    </div>
  );
}

export function ParticleTextSection({
  onReplayIntro,
}: {
  onReplayIntro?: () => void;
}) {
  const [particleMode, setParticleMode] = useState(true);
  const [autoMorph, setAutoMorph] = useState(true);
  const [phrase, setPhrase] = useState("DeutschHub");
  const [custom, setCustom] = useState("");
  const { mascotMotion } = useHub();

  // Gentle auto-morph showcase when enabled and motion is on
  useEffect(() => {
    if (!particleMode || !autoMorph || !mascotMotion || custom.trim()) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setPhrase((prev) => {
        const idx = PARTICLE_PRESETS.indexOf(prev);
        return PARTICLE_PRESETS[(idx + 1) % PARTICLE_PRESETS.length];
      });
    }, 3600);
    return () => window.clearInterval(timer);
  }, [particleMode, autoMorph, mascotMotion, custom]);

  return (
    <section
      aria-label="Interactive German particle text showcase"
      className="bg-[#f6ede3] border-b border-clay/15 py-10 lg:py-14"
    >
      <div className="wrap">
        <div
          className="relative rounded-[30px] border border-[#f2a05c]/25 overflow-hidden shadow-[0_24px_60px_-24px_rgba(34,11,7,0.65)]"
          style={{
            background:
              "radial-gradient(ellipse 75% 65% at 50% 42%, #592013 0%, #34110a 56%, #1c0804 100%)",
          }}
        >
          {/* Subtle top German tricolor hairline shimmer */}
          <div
            aria-hidden
            className="h-[3px] w-full"
            style={{
              background:
                "linear-gradient(90deg, #1a0b07 0%, #3c150c 22%, #c93e23 48%, #edae45 78%, #ffd37a 100%)",
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 sm:px-7 py-3.5 border-b border-[#fff4e8]/10 bg-black/15">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#fff4e8]/95">
              <Sparkles className="size-4 text-[#ffd37a]" />
              <span>DeutschHub Live Morph</span>
              <span className="hidden sm:inline-flex rounded-full bg-[#ffd37a]/15 border border-[#ffd37a]/30 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#ffd37a]">
                A1
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onReplayIntro && (
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#fff4e8]/20 bg-[#fff4e8]/10 px-3 py-1.5 text-xs font-semibold text-[#fff4e8] hover:bg-[#fff4e8]/20 transition-colors"
                >
                  <RotateCcw className="size-3.5 text-[#ffd37a]" />
                  Replay intro
                </button>
              )}

              {particleMode && (
                <button
                  type="button"
                  onClick={() => setAutoMorph((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#fff4e8]/20 bg-[#fff4e8]/10 px-3 py-1.5 text-xs font-semibold text-[#fff4e8] hover:bg-[#fff4e8]/20 transition-colors"
                  aria-pressed={autoMorph}
                >
                  {autoMorph ? (
                    <>
                      <Pause className="size-3.5 text-[#ffd37a]" />
                      Auto-morph
                    </>
                  ) : (
                    <>
                      <Play className="size-3.5 text-[#fff4e8]/80" />
                      Paused
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setParticleMode((on) => !on)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#ffd37a]/45 bg-[#ffd37a]/15 px-3.5 py-1.5 text-xs font-semibold text-[#fff4e8] hover:bg-[#ffd37a]/25 transition-colors"
                aria-pressed={particleMode}
              >
                {particleMode ? (
                  <>
                    <Sparkles className="size-3.5 text-[#ffd37a]" />
                    Particle mode: ON
                  </>
                ) : (
                  <>
                    <Type className="size-3.5 text-[#fff4e8]/80" />
                    Particle mode: OFF
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="relative px-3 sm:px-6 pt-3 pb-1 flex items-center justify-center min-h-[230px]">
            {particleMode ? (
              <ParticleText
                text={phrase}
                theme="espresso"
                height={230}
                densityScale={1.08}
                initialBurst="vortex"
                fontScale={0.56}
              />
            ) : (
              <div className="h-[230px] w-full flex items-center justify-center text-center">
                <span className="text-4xl sm:text-7xl font-black tracking-tight bg-[linear-gradient(90deg,#fff7ec,#ffd37a,#ff9142)] bg-clip-text text-transparent">
                  {phrase}
                </span>
              </div>
            )}
          </div>

          <div className="px-5 sm:px-7 pb-5 pt-2 flex flex-col lg:flex-row items-center justify-between gap-3">
            <div className="flex flex-wrap justify-center lg:justify-start gap-2">
              {PARTICLE_PRESETS.map((p) => {
                const active = phrase === p;
                return (
                  <button
                    key={p}
                    type="button"
                    lang="de"
                    onClick={() => {
                      setAutoMorph(false);
                      setCustom("");
                      setPhrase(p);
                    }}
                    className={
                      active
                        ? "rounded-full px-3.5 py-1.5 text-xs font-bold bg-[#ffd37a] text-[#2a0c06] shadow-[0_0_18px_rgba(255,211,122,0.45)] transition-all"
                        : "rounded-full px-3.5 py-1.5 text-xs font-semibold border border-[#fff4e8]/20 bg-[#fff4e8]/8 text-[#fff4e8]/90 hover:border-[#ffd37a]/55 hover:bg-[#fff4e8]/16 transition-all"
                    }
                  >
                    {p}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (custom.trim()) {
                  setAutoMorph(false);
                  setPhrase(custom.trim().slice(0, 18));
                }
              }}
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <input
                type="text"
                maxLength={18}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="Type any German word..."
                aria-label="Custom German word for particle text"
                className="w-full sm:w-52 !rounded-full !border-[#fff4e8]/30 !bg-[#1a0804]/85 !px-4 !py-1.5 !min-h-9 !text-xs !text-[#fff4e8] placeholder:!text-[#ffe5c4]/60 focus:!bg-[#240b06] focus:!border-[#ffd37a] focus:!shadow-[0_0_0_3px_rgba(255,211,122,0.2)]"
              />
              <button
                type="submit"
                className="rounded-full bg-[#ff9142] px-4 py-1.5 text-xs font-bold text-[#2a0c06] hover:bg-[#ffd37a] transition-colors shrink-0"
              >
                Morph
              </button>
            </form>
          </div>
          <p className="text-center text-[11px] text-[#fff4e8]/55 pb-4 px-4">
            {particleMode
              ? "Glide your cursor through the stardust to swirl it, or click/tap anywhere for a golden shockwave."
              : "Switch Particle mode back ON for interactive fluid stardust."}
          </p>
        </div>
      </div>
    </section>
  );
}
