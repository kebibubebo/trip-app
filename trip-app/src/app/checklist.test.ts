import { beforeEach, expect, it, vi } from "vitest";
import { changeChecklist } from "./checklist";

const { table, from } = vi.hoisted(() => ({
  table: {
    delete: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    match: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn(),
    upsert: vi.fn(),
  },
  from: vi.fn(),
}));
vi.mock(
  "@/lib/domain/checklist",
  async () => import("../lib/domain/checklist"),
);
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/principal", () => ({
  principal: async () => ({ trip: { id: "trip" }, memberId: "me" }),
}));
vi.mock("@/lib/supabase/server", () => ({ database: () => ({ from }) }));
const id = "7e80da3a-624f-40e3-8d0d-d02f081acbb4";
beforeEach(() => {
  vi.clearAllMocks();
  from.mockReturnValue(table);
  table.single.mockResolvedValue({ error: null });
  table.upsert.mockResolvedValue({ error: null });
});
function submit(fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    kind: "PACKING",
    created_by: "someone",
    member_id: "someone",
    ...fields,
  }))
    form.set(key, value);
  return changeChecklist("link", form);
}
it.each(["save", "delete"])(
  "scopes packing %s to the current member even for a supplied ID",
  async (action) => {
    table.single.mockResolvedValueOnce({ error: { code: "PGRST116" } });
    expect(await submit({ action, id, title: "Private" })).toBe(false);
    expect(table.match).toHaveBeenCalledWith({
      kind: "PACKING",
      created_by: "me",
      trip_id: "trip",
      id,
    });
  },
);
it("keeps packing templates and checks personal", async () => {
  expect(await submit({ action: "template" })).toBe(true);
  expect(table.upsert).toHaveBeenCalledWith(
    expect.arrayContaining([
      expect.objectContaining({ created_by: "me", template_key: "passport" }),
    ]),
    { onConflict: "trip_id,created_by,template_key", ignoreDuplicates: true },
  );
  expect(await submit({ action: "check", checked: "yes", id })).toBe(true);
  expect(from).toHaveBeenLastCalledWith("packing_checks");
  expect(table.upsert).toHaveBeenLastCalledWith(
    { trip_id: "trip", item_id: id, member_id: "me" },
    { ignoreDuplicates: true },
  );
});
it("allows shared tasks to be edited by another member without a deadline", async () => {
  expect(
    await submit({
      kind: "SHARED_TODO",
      action: "save",
      title: "Task",
      assignee_id: "",
      id,
    }),
  ).toBe(true);
  expect(table.update).toHaveBeenCalledWith({
    title: "Task",
    assignee_id: null,
    due_date: null,
  });
  expect(table.match).toHaveBeenCalledWith({
    trip_id: "trip",
    id,
    kind: "SHARED_TODO",
  });
});

it("saves and clears a shared memo", async () => {
  const task = {
    kind: "SHARED_TODO",
    action: "save",
    title: "Task",
    assignee_id: "",
    id,
  };
  await submit({ ...task, memo: "  Lobby " });
  expect(table.update).toHaveBeenLastCalledWith(
    expect.objectContaining({ memo: "Lobby" }),
  );
  await submit({ ...task, memo: "" });
  expect(table.update).toHaveBeenLastCalledWith(
    expect.objectContaining({ memo: null }),
  );
});
