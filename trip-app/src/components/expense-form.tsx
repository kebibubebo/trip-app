"use client";

import { useState, useRef, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { saveExpense } from "@/app/expenses";
import { decimal, minorUnits } from "@/lib/domain/bookings";
import {
  allocate,
  personalCosts,
  type Expense,
  type Method,
} from "@/lib/domain/expenses";
import type { Dictionary } from "@/lib/i18n";
import { Input } from "./ui/input";

export function ExpenseForm({
  access,
  t,
  item,
  members,
  places,
  currency,
  memberId,
}: {
  access: string;
  t: Dictionary;
  item?: Expense;
  members: { id: string; name: string }[];
  places: number;
  currency: string;
  memberId: string;
}) {
  const [method, setMethod] = useState<Method>(item?.split_method ?? "EQUAL");
  const [selected, setSelected] = useState(
    () => new Set(item ? Object.keys(item.weights) : members.map((m) => m.id)),
  );
  const [amount, setAmount] = useState(
    item ? decimal(item.amount_minor, places) : "",
  );
  const [extras, setExtras] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(item?.extras_minor ?? {}).map(([id, value]) => [
        id,
        decimal(value, places),
      ]),
    ),
  );
  const [showExtras, setShowExtras] = useState(Object.keys(extras).length > 0);
  const equal = method === "EQUAL";
  const total = minorUnits(amount.trim(), places);
  const ids = Array.from(selected);
  const costs =
    equal && total && ids.length
      ? personalCosts(
          total,
          places,
          Object.fromEntries(
            ids.map((id) => [id, showExtras ? (extras[id] ?? "") : ""]),
          ),
        )
      : null;
  const preview = new Map(
    costs && total
      ? allocate(
          BigInt(total),
          Object.fromEntries(ids.map((id) => [id, "1"])),
          costs.extras,
        ).map((s) => [s.id, decimal(String(s.amount), places)])
      : [],
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const details = useRef<HTMLDetailsElement>(null);
  const linked = !!item?.booking_id;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(
      form,
      (event.nativeEvent as SubmitEvent).submitter,
    );
    if (data.get("action") === "delete" && !confirm(t.confirm)) return;
    if (item) data.set("id", item.id);
    if (item?.extras_minor) data.set("replace_extras", "yes");
    if (linked) data.set("paid_by", item.paid_by);
    setPending(true);
    setError("");
    try {
      const failure = await saveExpense(access, data);
      if (failure) return setError(t[failure]);
      if (!item) {
        form.reset();
        setMethod("EQUAL");
        setAmount("");
        setExtras({});
        setShowExtras(false);
        setSelected(new Set(members.map((m) => m.id)));
      }
      if (details.current) details.current.open = false;
    } catch {
      setError(t.failed);
    } finally {
      setPending(false);
    }
  }
  return (
    <details ref={details} className="rounded-2xl bg-white">
      <summary
        className={
          item
            ? "cursor-pointer py-2 font-semibold text-teal-800"
            : "primary cursor-pointer"
        }
      >
        {!item && <Plus size={18} />}
        {item ? (linked ? t.editSplit : t.edit) : t.addExpense}
      </summary>
      <form method="post" onSubmit={submit} className={item ? "pt-2" : "p-5"}>
        <fieldset
          disabled={pending}
          className="grid min-w-0 gap-4 sm:grid-cols-2"
        >
          <label>
            {t.expenseTitle}
            <Input
              name="title"
              required
              readOnly={linked}
              maxLength={120}
              defaultValue={item?.title}
            />
          </label>
          <label>
            {t.amount} ({currency})
            <Input
              name="amount"
              required
              readOnly={linked}
              inputMode={places ? "decimal" : "numeric"}
              maxLength={30}
              placeholder={decimal("0", places)}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label>
            {t.payer}
            <select
              disabled={linked}
              name="paid_by"
              defaultValue={item?.paid_by ?? memberId}
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.split}
            <select
              name="split_method"
              value={method}
              onChange={(e) => setMethod(e.target.value as Method)}
            >
              {(["EQUAL", "EXACT", "PERCENTAGE"] as const).map((k) => (
                <option key={k} value={k}>
                  {t.methods[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2">
            {t.memo}
            <textarea
              name="memo"
              rows={3}
              maxLength={1000}
              defaultValue={item?.memo ?? ""}
              className="mt-2 block w-full resize-y rounded-xl border border-slate-300 bg-white p-3 font-normal"
            />
          </label>
          <fieldset className="min-w-0 sm:col-span-2">
            <legend>
              {t.participants} · {selected.size}
            </legend>
            {equal && (
              <div className="mt-3 rounded-xl bg-teal-50 p-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showExtras}
                    className="size-5 shrink-0 accent-teal-700"
                    onChange={(e) => setShowExtras(e.target.checked)}
                  />
                  {t.extraToggle}
                </label>
                {showExtras && <p className="mt-2 text-sm">{t.extraHint}</p>}
                {showExtras && costs && (
                  <p className="mt-2 font-bold" aria-live="polite">
                    {t.sharedAmount} {decimal(String(costs.remaining), places)}{" "}
                    {currency} ÷ {ids.length}
                  </p>
                )}
                {showExtras && total && ids.length > 0 && !costs && (
                  <p role="alert">{t.extraError}</p>
                )}
              </div>
            )}
            {members.map((m) => {
              const checked = selected.has(m.id);
              const weight =
                item?.split_method === method ? item.weights[m.id] : undefined;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 border-b border-slate-100 py-2"
                >
                  <label className="flex flex-1 items-center gap-2 py-2">
                    <input
                      type="checkbox"
                      name="participant"
                      className="size-5 shrink-0 accent-teal-700"
                      value={m.id}
                      checked={checked}
                      onChange={(e) => {
                        const next = new Set(selected);
                        if (e.target.checked) next.add(m.id);
                        else next.delete(m.id);
                        setSelected(next);
                      }}
                    />
                    <span>
                      {m.name}
                      {equal && checked && preview.has(m.id) && (
                        <small className="block font-semibold text-teal-800">
                          {t.share} {preview.get(m.id)} {currency}
                        </small>
                      )}
                    </span>
                  </label>
                  {equal && showExtras && checked && (
                    <label className="grid w-1/2 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 whitespace-nowrap">
                      <Input
                        aria-label={m.name + " " + t.extra}
                        name={"share-" + m.id}
                        inputMode={places ? "decimal" : "numeric"}
                        placeholder={decimal("0", places)}
                        maxLength={30}
                        value={extras[m.id] ?? ""}
                        onChange={(e) =>
                          setExtras({ ...extras, [m.id]: e.target.value })
                        }
                      />
                      {currency}
                    </label>
                  )}
                  {method !== "EQUAL" && (
                    <label className="grid w-1/2 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 whitespace-nowrap">
                      <Input
                        key={method}
                        aria-label={m.name + " " + t.methods[method]}
                        name={"share-" + m.id}
                        inputMode="decimal"
                        maxLength={30}
                        disabled={!checked}
                        required={checked}
                        defaultValue={
                          weight
                            ? decimal(weight, method === "EXACT" ? places : 2)
                            : ""
                        }
                      />
                      {method === "EXACT" ? currency : "%"}
                    </label>
                  )}
                </div>
              );
            })}
          </fieldset>
          {error && (
            <p className="sm:col-span-2" role="alert">
              {error}
            </p>
          )}
          <button
            name="action"
            value="save"
            disabled={equal && !!total && selected.size > 0 && !costs}
            className="primary"
          >
            {t.save}
          </button>
          {item && !linked && (
            <button
              name="action"
              value="delete"
              formNoValidate
              className="p-2 text-red-700"
            >
              {t.remove}
            </button>
          )}
        </fieldset>
      </form>
    </details>
  );
}
