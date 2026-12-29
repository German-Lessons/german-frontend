import { Search } from "lucide-react";
import { Mascot } from "./mascot";
import { Button } from "./ui/button";
import { filename, storage } from "@/lib/services";
import { cn } from "@/lib/utils";
export function Empty({
  title = "Nothing here yet",
  detail,
  success = false,
  children,
}: {
  title?: string;
  detail?: string;
  success?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section
      role="status"
      className="card text-center col-span-full flex flex-col items-center gap-3 py-10"
    >
      <Mascot mood={success ? "star" : "study"} />
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
      {children}
    </section>
  );
}
export function Loading() {
  return (
    <div role="status" className="grid gap-4 p-6">
      <Mascot className="mx-auto w-16" />
      <span className="sr-only">Loading</span>
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-cream/75 rounded-xl h-24 animate-pulse" />
      ))}
    </div>
  );
}
export function Tag({ text }: { text: string }) {
  return (
    <span
      className={cn(
        "tag",
        /Published|Completed|Graded|Submitted|Upcoming/.test(text) &&
          "bg-wine text-cream",
        text === "Late" && "bg-clay text-cream",
      )}
    >
      {text}
    </span>
  );
}
export function Bar({ value }: { value: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Progress"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="rounded-full h-2 bg-sand/55 overflow-hidden"
    >
      <div
        className="bg-clay h-full rounded-full transition-all duration-200"
        style={{ width: value + "%" }}
      />
    </div>
  );
}
export function PageTitle({
  title,
  info,
  children,
}: {
  title: string;
  info?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="row mb-6">
      <div>
        <h1>{title}</h1>
        {info && <p className="mt-2">{info}</p>}
      </div>
      {children}
    </header>
  );
}
export function Filters({
  search,
  set,
  children,
}: {
  search: string;
  set: (v: string) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-3 mb-5 [&>select]:w-auto [&>select]:grow sm:[&>select]:grow-0">
      <label className="relative min-w-44 flex-1">
        <Search size={17} className="absolute top-3.5 left-3 text-clay" />
        <input
          type="search"
          aria-label="Search"
          placeholder="Search…"
          style={{ paddingLeft: 38 }}
          value={search}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {children}
    </div>
  );
}
export function Filter({
  label,
  options,
  value,
  set,
}: {
  label: string;
  options: string[];
  value: string;
  set: (v: string) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">All {label}</option>
      {Array.from(new Set(options)).map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}
export function Attachment({ file, work }: { file: string; work?: string }) {
  const url =
    storage.url(file) ??
    (work ? "data:text/plain;charset=utf-8," + encodeURIComponent(work) : null);
  return (
    <div className="tile text-sm">
      {url && /\.(png|jpe?g|webp)$/i.test(file) && (
        <img
          className="mb-3 max-h-48 rounded-lg object-contain"
          src={url}
          alt={filename(file)}
        />
      )}
      {url ? (
        <a className="link" href={url} download={filename(file)}>
          Download {filename(file)}
        </a>
      ) : (
        <span>
          {filename(file)} · Local preview expired. Please reattach the file.
        </span>
      )}
    </div>
  );
}
export function Pager({
  page,
  set,
  count,
  size = 6,
}: {
  page: number;
  set: (p: number) => void;
  count: number;
  size?: number;
}) {
  return count > size ? (
    <div className="actions mt-5 justify-center">
      <Button
        size="sm"
        variant="outline"
        disabled={page <= 0}
        onClick={() => set(page - 1)}
      >
        Previous
      </Button>
      <span className="muted">
        {page + 1} / {Math.ceil(count / size)}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={(page + 1) * size >= count}
        onClick={() => set(page + 1)}
      >
        Next
      </Button>
    </div>
  ) : null;
}
