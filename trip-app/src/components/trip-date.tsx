"use client";

import { useId, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Input } from "./ui/input";

export function useDateRange(initialStart = "", initialEnd = "") {
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  function changeStart(date: string) {
    setStart(date);
    if (end < date) setEnd("");
  }
  return { start, end, changeStart, setEnd };
}

type Props = {
  label: string;
  name: string;
  min?: string;
  max?: string;
  initial?: string;
  value?: string;
  onDateChange?: (date: string) => void;
  required?: boolean;
  disabled?: boolean;
  clearLabel?: string;
  navigate?: boolean;
};

// Work with calendar dates in UTC so daylight saving cannot move a day.
export function TripDate({
  label,
  name,
  min: minimum,
  max = "9999-12-31",
  initial,
  value,
  onDateChange,
  required,
  disabled,
  clearLabel,
  navigate,
}: Props) {
  const min = minimum ?? "0001-01-01";
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [localDate, setLocalDate] = useState(initial ?? "");
  const selected = value ?? localDate;
  const changeDate = onDateChange ?? setLocalDate;
  const [month, setMonth] = useState("");
  const first = new Date((month || min.slice(0, 7)) + "-01T00:00:00Z");
  function adjacent(offset: number) {
    const d = new Date(first);
    d.setUTCMonth(d.getUTCMonth() + offset);
    return d.toISOString().slice(0, 7);
  }
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  function choose(date: string) {
    const field = input.current;
    if (!field) return;
    changeDate(date);
    popup.current?.hidePopover();
    if (navigate) {
      // The form is submitted before React renders the new value.
      field.value = date;
      field.form?.requestSubmit();
    }
  }
  return (
    <div className={navigate ? "w-44 min-w-0" : "min-w-0"}>
      <label htmlFor={id} className={navigate ? "sr-only" : ""}>
        {label}
      </label>
      <div className="relative">
        <Input
          type="date"
          ref={input}
          id={id}
          className={
            navigate
              ? "peer trip-date mt-0 h-[3.125rem] appearance-none"
              : "peer trip-date appearance-none"
          }
          name={name}
          min={min}
          max={max}
          value={selected}
          onChange={(event) => changeDate(event.currentTarget.value)}
          required={required}
          disabled={disabled}
        />
        {selected && !disabled && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-1 left-2 right-8 flex items-center bg-white pl-1 text-sm font-normal peer-focus:hidden sm:text-base"
          >
            {selected.replaceAll("-", ".")}
          </span>
        )}
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          popoverTarget={id + "-calendar"}
          className="absolute inset-y-0 right-0 flex items-center justify-end px-3 text-accent-foreground supports-[selector(:popover-open)]:left-0"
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
          if (!e.currentTarget.matches(":popover-open")) {
            setMonth("");
            return;
          }
          const now = new Date();
          const currentMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth()))
            .toISOString()
            .slice(0, 7);
          const date = selected || minimum || currentMonth;
          setMonth((date < min ? min : date > max ? max : date).slice(0, 7));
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
                    className="rounded-lg py-3 text-sm enabled:hover:bg-muted disabled:text-gray-400 disabled:opacity-100 aria-pressed:bg-accent-foreground aria-pressed:text-white"
                    style={
                      index === 0
                        ? { gridColumnStart: first.getUTCDay() + 1 }
                        : undefined
                    }
                    aria-pressed={date === selected}
                    onClick={() => choose(date)}
                  >
                    {index + 1}
                  </button>
                );
              })}
            </div>
            {clearLabel && selected && !required && (
              <button type="button" className="secondary mt-2" onClick={() => choose("")}>
                {clearLabel}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
