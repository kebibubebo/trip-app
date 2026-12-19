import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import { database } from "../supabase/server";

const secret = z.string().regex(/^[a-f0-9]{64}$/);
export const newSecret = () => randomBytes(32).toString("hex");
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const inviteFor = (admin: string) => hash("invite:" + admin);
export const deviceCookie = "tripnote_device";
export const options = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 31536000,
};

export async function bindDevice(token: string) {
  (await cookies()).set(deviceCookie, secret.parse(token), options);
}
export async function deviceLabel() {
  const ua = (await headers()).get("user-agent") ?? "";
  const os =
    ua.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/)?.[0] ?? "Device";
  const browser = ua.match(/Edg|Firefox|Chrome|Safari/)?.[0] ?? "Browser";
  return browser + " · " + os;
}
export async function device() {
  const token = secret.safeParse((await cookies()).get(deviceCookie)?.value);
  if (!token.success) return null;
  const digest = hash(token.data);
  const { data, error } = await database()
    .from("profile_devices")
    .select("id,profile_id")
    .eq("token_hash", digest)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error("Device lookup failed");
  return data
    ? { id: data.id as string, profileId: data.profile_id as string, digest }
    : null;
}
export class ProfileSetupRequired extends Error {}

export async function principal(key: string) {
  const dashboard = z.uuid().safeParse(key).success;
  if (!dashboard && !secret.safeParse(key).success) notFound();
  const digest = hash(key);
  const query = database()
    .from("trips")
    .select(
      "id,title,start_date,end_date,base_currency,admin_key_hash,trip_members(id,name,avatar_icon,avatar_color,is_owner,access_state,profile_id)",
    )
    .order("created_at", { referencedTable: "trip_members" });
  const [session, { data: trip, error }] = await Promise.all([
    device(),
    (dashboard
      ? query.eq("id", key)
      : query.or(`admin_key_hash.eq.${digest},invite_key_hash.eq.${digest}`)
    ).maybeSingle(),
  ]);
  if (error?.code === "42703") throw new ProfileSetupRequired();
  if (error) throw new Error("Trip lookup failed");
  if (!trip) notFound();
  const { admin_key_hash, trip_members, ...details } = trip;
  const me = session
    ? trip_members.find((m) => m.profile_id === session.profileId)
    : undefined;
  if (dashboard && !me) notFound();
  const privateLink = !dashboard && admin_key_hash === digest;
  const owner = me?.is_owner === true;
  return {
    trip: details,
    members: trip_members.map(
      ({ id, name, avatar_icon, avatar_color, is_owner, access_state }) => ({
        id,
        name,
        avatar_icon,
        avatar_color,
        is_owner,
        access_state,
      }),
    ),
    admin: privateLink && owner,
    privateLink,
    owner,
    memberId: me?.id ?? null,
    session,
  };
}
