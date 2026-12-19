"use client";

import { useState, useTransition, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { createTrip } from "@/app/actions";
import type { Dictionary } from "@/lib/i18n";
import { AvatarFields } from "./onboarding";
import { Input } from "./ui/input";

export function TripForm({
  t,
  currencies,
  ready,
}: {
  t: Dictionary;
  currencies: { id: string; name?: string }[];
  ready: boolean;
}) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    startTransition(async () => {
      // Let Next.js handle the redirect on success.
      const failure = await createTrip(form);
      setError(t[failure]);
    });
  }
  return (
    <form method="post" onSubmit={submit} className="grid gap-5">
      <label>
        {t.title}
        <Input
          name="title"
          required
          pattern=".*\S.*"
          maxLength={100}
          placeholder={t.example}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
        <label>
          {t.from}
          <Input
            type="date"
            name="start_date"
            required
            value={start}
            onChange={(e) => {
              const value = e.target.value;
              setStart(value);
              if (end && end < value) setEnd("");
            }}
          />
        </label>
        <label>
          {t.to}
          <Input
            type="date"
            name="end_date"
            min={start}
            required
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
      </div>
      <label>
        {t.currency}
        <select name="base_currency" defaultValue="KRW">
          {currencies.map(({ id, name }) => (
            <option key={id} value={id}>
              {id} · {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t.name}
        <Input name="name" required maxLength={40} pattern=".*\S.*" />
      </label>
      <details className="min-w-0">
        <summary className="cursor-pointer font-semibold">
          {t.icon} · {t.color}
        </summary>
        <AvatarFields t={t} />
      </details>
      {!ready ? (
        <p role="alert">{t.offline}</p>
      ) : (
        error && <p role="alert">{error}</p>
      )}
      <button disabled={pending || !ready} className="primary">
        {pending ? t.busy : t.create}
        <ArrowRight size={18} />
      </button>
    </form>
  );
}
