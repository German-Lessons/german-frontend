"use client";

import { useHub } from "./provider";

/**
 * Pure pixel-art SVG living overlay aligned 1:1 to `public/berlin.png` (1536 × 1024):
 *   - Replaces Fino's static head flame with a 4-frame flickering 16-bit pixel flame
 *     swaying organically with rising glowing pixel embers & soft warm halo.
 *   - Adds occasional natural eye blinks matching Fino's exact tilted visor eyes.
 *   - Pulses warm flickering glow on the Berlin streetlamp lantern & twinkling stars.
 *   - Drifts subtle pixel autumn leaves across the sunlit Brandenburg Gate sky.
 *
 * Fully CSS/SVG-driven (zero JS timer loops!), respects `prefers-reduced-motion`
 * and DeutschHub's `mascotMotion` toggle.
 */

// 14×16 pixel-art flame frames using Fino's exact sampled colors:
//   'r' = #c54317 (crimson-orange outer/tips)
//   'o' = #fe8e39 (sunset orange mid)
//   'g' = #ffc44d (warm gold inner)
//   'y' = #fee9a8 (bright cream-gold core)
const FLAME_COLORS: Record<string, string> = {
  r: "#c54317",
  o: "#fe8e39",
  g: "#ffc44d",
  y: "#fee9a8",
};

const FLAME_FRAMES: string[][] = [
  // Frame 0 — classic lean left tip
  [
    "......rr......",
    "......rrr.....",
    ".......rrr....",
    ".......rorr...",
    "...r...roorr..",
    "..rr...roorr..",
    ".rrro..roooor.",
    ".rroo.rrooor..",
    "rroooorroogrr.",
    "rroogggoogyrr.",
    "roogggyyggyrr.",
    "rrogyyyyyygrr.",
    ".rrogyyyygrr..",
    ".rroogyygrr...",
    "..rroggoorr...",
    "...rrrrrrr....",
  ],
  // Frame 1 — tall bright center surge
  [
    ".......rr.....",
    "......rrr.....",
    "......roor....",
    ".....rroorr...",
    ".....rooorr...",
    "..r..roooor.r.",
    ".rr.rroogorr..",
    ".rro.roggoorr.",
    "rroooroggyorr.",
    "rooggggyyygrr.",
    "rogyyyyyyygrr.",
    "rogyyyyyyyorr.",
    ".roggyyyygrr..",
    ".rrogyyygrr...",
    "..rroggoorr...",
    "...rrrrrrr....",
  ],
  // Frame 2 — playful curl right
  [
    "........rrr...",
    ".......rrr....",
    "......rror....",
    ".....rroor....",
    ".r...roooor...",
    ".rr..roogor.r.",
    "rro.rroogorrr.",
    "rroorrogoorr..",
    "rooggrooggrr..",
    "rooggyyyygorr.",
    "rrogyyyyyygrr.",
    ".rrogyyyygrr..",
    ".rrogyyyygrr..",
    "..rooggygrr...",
    "..rroggoorr...",
    "...rrrrrrr....",
  ],
  // Frame 3 — lively twin-lick crest
  [
    ".....rr.......",
    ".....rrr..r...",
    "......rr.rr...",
    ".....roorrr...",
    "..r..roooor...",
    ".rr..roogorr..",
    "rro.rroggoor..",
    "rrooroggyorr..",
    "rogggoogggorr.",
    "rogyyyyyyyorr.",
    "rogyyyyyyygrr.",
    "rrogyyyyygrr..",
    ".rrogyyyygrr..",
    ".rrogyyygrr...",
    "..rroggoorr...",
    "...rrrrrrr....",
  ],
];

function PixelFlameFrame({ frame }: { frame: string[] }) {
  const px = 10.1;
  const startX = 838;
  const startY = 94;
  const rects: React.ReactNode[] = [];

  for (let r = 0; r < frame.length; r++) {
    const row = frame[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      const fill = FLAME_COLORS[ch];
      if (!fill) continue;
      rects.push(
        <rect
          key={`${r}-${c}`}
          x={startX + c * px}
          y={startY + r * px}
          width={px + 0.6}
          height={px + 0.6}
          fill={fill}
        />,
      );
    }
  }
  return <>{rects}</>;
}

const EMBERS = [
  { x: 878, y: 120, delay: "0s", dur: "1.9s", dx: "-14px", s: 8 },
  { x: 912, y: 112, delay: "0.4s", dur: "2.2s", dx: "12px", s: 7 },
  { x: 942, y: 132, delay: "0.85s", dur: "1.8s", dx: "20px", s: 6 },
  { x: 896, y: 108, delay: "1.2s", dur: "2.4s", dx: "-8px", s: 9 },
  { x: 864, y: 140, delay: "1.55s", dur: "2.0s", dx: "-22px", s: 6 },
  { x: 928, y: 120, delay: "1.9s", dur: "2.1s", dx: "10px", s: 7 },
];

