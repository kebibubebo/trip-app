"use server";

import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { principal } from "@/lib/auth/principal";
import { database } from "@/lib/supabase/server";
import { checklistChange, packingKeys } from "@/lib/domain/checklist";

export async function changeChecklist(key: string, form: FormData) {
  const { trip, memberId } = await principal(key);
  if (!memberId) notFound();
  const input = checklistChange.safeParse(Object.fromEntries(form));
  if (!input.success) return false;
  const change = input.data;
  const db = database();
  const items = db.from("checklist_items");
  const author = { trip_id: trip.id, created_by: memberId };
  const scope =
    "id" in change
      ? {
          trip_id: trip.id,
          id: change.id,
          kind: change.kind,
          ...(change.kind === "PACKING" ? { created_by: memberId } : {}),
        }
      : {};
  let result;
  if (change.action === "template") {
    result = await items.upsert(
      packingKeys.map((template_key) => ({
        ...author,
        kind: "PACKING",
        template_key,
      })),
      { onConflict: "trip_id,created_by,template_key", ignoreDuplicates: true },
    );
  } else if (change.action === "check" && change.kind === "PACKING") {
    const checks = db.from("packing_checks");
    const row = { trip_id: trip.id, member_id: memberId, item_id: change.id };
    result = change.checked
      ? await checks.upsert(row, { ignoreDuplicates: true })
      : await checks.delete().match(row);
  } else if (change.action === "save") {
    const fields =
      change.kind === "PACKING"
        ? { title: change.title }
        : {
            title: change.title,
            assignee_id: change.assignee_id,
            due_date: change.due_date,
            ...(change.memo !== undefined && { memo: change.memo || null }),
          };
    result = change.id
      ? await items.update(fields).match(scope).select("id").single()
      : await items.insert({ ...author, kind: change.kind, ...fields });
  } else {
    const query =
      change.action === "delete"
        ? items.delete()
        : items.update({ completed: change.checked });
    result = await query.match(scope).select("id").single();
  }
  if (result.error) return false;
  revalidatePath("/t/" + key);
  return true;
}
