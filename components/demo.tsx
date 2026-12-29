"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Presentation, LoaderCircle } from "lucide-react";
import { roleNames, signedIn } from "@/lib/academy";
import { Role } from "@/lib/data";
import { auth } from "@/lib/services";
import { useHub } from "./provider";
import { Button } from "./ui/button";
export function Demo() {
  const { update } = useHub(),
    router = useRouter(),
    [busy, set] = useState<Role>();
  return (
    <div className="grid gap-3">
      {(["student", "learner", "teacher"] as const).map((role) => (
        <Button
          key={role}
          variant="outline"
          className="px-2"
          disabled={!!busy}
          onClick={async () => {
            set(role);
            await auth.demo(role);
            update((s) => signedIn(s, role));
            router.push("/" + role);
          }}
        >
          {busy === role ? (
            <LoaderCircle className="animate-spin" />
          ) : role !== "teacher" ? (
            <GraduationCap />
          ) : (
            <Presentation />
          )}{" "}
          Demo {roleNames[role]}
        </Button>
      ))}
    </div>
  );
}
