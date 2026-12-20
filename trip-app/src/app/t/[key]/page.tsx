import { TranslatableText } from "@/components/translatable-text";
import { Expenses } from "@/components/expenses";
import { Checklist } from "@/components/checklist";
import { Bookings } from "@/components/bookings";
import { TripUpdates } from "@/components/trip-updates";
import { Itinerary } from "@/components/itinerary";

import { CalendarDays } from "lucide-react";
import { AppShell, sections } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { principal, ProfileSetupRequired } from "@/lib/auth/principal";
import { language } from "@/lib/i18n";
import Link from "next/link";
import { Onboarding, Travelers } from "@/components/onboarding";

export default async function Trip({
  params,
  searchParams,
}: PageProps<"/t/[key]">) {
  const { key } = await params;
  const { t, code } = await language();
  const result = await principal(key).catch((error) => {
    if (error instanceof ProfileSetupRequired) return null;
    throw error;
  });
  if (!result)
    return <main className="card mx-auto max-w-lg">{t.profileSetup}</main>;
  const { trip, memberId, invite, session, owner, members } = result;
  const heading = (
    <div className="trip-heading">
      <h1>
        {memberId ? (
          <TranslatableText
            t={t}
            access={key}
            source="trip"
            id={trip.id}
            text={trip.title}
          />
        ) : (
          trip.title
        )}
      </h1>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <CalendarDays size={16} aria-hidden />
        {trip.start_date.replaceAll("-", ".")} –{" "}
        {trip.end_date.replaceAll("-", ".")}
        <Badge>{trip.base_currency}</Badge>
      </div>
    </div>
  );
  if (!memberId) {
    const available = members.filter(
      (m) => m.access_state === "free" || m.access_state === "protected",
    );
    const occupied = members.filter((m) => !available.includes(m));
    return (
      <main className="card mx-auto max-w-lg space-y-5">
        {heading}
        {!session && (
          <Link
            href="/profile"
            className="block font-bold text-accent-foreground underline"
          >
            {t.connect}
          </Link>
        )}
        <Onboarding
          access={key}
          tripId={trip.id}
          available={available}
          legacy={occupied.some((m) => m.access_state === "legacy")}
          taken={occupied.map((m) => m.avatar_icon)}
          t={t}
        />
      </main>
    );
  }
  const { tab, date } = await searchParams;
  const active = Math.max(
    0,
    sections.findIndex((s) => s === tab),
  );
  return (
    <AppShell
      t={t}
      page={active}
      heading={heading}
      sidebar={
        <Travelers
          title={trip.title}
          access={key}
          memberId={memberId}
          members={members}
          t={t}
          owner={owner}
          path={"/t/" + invite}
        />
      }
    >
      {result.updates && <TripUpdates {...result.updates} />}
      {active === 0 ? (
        <Itinerary
          key={typeof date === "string" ? date : trip.start_date}
          access={key}
          trip={trip}
          code={code}
          t={t}
          members={members}
          selected={date}
        />
      ) : active === 3 ? (
        <Expenses
          access={key}
          trip={trip}
          t={t}
          members={members}
          memberId={memberId}
        />
      ) : active === 1 ? (
        <Bookings access={key} trip={trip} members={members} t={t} />
      ) : (
        <Checklist
          access={key}
          tripId={trip.id}
          memberId={memberId}
          members={members}
          t={t}
        />
      )}
    </AppShell>
  );
}
