"use client";

import { useId, useRef, type ReactNode } from "react";
import { Pencil, Plus, X } from "lucide-react";
import { Sheet } from "./sheet";

export function FormSheet({
  title,
  closeLabel,
  children,
  pending,
  mode = "add",
  onOpen,
}: {
  title: string;
  closeLabel: string;
  children: ReactNode;
  pending: boolean;
  mode?: "add" | "edit" | "action";
  onOpen?: () => void;
}) {
  const id = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        disabled={pending}
        className={mode === "add" ? "primary" : "secondary"}
        onClick={() => {
          onOpen?.();
          panel.current?.showModal();
          panel.current?.scrollTo(0, 0);
        }}
      >
        {mode === "add" && <Plus size={18} aria-hidden />}
        {mode === "edit" && <Pencil size={16} aria-hidden />}
        {title}
      </button>
      <Sheet
        ref={panel}
        aria-labelledby={id}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        onClose={() => trigger.current?.focus({ preventScroll: true })}
      >
        <div className="sticky top-0 z-10 mb-4 flex items-center justify-between gap-4 bg-card py-3">
          <h2 id={id}>{title}</h2>
          <button
            type="button"
            aria-label={closeLabel}
            disabled={pending}
            className="rounded-full bg-accent p-3"
            onClick={() => panel.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </Sheet>
    </>
  );
}
