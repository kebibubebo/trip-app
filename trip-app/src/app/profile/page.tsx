import { AppShell } from "@/components/app-shell";
import { device } from "@/lib/auth/principal";
import { language, type Dictionary } from "@/lib/i18n";
import { configured, database } from "@/lib/supabase/server";
import { ProfileBack, ProfileControls } from "./profile-controls";
import { MyTrips } from "@/components/my-trips";

export default async function ProfilePage() {
  const { t, code } = await language();
  if (!configured())
    return <main className="card mx-auto max-w-xl">{t.offline}</main>;
  const me = await device();
  return (
    <AppShell t={t} page="profile" sidebar={<ProfileBack label={t.back} />}>
      <div className="space-y-5">
        <h1>{t.profile}</h1>
        <Devices me={me} t={t} />
        <MyTrips profileId={me?.profileId} t={t} code={code} />
      </div>
    </AppShell>
  );
}

async function Devices({
  me,
  t,
}: {
  me: Awaited<ReturnType<typeof device>>;
  t: Dictionary;
}) {
  const devices = me
    ? await database()
        .from("profile_devices")
        .select("id,label,created_at")
        .eq("profile_id", me.profileId)
        .gt("expires_at", new Date().toISOString())
        .order("created_at")
    : null;
  if (devices?.error) throw new Error("Profile unavailable");
  return (
    <ProfileControls current={me?.id} devices={devices?.data ?? []} t={t} />
  );
}
