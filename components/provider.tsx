"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { migrate } from "@/lib/academy";
import { State, seed } from "@/lib/data";
import { repository } from "@/lib/services";
import { MotionConfig } from "framer-motion";
import { Toaster, toast } from "sonner";
type Store = {
  s: State;
  update: (edit: (draft: State) => void) => void;
  ready: boolean;
};
const Context = createContext<Store | null>(null);
export const useHub = () => useContext(Context)!;
export function Provider({ children }: { children: React.ReactNode }) {
  const [s, set] = useState(seed),
    [ready, start] = useState(false);
  useEffect(() => {
    try {
      const data = repository.read();
      const classroom = data ? migrate(data, seed()) : seed();
      classroom.notices.forEach((n, i) => {
        n.time ??= Date.now() - (i + 1) * 3600000;
      });
      set(classroom);
    } catch {
      toast.error("Could not restore the demo. Starting fresh.");
    }
    start(true);
  }, []);
  useEffect(() => {
    if (ready)
      try {
        repository.save(s);
      } catch {
        toast.error("Changes will be lost on reload.", { id: "storage" });
      }
  }, [s, ready]);
  function update(edit: (draft: State) => void) {
    set((old) => {
      const d = structuredClone(old);
      edit(d);
      return d;
    });
  }
  return (
    <Context.Provider value={{ s, update, ready }}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "#3C150C",
            color: "#fff9f1",
            borderColor: "#8C4022",
          },
        }}
      />
    </Context.Provider>
  );
}
