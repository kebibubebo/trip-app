import { FormSheet } from "./ui/form-sheet";
import { EmptyState } from "./ui/empty-state";
import Link from "next/link";
import { TranslatableText } from "./translatable-text";
import { Transfers } from "./transfers";
import { database } from "@/lib/supabase/server";
import { digits, decimal } from "@/lib/domain/bookings";
import { allocate, ledger, settle, type Expense } from "@/lib/domain/expenses";
import type { Dictionary } from "@/lib/i18n";
import { MemberAvatar } from "./member-avatar";
import { ExpenseForm } from "./expense-form";

export async function Expenses({
  access,
  t,
  trip,
  members,
  memberId,
}: {
  access: string;
  t: Dictionary;
  trip: { id: string; base_currency: string };
  members: {
    id: string;
    name: string;
    avatar_icon: string;
    avatar_color: string;
  }[];
  memberId: string;
}) {
  const db = database();
  const rows: Expense[] = [];
  for (let offset = 0; ; offset += 500) {
    const fields =
      "id,booking_id,created_by,title,memo,amount_minor::text,paid_by,split_method,weights";
    const load = (columns: string) =>
      db
        .from("expenses")
        .select(columns)
        .eq("trip_id", trip.id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(offset, offset + 499)
        .overrideTypes<Expense[], { merge: false }>();
    const result = await load(fields + ",extras_minor");
    const { data, error } =
      result.error?.code === "42703" ? await load(fields) : result;
    if (error) return <p role="alert">{t.expenseLoadError}</p>;
    rows.push(...data);
    if (data.length < 500) break;
  }
  const currency = trip.base_currency;
  const places = digits(currency);
  const money = (n: bigint) =>
    decimal((n < 0 ? -n : n).toString(), places) + " " + currency;
  const people = new Map(members.map((m) => [m.id, m]));
  const person = (id: string) => {
    const m = people.get(id);
    return m ? (
      <span className="inline-flex min-w-0 items-center gap-2">
        <MemberAvatar small icon={m.avatar_icon} color={m.avatar_color} />
        {m.name}
      </span>
    ) : null;
  };
  const { total, balances } = ledger(rows);
  const nets = balances.map(({ id, net }) => ({ id, net }));
  const initial = settle(nets, 1000);
  const common = { access, t, members, memberId, currency, places };
  return (
    <section className="min-w-0 space-y-4">
      <h2>
        {t.tabs[3]} · {rows.length}
      </h2>
      <div className="rounded-3xl bg-accent p-5 text-accent-foreground">
        {t.totalExpenses}
        <strong className="block text-3xl">{money(total)}</strong>
      </div>
      <EmptyState empty={!rows.length} emoji="🪙" message={t.emptyExpenses}>
        <ExpenseForm {...common} />
      </EmptyState>
      {rows.length > 0 && (
        <>
          <section className="card space-y-4">
            <Transfers
              key={nets.map((b) => b.id + ":" + b.net).join(",")}
              balances={nets}
              initial={initial}
              people={Object.fromEntries(nets.map((b) => [b.id, person(b.id)]))}
              places={places}
              currency={currency}
              t={t}
            />{" "}
            <details>
              <summary className="cursor-pointer font-semibold">
                {t.balances}
              </summary>
              {balances.map((b) => (
                <div
                  key={b.id}
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  {person(b.id)}
                  <p>
                    {t.amount} {money(b.paid)} · {t.share} {money(b.share)}
                  </p>
                  <strong>
                    {b.net > 0 ? t.receive : b.net < 0 ? t.send : ""}{" "}
                    {money(b.net)}
                  </strong>
                </div>
              ))}
            </details>
          </section>
          <div className="divide-y divide-gray-200 rounded-3xl bg-white px-4">
            {rows.map((item) => (
              <article className="expense-row" key={item.id}>
                <h3 className="min-w-0 font-semibold">{item.title}</h3>
                <div className="expense-payer text-sm">
                  <span className="sr-only">{t.payer}</span>
                  {person(item.paid_by)}
                </div>
                <strong className="text-right tabular-nums">
                  {money(BigInt(item.amount_minor))}
                </strong>
                <div className="flex">
                  <ExpenseForm
                    {...common}
                    item={item}
                    key={JSON.stringify(item)}
                  />
                  <FormSheet
                    title={t.expenseDetails}
                    closeLabel={t.close}
                    mode="info"
                    iconOnly
                  >
                    <div className="space-y-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <h3 className="min-w-0 text-lg font-bold">
                          <TranslatableText
                            t={t}
                            access={access}
                            source="expense"
                            id={item.id}
                            text={item.title}
                          />
                        </h3>
                        <strong className="shrink-0 tabular-nums sm:max-w-[45%]">
                          {money(BigInt(item.amount_minor))}
                        </strong>
                      </div>
                      {item.memo && (
                        <p>
                          <TranslatableText
                            t={t}
                            access={access}
                            id={item.id}
                            source="memo"
                            text={item.memo}
                          />
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        {t.payer} {person(item.paid_by)}
                        {item.booking_id && (
                          <Link
                            className="ml-auto font-bold text-accent-foreground"
                            href={"?tab=bookings#b-" + item.booking_id}
                          >
                            {t.tabs[1]} ↗
                          </Link>
                        )}
                      </div>
                      <section className="rounded-2xl bg-background p-4">
                        <h4 className="font-bold">
                          {t.methods[item.split_method]} · {t.participants}{" "}
                          {Object.keys(item.weights).length}
                        </h4>
                        {allocate(
                          BigInt(item.amount_minor),
                          item.weights,
                          item.extras_minor,
                        ).map((s) => (
                          <p key={s.id} className="mt-2 flex justify-between">
                            <span>
                              {people.get(s.id)?.name}
                              {item.extras_minor?.[s.id] && (
                                <small className="block text-accent-foreground">
                                  {t.extra}{" "}
                                  {money(BigInt(item.extras_minor[s.id]))}
                                </small>
                              )}
                            </span>
                            <span>{money(s.amount)}</span>
                          </p>
                        ))}
                        <div className="mt-2 flex items-center gap-2 text-sm">
                          {t.createdBy} {person(item.created_by)}
                        </div>
                      </section>
                    </div>
                  </FormSheet>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
