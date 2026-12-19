import { TranslatableText } from "@/components/translatable-text";
import { Expenses } from "@/components/expenses";
import { Checklist } from "@/components/checklist";
import { Bookings } from "@/components/bookings";
import { Itinerary } from "@/components/itinerary";

import { CalendarDays, Tickets, ListChecks, Wallet } from "lucide-react";
import { principal, inviteFor } from "@/lib/auth/principal";
import { language } from "@/lib/i18n";
import { database } from "@/lib/supabase/server";
import {
  Invite,
  Onboarding,
  Travelers,
  OwnerRecovery,
} from "@/components/onboarding";

const sections = ["itinerary", "bookings", "checklist", "expenses"];
const symbols = [CalendarDays, Tickets, ListChecks, Wallet];

export default async function Trip({
  params,
  searchParams,
}: PageProps<"/t/[key]">) {
  const { key } = await params;
  const { trip, admin, memberId, privateLink, session, owner } =
    await principal(key);
  const { t, code } = await language();
  const { data: members, error } = await database()
    .from("trip_members")
    .select("id,name,avatar_icon,avatar_color,is_owner,access_state")
    .eq("trip_id", trip.id)
    .order("created_at");
  if (error?.code === "42703")
    return (
      <main className="card mx-auto max-w-lg" role="alert">
        {t.profileSetup}
      </main>
    );
  if (error) throw new Error("Roster unavailable");
  const existingOwner = members.find((m) => m.is_owner);
  const heading = (
    <>
      <h1 className="max-md:mt-0 max-md:text-2xl">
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
      <p>
        {trip.start_date} – {trip.end_date} · {trip.base_currency}
      </p>
    </>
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
          <a
            href="/profile"
            className="block font-bold text-teal-800 underline"
          >
            {t.connect}
          </a>
        )}
        {privateLink && <Invite path={"/t/" + inviteFor(key)} t={t} />}
        {privateLink && occupied.length > 0 && (
          <OwnerRecovery
            access={key}
            candidates={existingOwner ? [existingOwner] : occupied}
            t={t}
          />
        )}
        {!(privateLink && existingOwner) && (
          <Onboarding
            access={key}
            tripId={trip.id}
            available={available}
            legacy={occupied.some((m) => m.access_state === "legacy")}
            taken={occupied.map((m) => m.avatar_icon)}
            t={t}
          />
        )}
      </main>
    );
  }
  const { tab, date } = await searchParams;
  const active = Math.max(
    0,
    sections.findIndex((s) => s === tab),
  );
  return (
    <main className="mx-auto grid max-w-6xl gap-6 pb-28 md:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="min-w-0">
        {heading}
        <nav
          aria-label={t.tripNavigation}
          className="fixed inset-x-0 bottom-0 z-10 flex bg-white p-2 shadow-lg md:static md:mt-6 md:grid md:rounded-2xl md:shadow-none"
        >
          {symbols.map((Icon, i) => (
            <a
              key={i}
              href={"?tab=" + sections[i]}
              aria-current={active === i ? "page" : undefined}
              className="flex min-w-0 flex-1 flex-col items-center gap-2 rounded-xl py-3 text-xs aria-[current]:bg-teal-900 aria-[current]:text-white md:flex-row md:px-4 md:text-base"
            >
              <Icon size={20} />
              {t.tabs[i]}
            </a>
          ))}
        </nav>
        {privateLink && !existingOwner && (
          <OwnerRecovery
            access={key}
            candidates={members.filter((m) => m.id === memberId)}
            t={t}
          />
        )}
        {owner && !admin && <p>{t.ownerHint}</p>}
        <a
          className="mt-4 block text-sm font-bold text-teal-800 underline"
          href="/profile"
        >
          {t.profile}
        </a>
        <Travelers
          access={key}
          memberId={memberId}
          members={members}
          t={t}
          path={admin ? "/t/" + inviteFor(key) : undefined}
        />
      </aside>
      {active === 0 ? (
        <Itinerary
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
    </main>
  );
}
