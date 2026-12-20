"use client";

import { useId, useRef, useState } from "react";
import { WheelPicker, WheelPickerWrapper } from "@ncdai/react-wheel-picker";
import "@ncdai/react-wheel-picker/style.css";
import type { Dictionary } from "@/lib/i18n";
import { Clock } from "lucide-react";
import { Input } from "./ui/input";

function options(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const value = String(index).padStart(2, "0");
    return { value, label: value };
  });
}

const hours = options(24);
const minutes = options(60);

export function TimeField({
  t,
  name,
  label,
  initial,
  required = false,
}: {
  t: Dictionary;
  name: string;
  label: string;
  initial?: string;
  required?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<string[] | null>(null);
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
          inputMode="numeric"
          onInput={(event) => {
            const field = event.currentTarget;
            if (/^\d{4}$/.test(field.value)) {
              field.value =
                field.value.slice(0, 2) + ":" + field.value.slice(2);
            }
          }}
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
        role="dialog"
        aria-label={label}
        onToggle={(event) => {
          const field = input.current;
          if (event.newState === "open" && field) {
            setDraft(
              field.value && field.validity.valid
                ? field.value.split(":")
                : ["09", "00"],
            );
          } else {
            setDraft(null);
          }
        }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[min(21rem,92vw)] overflow-auto rounded-3xl border border-border bg-card p-5 text-foreground shadow-xl backdrop:bg-foreground/25"
      >
        {draft && (
          <>
            <div className="mb-3 flex items-center justify-between gap-2">
              <strong>{label}</strong>
              <output className="text-xl font-bold tabular-nums text-accent-foreground">
                {draft.join(":")}
              </output>
            </div>
            <div className="grid grid-cols-2 text-center text-sm text-muted-foreground">
              <span>{t.hour}</span>
              <span>{t.minute}</span>
            </div>
            <WheelPickerWrapper className="time-wheels tabular-nums">
              {[hours, minutes].map((items, index) => (
                <WheelPicker
                  key={index}
                  infinite
                  visibleCount={16}
                  optionItemHeight={40}
                  options={items}
                  value={draft[index]}
                  onValueChange={(value) =>
                    setDraft(
                      (current) =>
                        current &&
                        current.map((part, i) => (i === index ? value : part)),
                    )
                  }
                />
              ))}
            </WheelPickerWrapper>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                className="secondary flex-1"
                onClick={() => popup.current?.hidePopover()}
              >
                {t.cancel}
              </button>
              <button
                type="button"
                className="primary flex-1"
                onClick={() => {
                  if (input.current) input.current.value = draft.join(":");
                  popup.current?.hidePopover();
                }}
              >
                {t.applyTime}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
