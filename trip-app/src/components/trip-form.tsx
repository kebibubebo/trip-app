"use client";

import { useState, useTransition, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { createTrip } from "@/app/actions";
import type { Dictionary } from "@/lib/i18n";
import { AvatarFields } from "./onboarding";
import { DateInput } from "./trip-date";
import { FormSheet } from "./ui/form-sheet";
import { Button } from "./ui/button";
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
    <FormSheet title={t.start} closeLabel={t.close} pending={pending}>
      <form
        method="post"
        onSubmit={submit}
        className="grid gap-2 sm:grid-cols-2 sm:gap-3"
      >
        <label className="sm:col-span-2">
          {t.title}
          <Input
            name="title"
            required
            pattern=".*\S.*"
            maxLength={100}
            placeholder={t.example}
          />
        </label>
        <div className="grid gap-3 min-[350px]:grid-cols-2 sm:col-span-2">
          <label>
            {t.from}
            <DateInput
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
            <DateInput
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
        <details className="min-w-0 sm:col-span-2">
          <summary className="cursor-pointer font-semibold">
            {t.icon} · {t.color}
          </summary>
          <div className="mt-2 grid items-start gap-2 sm:grid-cols-[1fr_auto]">
            <AvatarFields t={t} />
          </div>
        </details>
        {!ready ? (
          <p role="alert" className="sm:col-span-2">
            {t.offline}
          </p>
        ) : (
          error && (
            <p role="alert" className="sm:col-span-2">
              {error}
            </p>
          )
        )}
        <Button type="submit" disabled={pending || !ready}>
          {pending ? t.busy : t.create}
          <ArrowRight size={18} />
        </Button>
      </form>
    </FormSheet>
  );
}
