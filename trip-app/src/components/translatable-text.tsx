"use client";

import { useEffect, useState } from "react";
import { Languages, LoaderCircle } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";

type Props = {
  access: string;
  id: string;
  source:
    | "trip"
    | "plan"
    | "description"
    | "booking"
    | "notes"
    | "task"
    | "taskMemo"
    | "expense"
    | "memo";
  text: string;
  t: Dictionary;
  children?: (value: string) => React.ReactNode;
};

export function TranslatableText(props: Props) {
  return (
    <Translation
      key={JSON.stringify([
        props.id,
        props.source,
        props.text,
        props.t.translate,
      ])}
      {...props}
    />
  );
}

function Translation({ access, id, source, text, t, children }: Props) {
  const [translation, setTranslation] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(""), 4000);
    return () => window.clearTimeout(timer);
  }, [error]);

  async function toggle() {
    if (translation) return setOpen(!open);
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access, id, source }),
      });
      if (response.status === 429) return setError(t.translationLimit);
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (
        result.original !== text.trim() ||
        result.locale !== document.documentElement.lang ||
        typeof result.translation !== "string" ||
        !result.translation.trim()
      )
        throw new Error();
      setTranslation(result.translation);
      setOpen(true);
    } catch {
      setError(t.translationError);
    } finally {
      setLoading(false);
    }
  }
  const value = open ? translation : text;
  const label = loading ? t.translating : open ? t.showOriginal : t.translate;
  return (
    <span className="flex min-w-0 items-start gap-1 [overflow-wrap:anywhere]">
      {children ? (
        children(value)
      ) : (
        <span
          className="min-w-0 whitespace-pre-wrap"
          dir="auto"
          aria-live="polite"
        >
          {value}
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-pressed={open}
        aria-busy={loading}
        disabled={loading}
        title={open || loading ? label : t.translationHint}
        className="inline-grid size-7 shrink-0 place-items-center rounded-full text-stone-500 hover:bg-accent aria-pressed:bg-accent aria-pressed:text-[#c44526]"
      >
        {loading ? (
          <LoaderCircle
            size={15}
            className="motion-safe:animate-spin"
            aria-hidden
          />
        ) : (
          <Languages size={15} aria-hidden />
        )}
      </button>
      {error && (
        <span
          role="alert"
          className="pointer-events-none fixed inset-x-0 top-4 z-50 mx-auto w-fit max-w-[90vw] rounded-xl bg-white px-4 py-3 text-center text-sm font-medium shadow-lg"
        >
          {error}
        </span>
      )}
    </span>
  );
}
