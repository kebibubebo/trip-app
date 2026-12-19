import { expect, it } from "vitest";
import { changeInput, dateAt, dayIndex } from "./itinerary";

const schema = changeInput("2028-02-28", "2028-03-01");
const add = {
  action: "add",
  day: "2028-02-28",
  title: "  Kyoto  ",
  time: "09:30",
};
const id = "7e80da3a-624f-40e3-8d0d-d02f081acbb4";

it("indexes both ends and leap days in UTC", () => {
  expect(dayIndex(add.day, "2028-03-01")).toBe(2);
  expect(dateAt(add.day, 1)).toBe("2028-02-29");
  expect(dateAt("2026-10-03", 2)).toBe("2026-10-05");
  expect(schema.parse(add)).toEqual({ ...add, day: 0, title: "Kyoto" });
});
it("keeps the wishlist separate from day zero", () => {
  expect(schema.parse({ ...add, day: "wish", time: "" })).toMatchObject({
    day: null,
    time: null,
  });
  expect(
    schema.parse({ action: "move", day: "wish", id, target: "2028-03-01" }),
  ).toMatchObject({ day: null, target: 2 });
  expect(
    schema.parse({ action: "move", day: add.day, id, target: "wish" }),
  ).toMatchObject({ day: 0, target: null });
});
it.each([
  { day: "2028-02-27" },
  { day: "2028-02-30" },
  { day: "2028-03-02" },
  { time: "24:01" },
  { title: " " },
  { action: "up" },
  { action: "move", id, target: "2028-03-02" },
  { action: "delete", id: "bad" },
])("rejects invalid input %j", (overrides) => {
  expect(schema.safeParse({ ...add, ...overrides }).success).toBe(false);
});
