import { z } from "zod";

export const packingKeys = [
  "passport",
  "wallet",
  "charger",
  "clothes",
  "toiletries",
  "medicine",
] as const;
const kind = z.enum(["SHARED_TODO", "PACKING"]);
const id = z.uuid();
const title = z.string().trim().min(1).max(120);
const save = { action: z.literal("save"), id: id.optional(), title };

export const checklistChange = z.union([
  z.object({
    ...save,
    kind: z.literal("SHARED_TODO"),
    memo: z.string().trim().max(500).optional(),
    assignee_id: z.union([id, z.literal("")]).transform((v) => v || null),
    due_date: z
      .union([z.iso.date(), z.literal("")])
      .optional()
      .transform((v) => v || null),
  }),
  z.object({ ...save, kind: z.literal("PACKING") }),
  z.object({
    action: z.literal("check"),
    kind,
    id,
    checked: z.enum(["yes", "no"]).transform((v) => v === "yes"),
  }),
  z.object({ action: z.literal("delete"), kind, id }),
  z.object({ action: z.literal("template") }),
]);

export type ChecklistItem = {
  id: string;
  kind: z.infer<typeof kind>;
  title: string | null;
  template_key: (typeof packingKeys)[number] | null;
  created_by: string;
  assignee_id: string | null;
  due_date: string | null;
  memo?: string | null;
  completed: boolean;
  // packing_check_owner is a one-to-one relation. Unchecked items have no row.
  packing_checks: { member_id: string } | null;
};

export function isChecked(item: ChecklistItem) {
  return item.kind === "SHARED_TODO"
    ? item.completed
    : item.packing_checks?.member_id === item.created_by;
}

// Stable sort preserves creation order for ties and completed items.
export function checklistOrder(a: ChecklistItem, b: ChecklistItem) {
  const done = isChecked(a);
  if (done !== isChecked(b)) return done ? 1 : -1;
  if (done || a.kind === "PACKING") return 0;
  if (!a.due_date) return b.due_date ? 1 : 0;
  return b.due_date ? a.due_date.localeCompare(b.due_date) : -1;
}
