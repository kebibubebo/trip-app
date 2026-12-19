import Link from "next/link";
import "./globals.css";
import { Plane, UserRound } from "lucide-react";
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
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-5">
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-black sm:text-xl"
          >
            <Plane className="text-teal-700" />
            Tripnote
          </Link>
          <Link
            href="/profile"
            aria-label={t.profile}
            title={t.profile}
            className="ml-auto mr-2 flex items-center gap-2 rounded-full p-2 text-sm font-semibold hover:bg-white"
          >
            <UserRound size={21} />
            <span className="hidden sm:inline">{t.profile}</span>
          </Link>
          <form
            action={changeLanguage}
            className="flex rounded-full bg-white p-1 text-sm"
          >
            {Object.entries({ ko: "한국어", en: "EN", ja: "日本語" }).map(
              ([id, label]) => (
                <button
                  className="rounded-full px-2 py-2 sm:px-3 aria-pressed:bg-teal-900 aria-pressed:text-white"
                  key={id}
                  name="locale"
                  value={id}
                  aria-pressed={code === id}
                >
                  {label}
                </button>
              ),
            )}
          </form>
        </header>
        {children}
      </body>
    </html>
  );
}
