"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RefreshCw, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHub } from "./provider";

const W = 320;
const H = 180;
const GROUND_Y = 132;
const WHEEL_R = 13;
const BIKE_Y = GROUND_Y + 12 - WHEEL_R; // rear/front tire bottom sits cleanly on cobblestone plaza (y=144)

const RIDE_END = 4.1;
const STOP_END = 4.85;
const RAISE_END = 5.45;
const FULL_TIME = 5.65;

const GREETINGS_BY_MODE = {
  login: [
    "Hallo! Schön, dass du da bist!",
    "Bereit für Deutsch?",
    "Los geht's!",
    "Du schaffst das!",
  ],
  signup: [
    "Willkommen bei DeutschHub!",
    "Starte jetzt mit Deutsch A1!",
    "Schön, dass du mitmachst!",
    "Los geht's!",
  ],
};

// 4x4 ordered Bayer matrix for authentic 16-bit pixel-art sky dithering
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const SKY_BANDS: [number, string][] = [
  [0, "#dca08d"],
  [22, "#ecb89d"],
  [46, "#f6cfaf"],
  [74, "#fce1be"],
  [104, "#fff0d2"],
  [132, "#fff7e4"],
];

const LEAVES = [
  { x: 24, y: 18, c: "#d95b2b", h: "#f7a440", s: 0.9, p: 0.2 },
  { x: 96, y: 34, c: "#b53720", h: "#e87835", s: 0.72, p: 1.4 },
  { x: 162, y: 14, c: "#e67e28", h: "#ffd066", s: 1.05, p: 2.3 },
  { x: 238, y: 30, c: "#c24426", h: "#f59d3d", s: 0.85, p: 3.1 },
  { x: 294, y: 20, c: "#d96a26", h: "#ffda78", s: 0.95, p: 4.2 },
  { x: 64, y: 66, c: "#e8842c", h: "#ffd773", s: 0.68, p: 0.9 },
  { x: 274, y: 62, c: "#b83820", h: "#ef7f30", s: 0.78, p: 2.8 },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ri = (n: number) => Math.round(n);

function speedAt(time: number) {
  if (time <= 0) return 0;
  if (time < 0.55) return easeOutCubic(time / 0.55);
  if (time < RIDE_END) return 1;
  if (time < STOP_END) {
    return Math.max(0, 1 - easeInOutCubic((time - RIDE_END) / (STOP_END - RIDE_END)));
  }
  return 0;
}

function distanceAt(time: number) {
  let d = 0;
  const steps = Math.max(1, Math.ceil(time * 60));
  const dt = time / steps;
  for (let i = 0; i < steps; i++) {
    d += speedAt((i + 0.5) * dt) * dt;
  }
  return d;
}

function solveKnee(
  hipX: number,
  hipY: number,
  footX: number,
  footY: number,
  l1: number,
  l2: number,
) {
  const dx = footX - hipX;
  const dy = footY - hipY;
  const dist = Math.max(0.1, Math.min(l1 + l2 - 0.1, Math.hypot(dx, dy)));
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const base = Math.atan2(dy, dx);
  const ang = base - a;
  return { x: hipX + l1 * Math.cos(ang), y: hipY + l1 * Math.sin(ang) };
}

/** Integer-snapped filled rect */
function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
) {
  ctx.fillStyle = c;
  ctx.fillRect(ri(x), ri(y), Math.max(1, ri(w)), Math.max(1, ri(h)));
}

/** Crisp pixel line (Bresenham) with optional thickness */
function pLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c: string,
  size = 1,
) {
  let ix0 = ri(x0),
    iy0 = ri(y0),
    ix1 = ri(x1),
    iy1 = ri(y1);
  const dx = Math.abs(ix1 - ix0),
    sx = ix0 < ix1 ? 1 : -1;
  const dy = -Math.abs(iy1 - iy0),
    sy = iy0 < iy1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = c;
  const half = Math.floor(size / 2);
  while (true) {
    ctx.fillRect(ix0 - half, iy0 - half, size, size);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ix0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

/** Crisp pixel circle outline */
function pCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  c: string,
  size = 1,
) {
  const icx = ri(cx),
    icy = ri(cy),
    ir = ri(r);
  let x = ir,
    y = 0,
    err = 1 - ir;
  ctx.fillStyle = c;
  const half = Math.floor(size / 2);
  const put = (pxX: number, pxY: number) =>
    ctx.fillRect(pxX - half, pxY - half, size, size);
  while (x >= y) {
    put(icx + x, icy + y);
    put(icx + y, icy + x);
    put(icx - y, icy + x);
    put(icx - x, icy + y);
    put(icx - x, icy - y);
    put(icx - y, icy - x);
    put(icx + y, icy - x);
    put(icx + x, icy - y);
    y++;
    if (err < 0) err += 2 * y + 1;
    else {
      x--;
      err += 2 * (y - x + 1);
    }
  }
}

/** Filled pixel disk */
function pDisk(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  c: string,
) {
  const icx = ri(cx),
    icy = ri(cy),
    ir = ri(r);
  ctx.fillStyle = c;
  for (let dy = -ir; dy <= ir; dy++) {
    const span = Math.floor(Math.sqrt(ir * ir - dy * dy));
    ctx.fillRect(icx - span, icy + dy, span * 2 + 1, 1);
  }
}

/** Stepped rounded pixel box with 1px espresso outline & optional highlight */
function pBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = "#3c150c",
  cut = 2,
) {
  const ix = ri(x),
    iy = ri(y),
    iw = ri(w),
    ih = ri(h);
  // Outline
  ctx.fillStyle = outline;
  ctx.fillRect(ix + cut, iy, iw - cut * 2, ih);
  ctx.fillRect(ix, iy + cut, iw, ih - cut * 2);
  if (cut >= 2) {
    ctx.fillRect(ix + 1, iy + 1, iw - 2, ih - 2);
  }
  // Fill
  ctx.fillStyle = fill;
  ctx.fillRect(ix + cut, iy + 1, iw - cut * 2, ih - 2);
  ctx.fillRect(ix + 1, iy + cut, iw - 2, ih - cut * 2);
}

