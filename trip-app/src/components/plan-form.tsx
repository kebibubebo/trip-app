"use client";
import { TranslatableText } from "./translatable-text";

import { useState, useRef, type FormEvent } from "react";
import { ChevronUp, ChevronDown, Plus } from "lucide-react";
import { changeItinerary } from "@/app/itinerary";
import type { Dictionary } from "@/lib/i18n";
import { MemberAvatar } from "./member-avatar";
import { Input } from "./ui/input";

export type Plan = {
  id: string;
  title: string;
  description: string | null;
  start_time: string | null;
  day_index: number | null;
  created_by: string;
};
type Props = {
  access: string;
  t: Dictionary;
  start: string;
  end: string;
  date: string;
  wish: boolean;
  item?: Plan;
  first?: boolean;
  last?: boolean;
  author?: { name: string; avatar_icon: string; avatar_color: string };
};

export function PlanForm({
  access,
  t,
  start,
  end,
  date,
  wish,
  item,
  first,
  last,
  author,
}: Props) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(
      form,
      (event.nativeEvent as SubmitEvent).submitter,
    );
    if (data.get("action") === "delete" && !window.confirm(t.confirm)) return;
    data.set("day", wish ? "wish" : date);
    if (item) data.set("id", item.id);
    setPending(true);
    setFailed(false);
    try {
      if (!(await changeItinerary(access, data))) return setFailed(true);
      if (!item) form.reset();
      if (details.current) details.current.open = false;
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  const edit = (
    <form
      method="post"
      onSubmit={submit}
      className="mt-3 grid gap-2"
      key={JSON.stringify([item?.title, item?.start_time, item?.description])}
    >
      <Input
        name="title"
        required
        pattern=".*\S.*"
        maxLength={120}
        placeholder={t.planTitle}
        aria-label={t.planTitle}
        defaultValue={item?.title}
      />
      <label>
        {t.time}
        <Input
          name="time"
          type="time"
          defaultValue={item?.start_time?.slice(0, 5)}
        />
      </label>
      <label className="sm:col-span-2">
        {t.description}
        <textarea
          name="description"
          rows={3}
          maxLength={1000}
          defaultValue={item?.description ?? ""}
          className="mt-2 block w-full resize-y rounded-xl border border-slate-300 bg-white p-3 font-normal"
        />
      </label>
      <button className="primary" name="action" value={item ? "edit" : "add"}>
        {t.save}
      </button>
    </form>
  );
  return (
    <fieldset
      disabled={pending}
      className="min-w-0 rounded-2xl bg-white p-4 text-sm disabled:opacity-60"
    >
      {item && (
        <>
          <div className="flex items-start justify-between gap-2">
            <div>
              {item.start_time && (
                <time className="block font-bold text-teal-700">
                  {item.start_time.slice(0, 5)}
                </time>
              )}
              <TranslatableText
                t={t}
                access={access}
                id={item.id}
                source="plan"
                text={item.title}
              >
                <strong className="text-base">{item.title}</strong>
              </TranslatableText>
            </div>
            <form method="post" onSubmit={submit} className="flex shrink-0">
              <button
                className="p-1 disabled:opacity-20"
                disabled={first}
                name="action"
                value="up"
                aria-label={t.up}
              >
                <ChevronUp />
              </button>
              <button
                className="p-1 disabled:opacity-20"
                disabled={last}
                name="action"
                value="down"
                aria-label={t.down}
              >
                <ChevronDown />
              </button>
            </form>
          </div>
          {item.description && (
            <p>
              <TranslatableText
                t={t}
                access={access}
                id={item.id}
                source="description"
                text={item.description}
              />
            </p>
          )}
          {author && (
            <div className="my-2 flex items-center gap-2 text-xs">
              <MemberAvatar
                icon={author.avatar_icon}
                color={author.avatar_color}
              />
              {author.name}
            </div>
          )}
          <form method="post" onSubmit={submit}>
            <input type="hidden" name="target" value={wish ? date : "wish"} />
            <button
              className="mb-2 rounded-lg bg-teal-50 px-3 py-2 font-semibold text-teal-800"
              name="action"
              value="move"
            >
              {wish ? t.toDay : t.toWish}
            </button>
          </form>
        </>
      )}
      <details ref={details}>
        <summary className="cursor-pointer font-semibold">
          {item ? (
            t.edit
          ) : (
            <>
              <Plus className="inline" size={16} />
              {wish ? t.addWish : t.addPlan}
            </>
          )}
        </summary>
        {edit}
        {item && (
          <>
            <form
              method="post"
              onSubmit={submit}
              className="mt-4 grid gap-2 border-t border-slate-200 pt-3"
            >
              <label>
                {t.move}
                <input
                  name="target"
                  type="date"
                  required
                  min={start}
                  max={end}
                  defaultValue={date}
                  key={date}
                />
              </label>
              <button
                className="rounded-xl border p-2"
                name="action"
                value="move"
              >
                {t.go}
              </button>
            </form>
            <form method="post" onSubmit={submit}>
              <button
                className="mt-3 text-red-700"
                name="action"
                value="delete"
              >
                {t.remove}
              </button>
            </form>
          </>
        )}
      </details>
      {failed && <p role="alert">{t.failed}</p>}
    </fieldset>
  );
}
