import { formatJOD } from "@/lib/money";
import type { ZReport, ZRow } from "@/types";

/** Orders in these states never count as sales; a paid cash order in one of them was handed back from the drawer. */
export const DEAD_STATUSES = ["cancelled", "rejected", "voided"];

export interface ZOrder {
  source: string;
  isInStore: boolean;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  discountAmount: number;
  total: number;
  items: { station: string; quantity: number; lineTotal: number; menuItem: { category: { name: string; sortOrder: number } } }[];
}

const STATION = [
  ["coffee", "Barista"],
  ["kitchen", "Restaurant"],
  ["pizza", "Pizza"],
] as const;

const tally = (orders: ZOrder[]) => ({ count: orders.length, total: orders.reduce((s, o) => s + o.total, 0) });

/**
 * Every number on the Z-report, in integer fils, from one load of the shift's orders.
 * Net = cash + card + cliq = POS + in-store + pickup = gross - discounts; gross = sum of stations = sum of categories.
 */
export function zTotals(orders: ZOrder[]) {
  const sold = orders.filter((o) => o.paymentStatus === "paid" && !DEAD_STATUSES.includes(o.status));
  const dead = orders.filter((o) => DEAD_STATUSES.includes(o.status));
  const lines = sold.flatMap((o) => o.items);
  const sales = (items: ZOrder["items"]) => ({ count: items.reduce((s, i) => s + i.quantity, 0), total: items.reduce((s, i) => s + i.lineTotal, 0) });
  const paidBy = (m: string) => tally(sold.filter((o) => o.paymentMethod === m));

  const other = sales(lines.filter((i) => !STATION.some(([id]) => id === i.station)));
  const byCategory = Object.entries(Object.groupBy(lines, (i) => i.menuItem.category.name)).map(([name, items]) => ({ name, order: items![0].menuItem.category.sortOrder, ...sales(items!) }));

  const { count: orderCount, total: net } = tally(sold);
  return {
    orderCount,
    net,
    gross: sold.reduce((s, o) => s + o.subtotal, 0),
    discount: sold.reduce((s, o) => s + o.discountAmount, 0),
    items: sales(lines).count,
    average: orderCount ? Math.round(net / orderCount) : 0,
    channels: {
      pos: tally(sold.filter((o) => o.source === "pos")),
      inStore: tally(sold.filter((o) => o.source !== "pos" && o.isInStore)),
      pickup: tally(sold.filter((o) => o.source !== "pos" && !o.isInStore)),
    },
    stations: [...STATION.map(([id, name]) => ({ name, ...sales(lines.filter((i) => i.station === id)) })), ...(other.count ? [{ name: "Other", ...other }] : [])],
    categories: byCategory.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    payments: { cash: paidBy("cash"), card: paidBy("card"), cliq: paidBy("cliq") },
    exceptions: tally(dead),
    cashRefunds: tally(dead.filter((o) => o.paymentStatus === "paid" && o.paymentMethod === "cash")).total,
  };
}
export type ZTotals = ReturnType<typeof zTotals>;

const stamp = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Amman" });
const num = (fils: number) => (fils / 1000).toFixed(3); // column amounts, same 3 decimals as the receipts
const row = (k: string, t: { count: number; total: number }, strong?: boolean): ZRow => ({ k, q: String(t.count), v: num(t.total), strong });

interface ZShift {
  id: string;
  cashierName: string;
  openingFloat: number;
  openedAt: Date;
  closedAt: Date | null;
  actualCash: number | null;
  notes: string | null;
}