/** 16-bit Bayer-dithered sunset sky + sun halo */
function drawSky(ctx: CanvasRenderingContext2D) {
  for (let i = 0; i < SKY_BANDS.length; i++) {
    const [startY, col] = SKY_BANDS[i];
    const endY = i + 1 < SKY_BANDS.length ? SKY_BANDS[i + 1][0] : GROUND_Y;
    ctx.fillStyle = col;
    ctx.fillRect(0, startY, W, endY - startY);
    // Dither seam between bands
    if (i > 0) {
      const prev = SKY_BANDS[i - 1][1];
      for (let dy = 0; dy < 8; dy++) {
        const thresh = (dy / 8) * 16;
        for (let x = 0; x < W; x++) {
          if (BAYER4[(startY + dy) & 3][x & 3] >= thresh) {
            ctx.fillStyle = prev;
            ctx.fillRect(x, startY + dy - 2, 1, 1);
          }
        }
      }
    }
  }
  // Warm dithered sun behind Brandenburg Gate
  const sx = 122,
    sy = 100;
  for (let y = sy - 54; y <= Math.min(GROUND_Y - 1, sy + 54); y++) {
    for (let x = sx - 54; x <= sx + 54; x++) {
      if (x < 0 || x >= W || y < 0) continue;
      const d = Math.hypot(x - sx, y - sy);
      if (d < 22) {
        ctx.fillStyle = "#fff9e0";
        ctx.fillRect(x, y, 1, 1);
      } else if (d < 36 && BAYER4[y & 3][x & 3] < (1 - (d - 22) / 14) * 14) {
        ctx.fillStyle = "#fff3cf";
        ctx.fillRect(x, y, 1, 1);
      } else if (d < 52 && BAYER4[y & 3][x & 3] < (1 - (d - 36) / 16) * 8) {
        ctx.fillStyle = "#ffebc0";
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** Fluffy 16-bit pixel cloud */
function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
) {
  const ix = ri(x),
    iy = ri(y);
  px(ctx, ix + 4, iy - 4, w - 12, 6, "#fff8eb");
  px(ctx, ix + 8, iy - 8, Math.max(8, w - 22), 5, "#fffcf5");
  px(ctx, ix, iy, w, 5, "#fff6e5");
  px(ctx, ix + 2, iy + 4, w - 4, 2, "#f0d3b6");
}

/** Chunky pixel Brandenburg Gate */
function drawBrandenburgGate(ctx: CanvasRenderingContext2D, x: number) {
  const ix = ri(x);
  const by = GROUND_Y;
  // Side wing houses
  px(ctx, ix - 11, by - 22, 14, 22, "#d8a880");
  px(ctx, ix - 11, by - 24, 14, 2, "#b57e58");
  px(ctx, ix + 78, by - 22, 14, 22, "#d8a880");
  px(ctx, ix + 78, by - 24, 14, 2, "#b57e58");
  // Quadriga chariot silhouette
  const qx = ix + 27;
  px(ctx, qx + 2, by - 58, 24, 5, "#875742");
  px(ctx, qx + 4, by - 63, 4, 6, "#6e4230");
  px(ctx, qx + 11, by - 66, 6, 9, "#6e4230");
  px(ctx, qx + 13, by - 71, 2, 6, "#5a3222");
  px(ctx, qx + 20, by - 63, 4, 6, "#6e4230");
  px(ctx, qx - 1, by - 61, 4, 4, "#875742");
  px(ctx, qx + 25, by - 61, 4, 4, "#875742");
  // Entablature & stepped cornice
  px(ctx, ix + 4, by - 53, 73, 7, "#d9aa82");
  px(ctx, ix + 4, by - 53, 73, 2, "#b57e58");
  px(ctx, ix + 1, by - 46, 79, 5, "#ebd0af");
  px(ctx, ix + 1, by - 42, 79, 2, "#aa734e");
  // Soft inner shadow behind columns
  px(ctx, ix + 5, by - 40, 71, 40, "#f5d7b4");
  // Six classic columns
  const cols = [4, 17, 30, 43, 56, 69];
  for (const cx of cols) {
    px(ctx, ix + cx, by - 40, 7, 40, "#c89066");
    px(ctx, ix + cx + 1, by - 40, 4, 40, "#e5bc96");
    px(ctx, ix + cx + 1, by - 40, 2, 40, "#f2d6b3");
    px(ctx, ix + cx - 1, by - 40, 9, 2, "#a8704a");
    px(ctx, ix + cx - 1, by - 2, 9, 2, "#a8704a");
  }
}

/** Slender pixel Fernsehturm TV Tower */
function drawFernsehturm(ctx: CanvasRenderingContext2D, x: number) {
  const ix = ri(x);
  const by = GROUND_Y;
  // Antenna spire
  px(ctx, ix + 10, by - 114, 2, 24, "#b8826e");
  px(ctx, ix + 10, by - 108, 2, 4, "#c4452b");
  px(ctx, ix + 10, by - 98, 2, 4, "#c4452b");
  // Shaft
  for (let dy = 0; dy < 72; dy++) {
    const hw = Math.floor(2 + (dy / 72) * 3.5);
    px(ctx, ix + 11 - hw, by - 72 + dy, hw * 2, 1, "#d9a98b");
    px(ctx, ix + 11, by - 72 + dy, hw, 1, "#c28c70");
  }
  // Observation sphere
  pDisk(ctx, ix + 11, by - 82, 10, "#9e684e");
  pDisk(ctx, ix + 11, by - 82, 9, "#e6be9e");
  px(ctx, ix + 5, by - 87, 4, 3, "#fff2d4");
  px(ctx, ix + 2, by - 82, 18, 2, "#c68e70");
  px(ctx, ix + 6, by - 72, 10, 2, "#9e684e");
}

/** Quaint red-roofed Berlin townhouse */
function drawTownhouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  w: number,
  h: number,
) {
  const ix = ri(x);
  const by = GROUND_Y;
  // Body
  px(ctx, ix, by - h, w, h, "#f0d3b2");
  px(ctx, ix, by - h, 2, h, "#fff0d6");
  px(ctx, ix + w - 3, by - h, 3, h, "#d5ab85");
  // Stepped terracotta roof
  const rh = 12;
  for (let r = 0; r < rh; r++) {
    const overhang = Math.floor((rh - r) * 0.65);
    px(
      ctx,
      ix - 2 + overhang,
      by - h - r,
      w + 4 - overhang * 2,
      1,
      r % 3 === 0 ? "#9e3420" : "#bf4a2a",
    );
  }
  // Warm lit windows
  const count = Math.max(2, Math.floor((w - 8) / 10));
  for (let i = 0; i < count; i++) {
    const wx = ix + 5 + i * 10;
    pBox(ctx, wx, by - h + 6, 7, 9, "#ffe396", "#8c563a", 0);
    px(ctx, wx + 1, by - h + 7, 2, 3, "#fff7d1");
    if (h > 30) {
      pBox(ctx, wx, by - h + 20, 7, 9, "#ffd97d", "#8c563a", 0);
    }
  }
}

/** Multi-tone pixel-clustered autumn tree */
function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  tall: number,
  variant: number,
) {
  const ix = ri(x);
  const by = GROUND_Y;
  // Trunk
  px(ctx, ix - 2, by - tall, 5, tall, "#5c2b1a");
  px(ctx, ix - 1, by - tall, 2, tall, "#7d4026");
  // Foliage clusters
  const pal =
    variant % 2 === 0
      ? ["#8c221b", "#c44424", "#e67c2c", "#f5b849"]
      : ["#7d201c", "#b83b20", "#dc6a26", "#f2a43c"];
  const cy = by - tall - 6;
  pDisk(ctx, ix, cy, 13, pal[0]);
  pDisk(ctx, ix - 8, cy + 4, 8, pal[1]);
  pDisk(ctx, ix + 8, cy + 3, 9, pal[1]);
  pDisk(ctx, ix - 1, cy - 3, 10, pal[2]);
  pDisk(ctx, ix - 4, cy - 6, 6, pal[3]);
  pDisk(ctx, ix + 5, cy - 4, 4, pal[3]);
  // Crisp sparkle leaf pixels
  px(ctx, ix - 7, cy - 7, 2, 2, "#ffd97a");
  px(ctx, ix + 6, cy - 7, 2, 1, "#ffd97a");
}

/** Vintage Berlin streetlamp with dithered warm amber lantern glow */
function drawLamp(ctx: CanvasRenderingContext2D, x: number) {
  const ix = ri(x);
  const by = GROUND_Y;
  // Dithered amber glow halo around lantern
  const gx = ix,
    gy = by - 46;
  for (let y = gy - 14; y <= gy + 14; y++) {
    for (let x2 = gx - 14; x2 <= gx + 14; x2++) {
      const d = Math.hypot(x2 - gx, y - gy);
      if (d < 14 && d > 5 && BAYER4[y & 3][x2 & 3] < (1 - d / 14) * 11) {
        ctx.fillStyle = "#ffe6a3";
        ctx.fillRect(x2, y, 1, 1);
      }
    }
  }
  // Pole & base
  px(ctx, ix - 1, by - 42, 3, 42, "#3c150c");
  px(ctx, ix - 3, by - 6, 7, 6, "#3c150c");
  px(ctx, ix - 2, by - 5, 2, 4, "#663626");
  // Lantern box
  pBox(ctx, ix - 4, by - 51, 9, 9, "#ffe99e", "#3c150c", 1);
  px(ctx, ix - 2, by - 49, 5, 5, "#fff8cf");
  px(ctx, ix - 5, by - 53, 11, 2, "#3c150c");
  px(ctx, ix - 2, by - 55, 5, 2, "#3c150c");
}

/** Handcrafted cobblestone plaza scrolling smoothly with the bicycle */
function drawCobblestones(ctx: CanvasRenderingContext2D, scroll: number) {
  px(ctx, 0, GROUND_Y, W, H - GROUND_Y, "#d8b08a");
  px(ctx, 0, GROUND_Y, W, 2, "#9c6d4e");
  px(ctx, 0, GROUND_Y + 2, W, 2, "#eccaa4");

  const rows = [
    { y: GROUND_Y + 5, h: 5, bw: 16, off: 0, fill: "#caa07a", hi: "#e6c39e" },
    { y: GROUND_Y + 11, h: 6, bw: 18, off: 9, fill: "#c2946e", hi: "#e0b892" },
    { y: GROUND_Y + 18, h: 7, bw: 20, off: 4, fill: "#b88a65", hi: "#d8ae86" },
    { y: GROUND_Y + 26, h: 8, bw: 22, off: 12, fill: "#ae7f5b", hi: "#cfa27a" },
    { y: GROUND_Y + 35, h: 9, bw: 26, off: 2, fill: "#a67653", hi: "#c89870" },
    { y: GROUND_Y + 45, h: 10, bw: 28, off: 14, fill: "#9e6e4c", hi: "#bf8f67" },
  ];

  for (const r of rows) {
    const shift = Math.round(scroll) % r.bw;
    for (let x = -r.bw * 2 + r.off - shift; x < W + r.bw; x += r.bw) {
      px(ctx, x, r.y, r.bw - 2, r.h, r.fill);
      px(ctx, x + 1, r.y, r.bw - 4, 1, r.hi);
      px(ctx, x + r.bw - 2, r.y, 1, r.h, "#8c5c3e");
      px(ctx, x, r.y + r.h, r.bw - 1, 1, "#8c5c3e");
    }
  }
}

/** Tiny 5x5 pixel maple leaf */
function drawPixelLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  c: string,
  h: string,
) {
  const ix = ri(x),
    iy = ri(y);
  px(ctx, ix + 1, iy, 3, 1, h);
  px(ctx, ix, iy + 1, 5, 2, c);
  px(ctx, ix + 1, iy + 1, 2, 1, h);
  px(ctx, ix + 1, iy + 3, 3, 1, c);
  px(ctx, ix + 2, iy + 4, 1, 2, "#752414");
}

