import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { device } from "@/lib/auth/principal";
import { MyTrips } from "@/components/my-trips";
import Link from "next/link";
import { CalendarDays, Tickets, ListChecks, Wallet } from "lucide-react";
import { language } from "@/lib/i18n";
import { configured } from "@/lib/supabase/server";

export default async function Home() {
  const [{ t, code }, me] = await Promise.all([
    language(),
    configured() ? device() : null,
  ]);
  return (
    <AppShell
      t={t}
      page="home"
      sidebar={
        <section className="postcard">
          <h1 className="max-w-sm text-balance">{t.tagline}</h1>
          <p className="mt-2 md:mt-3">{t.intro}</p>
          <ul className="mt-5 hidden flex-wrap gap-2 md:flex lg:grid lg:grid-cols-2">
            {[CalendarDays, Tickets, ListChecks, Wallet].map((Icon, i) => (
              <li key={i}>
                <Badge>
                  <Icon size={16} />
                  {t.tabs[i]}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      }
    >
      <MyTrips profileId={me?.profileId} t={t} code={code} />
      <Link
        href="/profile"
        className="mt-4 block text-center text-sm font-semibold text-accent-foreground underline"
      >
        {t.profile} · {t.connect}
      </Link>
    </AppShell>
  );
}
