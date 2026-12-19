import { beforeEach, expect, it, vi } from "vitest";
import { principal, hash, inviteFor, newSecret, bindDevice } from "./principal";

const { get, set, from } = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  from: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get, set }) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
}));
vi.mock("../supabase/server", () => ({ database: () => ({ from }) }));

const admin = newSecret();
const invite = inviteFor(admin);
const token = newSecret();
const query = {
  select: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  gt: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  or: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
};
beforeEach(() => {
  vi.clearAllMocks();
  get.mockReturnValue(undefined);
  from.mockReturnValue(query);
  query.maybeSingle.mockResolvedValue({
    data: { id: "trip", admin_key_hash: hash(admin), trip_members: [] },
  });
});

it("rejects malformed keys before DB access", async () => {
  await expect(principal("bad")).rejects.toThrow("404");
  expect(from).not.toHaveBeenCalled();
});
it("rejects unknown capabilities", async () => {
  query.maybeSingle.mockResolvedValueOnce({ data: null });
  await expect(principal(newSecret())).rejects.toThrow("404");
});
it("separates admin and invite and strips hashes", async () => {
  expect(await principal(admin)).toMatchObject({
    privateLink: true,
    admin: false,
    memberId: null,
    trip: { id: "trip" },
  });
  expect((await principal(invite)).admin).toBe(false);
  expect(query.or).toHaveBeenLastCalledWith(
    `admin_key_hash.eq.${hash(invite)},invite_key_hash.eq.${hash(invite)}`,
  );
});
it("scopes a global session to this trip and requires the private link for admin controls", async () => {
  get.mockReturnValue({ value: token });
  const trip = {
    id: "trip",
    admin_key_hash: hash(admin),
    trip_members: [
      { id: "other", profile_id: null, is_owner: false },
      { id: "me", profile_id: "profile", is_owner: true },
    ],
  };
  for (const key of [invite, admin]) {
    query.maybeSingle
      .mockResolvedValueOnce({ data: trip })
      .mockResolvedValueOnce({ data: { id: "device", profile_id: "profile" } });
    const result = await principal(key);
    expect(result.memberId).toBe("me");
    expect(result.admin).toBe(key === admin);
    expect(result.trip).toEqual({ id: "trip" });
    expect(result.members[1]).not.toHaveProperty("profile_id");
  }
  expect(get).toHaveBeenCalledWith("tripnote_device");
  expect(query.eq).toHaveBeenCalledWith("token_hash", hash(token));
  expect(from.mock.calls.flat()).toEqual([
    "trips",
    "profile_devices",
    "trips",
    "profile_devices",
  ]);
});
it("rejects a dashboard trip URL after a reset", async () => {
  get.mockReturnValue({ value: token });
  query.maybeSingle
    .mockResolvedValueOnce({
      data: { id: "trip", trip_members: [{ id: "me", profile_id: null }] },
    })
    .mockResolvedValueOnce({ data: { id: "device", profile_id: "profile" } });
  await expect(
    principal("7e80da3a-624f-40e3-8d0d-d02f081acbb4"),
  ).rejects.toThrow("404");
});
it("binds a server-only device token", async () => {
  await bindDevice(token);
  expect(set).toHaveBeenCalledWith(
    "tripnote_device",
    token,
    expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" }),
  );
});
