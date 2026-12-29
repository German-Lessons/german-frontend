import Link from "next/link";

export function BrandMark({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const stroke = inverted ? "#FFF4E8" : "#3D170F";
  const dot = inverted ? "#FF9142" : "#D9601F";
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      className={className ?? "w-8 h-8 shrink-0"}
    >
      <g transform="rotate(-90 50 49.5)">
        <path
          d="M24 40V58a26 26 0 0 0 52 0V40"
          fill="none"
          stroke={stroke}
          strokeWidth="16"
          strokeLinecap="round"
        />
        <g fill={dot}>
          <circle cx="35" cy="16" r="9" />
          <circle cx="65" cy="16" r="9" />
        </g>
      </g>
    </svg>
  );
}

export function Brand({ inverted = false }: { inverted?: boolean } = {}) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 text-[25px] font-extrabold tracking-[-.05em]"
    >
      <BrandMark inverted={inverted} className="w-[34px] h-[34px] shrink-0" />
      <span style={{ color: inverted ? "#FFF4E8" : "#3D170F" }}>
        Deutsch
        <span style={{ color: inverted ? "#F2A05C" : "#8C3D20" }}>Hub</span>
      </span>
    </Link>
  );
}
