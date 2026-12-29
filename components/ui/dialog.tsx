"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";
export function Modal({
  open,
  close,
  title,
  children,
  wide = false,
  drawer = false,
}: {
  open: boolean;
  close: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
  drawer?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[#2b1008]/45 backdrop-blur-[5px] fade" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            "fixed z-50 left-1/2 top-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 max-h-[90dvh] overflow-y-auto rounded-2xl border border-sand/90 bg-cream/98 shadow-[0_24px_60px_-20px_rgba(43,16,8,0.45)] p-6 fade",
            wide ? "max-w-2xl" : "max-w-md",
            drawer &&
              "left-auto right-0 top-0 translate-x-0 translate-y-0 rounded-none border-y-0 border-r-0 h-dvh max-h-dvh flex flex-col",
          )}
        >
          <div className="flex items-center justify-between mb-5 gap-3">
            <Dialog.Title className="text-xl font-bold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Confirm({
  title,
  detail,
  onConfirm,
  close,
  label = "Confirm",
}: {
  title: string;
  detail: string;
  onConfirm: () => void;
  close: () => void;
  label?: string;
}) {
  return (
    <Modal open title={title} close={close}>
      <p>{detail}</p>
      <div className="actions mt-6 justify-end">
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button onClick={onConfirm}>{label}</Button>
      </div>
    </Modal>
  );
}
