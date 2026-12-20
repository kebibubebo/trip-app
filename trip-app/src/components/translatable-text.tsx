"use client";

import { useState } from "react";
import { Languages } from "lucide-react";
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
  children?: React.ReactNode;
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
        !result.translation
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
  return (
    <span className="block min-w-0">
      {children ?? <span className="whitespace-pre-wrap">{text}</span>}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        disabled={loading}
        title={t.translationHint}
        className="ml-1 inline-flex items-center gap-1 rounded-lg px-2 py-1 align-middle text-xs font-medium text-accent-foreground hover:bg-accent disabled:opacity-60"
      >
        <Languages size={14} />
        <span
          className={
            source === "task" || source === "taskMemo" ? "sr-only" : undefined
          }
        >
          {loading ? t.translating : open ? t.hideTranslation : t.translate}
        </span>
      </button>
      {open && (
        <span
          className="mt-1 block whitespace-pre-wrap rounded-lg bg-accent p-3 text-sm font-normal text-foreground"
          role="status"
        >
          {translation}
        </span>
      )}
      {error && (
        <span role="alert" className="block text-sm font-normal">
          {error}
        </span>
      )}
    </span>
  );
}
