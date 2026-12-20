import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { POST } from "./route";

const { auth, provider, from, language } = vi.hoisted(() => ({
  auth: vi.fn(),
  provider: vi.fn(),
  from: vi.fn(),
  language: vi.fn(),
}));
vi.mock("../../../lib/auth/principal", () => ({
  principal: auth,
  hash: (s: string) => createHash("sha256").update(s).digest("hex"),
}));
vi.mock("../../../lib/i18n", () => ({ language }));
vi.mock("../../../lib/supabase/server", () => ({ database: () => ({ from }) }));

const id = "7e80da3a-624f-40e3-8d0d-d02f081acbb4";
const body = { access: "a".repeat(64), id, source: "description" };
const request = (changes: Record<string, unknown> = {}) =>
  POST(
    new Request("http://localhost/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, ...changes }),
    }),
  );
const row = {
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  or: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
};
const cache = {
  select: vi.fn().mockReturnThis(),
  match: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", provider);
  auth.mockResolvedValue({ trip: { id: "trip" }, memberId: "me" });
  language.mockResolvedValue({ code: "en" });
  from.mockImplementation((table) => (table === "translations" ? cache : row));
  row.maybeSingle.mockResolvedValue({ data: { value: "서울역" } });
  cache.maybeSingle.mockResolvedValue({ data: null });
  cache.upsert.mockResolvedValue({ error: null });
  provider.mockImplementation(async () =>
    Response.json({
      responseStatus: 200,
      responseData: { translatedText: "Seoul Station" },
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});
it.each([
  { source: "voucher_url" },
  { id: "bad" },
  { text: "untrusted" },
  { target_locale: "ja" },
])("rejects unauthorized parameters %j", async (changes) => {
  expect((await request(changes)).status).toBe(400);
  expect(from).not.toHaveBeenCalled();
});
it("requires a bound profile", async () => {
  auth.mockResolvedValueOnce({ trip: { id: "trip" }, memberId: null });
  expect((await request()).status).toBe(403);
  expect(from).not.toHaveBeenCalled();
});
it.each(["task", "taskMemo"])(
  "limits %s translations to accessible items",
  async (source) => {
    row.maybeSingle.mockResolvedValueOnce({ data: null });
    expect((await request({ source })).status).toBe(404);
    expect(row.or).toHaveBeenCalledWith("kind.eq.SHARED_TODO,created_by.eq.me");
    expect(provider).not.toHaveBeenCalled();
  },
);
it("checks trip ownership before cache access", async () => {
  row.maybeSingle.mockResolvedValueOnce({ data: null });
  expect((await request()).status).toBe(404);
  expect(row.eq.mock.calls).toEqual([
    ["id", id],
    ["trip_id", "trip"],
  ]);
  expect(cache.match).not.toHaveBeenCalled();
});
it("serves cached text without network access", async () => {
  language.mockResolvedValueOnce({ code: "ja" });
  cache.maybeSingle.mockResolvedValueOnce({
    data: { translated_text: "ソウル駅" },
  });
  expect(await (await request()).json()).toEqual({
    original: "서울역",
    translation: "ソウル駅",
    locale: "ja",
  });
  expect(cache.match).toHaveBeenCalledWith({
    source_hash: createHash("sha256").update("서울역").digest("hex"),
    target_locale: "ja",
  });
  expect(provider).not.toHaveBeenCalled();
});
it("coalesces concurrent requests and caches only complete translations", async () => {
  const responses = await Promise.all([request(), request()]);
  expect(responses.map((r) => r.status)).toEqual([200, 200]);
  expect(row.select).toHaveBeenCalledWith("value:description");
  expect(provider).toHaveBeenCalledTimes(1);
  const url = new URL(provider.mock.calls[0][0]);
  expect(url.origin).toBe("https://api.mymemory.translated.net");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    q: "서울역",
    langpair: "autodetect|en",
  });
  expect(cache.upsert).toHaveBeenCalledWith(
    { ...cache.match.mock.calls[0][0], translated_text: "Seoul Station" },
    { onConflict: "source_hash,target_locale", ignoreDuplicates: true },
  );
});
it("does not cache partial responses and allows retry", async () => {
  row.maybeSingle.mockResolvedValueOnce({ data: { value: "가".repeat(300) } });
  provider
    .mockResolvedValueOnce(
      Response.json({
        responseStatus: 200,
        responseData: { translatedText: "partial" },
      }),
    )
    .mockResolvedValueOnce(Response.json({ responseStatus: 500 }));
  expect((await request()).status).toBe(502);
  expect(cache.upsert).not.toHaveBeenCalled();
  expect((await request()).status).toBe(200);
});
it("does not send input on cache errors", async () => {
  cache.maybeSingle.mockResolvedValueOnce({ error: {} });
  expect((await request()).status).toBe(503);
  expect(provider).not.toHaveBeenCalled();
});
it.each([429, 200])("stops at the free limit, HTTP %i", async (status) => {
  provider.mockResolvedValueOnce(
    Response.json({ quotaFinished: true, responseStatus: 429 }, { status }),
  );
  expect((await request()).status).toBe(429);
  expect(cache.upsert).not.toHaveBeenCalled();
  expect(provider).toHaveBeenCalledTimes(1);
});
it("returns the original when the languages match", async () => {
  provider.mockResolvedValueOnce(
    Response.json({
      responseStatus: "403",
      responseDetails: "PLEASE SELECT TWO DISTINCT LANGUAGES",
    }),
  );
  expect((await (await request()).json()).translation).toBe("서울역");
});
