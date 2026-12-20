import { it, expect } from "vitest";
import {
  bookingInput,
  bookingFormData,
  decimal,
  digits,
  minorUnits,
} from "./bookings";

const input = bookingInput("2026-12-01", "2026-12-10", "USD");
const base = {
  kind: "FLIGHT",
  title: "Airport",
  reference_code: "",
  location_url: "",
  voucher_url: "",
  starts_at: "2026-12-01T00:00",
  amount: "",
  paid_by: "",
};
const payer = "7e80da3a-624f-40e3-8d0d-d02f081acbb4";

it("keeps local wall time and nullable fields", () => {
  expect(input.parse(base)).toMatchObject({
    starts_at: base.starts_at,
    amount_minor: null,
    paid_by: null,
    reference_code: null,
    on_itinerary: false,
  });
  expect(
    input.parse({
      ...base,
      starts_at: "2026-12-10T23:59",
      on_itinerary: "on",
      amount: "1.05",
      paid_by: payer,
      voucher_url: "https://example.org/a?b=c",
    }),
  ).toMatchObject({ amount_minor: "105", on_itinerary: true });
  expect(
    input.safeParse({ ...base, starts_at: "2026-11-30T11:00" }).success,
  ).toBe(false);
});
it("keeps only details that belong to the selected booking type", () => {
  const form = new FormData();
  for (const [k, v] of Object.entries({
    ...base,
    kind: "STAY",
    roomType: " Suite ",
    flightNumber: "AB",
    start_date: "2026-12-03",
    start_time: "16:30",
    end_date: "2026-12-06",
    end_time: "10:00",
  }))
    form.set(k, v);
  expect(input.parse(bookingFormData(form))).toMatchObject({
    starts_at: "2026-12-03T16:30",
    ends_at: "2026-12-06T10:00",
    details: { roomType: "Suite" },
  });
  form.set("end_time", "");
  expect(input.safeParse(bookingFormData(form)).success).toBe(false);
});
it("requires a return date and time for car pickups", () => {
  const car = { ...base, kind: "CAR" };
  expect(input.safeParse(car).success).toBe(false);
  expect(input.safeParse({ ...car, ends_at: "2026-12-02T11:00" }).success).toBe(
    true,
  );
});

it.each([
  { starts_at: "2026-12-11T00:00" },
  { ends_at: "2026-12-11T00:00" },
  { ends_at: base.starts_at },
  { starts_at: "2026-12-02T08:00", ends_at: "2026-12-02T07:59" },
  { details: { flightNumber: "a".repeat(161) } },
  { title: " " },
  { kind: "BAD" },
  { starts_at: "2026-12-01T00:00Z" },
  { starts_at: "2026-11-30T11:00", on_itinerary: "on" },
  { voucher_url: "javascript:alert(1)" },
  { location_url: "https://user:pw@example.com" },
  { amount: "1" },
  { paid_by: payer },
  { amount: "1.001", paid_by: payer },
])("rejects %j", (v) =>
  expect(input.safeParse({ ...base, ...v }).success).toBe(false),
);
it("uses integer minor units without rounding", () => {
  expect(minorUnits("15.1", digits("KRW"))).toBeNull();
  expect(minorUnits("15", digits("JPY"))).toBe("15");
  expect(minorUnits("0.001", digits("KWD"))).toBe("1");
  expect(minorUnits("92233720368547758.07", digits("USD"))).toBe(
    "9223372036854775807",
  );
  expect(decimal("9223372036854775807", 2)).toBe("92233720368547758.07");
  expect(decimal("1", 3)).toBe("0.001");
  for (const n of ["0", "-1", "1e3", "92233720368547758.08"])
    expect(minorUnits(n, 2)).toBeNull();
});