/** 4-point pixel RPG sparkle */
function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  big: boolean,
  c = "#ffda6b",
) {
  const ix = ri(x),
    iy = ri(y);
  if (big) {
    px(ctx, ix, iy - 3, 1, 7, c);
    px(ctx, ix - 3, iy, 7, 1, c);
    px(ctx, ix, iy, 1, 1, "#fff8d9");
  } else {
    px(ctx, ix, iy - 2, 1, 5, c);
    px(ctx, ix - 2, iy, 5, 1, c);
    px(ctx, ix, iy, 1, 1, "#fff8d9");
  }
}

/** Crisp pixel bicycle wheel with rotating spokes + ground shadow */
function drawPixelWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
) {
  const ix = ri(cx),
    iy = ri(cy);
  // Contact shadow
  px(ctx, ix - 9, iy + WHEEL_R - 1, 19, 2, "#6e442c");
  px(ctx, ix - 6, iy + WHEEL_R + 1, 13, 1, "#825438");
  // Rotating spokes
  for (let i = 0; i < 4; i++) {
    const a = angle + (i * Math.PI) / 4;
    const dx = Math.cos(a) * (WHEEL_R - 3);
    const dy = Math.sin(a) * (WHEEL_R - 3);
    pLine(ctx, ix - dx, iy - dy, ix + dx, iy + dy, "#d9bfa2", 1);
  }
  // Tiny orange pixel reflector
  const rx = ix + Math.cos(angle) * (WHEEL_R - 5);
  const ry = iy + Math.sin(angle) * (WHEEL_R - 5);
  px(ctx, rx - 1, ry, 2, 1, "#f2962e");
  // Cream rim & dark espresso tire
  pCircle(ctx, ix, iy, WHEEL_R - 2, "#f5e1bf", 1);
  pCircle(ctx, ix, iy, WHEEL_R - 1, "#3c150c", 1);
  pCircle(ctx, ix, iy, WHEEL_R, "#3c150c", 1);
  // Wine hub
  pDisk(ctx, ix, iy, 2, "#8e2020");
  px(ctx, ix, iy, 1, 1, "#ffe6be");
}

