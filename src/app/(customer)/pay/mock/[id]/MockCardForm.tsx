"use client";

import { useState } from "react";

const field =
  "tabular h-12 w-full rounded-xl border border-line bg-paper px-4 outline-none transition-colors placeholder:text-muted/70 focus-visible:border-ink focus-visible:ring-1 focus-visible:ring-ink";
const digits = (v: string, n: number) => v.replace(/\D/g, "").slice(0, n);

// Card inputs have no `name`: nothing here is ever sent, the buttons only pick the simulated outcome.
export function MockCardForm({ action }: { action: string }) {
  const [num, setNum] = useState("");
  const [exp, setExp] = useState("");
  const [cvv, setCvv] = useState("");
  const [name, setName] = useState("");
  const fillTest = () => (setNum("4242 4242 4242 4242"), setExp("12/30"), setCvv("123"), setName("Test Customer"));
  return (
    <form action={action} method="post" className="mt-5 space-y-4">
      <button type="button" onClick={fillTest} className="min-h-11 text-sm font-medium underline underline-offset-4 hover:text-ink-2">
        Fill test Visa card
      </button>
      <label className="block">
        <span className="mb-2 block text-sm font-medium">Card number</span>
        <input value={num} onChange={(e) => setNum(digits(e.target.value, 16).replace(/(\d{4})(?=\d)/g, "$1 "))} inputMode="numeric" autoComplete="off" placeholder="4242 4242 4242 4242" className={field} />
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Expiry</span>
          <input value={exp} onChange={(e) => setExp(digits(e.target.value, 4).replace(/^(\d{2})(?=\d)/, "$1/"))} inputMode="numeric" autoComplete="off" placeholder="MM/YY" className={field} />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium">CVV</span>
          <input value={cvv} onChange={(e) => setCvv(digits(e.target.value, 4))} inputMode="numeric" autoComplete="off" placeholder="123" className={field} />
        </label>
      </div>
      <label className="block">
        <span className="mb-2 block text-sm font-medium">Cardholder name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" placeholder="Name on card" className={`${field} font-sans`} />
      </label>
      <div className="grid gap-3 pt-2 sm:grid-cols-2">
        <button name="result" value="success" className="h-14 rounded-full bg-ink px-5 font-semibold text-paper transition-[background-color,transform] hover:bg-ink-2 active:scale-[0.99]">
          Pay now
        </button>
        <button name="result" value="failure" className="h-14 rounded-full border border-ink px-5 font-semibold transition-[background-color,transform] hover:bg-paper-2 active:scale-[0.99]">
          Simulate failure
        </button>
      </div>
    </form>
  );
}
