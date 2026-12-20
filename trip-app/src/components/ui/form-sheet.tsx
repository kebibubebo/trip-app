"use client";

import { useId, useRef, type ReactNode } from "react";
import { Info, Pencil, Plus, X } from "lucide-react";
import { Sheet } from "./sheet";

export function FormSheet({
  title,
  closeLabel,
  children,
  pending = false,
  wide,
  iconOnly,
  mode = "add",
  onOpen,
}: {
  title: string;
  closeLabel: string;
  children: ReactNode;
  pending?: boolean;
  wide?: boolean;
  iconOnly?: boolean;
  mode?: "add" | "edit" | "action" | "info";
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
        title={iconOnly ? title : undefined}
        aria-label={iconOnly ? title : undefined}
        className={
          iconOnly ? "icon-button" : mode === "add" ? "primary" : "secondary"
        }
        onClick={() => {
          onOpen?.();
          panel.current?.showModal();
          panel.current?.scrollTo(0, 0);
        }}
      >
        {mode === "add" && <Plus size={18} aria-hidden />}
        {mode === "edit" && <Pencil size={16} aria-hidden />}
        {mode === "info" && <Info size={17} aria-hidden />}
        {!iconOnly && title}
      </button>
      <Sheet
        ref={panel}
        className={wide ? "wide" : ""}
        aria-labelledby={id}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        onClose={() => trigger.current?.focus({ preventScroll: true })}
      >
        <div className="sticky top-0 z-10 mb-2 flex items-center justify-between gap-4 bg-card py-3">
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
