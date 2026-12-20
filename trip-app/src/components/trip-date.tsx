"use client";

import { useId, useRef, useState, type ComponentProps } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Input } from "./ui/input";

// Keep native editing and ISO form values, and format the resting field consistently.
export function DateInput(props: ComponentProps<"input">) {
  const [date, setDate] = useState(props.defaultValue ?? "");
  const value = props.value ?? date;
  return (
    <span className="relative block">
      <Input
        {...props}
        type="date"
        className={"peer " + (props.className ?? "")}
        onInput={(event) => setDate(event.currentTarget.value)}
      />
      {!!value && !props.disabled && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-1 left-2 right-8 flex items-center bg-white pl-1 text-sm sm:text-base font-normal peer-focus:hidden"
        >
          {String(value).replaceAll("-", ".")}
        </span>
      )}
    </span>
  );
}

type Props = {
  label: string;
  name: string;
  min: string;
  max: string;
  initial?: string;
  required?: boolean;
  navigate?: boolean;
};

// Work with calendar dates in UTC so daylight saving cannot move a day.
export function TripDate({
  label,
  name,
  min,
  max,
  initial,
  required,
  navigate,
}: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(initial);
  const [month, setMonth] = useState("");
  const first = new Date((month || min.slice(0, 7)) + "-01T00:00:00Z");
  function adjacent(offset: number) {
    const d = new Date(first);
    d.setUTCMonth(d.getUTCMonth() + offset);
    return d.toISOString().slice(0, 7);
  }
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={navigate ? "sr-only" : ""}>
        {label}
      </label>
      <div className="relative">
        <DateInput
          ref={input}
          id={id}
          className="trip-date"
          name={name}
          min={min}
          max={max}
          defaultValue={initial}
          required={required}
        />
        <button
          type="button"
          aria-label={label}
          popoverTarget={id + "-calendar"}
          className="absolute inset-y-0 right-0 px-3 text-accent-foreground"
        >
          <CalendarDays size={18} />
        </button>
      </div>
      <div
        ref={popup}
        popover="auto"
        id={id + "-calendar"}
        className="fixed inset-0 m-auto w-[min(23rem,94vw)] rounded-3xl border border-border bg-card p-3 shadow-xl backdrop:bg-foreground/25"
        onToggle={(e) => {
          setSelected(input.current?.value);
          const value = input.current?.value || min;
          setMonth(
            e.currentTarget.matches(":popover-open")
              ? (value < min ? min : value > max ? max : value).slice(0, 7)
              : "",
          );
        }}
      >
        {month && (
          <>
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                className="p-2"
                aria-label={adjacent(-1)}
                disabled={month <= min.slice(0, 7)}
                onClick={() => setMonth(adjacent(-1))}
              >
                <ChevronLeft />
              </button>
              <strong aria-live="polite">{month.replace("-", ".")}</strong>
              <button
                type="button"
                className="p-2"
                aria-label={adjacent(1)}
                disabled={month >= max.slice(0, 7)}
                onClick={() => setMonth(adjacent(1))}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="grid grid-cols-7 text-center">
              {Array.from({ length: 7 }, (_, day) => (
                <span key={day} className="pb-2 text-sm text-muted-foreground">
                  {new Date(Date.UTC(2023, 0, day + 1)).toLocaleDateString(
                    document.documentElement.lang,
                    { weekday: "short", timeZone: "UTC" },
                  )}
                </span>
              ))}
              {Array.from({ length: last.getUTCDate() }, (_, index) => {
                const date = month + "-" + String(index + 1).padStart(2, "0");
                return (
                  <button
                    key={date}
                    type="button"
                    aria-label={date}
                    disabled={date < min || date > max}
                    className="rounded-lg py-3 text-sm enabled:hover:bg-muted disabled:opacity-25 aria-pressed:bg-accent-foreground aria-pressed:text-white"
                    style={
                      index === 0
                        ? { gridColumnStart: first.getUTCDay() + 1 }
                        : undefined
                    }
                    aria-pressed={date === selected}
                    onClick={() => {
                      const field = input.current;
                      if (!field) return;
                      field.value = date;
                      field.dispatchEvent(
                        new Event("input", { bubbles: true }),
                      );
                      popup.current?.hidePopover();
                      if (navigate) field.form?.requestSubmit();
                    }}
                  >
                    {index + 1}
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
