"use client";

import { useEffect, useState } from "react";
import { Loader2, LogOut, Printer } from "lucide-react";
import { formatJOD, toFils } from "@/lib/money";
import { Z_SIGN } from "@/lib/z-report";
import type { ZReport } from "@/types";
import { api, hhmm } from "./api";
import { printZ, type LocalJob } from "./print";
import { Modal, inputCls, press } from "./ui";

interface Report {
  shift: { id: string; status: string; cashierName: string; openingFloat: number; openedAt: string; closedAt: string | null; actualCash: number | null; variance: number | null; notes: string | null; branchName: string };
  sales: { cash: number; cliq: number; card: number; discount: number; orderCount: number };
  expectedCash: number;
  z: ZReport;
}

const PRINT_NOTE = {
  busy: "Printing on the cashier printer…",
  done: "Printed on the cashier printer",
  browser: "The cashier printer didn't answer, so the browser print opened. The report stays queued for the printer.",
} as const;

const varianceTone = (v: number) => (v === 0 ? "text-sage" : Math.abs(v) <= 1000 ? "text-gold-2" : "text-wine");

export default function ShiftModal({ shiftId, onClose, onClosed, onSignOut }: { shiftId: string; onClose: () => void; onClosed: () => void; onSignOut: () => void }) {
  const [r, setR] = useState<Report>();
  const [actual, setActual] = useState("");
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [printing, setPrinting] = useState<keyof typeof PRINT_NOTE | null>(null);

  useEffect(() => {
    api<Report>(`/api/shifts/${shiftId}`).then(setR, (e) => setError(e.message));
  }, [shiftId]);

  const closed = r?.shift.status === "closed";
  const actualFils = closed ? r!.shift.actualCash! : toFils(actual || 0);
  const variance = r ? actualFils - r.expectedCash : 0;
  const net = r ? r.sales.cash + r.sales.cliq + r.sales.card : 0;

  const rows: [string, string, boolean?][] = !r
    ? []
    : [
        ["Cashier", r.shift.cashierName],
        ["Opened", hhmm(r.shift.openedAt)],
        ["Paid orders", String(r.sales.orderCount)],
        ["Cash sales", formatJOD(r.sales.cash)],
        ["CliQ sales", formatJOD(r.sales.cliq)],
        ["Card / Visa sales", formatJOD(r.sales.card)],
        ...(r.sales.discount ? ([["Gross sales", formatJOD(net + r.sales.discount)], ["Discounts", `-${formatJOD(r.sales.discount)}`]] as [string, string][]) : []),
        ["Net sales", formatJOD(net), true],
        ["Opening float", formatJOD(r.shift.openingFloat)],
        ["Expected cash in drawer", formatJOD(r.expectedCash), true],
        ["Counted cash", actualFils > 0 ? formatJOD(actualFils) : "—"],
        ["Variance", actual ? `${variance > 0 ? "+" : ""}${formatJOD(variance)}` : "—"],
      ];

  // Cashier printer through the print bridge; nothing prints it -> the browser's print dialog. Never blocks closing.
  const send = async (job: LocalJob | null) => {
    setPrinting("busy");
    const ok = !!job && (await printZ(job));
    setPrinting(ok ? "done" : "browser");
    if (!ok) setTimeout(() => window.print(), 50); // after the note and the closed report are on screen
  };
  const print = async () => {
    setPrinting("busy");
    void send(await api<{ job: LocalJob }>(`/api/shifts/${shiftId}/print`, { localPrint: true }).then((x) => x.job, () => null));
  };

  const close = async () => {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    setError("");
    try {
      const done = await api<Report & { job: LocalJob | null }>(`/api/shifts/${shiftId}/close`, { actualCash: actualFils, notes, localPrint: true });
      setR(done);
      void send(done.job); // End Shift always prints the Z-report
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
    setConfirm(false);
  };

  return (
    <Modal title={closed ? "Z-Report · Shift closed" : "Close shift / Z-Report"} onClose={closed ? onClosed : onClose} className="h-dvh sm:h-[92dvh] sm:max-w-3xl">
      {!r ? (
        <div className="grid flex-1 place-items-center">{error ? <p className="text-wine">{error}</p> : <Loader2 className="size-8 animate-spin text-muted" />}</div>
      ) : (
        <>
          <div key={r.shift.status} className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="zreport mx-auto max-w-xl">
              <div className="text-center">
                <h3 className="text-2xl font-semibold">{r.shift.branchName}</h3>
                <p className="text-muted">{closed ? "End-of-shift report (Z)" : "Live totals, shift still open"}</p>
              </div>
              {closed ? <ZDetail z={r.z} tone={varianceTone(variance)} /> : <dl className="mt-6 divide-y divide-line rounded-xl border border-line sm:text-lg">
                {rows.map(([k, v, strong]) => (
                  <Row key={k} k={k} v={k === "Variance" ? <span className={`font-semibold ${actual ? varianceTone(variance) : "text-muted"}`}>{v}</span> : v} strong={strong} />
                ))}
              </dl>}
              {r.shift.notes && <p className="mt-3 text-muted">Notes: {r.shift.notes}</p>}
            </div>

            {!closed && (
              <div className="no-print mx-auto mt-6 max-w-xl space-y-4">
                <div>
                  <span className="mb-1.5 block text-sm text-muted">Actual cash counted in drawer (JOD)</span>
                  <input
                    className={`${inputCls} tabular`}
                    inputMode="decimal"
                    placeholder="0.000"
                    value={actual}
                    onChange={(e) => {
                      setActual(e.target.value.replace(/[^\d.]/g, ""));
                      setConfirm(false);
                    }}
                  />
                  {actual && (
                    <p className={`mt-2 text-lg font-semibold ${varianceTone(variance)}`}>
                      {variance === 0 ? "Exact match" : variance > 0 ? `Over by ${formatJOD(variance)}` : `Short by ${formatJOD(-variance)}`}
                    </p>
                  )}
                </div>
                <input className={inputCls} placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} />
              </div>
            )}
            {error && <p className="mt-4 text-center text-wine">{error}</p>}
          </div>

          {printing && <p role="status" className={`no-print shrink-0 border-t border-line px-4 pt-3 text-center text-sm font-medium ${printing === "browser" ? "text-wine" : printing === "done" ? "text-sage" : "text-muted"}`}>{PRINT_NOTE[printing]}</p>}
          <div className={`no-print grid shrink-0 gap-3 ${printing ? "" : "border-t"} border-line p-3 sm:p-4 ${closed ? "grid-cols-[auto_auto_1fr]" : "grid-cols-[auto_1fr]"}`}>
            <button onClick={print} disabled={printing === "busy"} className={`flex h-16 items-center gap-2 rounded-xl border border-line px-4 font-semibold disabled:opacity-40 sm:px-5 ${press} hover:bg-paper-2 active:bg-paper-2`}>
              <Printer className="size-5 shrink-0" /> {closed ? "Reprint Z-Report" : "Print"}
            </button>
            {closed ? (
              <>
                <button onClick={onSignOut} className={`flex h-16 items-center gap-2 rounded-xl border border-line px-5 font-semibold ${press} hover:bg-paper-2 active:bg-paper-2`}>
                  <LogOut className="size-5" /> Log out
                </button>
                <button onClick={onClosed} className={`h-16 rounded-xl bg-ink text-lg font-semibold text-paper ${press}`}>Start new shift</button>
              </>
            ) : (
              <button
                disabled={busy || actual === ""}
                onClick={close}
                className={`flex h-16 items-center justify-center gap-2 rounded-xl text-base font-semibold disabled:opacity-40 sm:text-lg ${press} ${confirm ? "border border-wine bg-card text-wine" : "bg-ink text-paper"}`}
              >
                {busy && <Loader2 className="size-5 animate-spin" />}
                {confirm ? "Tap again to confirm" : "Close shift"}
              </button>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}

/** The same sections the thermal printer gets. Also what window.print() puts on paper. */
function ZDetail({ z, tone }: { z: ZReport; tone: string }) {
  return (
    <div className="tabular mt-5 rounded-xl border border-line px-4 pb-4 sm:px-5 print:mt-2 print:border-0 print:p-0">
      {z.sections.map((s) => (
        <table key={s.title} className="mt-4 w-full border-collapse">
          <thead>
            <tr className="border-y border-line text-start text-sm">
              <th scope="col" className="py-1.5 text-start font-semibold">{s.title}</th>
              <th scope="col" className="w-16 text-end font-medium text-muted">{s.head?.[0]}</th>
              <th scope="col" className="w-24 ps-4 text-end font-medium text-muted">{s.head?.[1]}</th>
            </tr>
          </thead>
          <tbody>
            {s.rows.map((row) => (
              <tr key={row.k} className={`break-inside-avoid ${row.strong ? "font-semibold" : ""}`}>
                <td className={`py-1 ${/^ +/.test(row.k) ? "ps-4 text-muted" : ""}`}>{row.k}</td>
                {row.q !== undefined && <td className="text-end">{row.q}</td>}
                <td colSpan={row.q === undefined ? 2 : 1} className="ps-4 text-end">{row.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      {z.variance && <p className={`mt-4 rounded-xl border-2 border-current py-2 text-center text-xl font-bold ${tone}`}>VARIANCE: {z.variance}</p>}
      <div className="hidden print:block">
        <p className="mt-3">Printed {new Date().toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Amman" })}</p>
        {Z_SIGN.map((s) => <p key={s} className="mt-10 flex gap-2 font-semibold">{s}: <span className="flex-1 border-b border-ink" /></p>)}
      </div>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: React.ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-3 sm:px-5 ${strong ? "bg-paper-2 font-semibold" : ""}`}>
      <dt className="text-muted">{k}</dt>
      <dd className="tabular">{v}</dd>
    </div>
  );
}
