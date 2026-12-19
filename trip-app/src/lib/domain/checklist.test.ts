import { it, expect } from "vitest";
import { checklistChange, isChecked, type ChecklistItem } from "./checklist";

const id = "7e80da3a-624f-40e3-8d0d-d02f081acbb4";
const task = {
  action: "save",
  kind: "SHARED_TODO",
  title: " Book ferry ",
  assignee_id: id,
  due_date: "2028-02-29",
};

it("normalizes optional assignment and deadline", () => {
  expect(checklistChange.parse({ ...task, due_date: undefined })).toMatchObject(
    { due_date: null },
  );
  expect(checklistChange.parse(task)).toEqual({ ...task, title: "Book ferry" });
  expect(
    checklistChange.parse({ ...task, assignee_id: "", due_date: "" }),
  ).toMatchObject({ assignee_id: null, due_date: null });
});
it.each([
  { title: " " },
  { title: "a".repeat(121) },
  { due_date: "2027-02-29" },
  { assignee_id: "invalid" },
  { kind: "other" },
  { action: "delete" },
  { action: "check", id, checked: "false" },
])("rejects %j", (values) => {
  expect(checklistChange.safeParse({ ...task, ...values }).success).toBe(false);
});
it("discards client-provided member, trip and completion fields", () => {
  const change = { action: "check", kind: "PACKING", id, checked: "no" };
  expect(
    checklistChange.parse({
      ...change,
      member_id: id,
      trip_id: id,
      completed: true,
    }),
  ).toEqual({ ...change, checked: false });
  expect(
    checklistChange.parse({ ...task, kind: "PACKING", created_by: id }),
  ).toEqual({ action: "save", kind: "PACKING", title: "Book ferry" });
});
it("handles the nullable one-to-one packing check returned by Supabase", () => {
  const item: ChecklistItem = {
    id,
    kind: "PACKING",
    title: "Phone",
    template_key: null,
    completed: false,
    assignee_id: null,
    due_date: null,
    created_by: id,
    packing_checks: null,
  };
  expect(isChecked(item)).toBe(false);
  expect(isChecked({ ...item, packing_checks: { member_id: id } })).toBe(true);
  expect(isChecked({ ...item, packing_checks: { member_id: "other" } })).toBe(
    false,
  );
  expect(isChecked({ ...item, kind: "SHARED_TODO", completed: true })).toBe(
    true,
  );
});
