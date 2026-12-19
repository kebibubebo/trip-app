import { expect, it } from "vitest";
import {
  allocate,
  personalCosts,
  ledger,
  settle,
  splitWeights,
  type Expense,
} from "./expenses";

it("splits an indivisible amount deterministically, including zero shares", () => {
  const weights = splitWeights("EQUAL", "2", 0, { c: "", b: "", a: "" })!;
  expect(allocate(BigInt(2), weights)).toEqual([
    { id: "a", amount: BigInt(1) },
    { id: "b", amount: BigInt(1) },
    { id: "c", amount: BigInt(0) },
  ]);
});
it("checks exact totals using integer minor units", () => {
  expect(splitWeights("EXACT", "1001", 2, { a: "3.01", b: "7" })).toEqual({
    a: "301",
    b: "700",
  });
  expect(splitWeights("EXACT", "1000", 2, { a: "3.01", b: "7" })).toBeNull();
  expect(splitWeights("EXACT", "100", 0, { a: "99.9" })).toBeNull();
  expect(splitWeights("EQUAL", "1", 0, {})).toBeNull();
});
it("conserves bigint totals with fractional percentages", () => {
  const total = BigInt("9223372036854775807");
  const weights = splitWeights("PERCENTAGE", String(total), 0, {
    a: "33.33",
    b: "33.33",
    c: "33.34",
  })!;
  const parts = allocate(total, weights);
  expect(parts.reduce((sum, s) => sum + s.amount, BigInt(0))).toBe(total);
  expect(allocate(BigInt(1), weights)[0]).toEqual({
    id: "c",
    amount: BigInt(1),
  });
  expect(splitWeights("PERCENTAGE", "1", 0, { a: "99.99" })).toBeNull();
  expect(splitWeights("PERCENTAGE", "1", 0, { a: "0", b: "100" })).toBeNull();
});
it("nets payments even if a payer is outside the split", () => {
  const item: Expense = {
    id: "1",
    title: "Lunch",
    created_by: "b",
    booking_id: null,
    paid_by: "a",
    amount_minor: "100",
    split_method: "EQUAL",
    weights: { b: "1", c: "1" },
  };
  const { total, balances } = ledger([
    item,
    { ...item, id: "2", paid_by: "b", amount_minor: "50", weights: { a: "1" } },
  ]);
  expect(total).toBe(BigInt(150));
  expect(settle(balances)).toEqual({
    optimal: true,
    transfers: [{ from: "c", to: "a", amount: BigInt(50) }],
  });
});
it("rejects unbalanced input and skips settled accounts", () => {
  expect(() => settle([{ id: "a", net: BigInt(1) }])).toThrow();
  expect(settle([{ id: "a", net: BigInt(0) }]).transfers).toEqual([]);
});

// Independent oracle: each zero-sum component of size k needs k-1 edges.
function minimum(values: number[]): number {
  if (!values.length) return 0;
  let best = values.length - 1;
  for (let mask = 1; mask < 2 ** values.length - 1; mask += 2) {
    const group = values.filter((_, i) => mask & (1 << i));
    if (group.reduce((a, b) => a + b, 0) === 0)
      best = Math.min(
        best,
        group.length - 1 + minimum(values.filter((_, i) => !(mask & (1 << i)))),
      );
  }
  return best;
}
it("matches exhaustive zero-sum partitions and clears every balance", () => {
  for (let n = 0; n < 625; n++) {
    const values = Array.from(
      { length: 4 },
      (_, i) => (Math.floor(n / 5 ** i) % 5) - 2,
    );
    values.push(-values.reduce((a, b) => a + b, 0));
    const { transfers, optimal } = settle(
      values.map((v, id) => ({ id: String(id), net: BigInt(v) })),
    );
    expect(optimal).toBe(true);
    expect(transfers.length).toBe(minimum(values));
    for (const { from, to, amount } of transfers) {
      expect(amount > 0).toBe(true);
      values[Number(from)] += Number(amount);
      values[Number(to)] -= Number(amount);
    }
    expect(values.every((v) => v === 0)).toBe(true);
  }
});
it("finds disjoint groups despite unfavorable input order", () => {
  const values = [-6, -4, -5, 9, 6];
  expect(
    settle(values.map((net, i) => ({ id: String(i), net: BigInt(net) })))
      .transfers,
  ).toHaveLength(3);
});

it("deducts drinks before splitting dinner and settles against the actual payer", () => {
  const costs = personalCosts("18000", 2, { a: "10", b: "" })!;
  expect(costs.remaining).toBe(BigInt(17000));
  const expense: Expense = {
    id: "1",
    title: "Dinner",
    paid_by: "b",
    created_by: "a",
    booking_id: null,
    amount_minor: "18000",
    split_method: "EQUAL",
    weights: { a: "1", b: "1" },
    extras_minor: costs.extras,
  };
  const { balances, total } = ledger([expense]);
  expect(total).toBe(BigInt(18000));
  expect(balances.map((b) => [b.id, b.share])).toEqual([
    ["b", BigInt(8500)],
    ["a", BigInt(9500)],
  ]);
  expect(settle(balances).transfers).toEqual([
    { from: "a", to: "b", amount: BigInt(9500) },
  ]);
});
it("handles multiple costs and a one-cent remainder", () => {
  const costs = personalCosts("1501", 2, { b: "2.50", a: "1.50", c: "0.00" })!;
  expect(costs.extras).toEqual({ a: "150", b: "250" });
  expect(
    allocate(BigInt(1501), { a: "1", b: "1", c: "1" }, costs.extras).map(
      (p) => p.amount,
    ),
  ).toEqual([517, 617, 367].map(BigInt));
});
it("allows the entire bill to be personal, without changing equal-only totals", () => {
  const weights = { a: "1", b: "1" };
  expect(allocate(BigInt(3), weights, { a: "3" }).map((p) => p.amount)).toEqual(
    [BigInt(3), BigInt(0)],
  );
  expect(allocate(BigInt(3), weights, {})).toEqual(
    allocate(BigInt(3), weights),
  );
  expect(personalCosts("3", 0, { a: "3", b: "0" })).toEqual({
    extras: { a: "3" },
    remaining: BigInt(0),
  });
  expect(() => allocate(BigInt(3), weights, { c: "1" })).toThrow();
});
it.each(["-1", "1.111", "1e2", "100.01", "abc"])(
  "rejects invalid extra %s",
  (v) => {
    expect(personalCosts("10000", 2, { a: v })).toBeNull();
  },
);
it("rejects costs exceeding the bill in aggregate", () => {
  expect(personalCosts("10000", 2, { a: "70", b: "30.01" })).toBeNull();
});
