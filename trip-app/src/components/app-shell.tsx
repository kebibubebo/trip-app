import type { ReactNode } from "react";
import {
  CalendarDays,
  House,
  ListChecks,
  Tickets,
  UserRound,
  Wallet,
} from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { Tabs } from "./ui/tabs";

export const sections = ["itinerary", "bookings", "checklist", "expenses"];
const symbols = [CalendarDays, Tickets, ListChecks, Wallet];

export function AppShell({
  t,
  page,
  heading,
  sidebar,
  children,
}: {
  t: Dictionary;
  page: "home" | "profile" | number;
  heading?: ReactNode;
  sidebar?: ReactNode;
  children: ReactNode;
}) {
  const trip = typeof page === "number";
  const items = trip
    ? sections.map((section, i) => ({
        href: "?tab=" + section,
        label: t.tabs[i],
        icon: symbols[i],
      }))
    : [
        { href: "/", label: t.home, icon: House },
        { href: "/profile", label: t.profile, icon: UserRound },
      ];
  return (
    <main
      className={`app-shell mx-auto ${trip ? "trip-shell" : "account-shell"}`}
    >
      <aside className={page === "profile" ? "max-md:contents" : "min-w-0"}>
        {heading}
        <Tabs
          label={trip ? t.tripNavigation : "Tripnote"}
          items={items}
          active={trip ? page : page === "profile" ? 1 : 0}
        />
        {sidebar}
      </aside>
      <div className="min-w-0">{children}</div>
    </main>
  );
}
