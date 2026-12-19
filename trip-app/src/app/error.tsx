"use client";

import Link from "next/link";

import ko from "@/locales/ko.json";
import en from "@/locales/en.json";
import ja from "@/locales/ja.json";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="card mx-auto max-w-lg">
      {[ko, en, ja].map((t, i) => (
        <div
          key={i}
          lang={["ko", "en", "ja"][i]}
          className="error-message gap-5"
        >
          <p role="alert">{t.unavailable}</p>
          <button className="primary" onClick={retry}>
            {t.retry}
          </button>
          <Link href="/">{t.home}</Link>
        </div>
      ))}
    </main>
  );
}
