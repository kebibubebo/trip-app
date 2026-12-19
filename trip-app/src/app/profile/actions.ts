"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { database } from "@/lib/supabase/server";
import {
  device,
  hash,
  newSecret,
  options,
  bindDevice,
  deviceCookie,
  deviceLabel,
} from "@/lib/auth/principal";

const pendingCookie = "tripnote_pair";
const normalize = z
  .string()
  .max(80)
  .transform((s) => s.replace(/[ -]/g, "").toLowerCase());
const pairingCode = normalize.pipe(z.string().regex(/^[a-f0-9]{16}$/));
const recoveryKey = normalize.pipe(z.string().regex(/^[a-f0-9]{32}$/));

export async function startPair() {
  if (await device()) return null;
  const db = database();
  const jar = await cookies();
  const previous = jar.get(pendingCookie)?.value;
  if (previous)
    await db
      .from("device_pairings")
      .delete()
      .eq("request_hash", hash(previous));
  await db
    .from("device_pairings")
    .delete()
    .lt("expires_at", new Date().toISOString());
  const nonce = newSecret();
  const code = newSecret().slice(0, 16);
  const { error } = await db
    .from("device_pairings")
    .insert({ request_hash: hash(nonce), code_hash: hash(code) });
  if (error) return null;
  jar.set(pendingCookie, nonce, { ...options, maxAge: 180 });
  return code;
}

export async function approvePair(value: string) {
  const code = pairingCode.safeParse(value);
  const me = await device();
  if (!me || !code.success) return false;
  const { data, error } = await database()
    .from("device_pairings")
    .update({ approved_by: me.id })
    .eq("code_hash", hash(code.data))
    .is("approved_by", null)
    .gt("expires_at", new Date().toISOString())
    .select("expires_at")
    .single();
  return !error && !!data;
}

export async function finishPair() {
  const jar = await cookies();
  const nonce = jar.get(pendingCookie)?.value;
  if (!nonce || (await device())) return false;
  const token = newSecret();
  const { data, error } = await database().rpc("finish_pairing", {
    p_request: hash(nonce),
    p_device: hash(token),
    p_label: await deviceLabel(),
  });
  if (error || !data) return false;
  await bindDevice(token);
  jar.delete(pendingCookie);
  return true;
}

export async function issueKey() {
  const me = await device();
  if (!me) return null;
  const key = newSecret().slice(0, 32);
  const { error } = await database()
    .from("profiles")
    .update({ recovery_hash: hash(key) })
    .eq("id", me.profileId)
    .select("id")
    .single();
  return error ? null : key;
}

export async function recover(value: string) {
  const parsed = recoveryKey.safeParse(value);
  if (!parsed.success || (await device())) return null;
  const token = newSecret(),
    next = newSecret().slice(0, 32);
  const { error } = await database().rpc("recover_profile", {
    p_old: hash(parsed.data),
    p_next: hash(next),
    p_device: hash(token),
    p_label: await deviceLabel(),
  });
  if (error) return null;
  await bindDevice(token);
  (await cookies()).delete(pendingCookie);
  return next;
}

export async function disconnect(id: string) {
  const me = await device();
  if (!me || !z.uuid().safeParse(id).success) return false;
  const { error } = await database()
    .from("profile_devices")
    .delete()
    .match({ id, profile_id: me.profileId })
    .select("id")
    .single();
  if (error) return false;
  if (me.id === id) (await cookies()).delete(deviceCookie);
  revalidatePath("/profile");
  return true;
}
