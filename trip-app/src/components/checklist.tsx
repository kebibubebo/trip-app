import { Backpack, ListChecks } from "lucide-react";
import { database } from "@/lib/supabase/server";
import {
  checklistOrder,
  isChecked,
  packingKeys,
  type ChecklistItem,
} from "@/lib/domain/checklist";
import type { Dictionary } from "@/lib/i18n";
import { ChecklistRow } from "./checklist-row";

export async function Checklist({
  access,
  tripId,
  memberId,
  members,
  t,
}: {
  access: string;
  tripId: string;
  memberId: string;
  members: {
    id: string;
    name: string;
    avatar_icon: string;
    avatar_color: string;
  }[];
  t: Dictionary;
}) {
  const db = database();
  const items: ChecklistItem[] = [];
  let hasMemo = true;
  for (let offset = 0; ; offset += 500) {
    const load = () =>
      db
        .from("checklist_items")
        .select(
          "id,kind,title,template_key,created_by,assignee_id,due_date,completed," +
            (hasMemo ? "memo," : "") +
            "packing_checks!packing_check_owner(member_id)",
        )
        .eq("trip_id", tripId)
        .or(`kind.eq.SHARED_TODO,created_by.eq.${memberId}`)
        .eq("packing_checks.member_id", memberId)
        .order("created_at")
        .order("id")
        .range(offset, offset + 499)
        .overrideTypes<ChecklistItem[], { merge: false }>();
    let result = await load();
    if (hasMemo && result.error?.code === "42703") {
      hasMemo = false;
      result = await load();
    }
    const { data, error } = result;
    if (error) return <p role="alert">{t.listError}</p>;
    items.push(...data);
    if (data.length < 500) break;
  }
  return (
    <section className="min-w-0">
      <h2 className="mb-5">{t.tabs[2]}</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {(["SHARED_TODO", "PACKING"] as const).map((kind) => {
          const packing = kind === "PACKING";
          const rows = items
            .filter((item) => item.kind === kind)
            .sort(checklistOrder);
          const done = rows.filter(isChecked).length;
          const label = packing ? t.packing : t.todo;
          const common = { access, kind, t, members, hasMemo };
          return (
            <section
              key={kind}
              className={
                packing
                  ? "check-panel bg-[#eef6e8]"
                  : "check-panel bg-[#f8f3ed]"
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-bold max-[380px]:text-sm">
                  {packing ? <Backpack size={20} /> : <ListChecks size={20} />}
                  {label}
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs">
                    {done}/{rows.length}
                  </span>
                </h3>
                <ChecklistRow
                  {...common}
                  template={
                    packing &&
                    packingKeys.some(
                      (key) => !rows.some((row) => row.template_key === key),
                    )
                  }
                />
              </div>
              <p className="mt-1 text-xs">
                {packing ? t.packHint : t.teamHint}
              </p>
              <progress
                aria-label={label}
                value={done}
                max={rows.length || 1}
                className="my-3 block h-2 w-full overflow-hidden rounded-full"
              />
              {!rows.length && (
                <p className="py-5 text-center text-sm">
                  {packing ? t.emptyPacking : t.emptyTodo}
                </p>
              )}
              <ul className="space-y-2">
                {rows.map((item) => (
                  <li key={item.id}>
                    <ChecklistRow {...common} item={item} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
