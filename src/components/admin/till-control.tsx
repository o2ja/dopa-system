"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserRoundCheck } from "lucide-react";
import { toFils } from "@/lib/money";
import { api } from "./api";
import { btn, inputCls, Notice } from "./ui";

export type TillBranch = {
  id: string;
  name: string;
  shift: { cashierId: string | null; cashierName: string; since: string; openedAt: string } | null;
  staff: { id: string; name: string; role: string }[];
};

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Amman" });

/** Per branch: who is on the till now, and a one-step "put X on the till" (opens the shift if none is open). */
export function TillControl({ branches }: { branches: TillBranch[] }) {
  return (
    <section aria-label="Who is on the till" className="mb-8 grid gap-4 lg:grid-cols-2">
      {branches.map((b) => <TillCard key={b.id} branch={b} />)}
    </section>
  );
}

function TillCard({ branch: b }: { branch: TillBranch }) {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [float, setFloat] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const others = b.staff.filter((s) => s.id !== b.shift?.cashierId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("POST", "/api/admin/shifts", { branchId: b.id, userId, ...(!b.shift && { openingFloat: toFils(float || 0) }) });
    setBusy(false);
    const who = b.staff.find((s) => s.id === userId)?.name;
    setMsg(r.ok ? { tone: "ok", text: b.shift ? `Till handed over to ${who}` : `Shift opened for ${who}` } : { tone: "error", text: r.error ?? "Failed" });
    if (r.ok) {
      setUserId("");
      setFloat("");
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-line bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{b.name.replace(/^University of Jordan — /, "")}</h2>
          {b.shift ? (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
              <span className="size-2 rounded-full bg-sage" aria-hidden />
              On till: <b className="font-semibold text-ink">{b.shift.cashierName}</b>
              <span className="tabular text-muted">since {time(b.shift.since)} · shift opened {time(b.shift.openedAt)}</span>
            </p>
          ) : (
            <p className="mt-1 flex items-center gap-2 text-sm text-wine"><span className="size-2 rounded-full bg-wine" aria-hidden /> No open shift</p>
          )}
        </div>
        <UserRoundCheck className="size-5 shrink-0 text-gold" strokeWidth={1.75} aria-hidden />
      </div>
      <div className="flex flex-wrap gap-2">
        <select required value={userId} onChange={(e) => setUserId(e.target.value)} aria-label={`Staff for ${b.name}`} className={`${inputCls} min-w-0 flex-1 basis-48`}>
          <option value="">{b.shift ? "Hand over to…" : "Who opens the till…"}</option>
          {others.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.role.toLowerCase()}</option>)}
        </select>
        {!b.shift && (
          <input required inputMode="decimal" placeholder="Float JOD" aria-label="Opening float (JOD)" value={float} onChange={(e) => setFloat(e.target.value.replace(/[^\d.]/g, ""))} className={`${inputCls} tabular !w-32`} />
        )}
        <button className={btn("primary")} disabled={busy || !userId}>{b.shift ? "Hand over" : "Open shift"}</button>
      </div>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </form>
  );
}
