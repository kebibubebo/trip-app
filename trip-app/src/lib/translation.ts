import { z } from "zod";

export class TranslationLimit extends Error {}

// MyMemory limits q to 500 UTF-8 bytes. Prefer a sentence or word boundary.
export function segments(input: string) {
  const chunks: string[] = [];
  while (Buffer.byteLength(input) > 500) {
    let size = 0,
      end = 0,
      boundary = 0;
    for (const char of input) {
      size += Buffer.byteLength(char);
      if (size > 500) break;
      end += char.length;
      if (size >= 250 && /[\s。！？.!?]/u.test(char)) boundary = end;
    }
    const cut = boundary || end;
    chunks.push(input.slice(0, cut));
    input = input.slice(cut);
  }
  if (input) chunks.push(input);
  return chunks;
}

export async function freeTranslation(input: string, code: "ko" | "en" | "ja") {
  const signal = AbortSignal.timeout(25000);
  let output = "";
  for (const part of segments(input)) {
    const text = part.trim();
    if (!text) {
      output += part;
      continue;
    }
    const params = new URLSearchParams({
      q: text,
      langpair: "autodetect|" + code,
    });
    const response = await fetch(
      "https://api.mymemory.translated.net/get?" + params,
      {
        signal,
        cache: "no-store",
        redirect: "error",
      },
    );
    if (response.status === 429) throw new TranslationLimit();
    if (!response.ok) throw new Error("Translation service unavailable");
    const data = await response.json();
    const status = Number(data?.responseStatus);
    if (status === 429 || data?.quotaFinished === true)
      throw new TranslationLimit();
    if (
      status === 403 &&
      data.responseDetails === "PLEASE SELECT TWO DISTINCT LANGUAGES"
    ) {
      output += part;
      continue;
    }
    if (status !== 200) throw new Error("Translation failed");
    const translated = z
      .string()
      .trim()
      .min(1)
      .max(8000)
      .parse(data.responseData?.translatedText);
    output += part.replace(text, () => translated);
  }
  return z.string().trim().min(1).max(8000).parse(output);
}
