import Link from "next/link";
export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 text-[25px] font-extrabold tracking-[-.055em]"
    >
      <svg
        aria-hidden
        viewBox="0 0 42 40"
        className="w-[39px]"
        fill="currentColor"
      >
        <path d="M1 10l18 7v20L1 30zm40 0-18 7v20l18-7z" />
        <path className="fill-clay" d="M6 3l15 7 15-7v5l-15 7L6 8z" />
      </svg>
      <span>
        Deutsch<span className="text-clay">Hub</span>
      </span>
    </Link>
  );
}
