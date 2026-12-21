"use client";
import { FormSheet } from "./ui/form-sheet";

import { useState, type FormEvent } from "react";
import { Copy, Check } from "lucide-react";
import { saveBooking } from "@/app/bookings";
import {
  kinds,
  bookingFields,
  type BookingKind,
  decimal,
  type Booking,
} from "@/lib/domain/bookings";
import type { Dictionary } from "@/lib/i18n";
import { TripDate, useDateRange } from "./trip-date";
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
      className="flex max-w-full flex-wrap items-center gap-2 rounded-xl bg-background p-3 text-sm"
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
  const [revision, setRevision] = useState(0);
  const dates = useDateRange(item?.starts_at.slice(0, 10), item?.ends_at?.slice(0, 10));
  const [kind, setKind] = useState<BookingKind>(item?.kind ?? "FLIGHT");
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
        setRevision((n) => n + 1);
        dates.changeStart("");
        dates.setEnd("");
        setKind("FLIGHT");
      }
      form.closest("dialog")?.close();
    } catch {
      setError(t.failed);
    } finally {
      setPending(false);
    }
  }
  return (
    <FormSheet
      wide
      iconOnly={!!item}
      title={item ? t.edit : t.addBooking}
      mode={item ? "edit" : "add"}
      closeLabel={t.close}
      pending={pending}
    >
      <form key={revision} method="post" onSubmit={submit}>
        <fieldset
          disabled={pending}
          className="grid min-w-0 gap-3 min-[380px]:grid-cols-2"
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
          <div className="col-span-full grid gap-3 lg:grid-cols-2">
            {(["start", "end"] as const).map((part) => {
              const first = part === "start";
              const required = first || kind === "CAR";
              const value = first ? item?.starts_at : item?.ends_at;
              const label = first ? t.bookingStart[kind] : t.bookingEnd[kind];
              return (
                <fieldset
                  key={part}
                  className="grid min-w-0 gap-2 min-[360px]:grid-cols-2 rounded-xl bg-background p-3"
                >
                  <legend className="px-1">
                    {label} {required ? "" : t.optional}
                  </legend>
                  <TripDate
                    name={part + "_date"}
                    label={t.dateLabel}
                    min={first || dates.start <= start ? start : dates.start}
                    max={end}
                    required={required}
                    value={first ? dates.start : dates.end}
                    onDateChange={first ? dates.changeStart : dates.setEnd}
                    clearLabel={t.remove}
                  />
                  <TimeField
                    t={t}
                    name={part + "_time"}
                    label={t.timeLabel}
                    required={required}
                    initial={value?.slice(11, 16)}
                  />
                </fieldset>
              );
            })}
          </div>
          <label className="flex items-center gap-2 py-1 col-span-full">
            <input
              type="checkbox"
              className="size-5! w-5! m-0! accent-accent-foreground"
              name="on_itinerary"
              defaultChecked={item?.on_itinerary}
            />
            {t.linkPlan}
          </label>
          <details
            open={!!item}
            className="min-w-0 rounded-2xl bg-accent p-3 col-span-full"
          >
            <summary className="font-semibold">
              {t.bookingInfo} {t.optional}
            </summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              <label
                className={
                  kind === "FLIGHT" || kind === "OTHER" ? "" : "sm:col-span-2"
                }
              >
                {t.notes}
                <textarea
                  name="notes"
                  rows={1}
                  maxLength={1000}
                  defaultValue={item?.notes ?? ""}
                  className="mt-2 block w-full resize-y rounded-2xl border border-border bg-white p-3 font-normal"
                />
              </label>
            </div>
          </details>
          <details
            open={!!item}
            className="min-w-0 rounded-2xl bg-[#eff6ea] p-3 col-span-full"
          >
            <summary className="font-semibold">
              {t.paymentInfo} {t.optional}
            </summary>
            <div className="mt-2 grid items-center gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
            </div>
          </details>
          {error && (
            <p role="alert" className="col-span-full">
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
    </FormSheet>
  );
}
