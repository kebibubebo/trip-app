import Link from "next/link";
import { Link2Off } from "lucide-react";
import { language } from "@/lib/i18n";

export default async function NotFound() {
  const { t } = await language();
  return (
    <main className="card mx-auto grid max-w-lg gap-5">
      <Link2Off />
      <p>{t.notFound}</p>
      <Link className="primary" href="/">
        {t.home}
      </Link>
    </main>
  );
}
