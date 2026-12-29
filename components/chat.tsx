"use client";
import { useState, useEffect, useRef } from "react";
import { Send, Trash2 } from "lucide-react";
import { tutor } from "@/lib/services";
import { useHub } from "./provider";
import { Button } from "./ui/button";
import { Modal } from "./ui/dialog";
import { Mascot } from "./mascot";
export function Chat({
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
} = {}) {
  const { s, update } = useHub(),
    [localOpen, setLocalOpen] = useState(false),
    [msg, set] = useState(""),
    [busy, wait] = useState(false),
    bottom = useRef<HTMLDivElement>(null);
  const open = controlledOpen ?? localOpen;
  const show = (next: boolean) => {
    setLocalOpen(next);
    onOpenChange?.(next);
  };
  useEffect(() => {
    if (open)
      requestAnimationFrame(() =>
        bottom.current?.scrollIntoView({ block: "nearest" }),
      );
  }, [open, s.chat, busy]);
  async function send(text: string) {
    if (!text.trim() || busy) return;
    update((d) => d.chat.push({ user: true, text }));
    set("");
    wait(true);
    try {
      const reply = await tutor.reply(text);
      update((d) => d.chat.push({ user: false, text: reply }));
    } catch {
      update((d) =>
        d.chat.push({ user: false, text: "I couldn’t reply. Try again." }),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {!hideTrigger && (
        <button
          aria-label="Chat with Fino"
          className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-20 size-14 sm:size-16 rounded-full bg-wine shadow-xl border-2 border-cream grid place-items-center hover:scale-105"
          onClick={() => show(true)}
        >
          <Mascot mood="chat" className="w-11" />
        </button>
      )}
      <Modal
        open={open}
        close={() => show(false)}
        title="Chat with Fino"
        drawer
      >
        <div className="row mb-4">
          <p className="text-xs">AI integration coming soon</p>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy || !s.chat.length}
            onClick={() => update((d) => (d.chat = []))}
          >
            <Trash2 />
            Clear chat
          </Button>
        </div>
        <div role="log" className="flex-1 overflow-y-auto space-y-4 pb-4">
          {!s.chat.length && (
            <div className="text-center py-6">
              <Mascot className="mx-auto mb-4" />
              <h2>Hallo, I’m Fino!</h2>
              <p className="mt-2">Try a question for a sample German lesson.</p>
            </div>
          )}
          {s.chat.map((m, i) => (
            <div
              key={i}
              className={
                "flex gap-2 items-end " + (m.user ? "justify-end" : "")
              }
            >
              {!m.user && <Mascot mood="chat" className="w-9 shrink-0" />}
              <div
                className={
                  "text-sm p-3 rounded-2xl max-w-[82%] leading-relaxed " +
                  (m.user ? "bg-wine text-cream" : "bg-paper")
                }
              >
                {m.text}
              </div>
            </div>
          ))}
          {busy && <p className="animate-pulse muted">Fino is typing…</p>}
          <div ref={bottom} />
        </div>
        {!s.chat.length && (
          <div className="stack mb-4">
            {[
              "How do I say hello?",
              "Explain der, die and das",
              "How do I use the past tense?",
            ].map((q) => (
              <Button key={q} variant="outline" onClick={() => send(q)}>
                {q}
              </Button>
            ))}
          </div>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(msg);
          }}
        >
          <input
            aria-label="Message"
            placeholder="Ask Fino…"
            value={msg}
            onChange={(e) => set(e.target.value)}
          />
          <Button aria-label="Send" disabled={busy || !msg.trim()}>
            <Send />
          </Button>
        </form>
      </Modal>
    </>
  );
}
