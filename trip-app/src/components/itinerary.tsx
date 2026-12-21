import { EmptyState } from "./ui/empty-state";
import { TripDate } from "./trip-date";
import Link from "next/link";
import Form from "next/form";
import { BookingLinks, loadBookings } from "./bookings";
import { z } from "zod";
import { Bookmark, CalendarDays } from "lucide-react";
import { dateAt, dayIndex } from "@/lib/domain/itinerary";
import { database } from "@/lib/supabase/server";
import type { Dictionary } from "@/lib/i18n";
import { PlanForm, type Plan } from "./plan-form";

type Props = {
  access: string;
  trip: {
    base_currency: string;
    id: string;
    start_date: string;
    end_date: string;
  };
  t: Dictionary;
  code: string;
  selected?: string | string[];
  members: {
    id: string;
    name: string;
    avatar_icon: string;
    avatar_color: string;
  }[];
};

async function loadPlans(tripId: string, index: number) {
  const db = database();
  const items: Plan[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db
      .from("itinerary_items")
      .select("id,title,description,start_time,day_index,created_by")
      .eq("trip_id", tripId)
      .or(`day_index.eq.${index},day_index.is.null`)
      .order("sort_order")
      .range(offset, offset + 499);
    if (error) return null;
    items.push(...data);
    if (data.length < 500) break;
  }
  return items;
}

export async function Itinerary({
  access,
  trip,
  t,
  code,
  selected,
  members,
}: Props) {
  const { start_date: start, end_date: end } = trip;
  const date =
    typeof selected === "string" &&
    z.iso.date().safeParse(selected).success &&
    selected >= start &&
    selected <= end
      ? selected
      : start;
  const index = dayIndex(start, date);
  const last = dayIndex(start, end);
  const days = Array.from(
    { length: Math.min(last + 1, 7) },
    (_, i) => Math.max(0, Math.min(index - 3, last - 6)) + i,
  );
  const formatter = new Intl.DateTimeFormat(code, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const [items, bookings] = await Promise.all([
    loadPlans(trip.id, index),
    loadBookings(trip.id, date),
  ]);
  if (!items)
    return (
      <p className="card" role="alert">
        {t.loadError}
      </p>
    );
  return (
    <section className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-4 md:gap-3">
        <h2>{t.tabs[0]}</h2>
        <Form action="" className="flex min-w-0 items-end gap-2">
          <TripDate
            name="date"
            label={t.tabs[0]}
            min={start}
            max={end}
            initial={date}
            key={date}
            navigate
            required
          />
          <button className="primary shrink-0 whitespace-nowrap max-md:px-3">
            {t.go}
          </button>
        </Form>
      </div>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1 md:mb-5">
        {days.map((i) => {
          const value = dateAt(start, i);
          return (
            <Link
              href={"?date=" + value}
              key={i}
              aria-current={i === index ? "date" : undefined}
              className={
                (Math.abs(i - index) > 1 ? "hidden sm:block " : "") +
                "flex-1 whitespace-nowrap rounded-2xl bg-white px-3 py-3 text-center text-sm aria-[current]:bg-accent-foreground aria-[current]:text-white"
              }
            >
              <strong className="block">
                {code === "en"
                  ? t.dayLabel + " " + (i + 1)
                  : i + 1 + t.dayLabel}
              </strong>
              {formatter.format(new Date(value))}
            </Link>
          );
        })}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        {[index, null].map((day) => {
          const wish = day === null;
          const list = items.filter((item) => item.day_index === day);
          const common = { access, t, start, end, date, wish };
          return (
            <section
              key={day ?? "wish"}
              className={wish ? "panel bg-butter" : "panel"}
            >
              <h3 className="mb-4 flex items-center gap-2 font-bold">
                {wish ? <Bookmark size={18} /> : <CalendarDays size={18} />}
                {wish ? t.wish : date.replaceAll("-", ".")}
                <span className="ml-auto rounded-full bg-white px-3 text-sm">
                  {list.length}
                </span>
              </h3>
              {!wish && <BookingLinks rows={bookings} t={t} />}
              <EmptyState
                empty={!list.length}
                emoji={wish ? "💫" : "🗺️"}
                message={wish ? t.emptyWish : t.emptyDay}
              >
                <PlanForm {...common} />
              </EmptyState>
              <ol className="mt-4 space-y-4 border-l-2 border-border pl-3">
                {list.map((item, i) => (
                  <li
                    key={item.id}
                    className="relative before:absolute before:top-6 before:-left-[18px] before:size-2.5 before:rounded-full before:bg-accent-foreground"
                  >
                    <PlanForm
                      {...common}
                      item={item}
                      author={members.find((m) => m.id === item.created_by)}
                      first={i === 0}
                      last={i === list.length - 1}
                    />
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </section>
  );
}
