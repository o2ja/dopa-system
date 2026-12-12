"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { api } from "./api";
import { btn, Notice } from "./ui";

/** Queues the frozen Z-report for that branch's cashier printer. */
export function ReprintZ({ shiftId }: { shiftId: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const print = async () => {
    setBusy(true);
    const r = await api("POST", `/api/shifts/${shiftId}/print`, {});
    setBusy(false);
    setMsg(r.ok ? { tone: "ok", text: "Sent to the branch's cashier printer" } : { tone: "error", text: r.error ?? "Failed" });
  };
  return (
    <footer className="space-y-3 border-t border-line p-5">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <button type="button" onClick={print} disabled={busy} className={btn("primary")}>
        <Printer className="size-4" /> Reprint Z-Report
      </button>
    </footer>
  );
}
