import { beforeEach, expect, it, vi } from "vitest";
import {
  createTrip,
  deleteTrip,
  join,
  resetMember,
  reserve,
  changeAvatar,
} from "./actions";
import { icons, colors } from "../components/member-avatar";

const { auth, bind, from, ready } = vi.hoisted(() => ({
  auth: vi.fn(),
  bind: vi.fn(),
  from: vi.fn(),
  ready: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: vi.fn(), set: vi.fn() }),
}));
vi.mock("@/lib/i18n", () => ({ locale: {} }));
vi.mock(
  "@/components/member-avatar",
  async () => import("../components/member-avatar"),
);
vi.mock("@/lib/auth/principal", () => ({
  principal: auth,
  bindDevice: bind,
  deviceLabel: async () => "Browser",
  options: {},
  newSecret: () => "token",
  hash: () => "hash",
  device: async () => null,
  shareKey: () => "invite",
}));
vi.mock("@/lib/supabase/server", () => ({
  database: () => ({ from, rpc: db.rpc }),
  configured: ready,
}));
const db = {
  rpc: vi.fn(),
  insert: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  is: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  single: vi.fn(),
  maybeSingle: vi.fn(),
};
const trip = { id: "trip" };
const id = "7e80da3a-624f-40e3-8d0d-d02f081acbb4";
function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
}
const profile = form({
  mode: "join",
  id,
  avatar_icon: icons[0],
  avatar_color: colors[0],
});
beforeEach(() => {
  vi.clearAllMocks();
  from.mockReturnValue(db);
  auth.mockResolvedValue({ trip, memberId: null, owner: false });
  db.single.mockResolvedValue({ data: { id } });
  db.rpc.mockResolvedValue({ data: id, error: null });
  ready.mockReturnValue(true);
});
it("returns a setup error before writing if Supabase is unavailable", async () => {
  ready.mockReturnValue(false);
  expect(
    await createTrip(
      form({
        name: "Creator",
        avatar_icon: icons[0],
        avatar_color: colors[0],
        title: "Beach",
        base_currency: "KRW",
        start_date: "2027-01-01",
        end_date: "2027-01-02",
      }),
    ),
  ).toBe("offline");
  expect(from).not.toHaveBeenCalled();
});
it("requires a bound owner to reserve", async () => {
  for (const context of [
    { memberId: id, owner: false },
    { memberId: null, owner: true },
  ]) {
    auth.mockResolvedValueOnce({ trip, ...context });
    await expect(reserve("key", form({ name: "A" }))).rejects.toThrow("404");
  }
  expect(from).not.toHaveBeenCalled();
});
it("binds a new device only after atomic membership creation", async () => {
  expect(await join("key", profile)).toBeNull();
  expect(db.rpc).toHaveBeenCalledWith(
    "attach_membership",
    expect.objectContaining({
      p_trip: "trip",
      p_member: id,
      p_new: true,
      p_device: "hash",
    }),
  );
  expect(bind).toHaveBeenCalledWith("token");
});
it("does not bind a losing claim or overwrite a bound device", async () => {
  db.rpc.mockResolvedValueOnce({ error: { code: "P0001" } });
  expect(await join("key", profile)).toBe("profileTaken");
  auth.mockResolvedValueOnce({ trip, memberId: id });
  expect(await join("key", profile)).toBe("profileTaken");
  expect(db.rpc).toHaveBeenCalledTimes(1);
  expect(bind).not.toHaveBeenCalled();
});
it("does not accept an owner recovery from a shared link", async () => {
  expect(await join("key", form({ id, mode: "owner" }))).toBe("profileTaken");
  expect(db.rpc).not.toHaveBeenCalled();
});
it("protects self and other trips from owner reset", async () => {
  const context = {
    trip,
    owner: true,
    memberId: id,
    session: { digest: "me" },
  };
  auth.mockResolvedValueOnce(context);
  await expect(resetMember("key", id, true)).rejects.toThrow("404");
  auth.mockResolvedValueOnce({ ...context, owner: false, memberId: "someone" });
  await expect(resetMember("key", id, true)).rejects.toThrow("404");
  expect(db.rpc).not.toHaveBeenCalled();
  auth.mockResolvedValueOnce({ ...context, memberId: "someone" });
  expect(await resetMember("key", id, true)).toEqual({
    ok: true,
    code: "token",
  });
  expect(db.rpc).toHaveBeenCalledWith("reset_membership", {
    p_trip: "trip",
    p_member: id,
    p_device: "me",
    p_reclaim: "hash",
  });
});
it("offers distinct animals including tiger and duck", () => {
  expect(icons).toEqual(expect.arrayContaining(["🐯", "🦆"]));
  expect(new Set(icons).size).toBe(icons.length);
});
it("rejects old or unsupported icons before writing", async () => {
  expect(
    await join(
      "key",
      form({ mode: "join", id, avatar_icon: "✈️", avatar_color: colors[0] }),
    ),
  ).toBe("profileTaken");
  expect(db.rpc).not.toHaveBeenCalled();
});
it("reports a concurrent avatar claim without setting a cookie", async () => {
  db.rpc.mockResolvedValueOnce({ error: { code: "23505" } });
  expect(await join("key", profile)).toBe("iconTaken");
  expect(bind).not.toHaveBeenCalled();
});
it("changes only the authenticated member's animal", async () => {
  auth.mockResolvedValueOnce({ trip, memberId: "self" });
  expect(await changeAvatar("key", form({ id, avatar_icon: "🦆" }))).toBeNull();
  expect(db.update).toHaveBeenCalledWith({ avatar_icon: "🦆" });
  expect(db.eq.mock.calls).toEqual([
    ["trip_id", "trip"],
    ["id", "self"],
  ]);
});
it("requires a member to change an animal", async () => {
  await expect(changeAvatar("key", profile)).rejects.toThrow("404");
  expect(from).not.toHaveBeenCalled();
});
it("reserves the selected animal", async () => {
  auth.mockResolvedValueOnce({ trip, memberId: id, owner: true });
  expect(
    await reserve("key", form({ name: "A", avatar_icon: "🐯" })),
  ).toBeNull();
  expect(db.insert).toHaveBeenCalledWith(
    expect.objectContaining({ avatar_icon: "🐯", trip_id: "trip" }),
  );
});

it("creates the trip and binds its owner in a single RPC", async () => {
  await createTrip(
    form({
      name: "Creator",
      avatar_icon: icons[0],
      avatar_color: colors[0],
      title: "Beach",
      base_currency: "KRW",
      start_date: "2027-01-01",
      end_date: "2027-01-02",
    }),
  );
  expect(db.rpc).toHaveBeenCalledWith(
    "create_owned_trip",
    expect.objectContaining({
      p_name: "Creator",
      p_device: "hash",
      p_new: true,
    }),
  );
  expect(bind).toHaveBeenCalledWith("token");
});
it("rejects non-owners and wrong titles before deletion", async () => {
  const context = {
    trip: { ...trip, title: "Beach" },
    session: { digest: "me" },
    memberId: id,
  };
  auth.mockResolvedValueOnce({ ...context, owner: false });
  await expect(
    deleteTrip("key", form({ confirmation: "Beach" })),
  ).rejects.toThrow("404");
  auth.mockResolvedValueOnce({ ...context, owner: true });
  expect(await deleteTrip("key", form({ confirmation: "Other" }))).toBe(false);
  expect(db.rpc).not.toHaveBeenCalled();
});
