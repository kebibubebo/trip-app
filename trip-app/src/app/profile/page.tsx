import Link from "next/link";
import { device } from "@/lib/auth/principal";
import { language } from "@/lib/i18n";
import { configured, database } from "@/lib/supabase/server";
import { ProfileControls } from "./profile-controls";
import { MemberAvatar } from "@/components/member-avatar";

export default async function ProfilePage() {
  const { t } = await language();
  if (!configured())
    return <main className="card mx-auto max-w-xl">{t.offline}</main>;
  const me = await device();
  const db = database();
  const [devices, members] = me
    ? await Promise.all([
        db
          .from("profile_devices")
          .select("id,label,created_at")
          .eq("profile_id", me.profileId)
          .gt("expires_at", new Date().toISOString())
          .order("created_at"),
        db
          .from("trip_members")
          .select(
            "trip_id,name,avatar_icon,avatar_color,is_owner,trips(title,start_date,end_date)",
          )
          .eq("profile_id", me.profileId)
          .order("created_at", { ascending: false })
          .overrideTypes<
            {
              trip_id: string;
              name: string;
              avatar_icon: string;
              avatar_color: string;
              is_owner: boolean;
              trips: { title: string; start_date: string; end_date: string };
            }[],
            { merge: false }
          >(),
      ])
    : [null, null];
  if (devices?.error || members?.error) throw new Error("Profile unavailable");
  return (
    <main className="mx-auto max-w-3xl space-y-5 pb-12">
      <h1>{t.profile}</h1>
      <ProfileControls current={me?.id} devices={devices?.data ?? []} t={t} />
      {me && (
        <section className="card grid gap-3">
          <h2>{t.myTrips}</h2>
          {!members?.data.length && <p>{t.empty}</p>}
          {members?.data.map((m) => (
            <a
              key={m.trip_id}
              href={"/t/" + m.trip_id}
              className="flex items-center gap-3 rounded-xl bg-teal-50 p-4"
            >
              <MemberAvatar icon={m.avatar_icon} color={m.avatar_color} />
              <div>
                <strong>{m.trips.title}</strong>
                <p>
                  {m.name} · {m.trips.start_date} – {m.trips.end_date}
                </p>
                {m.is_owner && <small>{t.ownerHint}</small>}
              </div>
            </a>
          ))}
        </section>
      )}
      <Link href="/" className="primary">
        {t.start}
      </Link>
    </main>
  );
}
