"use client";

import { AlertCircle, ArrowLeft, Banknote, CreditCard, LoaderCircle, Smartphone } from "lucide-react";
import { ONLINE_CARD_ENABLED, ONLINE_CARD_NOTICE, type PaymentMethod } from "@/types";

const METHODS: { id: PaymentMethod; label: string; table: string; counter: string; Icon: typeof CreditCard }[] = [
  { id: "cash", label: "Cash", table: "Pay the team at your table.", counter: "Pay at the counter when you pick up.", Icon: Banknote },
  { id: "card", label: "Card at the counter", table: "We bring the card machine to your table.", counter: "Tap or insert your card on our machine at pickup.", Icon: CreditCard },
  { id: "cliq", label: "CliQ", table: "Transfer by CliQ; the team confirms it at your table.", counter: "Transfer by CliQ at pickup; the team confirms it.", Icon: Smartphone },
];
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatJOD } from "@/lib/money";
import { cartCount, useCart, useCartLines, useHydrated } from "@/store/cart";
import { hoursLabel, pickupSlots } from "./hours";
import type { BranchDTO, ItemDTO } from "./types";

const PHONE = /^07[789]\d{7}$/;
const field =
  "h-12 w-full rounded-xl border border-line bg-card px-4 outline-none transition-colors placeholder:text-muted/70 focus-visible:border-ink focus-visible:ring-1 focus-visible:ring-ink aria-[invalid=true]:border-wine";

