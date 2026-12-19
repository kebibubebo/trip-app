import { shareKey } from "@/lib/auth/principal";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { database } from "@/lib/supabase/server";
import type { Dictionary } from "@/lib/i18n";
import { MemberAvatar } from "./member-avatar";

export async function MyTrips({
  profileId,
  t,
  home = false,
}: {
  profileId: string;
  t: Dictionary;
  home?: boolean;
}) {
  const { data: members, error } = await database()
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
  if (error) return <p role="alert">{t.unavailable}</p>;
  if (home && !members.length) return null;

  return (
    <section className={home ? "mb-6" : "card"}>
      <h2 className="mb-3">{t.myTrips}</h2>
      {!members.length && <p>{t.empty}</p>}
      <div
        className={
          home ? "grid gap-3 md:grid-cols-2 lg:grid-cols-3" : "grid gap-3"
        }
      >
        {members.map((m) => (
          <Link
            key={m.trip_id}
            href={"/t/" + shareKey(m.trips.invite_key_hash)}
            className={`flex min-w-0 items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-teal-100 ${home ? "bg-white shadow-sm" : "bg-teal-50"}`}
          >
            <MemberAvatar icon={m.avatar_icon} color={m.avatar_color} />
            <div className="min-w-0 flex-1">
              <strong>{m.trips.title}</strong>
              <p className="text-sm">
                {m.name} · {m.trips.start_date} – {m.trips.end_date}
              </p>
              {m.is_owner && (
                <small className="font-semibold text-teal-800">
                  {t.ownerLabel}
                </small>
              )}
            </div>
            <ChevronRight
              aria-hidden
              size={18}
              className="shrink-0 text-teal-700"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
