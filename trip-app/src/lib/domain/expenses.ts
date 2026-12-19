import { minorUnits } from "./bookings";

export type Method = "EQUAL" | "EXACT" | "PERCENTAGE";
export type Expense = {
  id: string;
  title: string;
  memo?: string | null;
  amount_minor: string;
  paid_by: string;
  created_by: string;
  booking_id: string | null;
  split_method: Method;
  weights: Record<string, string>;
  extras_minor?: Record<string, string>;
};

export function splitWeights(
  method: Method,
  amount: string,
  places: number,
  values: Record<string, string>,
) {
  const weights: Record<string, string> = {};
  let sum = BigInt(0);
  const entries = Object.entries(values);
  if (!entries.length) return null;
  for (const [id, value] of entries) {
    const weight =
      method === "EQUAL"
        ? "1"
        : minorUnits(value, method === "EXACT" ? places : 2);
    if (!weight) return null;
    weights[id] = weight;
    sum += BigInt(weight);
  }
  if (method === "EXACT" && sum !== BigInt(amount)) return null;
  if (method === "PERCENTAGE" && sum !== BigInt(10000)) return null;
  return weights;
}

// Blank or zero means this member only shares the common part.
export function personalCosts(
  amount: string,
  places: number,
  values: Record<string, string>,
) {
  const extras: Record<string, string> = {};
  let remaining = BigInt(amount);
  for (const [id, raw] of Object.entries(values)) {
    const value = raw.trim();
    if (
      !value ||
      (/^0+(\.0+)?$/.test(value) &&
        (value.split(".")[1]?.length ?? 0) <= places)
    )
      continue;
    const cost = minorUnits(value, places);
    if (!cost) return null;
    remaining -= BigInt(cost);
    if (remaining < 0) return null;
    extras[id] = cost;
  }
  return { extras, remaining };
}

// Largest remainder, breaking ties by member ID so every device agrees.
export function allocate(
  amount: bigint,
  weights: Record<string, string>,
  extras: Record<string, string> = {},
) {
  for (const [id, cost] of Object.entries(extras)) {
    if (!Object.hasOwn(weights, id) || BigInt(cost) < 0)
      throw new Error("Invalid personal cost");
    amount -= BigInt(cost);
  }
  if (amount < 0) throw new Error("Personal costs exceed payment");
  const parts = Object.entries(weights).map(([id, w]) => ({
    id,
    weight: BigInt(w),
  }));
  const total = parts.reduce((sum, p) => sum + p.weight, BigInt(0));
  if (total <= 0) throw new Error("No split weights");
  let remaining = amount;
  const shares = parts
    .map(({ id, weight }) => {
      const share = (amount * weight) / total;
      remaining -= share;
      return { id, share, remainder: (amount * weight) % total };
    })
    .sort((a, b) =>
      a.remainder === b.remainder
        ? a.id < b.id
          ? -1
          : 1
        : a.remainder > b.remainder
          ? -1
          : 1,
    );
  return shares.map(({ id, share }, i) => ({
    id,
    amount: share + BigInt(i < remaining) + BigInt(extras[id] ?? 0),
  }));
}

export function ledger(expenses: Expense[]) {
  const accounts = new Map<string, { paid: bigint; share: bigint }>();
  function account(id: string) {
    if (!accounts.has(id))
      accounts.set(id, { paid: BigInt(0), share: BigInt(0) });
    return accounts.get(id)!;
  }
  let total = BigInt(0);
  for (const expense of expenses) {
    const amount = BigInt(expense.amount_minor);
    total += amount;
    account(expense.paid_by).paid += amount;
    for (const share of allocate(amount, expense.weights, expense.extras_minor))
      account(share.id).share += share.amount;
  }
  return {
    total,
    balances: Array.from(accounts, ([id, { paid, share }]) => ({
      id,
      paid,
      share,
      net: paid - share,
    })),
  };
}

export type Balance = { id: string; net: bigint };
type Transfer = { from: string; to: string; amount: bigint };
const abs = (n: bigint) => (n < 0 ? -n : n);

export function settle(balances: Balance[], stateLimit = Infinity) {
  if (balances.reduce((sum, b) => sum + b.net, BigInt(0)) !== BigInt(0))
    throw new Error("Unbalanced ledger");
  const path: Transfer[] = [];
  let best: Transfer[] | undefined;
  const seen = new Map<string, number>();
  let optimal = true;

  // A minimum plan is a forest of zero-sum groups. Within the first group
  // at least one opposite balance can be paired with the first member.
  function visit(active: Balance[]) {
    if (!active.length) {
      if (!best || path.length < best.length) best = path.slice();
      return;
    }
    const debtors = active.filter((b) => b.net < 0).length;
    const bound = path.length + Math.max(debtors, active.length - debtors);
    if (best && bound >= best.length) return;
    const key = active
      .map((b) => b.net)
      .sort()
      .join(",");
    if ((seen.get(key) ?? Infinity) <= path.length) return;
    // The server can return a provisional plan. A worker then runs the full search.
    if (best && seen.size >= stateLimit) {
      optimal = false;
      return;
    }
    if (seen.size < 150000) seen.set(key, path.length);
    const first = active[0];
    const exact = active.find((b) => b.net === -first.net);
    const tried = new Set<bigint>();
    for (const other of exact ? [exact] : active.slice(1)) {
      if (first.net * other.net >= 0 || tried.has(other.net)) continue;
      tried.add(other.net);
      const [from, to] = first.net < 0 ? [first, other] : [other, first];
      const amount = abs(from.net) < to.net ? -from.net : to.net;
      path.push({ from: from.id, to: to.id, amount });
      const next = active.filter((b) => b !== first && b !== other);
      if (from.net + amount < 0)
        next.push({ id: from.id, net: from.net + amount });
      if (to.net - amount > 0) next.push({ id: to.id, net: to.net - amount });
      visit(next);
      path.pop();
      if (!optimal || best?.length === bound) break;
    }
  }
  visit(balances.filter((b) => b.net !== BigInt(0)));
  return { transfers: best ?? [], optimal };
}
