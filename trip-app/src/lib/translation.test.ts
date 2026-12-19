import { expect, it } from "vitest";
import { segments } from "./translation";

it.each([
  "a".repeat(500),
  "가".repeat(1000),
  "✈️ 일본어 こんにちは!\n".repeat(60),
  "x".repeat(499) + "😀안녕",
])("splits without corrupting UTF-8 %#", (input) => {
  const chunks = segments(input);
  expect(chunks.join("")).toBe(input);
  for (const part of chunks) {
    expect(Buffer.byteLength(part)).toBeLessThanOrEqual(500);
    expect(Buffer.from(part).toString()).toBe(part);
  }
});
