import { freeTranslation, TranslationLimit } from "../../../lib/translation";
import { z } from "zod";
import { hash, principal } from "../../../lib/auth/principal";
import { language } from "../../../lib/i18n";
import { database } from "../../../lib/supabase/server";

const fields = {
  trip: ["trips", "title"],
  plan: ["itinerary_items", "title"],
  description: ["itinerary_items", "description"],
  booking: ["bookings", "title"],
  notes: ["bookings", "notes"],
  task: ["checklist_items", "title"],
  taskMemo: ["checklist_items", "memo"],
  expense: ["expenses", "title"],
  memo: ["expenses", "memo"],
} as const;
const requestSchema = z.strictObject({
  access: z.union([z.uuid(), z.string().regex(/^[a-f0-9]{64}$/)]),
  id: z.uuid(),
  source: z.enum(Object.keys(fields) as (keyof typeof fields)[]),
});
const pending = new Map<string, Promise<string>>();

async function translate(
  input: string,
  code: Parameters<typeof freeTranslation>[1],
) {
  const translated_text = await freeTranslation(input, code);
  const { error } = await database()
    .from("translations")
    .upsert(
      {
        source_hash: hash(input),
        target_locale: code,
        translated_text,
      },
      { onConflict: "source_hash,target_locale", ignoreDuplicates: true },
    );
  if (error) throw new Error("Translation cache unavailable");
  return translated_text;
}

function fail(status: number) {
  return Response.json({ error: "translation_unavailable" }, { status });
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415);
  const parsed = requestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return fail(400);
  const { access, source, id } = parsed.data;
  const { trip, memberId } = await principal(access);
  if (!memberId) return fail(403);
  const [table, column] = fields[source];
  const db = database();
  const query = db
    .from(table)
    .select("value:" + column)
    .eq("id", id)
    .eq(table === "trips" ? "id" : "trip_id", trip.id);
  if (table === "checklist_items")
    query.or(`kind.eq.SHARED_TODO,created_by.eq.${memberId}`);
  const { data, error } = await query.maybeSingle<{ value: string | null }>();
  if (error) return fail(503);
  const text = z.string().trim().min(1).max(1000).safeParse(data?.value);
  if (!text.success) return fail(404);
  const { code } = await language();
  const key = { source_hash: hash(text.data), target_locale: code };
  const cached = await db
    .from("translations")
    .select("translated_text")
    .match(key)
    .maybeSingle();
  if (cached.error) return fail(503);
  let translation = cached.data?.translated_text;
  if (!translation) {
    const token = code + key.source_hash;
    try {
      const job = pending.get(token) ?? translate(text.data, code);
      pending.set(token, job);
      translation = await job;
    } catch (error) {
      if (error instanceof TranslationLimit) return fail(429);
      return fail(502);
    } finally {
      pending.delete(token);
    }
  }
  return Response.json(
    { original: text.data, translation, locale: code },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