export function Checkout({ branch, table, items }: { branch: BranchDTO; table: number | null; items: Record<string, ItemDTO> }) {
  const hydrated = useHydrated();
  const stored = useCartLines(branch.slug);
  const setQty = useCart((s) => s.setQty);
  const clear = useCart((s) => s.clear);
  const lines = hydrated ? stored : [];

  const dine = table !== null;
  const payOnline = !dine && ONLINE_CARD_ENABLED;
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState(false);
  const [slot, setSlot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const slots = useMemo(() => (hydrated ? pickupSlots(branch.hours) : []), [hydrated, branch.hours]);
  const chosenSlot = slot || slots[0]?.value || "";

  // Re-price from the live menu: the cart's stored prices are a snapshot and may be stale.
  const priced = lines.map((l) => {
    const it = items[l.menuItemId];
    const v = it?.variants.find((x) => x.id === l.variantId);
    const mods = l.modifierIds.map((id) => it?.groups.flatMap((g) => g.modifiers).find((m) => m.id === id));
    const ok = !!it && it.available && (!l.variantId || !!v) && mods.every(Boolean);
    const unit = ok ? (v?.price ?? it.basePrice) + mods.reduce((s, m) => s + m!.price, 0) : 0;
    return { ...l, ok, unit };
  });
  const total = priced.reduce((s, l) => s + l.unit * l.quantity, 0);
  const blocked = priced.some((l) => !l.ok);

  const nameOk = dine || name.trim().length > 1;
  const phoneOk = dine || PHONE.test(phone);
  const ready = lines.length > 0 && !blocked && branch.isOpen && nameOk && phoneOk && (dine || !!chosenSlot);

  const submit = async () => {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: branch.id,
          source: dine ? "qr" : "pickup",
          paymentMethod: payOnline ? "card" : method,
          tableNumber: table,
          customerName: dine ? undefined : name.trim(),
          customerPhone: dine ? undefined : phone,
          pickupTime: dine ? undefined : chosenSlot,
          items: lines.map((l) => ({ menuItemId: l.menuItemId, variantId: l.variantId, modifierIds: l.modifierIds, quantity: l.quantity, notes: l.notes })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) throw new Error(data.error || "Couldn't place your order");
      clear(branch.slug);
      window.location.assign(data.redirectUrl ?? `/order/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't place your order");
      setSubmitting(false);
    }
  };

  const back = `/b/${branch.slug}${table ? `?table=${table}` : ""}`;

  if (!hydrated) return <CheckoutSkeleton />;

  if (lines.length === 0 && !submitting)
    return (
      <div className="py-24 text-center">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Your cart is empty</h1>
        <p className="mt-3 text-muted">Add something from the {branch.name} menu.</p>
        <Link href={back} className="mt-8 inline-flex min-h-12 items-center rounded-full bg-ink px-7 font-semibold text-paper transition-[background-color,transform] hover:bg-ink-2 active:scale-95">
          Back to the menu
        </Link>
      </div>
    );

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-16">
      <aside className="rounded-card border border-line bg-card p-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">Order summary</h2>
        <ul className="mt-3 divide-y divide-line">
          {priced.map((l) => (
            <li key={l.key} className="flex items-start gap-3 py-3.5">
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${l.ok ? "" : "text-muted line-through"}`}>
                  <span className="tabular">{l.quantity}×</span> {l.name}
                </p>
                {(l.variantName || l.modNames.length > 0) && <p className="text-sm text-muted">{[l.variantName, ...l.modNames].filter(Boolean).join(" · ")}</p>}
                {!l.ok && (
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-wine">
                    <AlertCircle className="size-4" /> No longer available
                    <button type="button" onClick={() => setQty(branch.slug, l.key, 0)} className="min-h-11 px-2 font-semibold underline">Remove</button>
                  </p>
                )}
              </div>
              {l.ok && <span className="tabular font-medium">{formatJOD(l.unit * l.quantity)}</span>}
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-baseline justify-between border-t border-line pt-5">
          <span className="text-muted">Total ({cartCount(lines)} {cartCount(lines) === 1 ? "item" : "items"})</span>
          <span className="tabular font-display text-3xl font-extrabold tracking-tight">{formatJOD(total)}</span>
        </div>
      </aside>

      <div className="space-y-10 lg:col-start-1 lg:row-start-1">
        <div>
          <Link href={back} className="mb-5 inline-flex min-h-11 items-center gap-2 text-muted transition-colors hover:text-ink">
            <ArrowLeft className="size-4" /> Back to the menu
          </Link>
          <h1 className="font-display text-4xl font-extrabold tracking-[-0.02em] md:text-5xl">Checkout</h1>
          <p className="mt-2 text-muted">
            {dine ? `Table ${table} · ${branch.name}` : `Pickup at ${branch.name} · ${hoursLabel(branch.hours)}`}
          </p>
        </div>

        {!branch.isOpen && (
          <p role="alert" className="rounded-card border border-wine/40 p-4 font-medium text-wine">This branch is closed right now, so the order can&apos;t be sent.</p>
        )}

        {!dine && (
          <section className="space-y-5">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Pickup details</h2>
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-medium">Name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} autoComplete="name" maxLength={80} placeholder="Your name" className={field} aria-invalid={touched && !nameOk} />
                {touched && !nameOk && <span className="mt-1.5 block text-sm text-wine">Enter your name</span>}
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium">Phone</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  onBlur={() => phone && setTouched(true)}
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="07XXXXXXXX"
                  className={`${field} tabular`}
                  aria-invalid={touched && !phoneOk}
                />
                {touched && !phoneOk && <span className="mt-1.5 block text-sm text-wine">Use a Jordan mobile number, e.g. 0791234567</span>}
              </label>
            </div>
            <label className="block md:max-w-xs">
              <span className="mb-2 block text-sm font-medium">Pickup time (today)</span>
              {slots.length ? (
                <select value={chosenSlot} onChange={(e) => setSlot(e.target.value)} className={`${field} tabular`}>
                  {slots.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              ) : (
                <p className="rounded-xl border border-wine/40 p-3 text-sm text-wine">No pickup times are left today before the branch closes.</p>
              )}
            </label>
          </section>
        )}

        <section aria-labelledby="pay-h">
          <h2 id="pay-h" className="mb-4 font-display text-2xl font-extrabold tracking-tight">Payment method</h2>
          {!payOnline ? (
            <>
            <div role="radiogroup" aria-labelledby="pay-h" className="grid gap-3 sm:grid-cols-3">
              {METHODS.map(({ id, label, table: tableHint, counter, Icon }) => (
                <button key={id} type="button" role="radio" aria-checked={method === id} onClick={() => setMethod(id)}
                  className={`flex min-h-16 flex-col items-start gap-1 rounded-card border p-4 text-start transition-colors ${method === id ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/40"}`}>
                  <span className="flex items-center gap-2 font-semibold"><Icon className="size-5" /> {label}</span>
                  <span className="text-sm text-muted">{dine ? tableHint : counter}</span>
                </button>
              ))}
            </div>
            {!ONLINE_CARD_ENABLED && (
              <p role="note" className="mt-3 flex items-center gap-2 rounded-card border border-line bg-paper-2 p-4 text-sm text-muted">
                <CreditCard className="size-5 shrink-0" aria-hidden /> {ONLINE_CARD_NOTICE}
              </p>
            )}
            </>
          ) : (
          <div className="flex min-h-16 items-center gap-4 rounded-card border border-ink p-4 ring-1 ring-ink">
            <CreditCard className="size-6 shrink-0" />
            <span>
              <span className="block font-semibold">Pay securely by card</span>
              <span className="block text-sm text-muted">
                Visa / Mastercard. You&apos;ll pay on a secure page, and your order goes to the team once the payment succeeds.
              </span>
            </span>
          </div>
          )}
        </section>

        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-card border border-wine/40 p-4 font-medium text-wine">
            <AlertCircle className="size-5 shrink-0" /> {error}
          </p>
        )}

        <div>
          <button
            type="button"
            onClick={submit}
            disabled={submitting || !ready}
            className="flex h-14 w-full items-center justify-between gap-3 rounded-full bg-ink px-7 text-lg font-semibold text-paper transition-[background-color,transform] active:scale-[0.99] enabled:hover:bg-ink-2 disabled:bg-line disabled:text-muted"
          >
            <span className="flex items-center gap-2">
              {submitting && <LoaderCircle className="size-5 animate-spin" />}
              {payOnline ? (submitting ? "Redirecting to payment..." : "Pay by card") : submitting ? "Sending..." : dine ? "Send order to the kitchen" : "Place pickup order"}
            </span>
            <span className="tabular">{formatJOD(total)}</span>
          </button>
          {!ready && !submitting && (
            <p className="mt-3 text-center text-sm text-muted">
              {blocked ? "Remove the unavailable items to continue." : !nameOk || !phoneOk ? "Add your name and phone number." : ""}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="grid animate-pulse gap-4" aria-busy aria-label="Loading">
      <div className="h-10 w-56 rounded-xl bg-paper-2" />
      <div className="h-48 rounded-card bg-paper-2" />
      <div className="h-14 rounded-full bg-paper-2" />
    </div>
  );
}