/** Draw the handcrafted 16-bit pixel-art DeutschHub mascot + bicycle */
function drawMascotAndBike(
  ctx: CanvasRenderingContext2D,
  t: number,
  idle: number,
  staticMode: boolean,
) {
  const speed = staticMode ? 0 : speedAt(t);
  const dist = staticMode ? 4.2 : distanceAt(t);
  const bikeX = staticMode
    ? 172
    : ri(lerp(36, 172, easeOutCubic(clamp01(t / STOP_END))));

  const pedalAngle = staticMode ? 0.65 : dist * 7.8 + 0.35;
  const wheelAngle = staticMode ? 0 : dist * 5.2;

  const brakeNorm = clamp01((t - RIDE_END) / (STOP_END - RIDE_END));
  const bikeDrop =
    !staticMode && t >= RIDE_END && t <= STOP_END
      ? Math.round(Math.sin(brakeNorm * Math.PI) * 1.2)
      : 0;
  const bob = staticMode
    ? 0
    : speed > 0.05
      ? ri(Math.sin(pedalAngle * 2) * 1.1)
      : ri(Math.sin(idle * 2.5) * 0.7);

  const raiseRaw = staticMode
    ? 1
    : clamp01((t - (STOP_END - 0.1)) / (RAISE_END - (STOP_END - 0.1)));
  const armRaise = easeOutCubic(raiseRaw);
  const thumbPop =
    raiseRaw > 0.55 ? easeOutCubic(clamp01((raiseRaw - 0.55) / 0.45)) : 0;

  const blinkCycle = (t + idle) % 4.1;
  const blink = !staticMode && blinkCycle > 3.92 && blinkCycle < 4.06;
  const celebrating = staticMode || t >= RAISE_END - 0.25;
  const speechOn = staticMode || t >= RAISE_END - 0.12;
  const bellRing =
    !staticMode && t >= STOP_END - 0.22 && t <= STOP_END + 0.45;

  const bx = bikeX;
  const by = BIKE_Y + bikeDrop;

  // Rear dust puffs while cycling
  if (!staticMode && speed > 0.2) {
    for (let i = 0; i < 3; i++) {
      const p = (t * 2.4 + i * 0.33) % 1;
      const dx = bx - 36 - p * 18;
      const dy = by + 11 - p * 5;
      pDisk(ctx, dx, dy, Math.max(1, ri(3 - p * 2)), p < 0.5 ? "#fff6e5" : "#efd1b0");
    }
  }

  // Headlight pixel cone while riding
  if (!staticMode && speed > 0.08) {
    for (let x = 18; x < 72; x++) {
      const spread = Math.floor((x - 18) * 0.32);
      for (let dy = -spread; dy <= spread; dy++) {
        const y = by - 21 + dy;
        if (BAYER4[Math.abs(y) & 3][Math.abs(bx + x) & 3] < (1 - x / 72) * 8) {
          ctx.fillStyle = "#fff5c2";
          ctx.fillRect(bx + x, y, 1, 1);
        }
      }
    }
  }

  // Wheels
  drawPixelWheel(ctx, bx - 22, by, wheelAngle);
  drawPixelWheel(ctx, bx + 22, by, wheelAngle);

  // Rear rack + Deutsch A1 book
  pLine(ctx, bx - 22, by, bx - 26, by - 16, "#3c150c", 1);
  pLine(ctx, bx - 26, by - 16, bx - 12, by - 16, "#3c150c", 1);
  pBox(ctx, bx - 30, by - 23, 15, 8, "#8e2020", "#3c150c", 1);
  px(ctx, bx - 28, by - 21, 11, 1, "#ffe6be");
  px(ctx, bx - 21, by - 19, 4, 1, "#311912");
  px(ctx, bx - 21, by - 18, 4, 1, "#d94228");
  px(ctx, bx - 21, by - 17, 4, 1, "#edae45");

  // Crank & pedals
  const crankX = bx - 2;
  const crankY = by;
  const crankR = 5.5;
  const p1 = {
    x: crankX + Math.cos(pedalAngle) * crankR,
    y: crankY + Math.sin(pedalAngle) * crankR,
  };
  const p2 = {
    x: crankX + Math.cos(pedalAngle + Math.PI) * crankR,
    y: crankY + Math.sin(pedalAngle + Math.PI) * crankR,
  };

  // Back leg (behind frame)
  const hipB = { x: bx - 12, y: by - 24 + bob };
  const kneeB = solveKnee(hipB.x, hipB.y, p2.x, p2.y, 13, 13);
  pLine(ctx, hipB.x, hipB.y, kneeB.x, kneeB.y, "#3c150c", 5);
  pLine(ctx, kneeB.x, kneeB.y, p2.x, p2.y, "#3c150c", 5);
  pLine(ctx, hipB.x, hipB.y, kneeB.x, kneeB.y, "#d9b48a", 3);
  pLine(ctx, kneeB.x, kneeB.y, p2.x, p2.y, "#d9b48a", 3);
  pBox(ctx, p2.x - 3, p2.y - 2, 7, 4, "#85381c", "#3c150c", 1);

  // Burgundy diamond bike frame
  const rear = { x: bx - 22, y: by };
  const bb = { x: crankX, y: crankY };
  const seatTop = { x: bx - 11, y: by - 19 };
  const headTop = { x: bx + 13, y: by - 19 };
  const front = { x: bx + 22, y: by };
  const stem = { x: bx + 10, y: by - 31 };

  // Chain
  pLine(ctx, rear.x, rear.y - 2, bb.x, bb.y - 3, "#3c150c", 1);
  pLine(ctx, rear.x, rear.y + 2, bb.x, bb.y + 2, "#3c150c", 1);

  // Frame outline
  const frameSegs = [
    [rear, bb],
    [rear, seatTop],
    [seatTop, bb],
    [seatTop, headTop],
    [bb, headTop],
    [headTop, front],
    [headTop, stem],
  ] as const;
  for (const [a, b] of frameSegs) pLine(ctx, a.x, a.y, b.x, b.y, "#3c150c", 4);
  for (const [a, b] of frameSegs) pLine(ctx, a.x, a.y, b.x, b.y, "#8e2020", 2);
  pLine(ctx, seatTop.x + 1, seatTop.y, headTop.x - 1, headTop.y, "#c44b2c", 1);

  // Headlamp
  pBox(ctx, bx + 14, by - 23, 6, 5, "#3c150c", "#3c150c", 1);
  px(ctx, bx + 18, by - 22, 2, 3, "#fff1a1");

  // Handlebars + brass bell
  pLine(ctx, stem.x, stem.y, stem.x - 6, stem.y - 1, "#3c150c", 3);
  pLine(ctx, stem.x, stem.y, stem.x - 5, stem.y - 1, "#d9b998", 1);
  px(ctx, stem.x - 7, stem.y - 2, 3, 2, "#632b19");
  px(ctx, stem.x, stem.y - 4, 4, 3, "#edae45");
  px(ctx, stem.x + 1, stem.y - 5, 2, 1, "#fff2ad");
  if (bellRing) {
    px(ctx, stem.x - 3, stem.y - 8, 1, 2, "#f29b38");
    px(ctx, stem.x + 5, stem.y - 8, 1, 2, "#f29b38");
    px(ctx, stem.x + 1, stem.y - 10, 1, 2, "#ffd966");
  }

  // Leather saddle
  pBox(ctx, bx - 18, by - 23, 13, 4, "#5c2a19", "#3c150c", 1);
  px(ctx, bx - 16, by - 22, 7, 1, "#8c482c");

  // Crank disk + pedal bars
  pDisk(ctx, crankX, crankY, 3, "#f5e1bf");
  pCircle(ctx, crankX, crankY, 3, "#3c150c", 1);
  pLine(ctx, p1.x, p1.y, p2.x, p2.y, "#3c150c", 1);
  px(ctx, p1.x - 2, p1.y, 5, 2, "#3c150c");
  px(ctx, p2.x - 2, p2.y, 5, 2, "#3c150c");

  // Front leg (near side, locked to pedal1)
  const hipF = { x: bx - 10, y: by - 24 + bob };
  const kneeF = solveKnee(hipF.x, hipF.y, p1.x, p1.y, 13, 13);
  pLine(ctx, hipF.x, hipF.y, kneeF.x, kneeF.y, "#3c150c", 6);
  pLine(ctx, kneeF.x, kneeF.y, p1.x, p1.y, "#3c150c", 6);
  pLine(ctx, hipF.x, hipF.y, kneeF.x, kneeF.y, "#ffe6be", 4);
  pLine(ctx, kneeF.x, kneeF.y, p1.x, p1.y, "#ffe6be", 4);
  pBox(ctx, p1.x - 4, p1.y - 3, 8, 5, "#a64920", "#3c150c", 1);
  px(ctx, p1.x - 2, p1.y - 2, 4, 1, "#d97a45");

  // ==================== MASCOT UPPER BODY ====================
  const leanX = ri(speed * 2);
  const mx = bx - 8 + leanX;
  const my = by - 43 + bob;

  // Flowing burgundy pixel scarf tail + German-flag stripes + fringes
  const waveBase = (t + idle) * (speed > 0.1 ? 9.5 : 3.2);
  const tailLen = ri(lerp(20, 32, speed));
  const tailDrop = ri(lerp(8, 1, speed));
  for (let i = 0; i < tailLen; i++) {
    const f = i / tailLen;
    const sy =
      my +
      1 +
      ri(f * tailDrop) +
      ri(Math.sin(waveBase - i * 0.28) * (speed > 0.1 ? 2.2 : 1.0));
    const sx = mx - 10 - i;
    // Outline
    px(ctx, sx, sy - 1, 1, 8, "#3c150c");
    // Scarf colors with crisp German-flag band near the end
    const inFlag = i >= tailLen - 8 && i < tailLen - 2;
    if (inFlag) {
      px(ctx, sx, sy, 1, 2, "#311912");
      px(ctx, sx, sy + 2, 1, 2, "#d94228");
      px(ctx, sx, sy + 4, 1, 2, "#edae45");
    } else {
      px(ctx, sx, sy, 1, 6, "#8e2020");
      px(ctx, sx, sy, 1, 1, "#c2482c");
      px(ctx, sx, sy + 5, 1, 1, "#5c140e");
    }
    if (i === tailLen - 1) {
      px(ctx, sx - 2, sy, 2, 1, "#581609");
      px(ctx, sx - 3, sy + 2, 3, 1, "#8e2020");
      px(ctx, sx - 2, sy + 5, 2, 1, "#581609");
    }
  }

  // Tiny leather backpack
  pBox(ctx, mx - 14, my + 2, 7, 13, "#9c4824", "#3c150c", 1);
  px(ctx, mx - 12, my + 4, 3, 2, "#c96a38");

  // Left arm gripping handlebar
  pLine(ctx, mx, my + 5, stem.x - 5, stem.y - 1, "#3c150c", 5);
  pLine(ctx, mx, my + 5, stem.x - 5, stem.y - 1, "#e8c8a0", 3);

  // Cream robot torso
  pBox(ctx, mx - 9, my + 2, 18, 17, "#ffe6be", "#3c150c", 2);
  px(ctx, mx - 6, my + 4, 8, 1, "#fffaf0");
  px(ctx, mx - 7, my + 16, 14, 1, "#dda270");
  // New DeutschHub D-umlaut emblem on chest!
  px(ctx, mx - 3, my + 7, 5, 1, "#3d170f");
  px(ctx, mx - 3, my + 12, 5, 1, "#3d170f");
  px(ctx, mx - 3, my + 8, 1, 4, "#3d170f");
  px(ctx, mx + 1, my + 8, 1, 4, "#3d170f");
  px(ctx, mx + 3, my + 8, 1, 1, "#d9601f");
  px(ctx, mx + 3, my + 11, 1, 1, "#d9601f");

  // Neck scarf wrap
  pBox(ctx, mx - 10, my - 2, 20, 6, "#8e2020", "#3c150c", 1);
  px(ctx, mx - 8, my - 1, 15, 1, "#c2482c");

  // ==================== PIXEL HEAD ====================
  const hx = mx - 16;
  const hy = my - 28;
  const hw = 32;
  const hh = 26;

  // Animated chunky pixel flame on top of head
  const fLean = staticMode
    ? 0
    : ri(
        -speed * 4 +
          (t >= RIDE_END && t <= STOP_END ? Math.sin(brakeNorm * Math.PI) * 3 : 0) +
          Math.sin((t + idle) * 8) * 1.1,
      );
  const fx = hx + 16;
  const fy = hy;
  // Flame base collar
  pBox(ctx, fx - 5, fy - 2, 10, 3, "#8c4022", "#3c150c", 1);
  // Outer flame
  px(ctx, fx - 5 + fLean * 0.2, fy - 7, 10, 5, "#3c150c");
  px(ctx, fx - 4 + fLean * 0.5, fy - 11, 8, 5, "#3c150c");
  px(ctx, fx - 2 + fLean * 0.8, fy - 15, 4, 5, "#3c150c");
  px(ctx, fx - 1 + fLean, fy - 17, 2, 3, "#3c150c");
  // Orange fill
  px(ctx, fx - 4 + fLean * 0.2, fy - 6, 8, 4, "#a33418");
  px(ctx, fx - 3 + fLean * 0.5, fy - 10, 6, 5, "#e66a22");
  px(ctx, fx - 1 + fLean * 0.8, fy - 14, 3, 5, "#f59d34");
  px(ctx, fx + fLean, fy - 15, 1, 2, "#ffd966");
  // Inner bright yellow core
  px(ctx, fx - 2 + fLean * 0.2, fy - 5, 4, 3, "#ffd45c");
  px(ctx, fx - 1 + fLean * 0.4, fy - 8, 2, 4, "#fff5ba");

  // Right (back) orange ear disc
  pBox(ctx, hx + hw - 2, hy + 8, 5, 10, "#c94b1e", "#3c150c", 1);
  px(ctx, hx + hw - 1, hy + 9, 2, 3, "#ff9142");

  // Chunky cream enamel rounded head (exact style of uploaded pixel mascot!)
  pBox(ctx, hx, hy, hw, hh, "#ffe6be", "#3c150c", 3);
  px(ctx, hx + 4, hy + 2, 12, 2, "#fffaf0");
  px(ctx, hx + 3, hy + 4, 2, 4, "#fffaf0");
  px(ctx, hx + 4, hy + hh - 3, hw - 8, 2, "#dda270");
  px(ctx, hx + hw - 3, hy + 5, 2, hh - 9, "#e8bc8e");

  // Inset dark espresso display screen
  pBox(ctx, hx + 6, hy + 5, 21, 16, "#2b120c", "#3c150c", 2);

  // Expressive pixel eyes & smile
  if (celebrating) {
    // Joyful ^ ^ curved pixel eyes
    px(ctx, hx + 9, hy + 10, 1, 2, "#fff4c9");
    px(ctx, hx + 10, hy + 9, 2, 1, "#fff4c9");
    px(ctx, hx + 12, hy + 10, 1, 2, "#fff4c9");
    px(ctx, hx + 20, hy + 10, 1, 2, "#fff4c9");
    px(ctx, hx + 21, hy + 9, 2, 1, "#fff4c9");
    px(ctx, hx + 23, hy + 10, 1, 2, "#fff4c9");
    // Open happy smile
    px(ctx, hx + 14, hy + 14, 5, 1, "#fff4c9");
    px(ctx, hx + 15, hy + 15, 3, 2, "#f0855b");
    px(ctx, hx + 15, hy + 17, 3, 1, "#fff4c9");
  } else if (blink) {
    px(ctx, hx + 9, hy + 11, 4, 1, "#fff4c9");
    px(ctx, hx + 20, hy + 11, 4, 1, "#fff4c9");
    px(ctx, hx + 15, hy + 15, 3, 1, "#fff4c9");
  } else {
    px(ctx, hx + 10, hy + 9, 2, 4, "#fff4c9");
    px(ctx, hx + 21, hy + 9, 2, 4, "#fff4c9");
    px(ctx, hx + 14, hy + 15, 1, 1, "#fff4c9");
    px(ctx, hx + 15, hy + 16, 3, 1, "#fff4c9");
    px(ctx, hx + 18, hy + 15, 1, 1, "#fff4c9");
  }
  // Peach blush pixels
  px(ctx, hx + 8, hy + 15, 2, 1, "#ec865d");
  px(ctx, hx + 23, hy + 15, 2, 1, "#ec865d");

  // Front orange ear disc ("DH")
  pBox(ctx, hx - 4, hy + 7, 6, 12, "#df5a24", "#3c150c", 1);
  px(ctx, hx - 3, hy + 8, 2, 3, "#ff9e4a");
  px(ctx, hx - 3, hy + 15, 3, 2, "#a33014");

  // ==================== RIGHT ARM -> PIXEL THUMBS UP! ====================
  const shX = mx + 2;
  const shY = my + 5;
  const hX = lerp(stem.x - 5, mx + 24, armRaise);
  const hY = lerp(stem.y - 1, my - 10, armRaise);
  const elX = lerp(mx + 6, mx + 14, armRaise);
  const elY = lerp(my + 8, my + 2, armRaise);

  pLine(ctx, shX, shY, elX, elY, "#3c150c", 5);
  pLine(ctx, elX, elY, hX, hY, "#3c150c", 5);
  pLine(ctx, shX, shY, elX, elY, "#ffe6be", 3);
  pLine(ctx, elX, elY, hX, hY, "#ffe6be", 3);

  // Hand / Mitten / Pixel Thumbs-up
  if (thumbPop > 0.2) {
    // Crisp upright pixel thumb
    pBox(ctx, hX - 2, hY - 9, 4, 8, "#ffe6be", "#3c150c", 1);
    px(ctx, hX - 1, hY - 8, 1, 3, "#fffaf0");
    // Warm brown pixel fist
    pBox(ctx, hX - 4, hY - 3, 8, 7, "#85381c", "#3c150c", 1);
    px(ctx, hX - 2, hY - 2, 3, 1, "#b85c35");
    // Three chunky golden celebration burst rays!
    if (thumbPop > 0.55) {
      pLine(ctx, hX - 7, hY - 9, hX - 11, hY - 13, "#f59d34", 2);
      pLine(ctx, hX, hY - 12, hX, hY - 17, "#ffd24d", 2);
      pLine(ctx, hX + 7, hY - 9, hX + 11, hY - 13, "#f59d34", 2);
    }
  } else {
    pBox(ctx, hX - 3, hY - 3, 6, 6, "#85381c", "#3c150c", 1);
  }

  // ==================== PIXEL SPEECH BUBBLE ====================
  if (speechOn) {
    const sProg = staticMode ? 1 : easeOutCubic(clamp01((t - (RAISE_END - 0.12)) / 0.35));
    if (sProg > 0.1) {
      const sbX = 204;
      const sbY = 44 + ri((1 - sProg) * 6);
      // Drop shadow
      px(ctx, sbX + 3, sbY + 3, 88, 28, "#8c5c42");
      // Bubble box
      pBox(ctx, sbX, sbY, 88, 28, "#fffaf0", "#581609", 2);
      // Stepped pixel tail pointing toward mascot
      px(ctx, sbX + 10, sbY + 27, 8, 3, "#fffaf0");
      px(ctx, sbX + 9, sbY + 28, 1, 2, "#581609");
      px(ctx, sbX + 18, sbY + 28, 1, 2, "#581609");
      px(ctx, sbX + 8, sbY + 30, 5, 2, "#fffaf0");
      px(ctx, sbX + 7, sbY + 30, 1, 2, "#581609");
      px(ctx, sbX + 13, sbY + 30, 5, 1, "#581609");
      px(ctx, sbX + 6, sbY + 32, 3, 2, "#fffaf0");
      px(ctx, sbX + 5, sbY + 32, 1, 2, "#581609");
      px(ctx, sbX + 9, sbY + 32, 4, 1, "#581609");
      px(ctx, sbX + 6, sbY + 34, 4, 1, "#581609");
      // Crisp German A1 text is rendered as a sharp HTML overlay aligned to this box.
    }
  }

  // Gentle RPG pixel sparkles when celebrating (kept clear of the speech bubble)
  if (celebrating) {
    const blink1 = staticMode || Math.sin(idle * 3.0) > -0.1;
    const blink2 = staticMode || Math.sin(idle * 3.0 + 1.8) > -0.1;
    const blink3 = staticMode || Math.sin(idle * 3.0 + 3.4) > -0.1;
    if (blink1) drawSparkle(ctx, bx - 30, by - 58, true);
    if (blink2) drawSparkle(ctx, bx + 42, by - 50, false, "#ffe680");
    if (blink3) drawSparkle(ctx, bx + 54, by - 36, true);
  }
}

