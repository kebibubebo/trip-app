"use server";

import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { principal } from "@/lib/auth/principal";
import { changeInput } from "@/lib/domain/itinerary";
import { database } from "@/lib/supabase/server";

export async function changeItinerary(key: string, form: FormData) {
  const { trip, memberId } = await principal(key);
  if (!memberId) notFound();
  const parsed = changeInput(trip.start_date, trip.end_date).safeParse(
    Object.fromEntries(form),
  );
  if (!parsed.success) return false;
  const input = parsed.data;
  const { error } = await database().rpc("change_itinerary", {
    p_trip: trip.id,
    p_description: "description" in input ? input.description || null : null,
    p_member: memberId,
    p_action: input.action,
    p_day: input.day,
    p_id: "id" in input ? input.id : null,
    p_target: "target" in input ? input.target : null,
    p_title: "title" in input ? input.title : null,
    p_time: "time" in input ? input.time : null,
  });
  revalidatePath("/t/" + key);
  return !error;
}
