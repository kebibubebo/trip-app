"use server";

import { z } from "zod";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { principal } from "@/lib/auth/principal";
import { database } from "@/lib/supabase/server";
import { digits, minorUnits } from "@/lib/domain/bookings";
import { splitWeights, personalCosts } from "@/lib/domain/expenses";

const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("delete"), id: z.uuid() }),
  z.object({
    action: z.literal("save"),
    id: z.uuid().optional(),
    memo: z.string().trim().max(1000).optional(),
    title: z.string().trim().min(1).max(120),
    paid_by: z.uuid(),
    amount: z.string().trim().max(30),
    split_method: z.enum(["EQUAL", "EXACT", "PERCENTAGE"]),
  }),
]);

export async function saveExpense(key: string, form: FormData) {
  const { trip, memberId } = await principal(key);
  if (!memberId) notFound();
  const parsed = command.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "failed";
  const data = parsed.data;
  const db = database();
  const table = db.from("expenses");
  let query;
  if (data.action === "delete") {
    query = table
      .delete()
      .match({ trip_id: trip.id, id: data.id })
      .is("booking_id", null);
  } else {
    const places = digits(trip.base_currency);
    const amount = minorUnits(data.amount, places);
    if (!amount) return "paymentError";
    const selected = z
      .array(z.uuid())
      .min(1)
      .safeParse(form.getAll("participant"));
    if (!selected.success) return "splitError";
    const values = Object.fromEntries(
      selected.data.map((id) => [
        id,
        String(form.get("share-" + id) ?? "").trim(),
      ]),
    );
    const weights = splitWeights(data.split_method, amount, places, values);
    if (!weights) return "splitError";
    const costs =
      data.split_method === "EQUAL"
        ? personalCosts(amount, places, values)
        : { extras: {} };
    if (!costs) return "extraError";
    const fields = {
      ...(Object.keys(costs.extras).length || form.has("replace_extras")
        ? { extras_minor: costs.extras }
        : {}),
      title: data.title,
      memo: data.memo || null,
      paid_by: data.paid_by,
      amount_minor: amount,
      split_method: data.split_method,
      weights,
    };
    // Composite keys and validate_expense enforce trip membership and booking consistency atomically.
    query = data.id
      ? table.update(fields).match({ trip_id: trip.id, id: data.id })
      : table.insert({ ...fields, trip_id: trip.id, created_by: memberId });
  }
  const { error } = await query.select("id").single();
  if (error?.code === "P5002") return "extraError";
  if (error?.code === "PGRST204") return "extrasSetup";
  if (error) return "failed";
  revalidatePath("/t/" + key);
  return null;
}
