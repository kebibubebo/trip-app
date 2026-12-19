"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { z } from "zod";
import { principal } from "@/lib/auth/principal";
import { database } from "@/lib/supabase/server";
import { bookingInput, bookingFormData } from "@/lib/domain/bookings";

export async function saveBooking(key: string, form: FormData) {
  const { trip, memberId } = await principal(key);
  if (!memberId) notFound();
  const command = z
    .discriminatedUnion("action", [
      z.object({ action: z.literal("delete"), id: z.uuid() }),
      z.object({ action: z.literal("save"), id: z.uuid().optional() }),
    ])
    .safeParse(Object.fromEntries(form));
  if (!command.success) return "failed";
  const { action, id } = command.data;
  const table = database().from("bookings");
  let query;
  if (action === "delete") {
    query = table.delete().eq("trip_id", trip.id).eq("id", id);
  } else {
    const input = bookingInput(
      trip.start_date,
      trip.end_date,
      trip.base_currency,
    ).safeParse(bookingFormData(form));
    if (!input.success) {
      const message = input.error.issues[0].message;
      if (message === "date") return "bookingDateError";
      if (message === "payment") return "paymentError";
      return "bookingInvalid";
    }
    query = id
      ? table.update(input.data).eq("trip_id", trip.id).eq("id", id)
      : table.insert({ ...input.data, trip_id: trip.id, created_by: memberId });
  }
  const { error } = await query.select("id").single();
  if (error?.code === "P5003") return "bookingDateError";
  if (error?.code === "P5002") return "bookingExtrasError";
  if (error?.code === "P5001") return "bookingSplitError";
  if (error) return "failed";
  revalidatePath("/t/" + key);
  return null;
}
