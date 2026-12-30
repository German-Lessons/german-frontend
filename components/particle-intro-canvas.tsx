"use client";

import { useEffect, useRef } from "react";

interface LetterParticle {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  z: number; // 0.65..1.35 depth for subtle parallax & sparkle size
  size: number;
  colorIdx: number;
  spring: number;
  friction: number;
  phase: number;
  swirl: number;
  isStar: boolean;
  isContour: boolean;
}

interface BokehOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  depth: number;
  alpha: number;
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

const GOLD_PALETTE: { core: string; glow: string }[] = [
  { core: "#FFFDF7", glow: "rgba(255, 245, 214, 0.72)" },
  { core: "#FFE9AE", glow: "rgba(255, 214, 128, 0.62)" },
  { core: "#FFCA62", glow: "rgba(255, 186, 78, 0.56)" },
  { core: "#FF9F48", glow: "rgba(255, 138, 56, 0.52)" },
  { core: "#F2743D", glow: "rgba(232, 98, 48, 0.48)" },
];

function createBokehSprites() {
  return GOLD_PALETTE.map(({ core, glow }) => {
    const s = 64;
    const c = document.createElement("canvas");
    c.width = s;
    c.height = s;
    const gctx = c.getContext("2d");
    if (gctx) {
      const grad = gctx.createRadialGradient(
        s / 2,
        s / 2,
        0,
        s / 2,
        s / 2,
        s / 2,
      );
      grad.addColorStop(0, core);
      grad.addColorStop(0.18, glow);
      grad.addColorStop(0.45, glow.replace(/[\d.]+\)$/, "0.18)"));
      grad.addColorStop(1, "rgba(0,0,0,0)");
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, s, s);
    }
    return c;
  });
}

function createStarSprite() {
  const s = 48;
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const half = s / 2;

  const rad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.6);
  rad.addColorStop(0, "rgba(255, 253, 245, 1)");
  rad.addColorStop(0.3, "rgba(255, 224, 150, 0.55)");
  rad.addColorStop(1, "rgba(255, 180, 70, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, s, s);

  ctx.save();
  ctx.translate(half, half);
  for (let a = 0; a < 2; a++) {
    ctx.rotate((a * Math.PI) / 2);
    const lin = ctx.createLinearGradient(-half, 0, half, 0);
    lin.addColorStop(0, "rgba(255,253,245,0)");
    lin.addColorStop(0.45, "rgba(255,244,210,0.65)");
    lin.addColorStop(0.5, "rgba(255,255,255,1)");
    lin.addColorStop(0.55, "rgba(255,244,210,0.65)");
    lin.addColorStop(1, "rgba(255,253,245,0)");
    ctx.fillStyle = lin;
    ctx.fillRect(-half, -1, s, 2);
  }
  ctx.restore();
  return c;
}

