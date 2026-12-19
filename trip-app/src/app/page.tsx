import { device } from "@/lib/auth/principal";
import { MyTrips } from "@/components/my-trips";
import Link from "next/link";
import { CalendarDays, Tickets, ListChecks, Wallet } from "lucide-react";
import { language } from "@/lib/i18n";
import { configured } from "@/lib/supabase/server";
import { TripForm } from "@/components/trip-form";

export default async function Home() {
  const [{ t, code }, me] = await Promise.all([
    language(),
    configured() ? device() : null,
  ]);
  const names = new Intl.DisplayNames([code], { type: "currency" });
  const currencies = Intl.supportedValuesOf("currency").map((id) => ({
    id,
    name: names.of(id),
  }));
  return (
    <main className="home mx-auto">
      {me && <MyTrips profileId={me.profileId} t={t} home />}
      <div className="grid max-md:rounded-3xl overflow-hidden rounded-[2rem] bg-white shadow-xl shadow-teal-950/5 md:grid-cols-2">
        <section className="postcard">
          <h1 className="max-w-sm text-balance">{t.tagline}</h1>
          <p className="mt-3">{t.intro}</p>
          <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
            {[CalendarDays, Tickets, ListChecks, Wallet].map((Icon, i) => (
              <li key={i} className="flex items-center gap-1">
                <Icon size={16} />
                {t.tabs[i]}
              </li>
            ))}
          </ul>
        </section>
        <section className="grid content-center gap-6 p-6 sm:p-10 lg:p-14">
          <h2 className="text-2xl font-extrabold">{t.start}</h2>
          <TripForm t={t} currencies={currencies} ready={configured()} />
          <Link
            href="/profile"
            className="text-center text-sm font-semibold text-teal-800 underline"
          >
            {t.profile} · {t.connect}
          </Link>
        </section>
      </div>
    </main>
  );
}
