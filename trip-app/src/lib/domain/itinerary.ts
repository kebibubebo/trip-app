import { z } from "zod";

const dayMs = 86400000;
export function dayIndex(start: string, date: string) {
  return (Date.parse(date) - Date.parse(start)) / dayMs;
}
export function dateAt(start: string, day: number) {
  return new Date(Date.parse(start) + day * dayMs).toISOString().slice(0, 10);
}

export function changeInput(start: string, end: string) {
  const date = z.iso
    .date()
    .min(10)
    .refine((d) => d >= start && d <= end)
    .transform((d) => dayIndex(start, d));
  const day = z.union([date, z.literal("wish").transform(() => null)]);
  const fields = {
    description: z.string().trim().max(1000).optional(),
    title: z.string().trim().min(1).max(120),
    time: z
      .union([z.literal(""), z.iso.time({ precision: -1 })])
      .transform((t) => t || null),
  };
  const item = { day, id: z.uuid() };
  return z.discriminatedUnion("action", [
    z.object({ action: z.literal("add"), day, ...fields }),
    z.object({ action: z.literal("edit"), ...item, ...fields }),
    z.object({ action: z.literal("move"), ...item, target: day }),
    z.object({ action: z.enum(["up", "down", "delete"]), ...item }),
  ]);
}
