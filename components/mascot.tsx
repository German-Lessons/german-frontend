import { cn } from "@/lib/utils";
import type { MascotSvgMood } from "@/lib/mascot";

type Mood = MascotSvgMood;

export function Mascot({
  mood = "flame",
  className,
  paused = false,
}: {
  mood?: Mood;
  className?: string;
  paused?: boolean;
}) {
  const accent = {
    study: "#8c4022",
    star: "#d9893b",
    flame: "#a13418",
    chat: "#851d1b",
    thinking: "#8c4022",
  }[mood];

  return (
    <svg
      aria-hidden
      viewBox="0 0 40 44"
      shapeRendering="crispEdges"
      className={cn("w-24", !paused && "bob", paused && "mascot-paused", className)}
      fill="#3c150c"
    >
      {mood === "study" ? (
        <g>
          <path d="M2 6L20 1L38 6V8L20 13L2 8Z" />
          <path fill="#c77735" d="M20 5h3v2H9v7H7V6h13z" />
        </g>
      ) : mood === "star" ? (
        <path
          fill="#e99137"
          stroke="#8c4022"
          d="M20 1l2 4 5 1-4 4 1 5-4-2-5 2 1-5-3-4 5-1z"
        />
      ) : (
        <g className={paused ? undefined : "flicker"}>
          <path
            fill="#aa411e"
            d="M19 0h3v3h2v3h2v5h-2v3h-9v-2h-2V6h2V4h2v3h2z"
          />
          <path fill="#f59943" d="M20 3h1v2h2v4h1v2h-2v2h-6v-3h-1V8h3v1h2z" />
          <path fill="#fff0b4" d="M20 8h1v2h1v3h-4v-3h2z" />
        </g>
      )}
      {mood === "thinking" && (
        <g>
          <rect x="30" y="3" width="9" height="6" rx="1" fill="#fff9f1" stroke="#581609" strokeWidth="1" />
          <rect x="28" y="10" width="3" height="2" fill="#fff9f1" stroke="#581609" strokeWidth="0.7" />
          <rect x="32" y="5.5" width="1.4" height="1.4" fill="#581609" className={paused ? undefined : "mascot-dot"} />
          <rect x="34.2" y="5.5" width="1.4" height="1.4" fill="#581609" className={paused ? undefined : "mascot-dot"} style={{ animationDelay: "0.25s" }} />
          <rect x="36.4" y="5.5" width="1.4" height="1.4" fill="#581609" className={paused ? undefined : "mascot-dot"} style={{ animationDelay: "0.5s" }} />
        </g>
      )}
      <path d="M10 11h20v2h4v3h2v3h3v11h-4v3h-3v2h-2v2h4v6H6v-6h4v-2H8v-2H5v-3H1V19h3v-3h2v-3h4z" />
      <path fill={accent} d="M2 21h3v7H2zm33 0h3v7h-3zM9 38h22v5H9z" />
      <path
        fill="#dda270"
        d="M6 17h2v-2h3v-2h18v2h3v2h2v13h-2v2h-3v2H11v-2H8v-2H6zM13 39h14v4H13z"
      />
      <path
        fill="#ffe6be"
        d="M6 17h2v-2h3v-2h17v2h3v2h2v11h-2v2h-2v2H10v-2H8v-2H6zM15 40h10v3H15z"
      />
      <path fill="#fff9f1" d="M10 15h8v1h-6v1H9v4H8v-5h2z" />
      <path d="M11 18h18v2h2v8h-2v2H11v-2H9v-8h2z" />
      <g className={paused ? undefined : "blink"} fill="#fff2cb">
        {mood === "thinking" ? (
          <>
            <path d="M14 21h2v4h-2zm10 2h2v3h-2z" />
          </>
        ) : (
          <path d="M14 21h2v5h-2zm10 0h2v5h-2z" />
        )}
      </g>
      <path
        fill="#fff2cb"
        d={
          mood === "thinking"
            ? "M18 26h4v1h-4z"
            : "M18 25h1v1h2v-1h1v2h-4z"
        }
      />
      <path fill="#ec865d" d="M11 26h2v1h-2zm16 0h2v1h-2z" />
      {/* Burgundy scarf with subtle German-flag stripe accents */}
      <path fill="#8e2020" d="M11 35h18v3H11zm17 2h7v2h3v3h-5v-2h-5z" />
      <path fill="#c2482c" d="M12 35h13v1H12z" />
      <path fill="#311912" d="M35 39h3v1h-3z" />
      <path fill="#d94228" d="M35 40h3v1h-3z" />
      <path fill="#edae45" d="M35 41h3v1h-3z" />
      {mood === "chat" && <path d="M36 26v7H23v-2h11v-5z" />}
    </svg>
  );
}
