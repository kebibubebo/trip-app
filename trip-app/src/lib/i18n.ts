import { cookies } from "next/headers";
import { z } from "zod";
import ko from "@/locales/ko.json";
import en from "@/locales/en.json";
import ja from "@/locales/ja.json";

export const locale = z.enum(["ko", "en", "ja"]);
export type Dictionary = typeof ko;
export async function language() {
  const code = locale.catch("ko").parse((await cookies()).get("locale")?.value);
  return { code, t: { ko, en, ja }[code] };
}
