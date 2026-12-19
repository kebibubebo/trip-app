"use server";

import { cookies } from "next/headers";
import { redirect, RedirectType, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { configured, database } from "@/lib/supabase/server";
import {
  principal,
  hash,
  device,
  shareKey,
  newSecret,
  bindDevice,
  deviceLabel,
  options,
} from "@/lib/auth/principal";
import { icons, colors } from "@/components/member-avatar";
import { locale } from "@/lib/i18n";

export async function changeLanguage(form: FormData) {
  const selected = locale.safeParse(form.get("locale"));
  if (!selected.success) return;
  (await cookies()).set("locale", selected.data, {
    path: "/",
    sameSite: "lax",
    maxAge: 31536000,
  });
}

const name = z.string().trim().min(1).max(40);
const tripInput = z
  .object({
    name,
    avatar_icon: z.enum(icons),
    avatar_color: z.enum(colors),
    title: z.string().trim().min(1).max(100),
    start_date: z.iso.date(),
    end_date: z.iso.date(),
    base_currency: z.enum(Intl.supportedValuesOf("currency")),
  })
  .refine((t) => t.start_date <= t.end_date);

export async function createTrip(form: FormData) {
  const input = tripInput.safeParse(Object.fromEntries(form));
  if (!input.success) return "dates" as const;
  if (!configured()) return "offline" as const;
  const session = await device();
  const token = newSecret();
  const seed = hash(newSecret());
  const v = input.data;
  const { error } = await database().rpc("create_owned_trip", {
    p_title: v.title,
    p_start: v.start_date,
    p_end: v.end_date,
    p_currency: v.base_currency,
    p_name: v.name,
    p_icon: v.avatar_icon,
    p_color: v.avatar_color,
    p_seed: seed,
    p_device: session?.digest ?? hash(token),
    p_new: !session,
    p_label: await deviceLabel(),
  });
  if (error) return "saveFailed" as const;
  if (!session) await bindDevice(token);
  redirect("/t/" + shareKey(seed));
}

export async function reserve(key: string, form: FormData) {
  const { owner, memberId, trip } = await principal(key);
  if (!owner || !memberId) notFound();
  const value = name.safeParse(form.get("name"));
  const animal = z.enum(icons).safeParse(form.get("avatar_icon"));
  if (!value.success || !animal.success) return "saveFailed";
  const { error } = await database().from("trip_members").insert({
    trip_id: trip.id,
    name: value.data,
    avatar_icon: animal.data,
    avatar_color: colors[0],
  });
  return avatarResult(key, error?.code);
}

function avatarResult(key: string, code?: string) {
  if (code && code !== "23505") return "saveFailed" as const;
  revalidatePath("/t/" + key);
  return code ? ("iconTaken" as const) : null;
}

export async function changeAvatar(key: string, form: FormData) {
  const { trip, memberId } = await principal(key);
  if (!memberId) notFound();
  const animal = z.enum(icons).safeParse(form.get("avatar_icon"));
  if (!animal.success) return "saveFailed" as const;
  const { error } = await database()
    .from("trip_members")
    .update({ avatar_icon: animal.data })
    .eq("trip_id", trip.id)
    .eq("id", memberId)
    .select("id")
    .single();
  return avatarResult(key, error?.code);
}

const joinInput = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("join"),
    id: z.union([z.literal(""), z.uuid()]),
    name: name.optional(),
    avatar_icon: z.enum(icons),
    avatar_color: z.enum(colors),
    code: z.string().trim().max(40).optional(),
  }),
  z.object({
    mode: z.literal("legacy"),
    legacy: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  }),
]);

export async function join(key: string, form: FormData) {
  const { trip, session, memberId } = await principal(key);
  const input = joinInput.safeParse(Object.fromEntries(form));
  if (!input.success) return "profileTaken";
  const v = input.data;
  if (memberId) return "profileTaken";
  const jar = await cookies();
  const oldName = "member_" + trip.id;
  const legacy =
    jar.get(oldName)?.value || (v.mode === "legacy" ? v.legacy : undefined);
  if (v.mode === "legacy" && !legacy) return "restoreFailed";
  const token = newSecret();
  const { error } = await database().rpc("attach_membership", {
    p_trip: trip.id,
    p_device: session?.digest ?? hash(token),
    p_new: !session,
    p_label: await deviceLabel(),
    p_mode: v.mode,
    p_member: v.mode === "legacy" ? null : v.id || null,
    p_proof:
      v.mode === "legacy"
        ? hash(legacy!)
        : v.mode === "join" && v.code
          ? hash(v.code.replace(/[ -]/g, "").toLowerCase())
          : null,
    p_name: v.mode === "join" ? (v.name ?? null) : null,
    p_icon: v.mode === "join" ? v.avatar_icon : null,
    p_color: v.mode === "join" ? v.avatar_color : null,
  });
  if (error) {
    if (error.code === "23505") return avatarResult(key, error.code);
    return v.mode === "legacy" ? "restoreFailed" : "profileTaken";
  }
  if (!session) await bindDevice(token);
  jar.set(oldName, "", { ...options, maxAge: 0 });
  revalidatePath("/t/" + key);
  return null;
}

export async function resetMember(
  key: string,
  id: string,
  protectedReset: boolean,
) {
  const { trip, session, owner, memberId } = await principal(key);
  if (
    !owner ||
    !session ||
    !memberId ||
    !z.uuid().safeParse(id).success ||
    id === memberId ||
    typeof protectedReset !== "boolean"
  )
    notFound();
  const code = protectedReset ? newSecret().slice(0, 20) : null;
  const { error } = await database().rpc("reset_membership", {
    p_trip: trip.id,
    p_member: id,
    p_device: session.digest,
    p_reclaim: code ? hash(code) : null,
  });
  if (error) return { ok: false };
  revalidatePath("/t/" + key);
  return { ok: true, code };
}

export async function deleteTrip(key: string, form: FormData) {
  const { trip, session, owner } = await principal(key);
  if (!owner || !session) notFound();
  const title = z.literal(trip.title).safeParse(form.get("confirmation"));
  if (!title.success) return false;
  const { data, error } = await database().rpc("delete_owned_trip", {
    p_trip: trip.id,
    p_device: session.digest,
    p_title: title.data,
  });
  if (error || data !== true) return false;
  revalidatePath("/", "layout");
  redirect("/", RedirectType.replace);
}