const LEAVES = [
  { x: 180, y: 60, delay: "0s", dur: "9.5s", fill: "#d95b26" },
  { x: 520, y: 30, delay: "3.2s", dur: "11s", fill: "#eb8b34" },
  { x: 1160, y: 120, delay: "1.6s", dur: "10s", fill: "#c9461d" },
  { x: 1320, y: 40, delay: "5.5s", dur: "12s", fill: "#f2a33a" },
];

export function HeroMascotFx() {
  const { mascotMotion } = useHub();
  if (!mascotMotion) return null;

  return (
    <div
      aria-hidden
      className="hero-mascot-fx pointer-events-none absolute inset-0 overflow-hidden"
    >
      <svg
        viewBox="0 0 1536 1024"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className="w-full h-full block"
      >
        <defs>
          <radialGradient id="dh-flame-aura" cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor="#ffd970" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#ff8b2e" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ff8b2e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="dh-lamp-aura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffe599" stopOpacity="0.52" />
            <stop offset="50%" stopColor="#ff9d3b" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ff9d3b" stopOpacity="0" />
          </radialGradient>
          {/* Soft peach sky patch matching public/berlin.png around the flame */}
          <linearGradient id="dh-flame-sky-mask" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fcddc1" />
            <stop offset="100%" stopColor="#fddfc0" />
          </linearGradient>
        </defs>

        {/* Warm flickering aura pulsing softly behind Fino's flame */}
        <ellipse
          cx="908"
          cy="192"
          rx="128"
          ry="118"
          fill="url(#dh-flame-aura)"
          className="dh-aura-pulse"
        />

        {/* Warm glow pulsing around the Berlin streetlamp */}
        <circle
          cx="1434"
          cy="288"
          r="98"
          fill="url(#dh-lamp-aura)"
          className="dh-lamp-pulse"
        />

        {/* Clean peach-sky patch covering only the static pixel flame above the dark head rim */}
        <path
          d="M830 102 H986 V250 Q940 264 902 258 Q865 254 830 248 Z"
          fill="url(#dh-flame-sky-mask)"
        />

        {/* 4-frame animated 16-bit pixel flame! */}
        <g className="dh-flame-sway" style={{ transformOrigin: "908px 258px" }}>
          {FLAME_FRAMES.map((frame, i) => (
            <g key={i} className={`dh-flame-frame dh-flame-f${i}`}>
              <PixelFlameFrame frame={frame} />
            </g>
          ))}
        </g>

        {/* Tiny rising glowing pixel fire embers drifting upward from Fino's head */}
        {EMBERS.map((e, i) => (
          <rect
            key={i}
            x={e.x}
            y={e.y}
            width={e.s}
            height={e.s}
            fill={i % 2 === 0 ? "#ffe58f" : "#ff8930"}
            className="dh-ember-rise"
            style={
              {
                animationDelay: e.delay,
                animationDuration: e.dur,
                "--dh-dx": e.dx,
              } as React.CSSProperties
            }
          />
        ))}

        {/* Cute natural eye blink eyelids matching Fino's exact tilted visor eyes */}
        <g className="dh-blink-group">
          <rect
            x="797"
            y="362"
            width="62"
            height="96"
            rx="8"
            fill="#4a1d12"
            transform="rotate(4 828 410)"
          />
          <rect
            x="926"
            y="374"
            width="46"
            height="86"
            rx="8"
            fill="#4a1d12"
            transform="rotate(4 949 417)"
          />
        </g>

        {/* Twinkling pixel star accents near Fino */}
        {[
          { x: 711, y: 279, d: "0s" },
          { x: 643, y: 396, d: "0.9s" },
          { x: 1084, y: 250, d: "1.6s" },
        ].map((s, i) => (
          <g
            key={i}
            className="dh-star-twinkle"
            style={{
              transformOrigin: `${s.x}px ${s.y}px`,
              animationDelay: s.d,
            }}
          >
            <rect x={s.x - 4} y={s.y - 16} width="8" height="32" fill="#fff7d1" />
            <rect x={s.x - 16} y={s.y - 4} width="32" height="8" fill="#fff7d1" />
          </g>
        ))}

        {/* Gentle drifting pixel autumn leaves */}
        {LEAVES.map((l, i) => (
          <rect
            key={i}
            x={l.x}
            y={l.y}
            width="14"
            height="10"
            fill={l.fill}
            className="dh-leaf-drift"
            style={{
              animationDelay: l.delay,
              animationDuration: l.dur,
            }}
          />
        ))}
      </svg>
    </div>
  );
}
