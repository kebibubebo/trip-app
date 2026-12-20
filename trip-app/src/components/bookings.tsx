import { EmptyState } from "./ui/empty-state";
import Link from "next/link";
import {
  Plane,
  BedDouble,
  Car,
  Ticket,
  Bookmark,
  MapPin,
  ExternalLink,
} from "lucide-react";
import { TranslatableText } from "./translatable-text";
import { database } from "@/lib/supabase/server";
import {
  bookingFields,
  digits,
  decimal,
  type Booking,
} from "@/lib/domain/bookings";
import type { Dictionary } from "@/lib/i18n";
import { BookingForm, CopyReference } from "./booking-form";
import { MemberAvatar } from "./member-avatar";

const icons = {
  FLIGHT: Plane,
  STAY: BedDouble,
  CAR: Car,
  ACTIVITY: Ticket,
  OTHER: Bookmark,
};
type Props = {
  access: string;
  t: Dictionary;
  trip: {
    id: string;
    base_currency: string;
    start_date: string;
    end_date: string;
  };
  members: {
    id: string;
    name: string;
    avatar_icon: string;
    avatar_color: string;
  }[];
};

export async function loadBookings(tripId: string, date?: string) {
  const db = database();
  const rows: Booking[] = [];
  for (let offset = 0; ; offset += 500) {
    let query = db
      .from("bookings")
      .select(
        "id,kind,title,notes,starts_at,ends_at,details,created_by,reference_code,location_url,voucher_url,on_itinerary,amount_minor::text,paid_by",
      )
      .eq("trip_id", tripId)
      .order("starts_at")
      .order("id");
    if (date)
      query = query
        .eq("on_itinerary", true)
        .gte("starts_at", date + "T00:00:00")
        .lte("starts_at", date + "T23:59:59");

    const { data, error } = await query.range(offset, offset + 499);
    if (error) return null;
    rows.push(...data);
    if (data.length < 500) break;
  }
  return rows;
}

export function BookingLinks({
  rows,
  t,
}: {
  rows: Booking[] | null;
  t: Dictionary;
}) {
  if (!rows) return <p role="alert">{t.bookingLoadError}</p>;
  return rows.length ? (
    <div className="mb-3 grid gap-2">
      {rows.map((b) => {
        const Icon = icons[b.kind];
        return (
          <Link
            className="flex items-center gap-2 rounded-xl bg-accent-foreground p-3 text-sm text-white"
            key={b.id}
            href={"?tab=bookings#b-" + b.id}
          >
            <Icon className="shrink-0" size={18} />
            <time>{b.starts_at.slice(11, 16)}</time>
            <strong>{b.title}</strong>
          </Link>
        );
      })}
    </div>
  ) : null;
}

export async function Bookings({ access, t, trip, members }: Props) {
  const rows = await loadBookings(trip.id);
  if (!rows) return <p role="alert">{t.bookingLoadError}</p>;
  const currency = trip.base_currency;
  const places = digits(currency);
  const money = (s: string) => decimal(s, places) + " " + currency;
  const common = {
    access,
    t,
    members,
    currency,
    places,
    start: trip.start_date,
    end: trip.end_date,
  };
  return (
    <section className="min-w-0 space-y-4">
      <h2>
        {t.tabs[1]} · {rows.length}
      </h2>
      <EmptyState empty={!rows.length} emoji="🎟️" message={t.emptyBookings}>
        <BookingForm {...common} />
      </EmptyState>

      {rows.map((b) => {
        const Icon = icons[b.kind];
        const payer = members.find((m) => m.id === b.paid_by);
        const creator = members.find((m) => m.id === b.created_by);
        return (
          <article
            id={"b-" + b.id}
            key={b.id}
            className="card scroll-mt-4 space-y-4 target:ring-2 target:ring-ring"
          >
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-accent-foreground">
              <Icon size={18} />
              {t.kinds[b.kind]}
              <span className="ml-auto">
                {t.bookingStart[b.kind]} ·{" "}
                <time>
                  {b.starts_at
                    .slice(0, 16)
                    .replace("T", " ")
                    .replaceAll("-", ".")}
                </time>
              </span>
              {b.ends_at && (
                <span>
                  {t.bookingEnd[b.kind]} ·{" "}
                  <time>
                    {b.ends_at
                      .slice(0, 16)
                      .replace("T", " ")
                      .replaceAll("-", ".")}
                  </time>
                </span>
              )}
            </div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="min-w-0 text-xl font-bold">
                <TranslatableText
                  access={access}
                  t={t}
                  id={b.id}
                  source="booking"
                  text={b.title}
                />
              </h3>
              <BookingForm {...common} item={b} key={JSON.stringify(b)} />
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {bookingFields[b.kind].map(
                (field) =>
                  b.details[field] && (
                    <div key={field}>
                      <dt className="text-muted-foreground">
                        {t.bookingFields[field]}
                      </dt>
                      <dd className="font-semibold">{b.details[field]}</dd>
                    </div>
                  ),
              )}
            </dl>
            {b.notes && (
              <p>
                <TranslatableText
                  t={t}
                  access={access}
                  id={b.id}
                  source="notes"
                  text={b.notes}
                />
              </p>
            )}
            {payer && b.amount_minor && (
              <div className="flex flex-wrap items-center gap-2">
                <MemberAvatar
                  icon={payer.avatar_icon}
                  color={payer.avatar_color}
                />
                {t.payer} · {payer.name}
                <strong className="ml-auto">{money(b.amount_minor)}</strong>
              </div>
            )}

            {b.reference_code && (
              <CopyReference
                key={b.reference_code}
                value={b.reference_code}
                label={t.reference}
                copied={t.copied}
              />
            )}
            <div className="flex flex-wrap gap-4 text-sm font-semibold text-accent-foreground">
              {b.on_itinerary && (
                <Link href={"?date=" + b.starts_at.slice(0, 10)}>
                  {t.tabs[0]} ↗
                </Link>
              )}
              {b.location_url && (
                <a
                  href={b.location_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MapPin className="inline" size={16} /> {t.location_url}
                </a>
              )}
              {b.voucher_url && (
                <a
                  href={b.voucher_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="inline" size={16} /> {t.voucher_url}
                </a>
              )}
            </div>
            {creator && (
              <p className="flex items-center gap-2">
                <MemberAvatar
                  icon={creator.avatar_icon}
                  color={creator.avatar_color}
                />
                {creator.name}
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
}
