import type { ReactNode } from "react";
import { CalendarDays, ListChecks, Tickets, Wallet } from "lucide-react";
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
  return (
    <main
      className={trip ? "app-shell trip-shell mx-auto" : "app-shell mx-auto"}
    >
      <aside className="min-w-0">
        {heading}
        {trip && (
          <Tabs
            label={t.tripNavigation}
            items={sections.map((section, i) => ({
              href: "?tab=" + section,
              label: t.tabs[i],
              icon: symbols[i],
            }))}
            active={page}
          />
        )}
        {sidebar}
      </aside>
      <div className="min-w-0">{children}</div>
    </main>
  );
}
