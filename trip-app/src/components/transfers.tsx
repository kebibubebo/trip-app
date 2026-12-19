"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Balance, settle } from "@/lib/domain/expenses";
import { decimal } from "@/lib/domain/bookings";
import type { Dictionary } from "@/lib/i18n";

type Plan = ReturnType<typeof settle>;

export function Transfers({
  initial,
  balances,
  people,
  places,
  currency,
  t,
}: {
  initial: Plan;
  balances: Balance[];
  people: Record<string, React.ReactNode>;
  places: number;
  currency: string;
  t: Dictionary;
}) {
  const [plan, setPlan] = useState(initial);
  useEffect(() => {
    if (initial.optimal) return;
    const worker = new Worker(
      new URL("./settlement.worker.ts", import.meta.url),
    );
    worker.onmessage = (event: MessageEvent<Plan>) => {
      setPlan(event.data);
      worker.terminate();
    };
    worker.postMessage(balances);
    return () => worker.terminate();
  }, [balances, initial.optimal]);
  return (
    <>
      <h2 aria-live="polite">
        {plan.optimal ? t.settlement : t.provisional} · {plan.transfers.length}
      </h2>
      {!plan.transfers.length && <p>{t.balanced}</p>}
      {plan.transfers.map(({ from, to, amount }, i) => (
        <div
          key={i}
          className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3 text-sm"
        >
          {people[from]}
          <ArrowRight
            aria-label={t.sends}
            className="text-teal-700"
            size={18}
          />
          {people[to]}
          <strong className="ml-auto text-teal-800">
            {decimal(amount.toString(), places)} {currency}
          </strong>
        </div>
      ))}
    </>
  );
}
