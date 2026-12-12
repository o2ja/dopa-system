import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { X } from "lucide-react";
import { liveTotals, storedTotals } from "@/app/api/shifts/_report";
import { AMMAN_OFFSET, DAY, dayStart } from "@/components/admin/analytics";
import { BranchFilter } from "@/components/admin/branch-filter";
import { ReprintZ } from "@/components/admin/reprint-z";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { formatJOD } from "@/lib/money";
import { Till } from "../till";

export const metadata: Metadata = { title: "Shifts & daily logs" };

const tz = { timeZone: "Asia/Amman" } as const;
const fmtDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "2-digit", month: "short", ...tz });
const fmtTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", ...tz });
const fmtFull = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", ...tz });
const ymd = (t: number) => new Date(t + AMMAN_OFFSET).toISOString().slice(0, 10); // Amman calendar date
const parseYmd = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(`${s}T00:00:00+03:00`) : NaN);
const signed = (v: number) => `${v > 0 ? "+" : ""}${formatJOD(v)}`;
const tone = (v: number | null) => (!v ? "" : v < 0 ? "text-wine" : "text-sage");
const short = (name: string) => name.replace(/^University of Jordan — /, "");

const RANGES = [
  ["today", "Today"],
  ["yesterday", "Yesterday"],
  ["7d", "Last 7 days"],
  ["custom", "Custom"],
] as const;
type Range = (typeof RANGES)[number][0];

/** [start, end) as UTC instants covering whole Amman days. */
function period(range: Range, from: unknown, to: unknown): [number, number] {
  const today = dayStart(Date.now());
  if (range === "today") return [today, today + DAY];
  if (range === "yesterday") return [today - DAY, today];
  if (range === "custom") {
    const a = parseYmd(from), b = parseYmd(to);
    if (!isNaN(a) && !isNaN(b) && b >= a) return [a, b + DAY];
  }
  return [today - 6 * DAY, today + DAY];
}

type Sp = Awaited<PageProps<"/admin/shifts">["searchParams"]>;

