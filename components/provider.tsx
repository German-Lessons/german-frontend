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
  mascotMotion: boolean;
  setMascotMotion: (enabled: boolean) => void;
};
const Context = createContext<Store | null>(null);
export const useHub = () => useContext(Context)!;
export function Provider({ children }: { children: React.ReactNode }) {
  const [s, set] = useState(seed),
    [ready, start] = useState(false),
    [mascotMotion, setMotion] = useState(true);
  useEffect(() => {
    try {
      const data = repository.read();
      const classroom = data ? migrate(data, seed()) : seed();
      classroom.notices.forEach((n, i) => {
        n.time ??= Date.now() - (i + 1) * 3600000;
      });
      set(classroom);
      const savedMotion = localStorage.getItem("dh.mascotMotion");
      if (savedMotion === "off") setMotion(false);
    } catch {
      toast.error("Could not restore the demo. Starting fresh.");
    }
    start(true);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.mascotMotion = mascotMotion ? "on" : "off";
  }, [mascotMotion]);
  function setMascotMotion(enabled: boolean) {
    setMotion(enabled);
    try {
      localStorage.setItem("dh.mascotMotion", enabled ? "on" : "off");
    } catch {
      // Ignore storage quota or privacy-mode errors for UI preferences.
    }
  }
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
    <Context.Provider
      value={{ s, update, ready, mascotMotion, setMascotMotion }}
    >
      <MotionConfig reducedMotion={mascotMotion ? "user" : "always"}>
        {children}
      </MotionConfig>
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
