import { EmptyState } from "./ui/empty-state";
import { TripForm } from "./trip-form";
import { shareKey } from "@/lib/auth/principal";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { configured, database } from "@/lib/supabase/server";
import type { Dictionary } from "@/lib/i18n";
import { MemberAvatar } from "./member-avatar";

function loadTrips(profileId: string) {
  return database()
    .from("trip_members")
    .select(
      "trip_id,name,avatar_icon,avatar_color,is_owner,trips(title,start_date,end_date,invite_key_hash)",
    )
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false })
    .overrideTypes<
      {
        trip_id: string;
        name: string;
        avatar_icon: string;
        avatar_color: string;
        is_owner: boolean;
        trips: {
          invite_key_hash: string;
          title: string;
          start_date: string;
          end_date: string;
        };
      }[],
      { merge: false }
    >();
}

export async function MyTrips({
  profileId,
  t,
  code,
}: {
  profileId?: string;
  t: Dictionary;
  code: string;
}) {
  const { data, error } = profileId
    ? await loadTrips(profileId)
    : { data: [], error: null };
  const members = data ?? [];
  const names = new Intl.DisplayNames([code], { type: "currency" });
  const currencies = Intl.supportedValuesOf("currency").map((id) => ({
    id,
    name: names.of(id),
  }));
  return (
    <section className="grid gap-4">
      <h2 className="text-2xl font-extrabold">{t.myTrips}</h2>
      {error && <p role="alert">{t.unavailable}</p>}
      <EmptyState
        empty={!error && !members.length}
        emoji="🧳"
        message={t.emptyTrips}
      >
        <TripForm t={t} currencies={currencies} ready={configured()} />
      </EmptyState>
      <div className="grid gap-3">
        {members.map((m) => (
          <Link
            key={m.trip_id}
            href={"/t/" + shareKey(m.trips.invite_key_hash)}
            className="flex min-w-0 items-center gap-2 rounded-3xl bg-white p-3 sm:gap-4 sm:p-5 transition-colors hover:bg-accent"
          >
            <MemberAvatar icon={m.avatar_icon} color={m.avatar_color} />
            <div className="min-w-0 flex-1">
              <strong>{m.trips.title}</strong>
              <p className="text-sm">
                {m.name} ·{" "}
                <span className="inline-block text-xs sm:text-sm">
                  {m.trips.start_date.replaceAll("-", ".")} –{" "}
                  {m.trips.end_date.replaceAll("-", ".")}
                </span>
              </p>
              {m.is_owner && (
                <small className="font-semibold text-accent-foreground">
                  {t.ownerLabel}
                </small>
              )}
            </div>
            <ChevronRight
              aria-hidden
              size={18}
              className="shrink-0 text-accent-foreground"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