export function MascotBicycleScene({
  subtext = "Dein Begleiter für geführte Lektionen und Übungen.",
  mode = "login",
  className,
}: {
  subtext?: string;
  mode?: "login" | "signup";
  className?: string;
}) {
  const { mascotMotion, setMascotMotion } = useHub();
  const greetings = GREETINGS_BY_MODE[mode];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sysReduced, setSysReduced] = useState(false);
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [playCount, setPlayCount] = useState(0);
  const [speechVisible, setSpeechVisible] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSysReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSysReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const staticMode = sysReduced || !mascotMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const render = (t: number, idle: number) => {
      const dist = staticMode ? 4.2 : distanceAt(t);
      const farScroll = dist * 16;
      const midScroll = dist * 34;
      const groundScroll = dist * 82;

      // 1. Dithered pastel sunset sky
      drawSky(ctx);

      // 2. Drifting pixel clouds
      const cloudShift = (farScroll * 0.45) % W;
      for (const ox of [0, W]) {
        drawCloud(ctx, ox + 28 - cloudShift, 42, 42);
        drawCloud(ctx, ox + 150 - cloudShift, 28, 52);
        drawCloud(ctx, ox + 248 - cloudShift, 52, 40);
      }

      // 3. Tiny pixel birds
      px(ctx, 212, 34, 2, 1, "#7c4b3a");
      px(ctx, 214, 35, 1, 1, "#7c4b3a");
      px(ctx, 215, 34, 2, 1, "#7c4b3a");
      px(ctx, 224, 28, 1, 1, "#7c4b3a");
      px(ctx, 225, 29, 1, 1, "#7c4b3a");
      px(ctx, 226, 28, 1, 1, "#7c4b3a");

      // 4. Far parallax Berlin skyline: Brandenburg Gate, Fernsehturm, townhouses
      const fMod = farScroll % W;
      for (const ox of [0, W]) {
        const bx = ox - fMod;
        // Soft distant autumn mounds
        pDisk(ctx, bx + 20, GROUND_Y + 2, 24, "#e6b384");
        pDisk(ctx, bx + 155, GROUND_Y + 2, 22, "#e3aa7a");
        pDisk(ctx, bx + 292, GROUND_Y + 2, 26, "#e6b384");
        drawBrandenburgGate(ctx, bx + 42);
        drawTownhouse(ctx, bx + 190, 38, 30);
        drawFernsehturm(ctx, bx + 252);
      }

      // 5. Mid parallax: lush autumn trees & vintage Berlin streetlamps
      const mMod = midScroll % W;
      for (const ox of [0, W]) {
        const mx = ox - mMod;
        drawTree(ctx, mx + 22, 18, 0);
        drawLamp(ctx, mx + 114);
        drawTree(ctx, mx + 220, 16, 1);
        drawLamp(ctx, mx + 296);
      }

      // 6. Gently drifting autumn leaves (kept behind mascot & logo)
      for (const leaf of LEAVES) {
        const ly = staticMode
          ? leaf.y
          : ((leaf.y + (t + idle) * 7.5 * leaf.s) % 126) - 6;
        const lx = staticMode
          ? leaf.x
          : leaf.x + Math.sin((t + idle) * 1.4 + leaf.p) * 8;
        drawPixelLeaf(ctx, lx, ly, leaf.c, leaf.h);
      }

      // 7. Scrolling pixel cobblestone plaza
      drawCobblestones(ctx, groundScroll);

      // 8. Hero pixel-art DeutschHub mascot on vintage bicycle
      drawMascotAndBike(ctx, t, idle, staticMode);
    };

    if (staticMode) {
      render(FULL_TIME, 0);
      setSpeechVisible(true);
      return;
    }

    setSpeechVisible(false);
    let shown = false;
    let rafId = 0;
    let start: number | null = null;
    const loop = (now: number) => {
      if (start === null) start = now;
      const elapsed = (now - start) / 1000;
      const t = Math.min(FULL_TIME, elapsed);
      const idle = elapsed > FULL_TIME ? elapsed - FULL_TIME : 0;
      render(t, idle);
      if (!shown && t >= RAISE_END - 0.08) {
        shown = true;
        setSpeechVisible(true);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [playCount, staticMode]);

  function replay() {
    setGreetingIndex((i) => (i + 1) % greetings.length);
    setPlayCount((c) => c + 1);
  }

  function nextGreeting() {
    setGreetingIndex((i) => (i + 1) % greetings.length);
  }

  return (
    <figure
      data-testid="mascot-bicycle-scene"
      className={cn(
        "relative overflow-hidden rounded-2xl border border-sand/90 bg-cream shadow-lg",
        className,
      )}
    >
      <div
        className="relative aspect-[16/9] w-full overflow-hidden cursor-pointer select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#bc693f]"
        role="button"
        tabIndex={0}
        aria-label="Replay DeutschHub bicycle mascot animation"
        onClick={replay}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            replay();
          }
        }}
      >
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="pixelated block h-full w-full"
          role="img"
          aria-label="16-bit pixel art DeutschHub mascot riding a bicycle in Berlin and giving a thumbs up"
        />
        {/* Exact new DeutschHub horizontal logo positioned crisply in the sky */}
        <img
          src="/brand/horizontal-light.svg"
          alt="DeutschHub"
          draggable={false}
          className="pointer-events-none absolute left-4 top-3.5 h-6 sm:h-7 w-auto drop-shadow-[0_1px_0_rgba(255,249,241,0.85)]"
        />
        {/* Crisp HTML text aligned inside the pixel-art speech bubble */}
        {speechVisible && (
          <div
            aria-hidden
            className="pointer-events-none absolute flex flex-col items-center justify-center text-center leading-tight"
            style={{
              left: "63.75%",
              top: "24.4%",
              width: "27.5%",
              height: "15.6%",
            }}
          >
            <span
              lang="de"
              className="text-[11px] sm:text-[13px] xl:text-[14px] font-extrabold text-wine"
            >
              {mode === "signup" ? "Willkommen!" : "Hallo!"}
            </span>
            <span
              lang="de"
              className="text-[9px] sm:text-[10.5px] xl:text-[11.5px] font-bold text-clay"
            >
              {mode === "signup" ? "Los geht's!" : "Bereit für Deutsch?"}
            </span>
          </div>
        )}
      </div>

      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-sand/70 bg-cream px-4 py-3">
        <div className="min-w-0">
          <span lang="de" className="block text-sm font-bold text-wine">
            {greetings[greetingIndex]}
          </span>
          <span className="block text-xs text-ink/70">{subtext}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={nextGreeting}
            title="Show next German greeting"
            aria-label="Next greeting"
            className="inline-flex items-center gap-1.5 rounded-lg border border-sand px-2.5 py-1.5 text-xs font-semibold text-wine hover:bg-paper"
          >
            <RefreshCw size={12} /> Next tip
          </button>
          <button
            type="button"
            onClick={replay}
            title="Replay bicycle animation"
            aria-label="Replay animation"
            className="inline-flex items-center gap-1.5 rounded-lg border border-sand px-2.5 py-1.5 text-xs font-semibold text-wine hover:bg-paper"
          >
            <RotateCcw size={12} /> Replay
          </button>
          <button
            type="button"
            aria-label={
              mascotMotion ? "Pause animations" : "Resume animations"
            }
            aria-pressed={!mascotMotion}
            title={mascotMotion ? "Pause animations" : "Resume animations"}
            onClick={() => setMascotMotion(!mascotMotion)}
            className="grid size-7 place-items-center rounded-lg border border-sand text-ink/75 hover:bg-paper hover:text-wine"
          >
            {mascotMotion ? <Pause size={13} /> : <Play size={13} />}
          </button>
        </div>
      </figcaption>
    </figure>
  );
}
