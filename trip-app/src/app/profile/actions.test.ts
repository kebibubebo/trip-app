import { beforeEach, it, expect, vi } from "vitest";
import {
  approvePair,
  startPair,
  finishPair,
  issueKey,
  recover,
  disconnect,
} from "./actions";
import { createHash, randomBytes } from "node:crypto";
const { device, bind, jar, from, rpc } = vi.hoisted(() => ({
  device: vi.fn(),
  bind: vi.fn(),
  jar: { get: vi.fn(), set: vi.fn(), delete: vi.fn() },
  from: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ database: () => ({ from, rpc }) }));
vi.mock("@/lib/auth/principal", () => ({
  device,
  bindDevice: bind,
  deviceLabel: async () => "Browser",
  deviceCookie: "device",
  options: { httpOnly: true },
  hash: (v: string) => createHash("sha256").update(v).digest("hex"),
  newSecret: () => randomBytes(32).toString("hex"),
}));
const db = {
  insert: vi.fn(),
  delete: vi.fn().mockReturnThis(),
  lt: vi.fn(),
  update: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  is: vi.fn().mockReturnThis(),
  gt: vi.fn().mockReturnThis(),
  match: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  single: vi.fn(),
};
const me = { id: "7e80da3a-624f-40e3-8d0d-d02f081acbb4", profileId: "self" };
beforeEach(() => {
  vi.clearAllMocks();
  device.mockResolvedValue(null);
  jar.get.mockReturnValue(undefined);
  db.insert.mockResolvedValue({ error: null });
  db.single.mockResolvedValue({ data: {}, error: null });
  from.mockReturnValue(db);
});
it("binds pairing to the initiating browser without storing raw codes", async () => {
  const code = await startPair();
  const nonce = jar.set.mock.calls[0][1];
  expect(code).toMatch(/^[a-f0-9]{16}$/);
  expect(nonce).toHaveLength(64);
  expect(jar.set).toHaveBeenCalledWith(
    "tripnote_pair",
    nonce,
    expect.objectContaining({ httpOnly: true, maxAge: 180 }),
  );
  const row = db.insert.mock.calls[0][0];
  expect(row.code_hash).not.toBe(code);
  expect(row.request_hash).not.toBe(nonce);
  expect(await finishPair()).toBe(false);
  expect(rpc).not.toHaveBeenCalled();
});
it("checks approval, expiration and code format", async () => {
  expect(await approvePair("a".repeat(16))).toBe(false);
  device.mockResolvedValue(me);
  expect(await approvePair("1234")).toBe(false);
  expect(await approvePair("ABCD-1234-5678-9ABC")).toBe(true);
  expect(db.update).toHaveBeenCalledWith({ approved_by: me.id });
  expect(db.is).toHaveBeenCalledWith("approved_by", null);
  expect(db.gt).toHaveBeenCalledWith("expires_at", expect.any(String));
});
it("requires a successful one-time exchange to create a session", async () => {
  jar.get.mockReturnValue({ value: "nonce" });
  rpc
    .mockResolvedValueOnce({ data: false })
    .mockResolvedValueOnce({ data: true });
  expect(await finishPair()).toBe(false);
  expect(bind).not.toHaveBeenCalled();
  expect(await finishPair()).toBe(true);
  expect(bind).toHaveBeenCalledTimes(1);
  expect(jar.delete).toHaveBeenCalledWith("tripnote_pair");
});
it("rotates a recovery key and never passes plaintext keys to the database", async () => {
  const old = "c".repeat(32);
  rpc
    .mockResolvedValueOnce({ error: {} })
    .mockResolvedValueOnce({ error: null });
  expect(await recover(old)).toBeNull();
  expect(bind).not.toHaveBeenCalled();
  const next = await recover(old);
  expect(next).toHaveLength(32);
  expect(next).not.toBe(old);
  expect(rpc.mock.calls[1][1].p_old).not.toBe(old);
  expect(rpc.mock.calls[1][1].p_next).not.toBe(next);
  expect(bind).toHaveBeenCalledTimes(1);
});
it("only manages the current profile and prevents silent profile switching", async () => {
  expect(await issueKey()).toBeNull();
  device.mockResolvedValue(me);
  expect(await startPair()).toBeNull();
  expect(await recover("c".repeat(32))).toBeNull();
  expect(await issueKey()).toHaveLength(32);
  expect(db.eq).toHaveBeenCalledWith("id", "self");
  expect(await disconnect(me.id)).toBe(true);
  expect(db.match).toHaveBeenCalledWith({ id: me.id, profile_id: "self" });
  expect(jar.delete).toHaveBeenCalledWith("device");
});
