"use client";

import { useId, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { Input } from "./ui/input";

export function TimeField({
  name,
  label,
  initial,
  required = false,
}: {
  name: string;
  label: string;
  initial?: string;
  required?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <div className="min-w-0">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <Input
          ref={input}
          id={id}
          name={name}
          defaultValue={initial}
          placeholder="hh:mm"
          autoComplete="off"
          maxLength={5}
          required={required}
          pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
          type="text"
          className="trip-time"
        />
        <button
          type="button"
          aria-label={label}
          popoverTarget={id + "-times"}
          className="absolute inset-y-0 right-0 px-4 text-accent-foreground"
        >
          <Clock size={19} />
        </button>
      </div>
      <div
        id={id + "-times"}
        ref={popup}
        popover="auto"
        onToggle={(e) => setOpen(e.currentTarget.matches(":popover-open"))}
        className="fixed inset-0 m-auto max-h-[65dvh] w-[min(22rem,90vw)] overflow-auto rounded-3xl border border-border bg-card p-3 shadow-xl backdrop:bg-foreground/25"
      >
        {open && (
          <>
            <p className="sticky top-0 bg-white py-2 text-center font-bold">
              {label}
            </p>
            <div className="grid grid-cols-4 gap-1">
              {Array.from({ length: 96 }, (_, i) => {
                const hour = String(Math.floor(i / 4)).padStart(2, "0");
                const time = hour + ":" + String((i % 4) * 15).padStart(2, "0");
                return (
                  <button
                    key={time}
                    type="button"
                    className="rounded-lg bg-accent py-3 text-sm hover:bg-accent-foreground hover:text-white"
                    onClick={() => {
                      if (input.current) input.current.value = time;
                      popup.current?.hidePopover();
                    }}
                  >
                    {time}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
