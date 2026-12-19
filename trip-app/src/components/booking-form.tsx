"use client";

import { useRef, useState, type FormEvent } from "react";
import { Copy, Check, Plus } from "lucide-react";
import { saveBooking } from "@/app/bookings";
import {
  kinds,
  bookingFields,
  type BookingKind,
  decimal,
  type Booking,
} from "@/lib/domain/bookings";
import type { Dictionary } from "@/lib/i18n";
import { TripDate } from "./trip-date";
import { TimeField } from "./time-field";
import { Input } from "./ui/input";

export function CopyReference({
  value,
  label,
  copied,
}: {
  value: string;
  label: string;
  copied: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="flex max-w-full flex-wrap items-center gap-2 rounded-xl bg-slate-100 p-3 text-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {
          window.prompt(label, value);
        }
      }}
    >
      {done ? <Check size={16} /> : <Copy size={16} />}
      {done ? copied : label} <strong>{value}</strong>
    </button>
  );
}

export function BookingForm({
  access,
  t,
  members,
  currency,
  places,
  start,
  end,
  item,
}: {
  access: string;
  t: Dictionary;
  members: { id: string; name: string }[];
  currency: string;
  places: number;
  start: string;
  end: string;
  item?: Booking;
}) {
  const [kind, setKind] = useState<BookingKind>(item?.kind ?? "FLIGHT");
  const details = useRef<HTMLDetailsElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(
      form,
      (event.nativeEvent as SubmitEvent).submitter,
    );
    if (data.get("action") === "delete" && !confirm(t.bookingConfirm)) return;
    if (item) data.set("id", item.id);
    setPending(true);
    setError("");
    try {
      const failure = await saveBooking(access, data);
      if (failure) return setError(t[failure]);
      if (!item) {
        form.reset();
        setKind("FLIGHT");
      }
      if (details.current) details.current.open = false;
    } catch {
      setError(t.failed);
    } finally {
      setPending(false);
    }
  }
  return (
    <details ref={details} className="rounded-2xl bg-white">
      <summary
        className={
          item
            ? "cursor-pointer py-2 text-sm font-bold text-teal-800"
            : "primary cursor-pointer"
        }
      >
        {!item && <Plus size={18} />}
        {item ? t.edit : t.addBooking}
      </summary>
      <form method="post" onSubmit={submit} className={item ? "pt-2" : "p-5"}>
        <fieldset
          disabled={pending}
          className="grid min-w-0 gap-3 sm:grid-cols-2"
        >
          <label>
            {t.kind}
            <select
              name="kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as BookingKind)}
            >
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {t.kinds[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.bookingTitle}
            <Input
              name="title"
              required
              maxLength={120}
              defaultValue={item?.title}
            />
          </label>
          {bookingFields[kind].map((field) => (
            <label key={field}>
              {t.bookingFields[field]}
              <Input
                name={field}
                maxLength={160}
                defaultValue={item?.details[field] ?? ""}
              />
            </label>
          ))}
          <div className="sm:col-span-2 grid gap-3">
            {(["start", "end"] as const).map((part) => {
              const first = part === "start";
              const value = first ? item?.starts_at : item?.ends_at;
              const label = first ? t.bookingStart[kind] : t.bookingEnd[kind];
              return (
                <fieldset
                  key={part}
                  className="grid min-w-0 gap-3 sm:grid-cols-2 rounded-xl bg-slate-50 p-3"
                >
                  <legend className="px-1">
                    {label} {first ? "" : t.optional}
                  </legend>
                  <TripDate
                    name={part + "_date"}
                    label={t.dateLabel}
                    min={start}
                    max={end}
                    required={first}
                    initial={value?.slice(0, 10)}
                  />
                  <TimeField
                    name={part + "_time"}
                    label={t.timeLabel}
                    required={first}
                    initial={value?.slice(11, 16)}
                  />
                </fieldset>
              );
            })}
            <p className="text-sm">
              {start} – {end} · {t.localTime}
            </p>
          </div>
          <label>
            {t.reference}
            <Input
              name="reference_code"
              maxLength={100}
              defaultValue={item?.reference_code ?? ""}
            />
          </label>
          {(["location_url", "voucher_url"] as const).map((field) => (
            <label key={field}>
              {t[field]}
              <Input
                name={field}
                type="url"
                maxLength={2048}
                placeholder="https://"
                defaultValue={item?.[field] ?? ""}
              />
            </label>
          ))}
          <label className="flex items-center gap-2 py-1 sm:col-span-2">
            <input
              type="checkbox"
              className="size-5! w-5! m-0! accent-teal-800"
              name="on_itinerary"
              defaultChecked={item?.on_itinerary}
            />
            {t.linkPlan}
          </label>
          <label className="sm:col-span-2">
            {t.notes}
            <textarea
              name="notes"
              rows={3}
              maxLength={1000}
              defaultValue={item?.notes ?? ""}
              className="mt-2 block w-full resize-y rounded-xl border border-slate-300 bg-white p-3 font-normal"
            />
          </label>
          <p className="sm:col-span-2">{t.paymentHint}</p>
          <label>
            {t.amount} ({currency})
            <Input
              name="amount"
              inputMode={places ? "decimal" : "numeric"}
              maxLength={30}
              placeholder={decimal("0", places)}
              defaultValue={
                item?.amount_minor ? decimal(item.amount_minor, places) : ""
              }
            />
          </label>
          <label>
            {t.payer}
            <select name="paid_by" defaultValue={item?.paid_by ?? ""}>
              <option value="">—</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <p role="alert" className="sm:col-span-2">
              {error}
            </p>
          )}
          <button className="primary" name="action" value="save">
            {t.save}
          </button>
          {item && (
            <button
              className="p-3 text-red-700"
              formNoValidate
              name="action"
              value="delete"
            >
              {t.remove}
            </button>
          )}
        </fieldset>
      </form>
    </details>
  );
}
