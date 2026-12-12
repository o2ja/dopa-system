import assert from "node:assert/strict";
import { test } from "node:test";
import { buildZReport, zLines, zTotals, type ZOrder } from "./z-report";

const line = (station: string, category: string, quantity: number, lineTotal: number) => ({ station, quantity, lineTotal, menuItem: { category: { name: category, sortOrder: station === "coffee" ? 1 : 2 } } });
const order = (o: Partial<ZOrder> & Pick<ZOrder, "items">): ZOrder => {
  const subtotal = o.items.reduce((s, i) => s + i.lineTotal, 0);
  return { source: "pos", isInStore: false, status: "preparing", paymentMethod: "cash", paymentStatus: "paid", subtotal, discountAmount: 0, total: subtotal - (o.discountAmount ?? 0), ...o };
};

const orders: ZOrder[] = [
  order({ items: [line("coffee", "Hot", 2, 5000), line("kitchen", "Pasta", 1, 4333)] }),
  order({ paymentMethod: "card", discountAmount: 333, items: [line("pizza", "Pizza", 1, 4000)] }),
  order({ paymentMethod: "cliq", source: "pickup", isInStore: true, items: [line("coffee", "Hot", 1, 2500)] }),
  order({ source: "qr", isInStore: true, status: "completed", items: [line("pizza", "Pizza", 1, 3250)] }),
  order({ source: "pickup", items: [line("cashier", "Extras", 1, 1)] }),
  // exceptions: never in sales
  order({ status: "cancelled", items: [line("coffee", "Hot", 9, 2000)] }), // paid cash, handed back
  order({ status: "voided", paymentMethod: "card", items: [line("coffee", "Hot", 9, 100)] }),
  order({ status: "rejected", paymentStatus: "rejected", paymentMethod: "cliq", items: [line("pizza", "Pizza", 9, 30)] }),
  // not paid yet: neither a sale nor an exception
  order({ status: "received", paymentStatus: "unpaid", source: "pickup", items: [line("pizza", "Pizza", 9, 7000)] }),
];
const sum = (xs: { total: number }[]) => xs.reduce((s, x) => s + x.total, 0);

test("stations, categories, channels and payments all reconcile to net", () => {
  const t = zTotals(orders);
  assert.equal(t.net, 5000 + 4333 + 3667 + 2500 + 3250 + 1);
  assert.equal(sum(Object.values(t.payments)), t.net);
  assert.equal(t.channels.pos.total + t.channels.inStore.total + t.channels.pickup.total, t.net);
  assert.equal(t.gross - t.discount, t.net);
  assert.equal(sum(t.stations), t.gross);
  assert.equal(sum(t.categories), t.gross);
  assert.deepEqual([t.orderCount, t.items, t.discount], [5, 7, 333]);
  assert.deepEqual([t.channels.pos.count, t.channels.inStore.count, t.channels.pickup.count], [2, 2, 1]);
  assert.deepEqual(t.exceptions, { count: 3, total: 2130 });
  assert.equal(t.cashRefunds, 2000);
  assert.ok(Number.isInteger(t.average));
});

const shift = { id: "clx0000000abcd1234", cashierName: "Sara", openingFloat: 20000, openedAt: new Date("2026-12-12T05:00:00Z"), closedAt: new Date("2026-12-12T13:07:00Z"), actualCash: null as number | null, notes: null };
const z = (actualCash: number | null) => buildZReport({ ...shift, actualCash }, "University of Jordan — Faculty of IT & Science", zTotals(orders));
const cell = (r: ReturnType<typeof z>, k: string) => r.sections.flatMap((s) => s.rows).find((x) => x.k.includes(k))?.v;

test("drawer: float + cash - refunds = expected; variance wording", () => {
  const expected = 20000 + 5000 + 4333 + 3250 + 1;
  assert.equal(cell(z(expected), "Expected cash"), "JOD 32.584");
  assert.equal(z(expected).variance, "EXACT");
  assert.equal(z(expected + 1250).variance, "OVER +1.250");
  assert.equal(z(expected - 5).variance, "SHORT -0.005");
  assert.equal(z(null).variance, null);
});

test("header, skipped zero categories, legacy lines, empty shift", () => {
  const r = z(0);
  assert.equal(r.branchName, "IT & Science");
  assert.equal(cell(r, "Duration"), "8h 07m");
  assert.equal(cell(r, "Opened"), "12/12/2026 08:00");
  const cats = r.sections.find((s) => s.title === "SALES BY CATEGORY")!.rows.map((x) => x.k);
  assert.deepEqual(cats, ["Hot", "Extras", "Pasta", "Pizza"]);
  assert.ok(zLines(r).every((l) => l.length === 2));
  const empty = buildZReport({ ...shift, actualCash: 20000 }, "Agriculture", zTotals([]));
  assert.equal(empty.variance, "EXACT");
  assert.equal(empty.sections.some((s) => s.title === "SALES BY CATEGORY"), false);
});