function shuffle<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function ParticleIntroCanvas({
  text = "DeutschHub",
  dispersed = false,
  height = 300,
}: {
  text?: string;
  dispersed?: boolean;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dispersedRef = useRef(dispersed);
  const disperseStartRef = useRef(0);
  const particlesRef = useRef<LetterParticle[]>([]);

  useEffect(() => {
    dispersedRef.current = dispersed;
    if (dispersed) {
      disperseStartRef.current = performance.now();
      const canvas = canvasRef.current;
      const cx = (canvas?.clientWidth || 900) / 2;
      const cy = height / 2;
      for (const p of particlesRef.current) {
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dist = Math.max(18, Math.sqrt(dx * dx + dy * dy));
        const power = 3.5 + Math.random() * 14.5;
        p.vx += (dx / dist) * power + (Math.random() - 0.5) * 3.5;
        p.vy += (dy / dist) * power - 2.8 + (Math.random() - 0.5) * 3.5;
      }
    }
  }, [dispersed, height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const sprites = createBokehSprites();
    const starSprite = createStarSprite();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let rafId = 0;
    let width = Math.max(300, canvas.parentElement?.clientWidth || 960);
    let time = 0;
    let startTs = performance.now();
    const shockwaves: Shockwave[] = [];
    let orbs: BokehOrb[] = [];

    const mouse = {
      x: -9999,
      y: -9999,
      nx: 0,
      ny: 0,
      targetNx: 0,
      targetNy: 0,
      radius: 120,
    };

    const initScene = () => {
      width = Math.max(300, canvas.parentElement?.clientWidth || 960);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const orbCount = width < 520 ? 22 : 42;
      orbs = Array.from({ length: orbCount }, () => {
        const depth = 0.25 + Math.random() * 1.15;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.35 * depth,
          vy: (-0.12 - Math.random() * 0.32) * depth,
          r: (1.5 + Math.random() * 5.2) * (depth > 1.05 ? 1.85 : depth * 0.85),
          depth,
          alpha:
            depth > 1.05
              ? 0.14 + Math.random() * 0.14
              : 0.16 + Math.random() * 0.36,
          phase: Math.random() * Math.PI * 2,
          colorIdx: Math.floor(Math.random() * GOLD_PALETTE.length),
        };
      });

      const off = document.createElement("canvas");
      const offCtx = off.getContext("2d", { willReadFrequently: true });
      if (!offCtx) return;
      off.width = Math.floor(width);
      off.height = Math.floor(height);

      let fontSize = Math.min(Math.floor(height * 0.56), 148);
      const fontFamily = '"Inter Variable", Inter, system-ui, sans-serif';
      offCtx.font = `900 ${fontSize}px ${fontFamily}`;
      const measured = offCtx.measureText(text).width;
      const maxW = width * 0.86;
      if (measured > maxW && measured > 0) {
        fontSize = Math.max(30, Math.floor(fontSize * (maxW / measured)));
      }

      offCtx.clearRect(0, 0, off.width, off.height);
      offCtx.font = `900 ${fontSize}px ${fontFamily}`;
      offCtx.textAlign = "center";
      offCtx.textBaseline = "middle";
      offCtx.fillStyle = "#fff";
      const textCy = off.height * 0.46;
      offCtx.fillText(text, off.width / 2, textCy);

      const img = offCtx.getImageData(0, 0, off.width, off.height).data;
      const step = width < 520 ? 3.5 : width < 960 ? 3.8 : 4.1;
      const targets: {
        x: number;
        y: number;
        colorIdx: number;
        isContour: boolean;
      }[] = [];

      const alphaAt = (x: number, y: number) => {
        const ix = Math.max(0, Math.min(off.width - 1, Math.floor(x)));
        const iy = Math.max(0, Math.min(off.height - 1, Math.floor(y)));
        return img[(iy * off.width + ix) * 4 + 3];
      };

      for (let y = 0; y < off.height; y += step) {
        for (let x = 0; x < off.width; x += step) {
          const a = alphaAt(x, y);
          if (a > 125) {
            const isContour =
              alphaAt(x - 3, y) < 80 ||
              alphaAt(x + 3, y) < 80 ||
              alphaAt(x, y - 3) < 80 ||
              alphaAt(x, y + 3) < 80;
            const jx =
              x + (Math.random() - 0.5) * step * (isContour ? 0.14 : 0.42);
            const jy =
              y + (Math.random() - 0.5) * step * (isContour ? 0.14 : 0.42);
            const ratio = Math.min(
              0.999,
              Math.max(
                0,
                (x / Math.max(1, off.width)) * 0.85 +
                  (y / Math.max(1, off.height)) * 0.15,
              ),
            );
            const colorIdx = Math.min(
              GOLD_PALETTE.length - 1,
              Math.floor(ratio * GOLD_PALETTE.length),
            );
            targets.push({ x: jx, y: jy, colorIdx, isContour });
          }
        }
      }

      const maxParticles = width < 520 ? 900 : 1850;
      let picked = targets;
      if (targets.length > maxParticles) {
        const edges = targets.filter((t) => t.isContour);
        const fills = targets.filter((t) => !t.isContour);
        shuffle(fills);
        picked = [
          ...edges,
          ...fills.slice(0, Math.max(0, maxParticles - edges.length)),
        ];
      }

      const cx = width / 2;
      const cy = textCy;
      const created: LetterParticle[] = picked.map((t, idx) => {
        const angle =
          (idx / Math.max(1, picked.length)) * Math.PI * 8 +
          Math.random() * 0.7;
        const radius = Math.max(width, height) * (0.22 + Math.random() * 0.42);
        const sx = prefersReduced ? t.x : cx + Math.cos(angle) * radius;
        const sy = prefersReduced ? t.y : cy + Math.sin(angle) * radius * 0.65;
        const z = 0.72 + Math.random() * 0.58;
        const baseSize = t.isContour
          ? 0.95 + Math.random() * 0.55
          : 0.78 + Math.random() * 0.68;

        return {
          x: sx,
          y: sy,
          prevX: sx,
          prevY: sy,
          baseX: t.x,
          baseY: t.y,
          vx: prefersReduced ? 0 : -Math.sin(angle) * (4 + Math.random() * 5),
          vy: prefersReduced ? 0 : Math.cos(angle) * (2.5 + Math.random() * 3.5),
          z,
          size: baseSize,
          colorIdx: t.colorIdx,
          spring: 0.062 + Math.random() * 0.042,
          friction: 0.78 + Math.random() * 0.07,
          phase: Math.random() * Math.PI * 2,
          swirl: Math.random() > 0.5 ? 1 : -1,
          isStar: t.isContour ? Math.random() < 0.065 : Math.random() < 0.015,
          isContour: t.isContour,
        };
      });

      particlesRef.current = created;
      startTs = performance.now();
    };

    const drawFrame = (now: number) => {
      const elapsed = (now - startTs) / 1000;
      time += 0.022;
      mouse.nx += (mouse.targetNx - mouse.nx) * 0.06;
      mouse.ny += (mouse.targetNy - mouse.ny) * 0.06;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        if (o.depth >= 1.0) continue;
        o.x += o.vx + Math.sin(time * 0.55 + o.phase) * 0.14;
        o.y += o.vy;
        if (o.y < -20) {
          o.y = height + 20;
          o.x = Math.random() * width;
        }
        if (o.x < -20) o.x = width + 20;
        if (o.x > width + 20) o.x = -20;

        const px = o.x - mouse.nx * 18 * o.depth;
        const py = o.y - mouse.ny * 10 * o.depth;
        const pulse = o.alpha * (0.65 + Math.sin(time * 1.4 + o.phase) * 0.35);
        ctx.globalAlpha = pulse;
        ctx.drawImage(sprites[o.colorIdx], px - o.r, py - o.r, o.r * 2, o.r * 2);
      }

      const textCy = height * 0.46;
      const reflectionY = height * 0.8;
      const reflectGrad = ctx.createRadialGradient(
        width / 2 - mouse.nx * 14,
        reflectionY,
        4,
        width / 2 - mouse.nx * 14,
        reflectionY,
        width * 0.36,
      );
      const reflectFade = dispersedRef.current
        ? 0.03
        : Math.min(0.22, elapsed * 0.12);
      reflectGrad.addColorStop(0, `rgba(255, 204, 108, ${reflectFade})`);
      reflectGrad.addColorStop(
        0.55,
        `rgba(232, 110, 48, ${reflectFade * 0.36})`,
      );
      reflectGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.translate(width / 2, reflectionY);
      ctx.scale(1, 0.22);
      ctx.translate(-width / 2, -reflectionY);
      ctx.fillStyle = reflectGrad;
      ctx.fillRect(0, reflectionY - width * 0.4, width, width * 0.8);
      ctx.restore();

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.085 + 2.4;
        sw.alpha *= 0.92;
        if (sw.alpha < 0.015 || sw.r >= sw.maxR) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 224, 150, ${sw.alpha})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      const sweepCycle = (((elapsed - 0.8) % 2.6) + 2.6) % 2.6;
      const sweepX =
        elapsed > 0.75
          ? -width * 0.18 + (sweepCycle / 1.9) * width * 1.36
          : -9999;

      const list = particlesRef.current;
      const rSq = mouse.radius * mouse.radius;
      const isDispersed = dispersedRef.current;
      const fadeOut = isDispersed
        ? Math.max(0, 1 - (now - disperseStartRef.current) / 800)
        : 1;

      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.prevX = p.x;
        p.prevY = p.y;

        if (isDispersed) {
          p.vx *= 0.985;
          p.vy *= 0.985;
          p.x += p.vx;
          p.y += p.vy;
        } else {
          const parX = mouse.nx * 12 * (p.z - 0.8);
          const parY = mouse.ny * 8 * (p.z - 0.8);
          const driftX = Math.cos(time + p.phase) * 0.25;
          const driftY = Math.sin(time * 1.2 + p.phase) * 0.3;

          const mdx = mouse.x - p.x;
          const mdy = mouse.y - p.y;
          const distSq = mdx * mdx + mdy * mdy;

          if (distSq < rSq && distSq > 0.2) {
            const dist = Math.sqrt(distSq);
            const force = (mouse.radius - dist) / mouse.radius;
            const nx = mdx / dist;
            const ny = mdy / dist;
            p.vx -= nx * force * 6.8 + ny * force * 2.8 * p.swirl;
            p.vy -= ny * force * 6.8 - nx * force * 2.8 * p.swirl;
          }

          p.vx += (p.baseX + parX + driftX - p.x) * p.spring;
          p.vy += (p.baseY + parY + driftY - p.y) * p.spring;
          p.vx *= p.friction;
          p.vy *= p.friction;
          p.x += p.vx;
          p.y += p.vy;
        }

        const speed = Math.min(18, Math.abs(p.vx) + Math.abs(p.vy));
        const sweepDist = Math.abs(p.x - sweepX - (p.y - textCy) * 0.32);
        const sheen = sweepDist < 70 ? (1 - sweepDist / 70) ** 2 : 0;

        if (speed > 2.4 && fadeOut > 0.05) {
          ctx.globalAlpha = Math.min(0.65, speed * 0.055) * fadeOut;
          ctx.strokeStyle =
            sheen > 0.3 || speed > 6
              ? "#FFF7E2"
              : GOLD_PALETTE[p.colorIdx].core;
          ctx.lineWidth = p.size * 0.9;
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }

        if (!isDispersed && p.isContour && i % 5 === 0) {
          const mirrorY = textCy + height * 0.36 + (textCy - p.y) * 0.24;
          if (mirrorY > textCy + 20 && mirrorY < height - 4) {
            ctx.globalAlpha = 0.07 + sheen * 0.06;
            ctx.fillStyle = GOLD_PALETTE[p.colorIdx].core;
            ctx.fillRect(p.x, mirrorY, p.size * 1.4, p.size * 0.9);
          }
        }

        const twinkle = 0.8 + Math.sin(time * 2.6 + p.phase) * 0.2;
        if (sheen > 0.15 || speed > 2.5) {
          const haloR =
            (p.size + sheen * 1.6 + Math.min(1.2, speed * 0.08)) * 3.1;
          ctx.globalAlpha =
            Math.min(0.75, sheen * 0.65 + speed * 0.04) * fadeOut;
          ctx.drawImage(
            sprites[sheen > 0.35 ? 0 : p.colorIdx],
            p.x - haloR,
            p.y - haloR,
            haloR * 2,
            haloR * 2,
          );
        }

        ctx.globalAlpha =
          Math.min(1, twinkle * (p.isContour ? 0.98 : 0.88) + sheen * 0.3) *
          fadeOut;
        ctx.fillStyle =
          sheen > 0.28 || speed > 6.5
            ? "#FFFDF7"
            : GOLD_PALETTE[p.colorIdx].core;
        const dot = (p.size + sheen * 0.45) * 2;
        ctx.fillRect(p.x - dot * 0.5, p.y - dot * 0.5, dot, dot);

        if (p.isStar && !isDispersed) {
          const glint = Math.max(
            sheen,
            Math.max(0, Math.sin(time * 1.9 + p.phase * 2.3) - 0.55) / 0.45,
          );
          if (glint > 0.05) {
            const sr = 6 + glint * 11;
            ctx.globalAlpha = glint * 0.92;
            ctx.drawImage(starSprite, p.x - sr, p.y - sr, sr * 2, sr * 2);
          }
        }
      }

      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        if (o.depth < 1.0) continue;
        o.x += o.vx + Math.cos(time * 0.4 + o.phase) * 0.2;
        o.y += o.vy * 1.1;
        if (o.y < -30) {
          o.y = height + 30;
          o.x = Math.random() * width;
        }
        const px = o.x - mouse.nx * 36 * o.depth;
        const py = o.y - mouse.ny * 20 * o.depth;
        ctx.globalAlpha =
          o.alpha * (0.75 + Math.sin(time * 1.2 + o.phase) * 0.25);
        ctx.drawImage(sprites[o.colorIdx], px - o.r, py - o.r, o.r * 2, o.r * 2);
      }

      ctx.globalAlpha = 1;
      if (!prefersReduced) rafId = requestAnimationFrame(drawFrame);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.targetNx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      mouse.targetNy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
      mouse.targetNx = 0;
      mouse.targetNy = 0;
    };
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      shockwaves.push({
        x: cx,
        y: cy,
        r: 10,
        maxR: Math.max(240, Math.min(width * 0.46, 380)),
        alpha: 0.65,
      });
      for (const p of particlesRef.current) {
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dist = Math.max(16, Math.sqrt(dx * dx + dy * dy));
        const power = Math.min(28, 1200 / dist);
        p.vx += (dx / dist) * power + (Math.random() - 0.5) * 3.5;
        p.vy += (dy / dist) * power + (Math.random() - 0.5) * 3.5;
      }
    };
    const onResize = () => initScene();

    initScene();
    rafId = requestAnimationFrame(drawFrame);

    window.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onResize);
    };
  }, [text, height]);

  return (
    <div className="relative w-full select-none">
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
