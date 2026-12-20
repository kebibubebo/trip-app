import Link from "next/link";
import type { LucideIcon } from "lucide-react";

type Tab = { href: string; label: string; icon: LucideIcon };

// These tabs navigate between URLs, so keep native link and history behavior.
export function Tabs({
  label,
  items,
  active,
}: {
  label: string;
  items: Tab[];
  active: number;
}) {
  return (
    <nav aria-label={label} className="shell-tabs">
      {items.map(({ href, label, icon: Icon }, index) => (
        <Link
          key={href}
          href={href}
          aria-current={index === active ? "page" : undefined}
          className="flex min-w-0 flex-auto items-center md:flex-1 justify-center rounded-full font-semibold md:justify-start md:gap-3 md:px-4 md:py-3 md:text-base"
        >
          <Icon size={20} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
