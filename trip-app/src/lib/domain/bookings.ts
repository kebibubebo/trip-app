import { z } from "zod";

export const kinds = ["FLIGHT", "STAY", "CAR", "ACTIVITY", "OTHER"] as const;

export const bookingFields = {
  FLIGHT: ["flightNumber", "departureAirport", "arrivalAirport", "terminal"],
  STAY: ["address", "roomType"],
  CAR: ["vehicle", "pickup", "dropoff"],
  ACTIVITY: ["meetingPoint", "provider"],
  OTHER: ["venue"],
} as const;
export type BookingKind = (typeof kinds)[number];

const localMinute = z.iso.datetime({ local: true, precision: -1 }).length(16);
export function bookingFormData(form: FormData) {
  const values = Object.fromEntries(form);
  const kind = z.enum(kinds).safeParse(values.kind);
  const { start_date, start_time, end_date, end_time } = values;
  return {
    ...values,
    starts_at: `${start_date}T${start_time}`,
    ends_at: end_date || end_time ? `${end_date}T${end_time}` : null,
    details: Object.fromEntries(
      (kind.success ? bookingFields[kind.data] : []).map((field) => [
        field,
        values[field] ?? "",
      ]),
    ),
  };
}

export function digits(currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits!;
}

export function minorUnits(value: string, places: number) {
  if (!/^\d{1,19}(\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > places) return null;
  const amount = BigInt(whole + fraction.padEnd(places, "0"));
  return amount > BigInt(0) && amount <= BigInt("9223372036854775807")
    ? amount.toString()
    : null;
}

export function decimal(amount: string, places: number) {
  if (!places) return amount;
  const s = amount.padStart(places + 1, "0");
  return s.slice(0, -places) + "." + s.slice(-places);
}

const link = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return false;
    const url = new URL(value);
    return !url.username && !url.password;
  })
  .transform((value) => value || null);

export function bookingInput(start: string, end: string, currency: string) {
  const places = digits(currency);
  return z
    .object({
      kind: z.enum(kinds),
      notes: z
        .string()
        .trim()
        .max(1000)
        .optional()
        .transform((s) => s || null),
      title: z.string().trim().min(1).max(120),
      starts_at: localMinute,
      ends_at: localMinute.nullish().transform((v) => v ?? null),
      details: z.record(z.string(), z.string().trim().max(160)).default({}),
      reference_code: z
        .string()
        .trim()
        .max(100)
        .transform((s) => s || null),
      location_url: link,
      voucher_url: link,
      on_itinerary: z.literal("on").optional().transform(Boolean),
      amount: z.string().trim().max(30),
      paid_by: z.union([z.uuid(), z.literal("")]),
    })
    .refine(
      (v) =>
        (v.kind !== "CAR" || v.ends_at !== null) &&
        v.starts_at.slice(0, 10) >= start &&
        v.starts_at.slice(0, 10) <= end &&
        (!v.ends_at ||
          (v.ends_at > v.starts_at && v.ends_at.slice(0, 10) <= end)),
      { message: "date" },
    )
    .refine(
      (v) =>
        v.amount === ""
          ? !v.paid_by
          : !!v.paid_by && minorUnits(v.amount, places) !== null,
      { message: "payment" },
    )
    .transform(({ amount, paid_by, details, ...fields }) => ({
      ...fields,
      details: Object.fromEntries(
        bookingFields[fields.kind]
          .filter((k) => details[k])
          .map((k) => [k, details[k]]),
      ),
      paid_by: paid_by || null,
      amount_minor: amount ? minorUnits(amount, places) : null,
    }));
}

export type Booking = ReturnType<ReturnType<typeof bookingInput>["parse"]> & {
  id: string;
  created_by: string;
};