// ponytail: up to 500 shifts per period (2 branches ≈ 4/day), no paging; add cursor paging if one view ever hits the cap.
async function Shifts({ searchParams }: { searchParams: PageProps<"/admin/shifts">["searchParams"] }) {
  await connection();
  const sp: Sp = await searchParams;
  const branchId = typeof sp.branch === "string" ? sp.branch : undefined;
  const range: Range = RANGES.some(([r]) => r === sp.range) ? (sp.range as Range) : "7d";
  const [start, end] = period(range, sp.from, sp.to);

  const [branches, shifts] = await Promise.all([
    db.branch.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.shift.findMany({
      where: { branchId, openedAt: { gte: new Date(start), lt: new Date(end) } },
      orderBy: { openedAt: "desc" },
      take: 500,
      omit: { zReport: true },
      include: { branch: { select: { name: true } } },
    }),
  ]);
  const rows = await Promise.all(
    shifts.map(async (s) => {
      const t = s.status === "closed" ? storedTotals(s) : await liveTotals(s.id);
      return { ...s, ...t, net: t.cash + t.cliq + t.card, expected: s.expectedCash ?? s.openingFloat + t.cash };
    }),
  );

  const total = (f: (r: (typeof rows)[number]) => number, list = rows) => list.reduce((n, r) => n + f(r), 0);
  const days = Object.entries(Object.groupBy(rows, (r) => ymd(r.openedAt.getTime()))).map(([day, list]) => ({ day, list: list! }));

  // Query string for links: keeps branch + range, overrides with `o`, drops empty values.
  const base = { branch: branchId, range: range === "7d" ? undefined : range, from: range === "custom" ? ymd(start) : undefined, to: range === "custom" ? ymd(end - DAY) : undefined };
  const href = (o: Record<string, string | undefined> = {}) => {
    const q = new URLSearchParams(Object.entries({ ...base, ...o }).filter((e): e is [string, string] => !!e[1])).toString();
    return q ? `/admin/shifts?${q}` : "/admin/shifts";
  };
  const open = typeof sp.shift === "string" ? rows.find((r) => r.id === sp.shift) : undefined;

  return (
    <>
      <Till />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <BranchFilter base="/admin/shifts" branches={branches} current={branchId} params={Object.fromEntries(Object.entries({ ...base, branch: undefined }).filter((e): e is [string, string] => !!e[1]))} />
        <div className="flex flex-wrap rounded-lg border border-line bg-card p-0.5 text-sm" role="group" aria-label="Period">
          {RANGES.filter(([r]) => r !== "custom").map(([r, label]) => (
            <Link key={r} href={href({ range: r === "7d" ? undefined : r, from: undefined, to: undefined })} replace aria-current={range === r ? "true" : undefined}
              className={`flex min-h-10 items-center rounded-md px-4 transition-colors ${range === r ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}>
              {label}
            </Link>
          ))}
        </div>
        <form action="/admin/shifts" className="flex flex-wrap items-center gap-2 text-sm">
          {branchId && <input type="hidden" name="branch" value={branchId} />}
          <input type="hidden" name="range" value="custom" />
          <label className="sr-only" htmlFor="from">From</label>
          <input id="from" type="date" name="from" defaultValue={ymd(start)} required className="min-h-10 rounded-lg border border-line bg-card px-2" />
          <span className="text-muted">to</span>
          <label className="sr-only" htmlFor="to">To</label>
          <input id="to" type="date" name="to" defaultValue={ymd(end - DAY)} required className="min-h-10 rounded-lg border border-line bg-card px-2" />
          <button className={`min-h-10 rounded-lg px-4 ${range === "custom" ? "bg-ink text-paper" : "border border-line bg-card text-ink hover:bg-paper-2"}`}>Apply</button>
        </form>
      </div>

      <dl className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Net sales" value={formatJOD(total((r) => r.net))} sub={total((r) => r.discount) ? `after ${formatJOD(total((r) => r.discount))} discounts` : undefined} />
        <Kpi label="Cash vs card + CliQ" value={formatJOD(total((r) => r.cash))} sub={`${formatJOD(total((r) => r.card + r.cliq))} card + CliQ`} />
        <Kpi label="Paid orders" value={String(total((r) => r.orderCount))} sub={`${rows.length} shift${rows.length === 1 ? "" : "s"}`} />
        <Kpi label="Cash variance" value={signed(total((r) => r.variance ?? 0))} sub="closed shifts, counted − expected" valueClass={tone(total((r) => r.variance ?? 0))} />
      </dl>

      {!rows.length ? (
        <p className="text-sm text-muted">No shifts in this period. Open one above, or a cashier opens one from the POS.</p>
      ) : (
        <>
          {days.length > 1 && (
            <section className="mb-8">
              <h2 className="mb-3 text-lg font-semibold text-ink">Daily totals</h2>
              <div className="overflow-x-auto rounded-xl border border-line bg-card">
                <table className="w-full min-w-[36rem] text-sm">
                  <thead className="text-left text-xs text-muted">
                    <tr className="border-b border-line">{["Day", "Shifts", "Orders", "Cash", "Card + CliQ", "Net sales", "Variance"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody className="tabular divide-y divide-line whitespace-nowrap">
                    {days.map(({ day, list }) => {
                      const v = total((r) => r.variance ?? 0, list);
                      return (
                        <tr key={day}>
                          <td className="p-3 font-sans">{fmtDay.format(new Date(`${day}T12:00:00+03:00`))}</td>
                          <td className="p-3">{list.length}</td>
                          <td className="p-3">{total((r) => r.orderCount, list)}</td>
                          <td className="p-3">{formatJOD(total((r) => r.cash, list))}</td>
                          <td className="p-3">{formatJOD(total((r) => r.card + r.cliq, list))}</td>
                          <td className="p-3 font-semibold">{formatJOD(total((r) => r.net, list))}</td>
                          <td className={`p-3 font-medium ${tone(v)}`}>{signed(v)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <h2 className="mb-3 text-lg font-semibold text-ink">Shifts</h2>
          <div className="overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full min-w-[64rem] text-sm">
              <thead className="text-left text-xs text-muted">
                <tr className="border-b border-line">
                  {["Date", "Branch", "Cashier", "Time", "Orders", "Cash", "CliQ", "Card", "Net sales", "Expected / counted", "Variance", "Status"].map((h) => (
                    <th key={h} className="p-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-line whitespace-nowrap">
                {rows.map((s) => (
                  <tr key={s.id} className={`relative cursor-pointer transition-colors hover:bg-paper-2 ${open?.id === s.id ? "bg-paper-2" : ""}`}>
                    <td className="p-3 font-sans">
                      {/* stretched link: the whole row opens the detail panel */}
                      <Link href={href({ shift: s.id })} scroll={false} className="after:absolute after:inset-0" aria-label={`Shift details, ${s.cashierName}, ${fmtFull.format(s.openedAt)}`}>
                        {fmtDay.format(s.openedAt)}
                      </Link>
                    </td>
                    <td className="whitespace-normal p-3 font-sans">{short(s.branch.name)}</td>
                    <td className="whitespace-normal p-3 font-sans">{s.cashierName}</td>
                    <td className="p-3">{fmtTime.format(s.openedAt)}–{s.closedAt ? fmtTime.format(s.closedAt) : "now"}</td>
                    <td className="p-3">{s.orderCount}</td>
                    <td className="p-3">{formatJOD(s.cash)}</td>
                    <td className="p-3">{formatJOD(s.cliq)}</td>
                    <td className="p-3">{formatJOD(s.card)}</td>
                    <td className="p-3 font-semibold">{formatJOD(s.net)}</td>
                    <td className="p-3">{formatJOD(s.expected)}<span className="block text-xs text-muted">{s.actualCash == null ? "not counted" : formatJOD(s.actualCash)}</span></td>
                    <td className={`p-3 font-medium ${tone(s.variance)}`}>{s.variance == null ? "—" : signed(s.variance)}</td>
                    <td className="p-3 font-sans">{s.status === "open" ? <span className="font-medium text-sage">Open</span> : <span className="text-muted">Closed</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {open && (
        <>
          <Link href={href()} scroll={false} aria-label="Close details" className="fixed inset-0 z-40 bg-ink/20" />
          <aside role="dialog" aria-modal="true" aria-label="Shift details" className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-card shadow-soft">
            <header className="flex items-start justify-between gap-3 border-b border-line p-5">
              <div>
                <p className="text-sm text-gold-2">{short(open.branch.name)}</p>
                <h2 className="font-display text-xl font-medium text-ink">{open.cashierName}</h2>
                <p className="text-sm text-muted">{fmtFull.format(open.openedAt)}{open.closedAt ? ` – ${fmtTime.format(open.closedAt)}` : " · still open"}</p>
              </div>
              <Link href={href()} scroll={false} aria-label="Close" className="inline-grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-paper-2 hover:text-ink">
                <X className="size-5" />
              </Link>
            </header>
            <dl className="tabular flex-1 divide-y divide-line overflow-y-auto text-sm">
              {(
                [
                  ["Status", open.status === "open" ? "Open (live totals)" : "Closed"],
                  ["On till", `${open.cashierName}${open.cashierSince && open.cashierSince > open.openedAt ? ` since ${fmtTime.format(open.cashierSince)}` : ""}`],
                  ["Closed by", open.closedBy ?? "—"],
                  ["Paid orders", String(open.orderCount)],
                  ["Cash sales", formatJOD(open.cash)],
                  ["CliQ sales", formatJOD(open.cliq)],
                  ["Card / Visa sales", formatJOD(open.card)],
                  ["Gross sales", formatJOD(open.net + open.discount)],
                  ["Discounts", formatJOD(open.discount)],
                  ["Net sales", formatJOD(open.net), "font-semibold"],
                  ["Opening float", formatJOD(open.openingFloat)],
                  ["Expected cash in drawer", formatJOD(open.expected), "font-semibold"],
                  ["Counted cash", open.actualCash == null ? "—" : formatJOD(open.actualCash)],
                  ["Variance", open.variance == null ? "—" : signed(open.variance), `font-semibold ${tone(open.variance)}`],
                ] as const
              ).map(([k, v, cls]) => (
                <div key={k} className="flex justify-between gap-4 px-5 py-3">
                  <dt className="font-sans text-muted">{k}</dt>
                  <dd className={cls}>{v}</dd>
                </div>
              ))}
              <div className="px-5 py-4">
                <dt className="font-sans text-muted">Notes</dt>
                <dd className="mt-1 whitespace-pre-wrap font-sans text-ink">{open.notes || "—"}</dd>
              </div>
            </dl>
            {open.status === "closed" && <ReprintZ key={open.id} shiftId={open.id} />}
          </aside>
        </>
      )}
    </>
  );
}

function Kpi({ label, value, sub, valueClass = "" }: { label: string; value: string; sub?: string; valueClass?: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`tabular mt-1 text-xl font-semibold sm:text-2xl ${valueClass || "text-ink"}`}>{value}</dd>
      {sub && <dd className="mt-0.5 text-xs text-muted">{sub}</dd>}
    </div>
  );
}

export default function ShiftsPage(props: PageProps<"/admin/shifts">) {
  return (
    <>
      <PageHeader title="Shifts & daily logs" sub="Every shift's Z-report by day. Open shifts show live totals; closed shifts show the numbers frozen at close. Times are Amman local." />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Shifts searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