/** Lays the numbers out as printable sections. An open shift gives a live report with no count or variance. */
export function buildZReport(s: ZShift, branchName: string, t: ZTotals): ZReport {
  const mins = Math.max(0, Math.floor((+(s.closedAt ?? new Date()) - +s.openedAt) / 60_000));
  const { pos, inStore, pickup } = t.channels;
  const expected = s.openingFloat + t.payments.cash.total;
  const diff = s.actualCash === null ? null : s.actualCash - expected;
  const when = (d: Date) => stamp.format(d).replace(",", "");

  return {
    title: s.closedAt ? "DOPA CORNER — END OF SHIFT (Z-REPORT)" : "DOPA CORNER — SHIFT REPORT (STILL OPEN)",
    branchName: branchName.replace(/^University of Jordan — (Faculty of )?/, ""),
    sections: [
      {
        title: "SHIFT",
        rows: [
          { k: "Shift ID", v: s.id.slice(-8).toUpperCase() },
          { k: "Cashier", v: s.cashierName },
          { k: "Opened", v: when(s.openedAt) },
          { k: "Closed", v: s.closedAt ? when(s.closedAt) : "Still open" },
          { k: "Duration", v: `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m` },
        ],
      },
      {
        title: "ORDERS & CHANNELS",
        head: ["Orders", "JOD"],
        rows: [
          row("POS (walk-in)", pos),
          row("Website online", { count: inStore.count + pickup.count, total: inStore.total + pickup.total }),
          row("  - In-store QR", inStore),
          row("  - Scheduled pickup", pickup),
          row("Completed orders", { count: t.orderCount, total: t.net }, true),
          { k: "Items sold", q: String(t.items), v: "" },
          { k: "Average order value", v: num(t.average) },
        ],
      },
      {
        title: "SALES BY STATION",
        head: ["Qty", "JOD"],
        rows: [...t.stations.map((x) => row(x.name, x)), row(t.discount ? "Total before discounts" : "Total", { count: t.items, total: t.gross }, true)],
      },
      ...(t.categories.length ? [{ title: "SALES BY CATEGORY", head: ["Qty", "JOD"] as [string, string], rows: t.categories.map((x) => row(x.name, x)) }] : []),
      {
        title: "PAYMENT METHODS",
        head: ["Orders", "JOD"],
        rows: [row("Cash", t.payments.cash), row("Card / Visa", t.payments.card), row("CliQ", t.payments.cliq), row("Total", { count: t.orderCount, total: t.net }, true)],
      },
      {
        title: "FINANCIAL SUMMARY",
        rows: [
          { k: "Gross sales", v: formatJOD(t.gross) },
          { k: "Discounts", v: formatJOD(t.discount && -t.discount) },
          { k: "NET SALES", v: formatJOD(t.net), strong: true },
          { k: `Cancelled / void / rejected: ${t.exceptions.count}`, v: formatJOD(t.exceptions.total) },
        ],
      },
      {
        title: "CASH DRAWER",
        rows: [
          { k: "Opening float", v: formatJOD(s.openingFloat) },
          // "Cash" above is already net of refunds, so the refunded orders are shown going in and out
          { k: t.cashRefunds ? "+ Cash sales (incl. refunded)" : "+ Cash sales", v: formatJOD(t.payments.cash.total + t.cashRefunds) },
          ...(t.cashRefunds ? [{ k: "- Cash refunds", v: formatJOD(t.cashRefunds) }] : []),
          { k: "= Expected cash in drawer", v: formatJOD(expected), strong: true },
          ...(s.actualCash === null ? [] : [{ k: "Counted cash", v: formatJOD(s.actualCash), strong: true }]),
        ],
      },
    ],
    variance: diff === null ? null : diff === 0 ? "EXACT" : diff > 0 ? `OVER +${num(diff)}` : `SHORT ${num(diff)}`,
    notes: s.notes,
  };
}

export const Z_SIGN = ["Cashier Sign", "Manager/Owner"];

/** Flat [label, value] copy: print bridges older than version 2 only know this shape. */
export const zLines = (z: ZReport): [string, string][] => [
  ...z.sections.flatMap((s) => [[s.title, ""], ...s.rows.map((r) => [r.k, [r.q, r.v].filter(Boolean).join(" · ")])] as [string, string][]),
  ...(z.variance ? [["VARIANCE", z.variance] as [string, string]] : []),
  ...Z_SIGN.map((s): [string, string] => [s, "______________"]),
];
