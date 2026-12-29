"use client";
import { UploadCloud } from "lucide-react";
import { useState } from "react";
export function Dropzone({
  label,
  accept,
  pick,
  disabled = false,
}: {
  label: string;
  accept: string;
  pick: (file: File) => void;
  disabled?: boolean;
}) {
  const [over, set] = useState(false),
    [name, show] = useState("");
  function choose(f?: File) {
    if (f && !disabled) {
      show(f.name);
      pick(f);
    }
  }
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        set(true);
      }}
      onDragLeave={() => set(false)}
      onDrop={(e) => {
        e.preventDefault();
        set(false);
        choose(e.dataTransfer.files[0]);
      }}
      className={
        "relative flex flex-col items-center gap-2 p-6 text-center rounded-2xl border-2 border-dashed border-clay/45 bg-[#fffcf7] focus-within:ring-2 ring-clay hover:bg-paper hover:border-clay hover:shadow-sm transition-all cursor-pointer " +
        (over ? "bg-sand/60 border-wine scale-[1.01]" : "")
      }
    >
      <UploadCloud className="text-clay" />
      {label}
      <span className="muted">
        {name || "Drop a file here or click to browse"}
      </span>
      <input
        className="absolute inset-0 opacity-0 cursor-pointer !h-full"
        aria-label={label}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}
