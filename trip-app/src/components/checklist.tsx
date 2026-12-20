import { EmptyState } from "./ui/empty-state";
import { Backpack, ListChecks } from "lucide-react";
import { database } from "@/lib/supabase/server";
import {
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
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db
      .from("checklist_items")
      .select(
        "id,kind,title,template_key,created_by,assignee_id,due_date,completed,packing_checks!packing_check_owner(member_id)",
      )
      .eq("trip_id", tripId)
      .or(`kind.eq.SHARED_TODO,created_by.eq.${memberId}`)
      .eq("packing_checks.member_id", memberId)
      .order("created_at")
      .order("id")
      .range(offset, offset + 499)
      .overrideTypes<ChecklistItem[], { merge: false }>();
    if (error) return <p role="alert">{t.listError}</p>;
    items.push(...data);
    if (data.length < 500) break;
  }
  return (
    <section className="min-w-0">
      <h2 className="mb-5">{t.tabs[2]}</h2>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {(["SHARED_TODO", "PACKING"] as const).map((kind) => {
          const packing = kind === "PACKING";
          const rows = items.filter((item) => item.kind === kind);
          const done = rows.filter(isChecked).length;
          const label = packing ? t.packing : t.todo;
          const common = { access, kind, t, members };
          return (
            <section
              key={kind}
              className={packing ? "panel bg-butter" : "panel"}
            >
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                {packing ? <Backpack /> : <ListChecks />}
                {label}
                <span className="ml-auto rounded-full bg-white px-3 py-1 text-sm">
                  {done} / {rows.length}
                </span>
              </h3>
              <p>{packing ? t.packHint : t.teamHint}</p>
              <progress
                aria-label={label}
                value={done}
                max={rows.length || 1}
                className="my-4 block h-2 w-full overflow-hidden rounded-full accent-accent-foreground"
              />
              <EmptyState
                empty={!rows.length}
                emoji={packing ? "🎒" : "📝"}
                message={packing ? t.emptyPacking : t.emptyTodo}
              >
                <ChecklistRow
                  {...common}
                  template={
                    packing &&
                    packingKeys.some(
                      (key) => !rows.some((row) => row.template_key === key),
                    )
                  }
                />
              </EmptyState>
              <ul className="mt-4 space-y-4">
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
