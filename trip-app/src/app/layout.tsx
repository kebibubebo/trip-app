import Link from "next/link";
import "./globals.css";
import { UserRound } from "lucide-react";
import { language } from "@/lib/i18n";
import { changeLanguage } from "./actions";

export const metadata = { title: "Tripnote", referrer: "no-referrer" as const };

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { code, t } = await language();
  return (
    <html lang={code}>
      <body>
        <header className="mb-5 border-b border-border bg-card md:mb-9">
          <div className="shell-header mx-auto flex items-center gap-2 py-3 sm:gap-4 sm:py-4">
            <Link
              href="/"
              className="flex items-center gap-1 whitespace-nowrap text-lg max-[360px]:text-sm font-black tracking-tight sm:gap-2 sm:text-2xl"
            >
              <svg
                aria-hidden
                viewBox="0 0 40 40"
                className="size-8 max-[360px]:size-6 -rotate-6 sm:size-10"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <path d="M14 11V7q0-3 3-3h6q3 0 3 3v4M12 33v3m16-3v3" />
                <rect
                  x="4"
                  y="10"
                  width="32"
                  height="24"
                  rx="8"
                  fill="var(--primary)"
                />
                <path d="M14 20v1m12-1v1m-9 4q3 4 6 0" />
              </svg>
              Tripnote
            </Link>
            <form
              action={changeLanguage}
              className="ml-auto flex whitespace-nowrap rounded-full border border-border bg-background p-1 text-xs font-semibold sm:text-sm"
            >
              {Object.entries({ ko: "한국어", en: "EN", ja: "日本語" }).map(
                ([id, label]) => (
                  <button
                    className="rounded-full px-1.5 max-[360px]:px-1 py-2 hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-white sm:px-3"
                    key={id}
                    lang={id}
                    name="locale"
                    value={id}
                    aria-pressed={code === id}
                  >
                    {label}
                  </button>
                ),
              )}
            </form>
            <Link
              href="/profile"
              aria-label={t.profile}
              title={t.profile}
              className="grid size-10 max-[360px]:size-8 shrink-0 place-items-center rounded-full border border-border bg-accent text-accent-foreground hover:bg-muted"
            >
              <UserRound size={20} />
            </Link>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
