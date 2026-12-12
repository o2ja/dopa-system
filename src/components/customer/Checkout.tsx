"use client";

import { AlertCircle, ArrowLeft, Banknote, Check, Copy, CreditCard, LoaderCircle, Smartphone, Store, Upload } from "lucide-react";
import type { PaymentMethod } from "@/types";

// Which of these show is set per branch in Admin > Branches & settings (and enforced again by /api/orders).
const METHODS: { id: PaymentMethod; on: "cashEnabled" | "cliqEnabled" | "cardEnabled"; label: string; table: string; counter: string; Icon: typeof CreditCard }[] = [
  { id: "cash", on: "cashEnabled", label: "Pay in store", table: "Cash or card, paid to the team at your table.", counter: "Cash or card at the counter when you pick up.", Icon: Banknote },
  { id: "cliq", on: "cliqEnabled", label: "CliQ", table: "Transfer now and upload the receipt.", counter: "Transfer now and upload the receipt.", Icon: Smartphone },
  { id: "card", on: "cardEnabled", label: "Visa / card online", table: "Pay securely on the next page.", counter: "Pay securely on the next page.", Icon: CreditCard },
];
const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp"];
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatJOD } from "@/lib/money";
import { cartCount, useCart, useCartLines, useHydrated } from "@/store/cart";
import { hoursLabel, pickupSlots } from "./hours";
import { canOrder, type BranchDTO, type ItemDTO } from "./types";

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
  const methods = METHODS.filter((m) => branch[m.on]);
  const [picked, setMethod] = useState<PaymentMethod | null>(null);
  const method = methods.find((m) => m.id === picked)?.id ?? methods[0]?.id ?? null;
  const payOnline = method === "card";
  const [receipt, setReceipt] = useState<{ file: File; preview: string } | null>(null);
  const [receiptError, setReceiptError] = useState("");
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState(false);
  const [slot, setSlot] = useState("");
  const [inStore, setInStore] = useState(false);
  const [seat, setSeat] = useState(""); // optional table number for in-store orders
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
  const seatOk = !inStore || !seat || (Number(seat) >= 1 && Number(seat) <= branch.tableCount);
  const whenOk = dine || (inStore ? seatOk : !!chosenSlot);
  const needReceipt = method === "cliq";
  const ready = lines.length > 0 && !blocked && canOrder(branch) && !!method && nameOk && phoneOk && whenOk && (!needReceipt || !!receipt);

  // Fast feedback only: the server re-checks the real bytes (type, size, non-empty) and runs the OCR pre-check.
  const pickReceipt = (file: File | undefined) => {
    if (!file) return;
    setReceiptError("");
    if (!RECEIPT_TYPES.includes(file.type)) return setReceiptError("Please choose a JPG, PNG or WebP image.");
    if (file.size === 0) return setReceiptError("That file is empty. Please choose the screenshot again.");
    if (file.size > 5 * 1024 * 1024) return setReceiptError("That image is larger than 5MB. Please choose a smaller one.");
    if (receipt) URL.revokeObjectURL(receipt.preview);
    setReceipt({ file, preview: URL.createObjectURL(file) });
  };

  const copyAlias = async () => {
    try {
      await navigator.clipboard.writeText(branch.cliqAlias);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const submit = async () => {
    if (!ready || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const order = JSON.stringify({
          branchId: branch.id,
          source: dine ? "qr" : "pickup",
          paymentMethod: method,
          isInStore: !dine && inStore,
          tableNumber: table ?? (inStore && seat ? Number(seat) : null),
          customerName: dine ? undefined : name.trim(),
          customerPhone: dine ? undefined : phone,
          pickupTime: dine || inStore ? undefined : chosenSlot,
          items: lines.map((l) => ({ menuItemId: l.menuItemId, variantId: l.variantId, modifierIds: l.modifierIds, quantity: l.quantity, notes: l.notes })),
        });
      let body: BodyInit = order;
      if (needReceipt && receipt) {
        const fd = new FormData();
        fd.append("order", order);
        fd.append("receipt", receipt.file);
        body = fd;
      }
      const res = await fetch("/api/orders", { method: "POST", body, headers: needReceipt ? undefined : { "Content-Type": "application/json" } });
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
            {dine ? `Table ${table} · ${branch.name}` : inStore ? `In store at ${branch.name}` : `Pickup at ${branch.name} · ${hoursLabel(branch.hours)}`}
          </p>
        </div>

        {!canOrder(branch) && (
          <p role="alert" className="rounded-card border border-wine/40 p-4 font-medium text-wine">
            {branch.isOpen ? branch.orderingPausedMessage : "This branch is closed right now, so the order can’t be sent."}
          </p>
        )}

        {!dine && (
          <section className="space-y-5">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{inStore ? "Your details" : "Pickup details"}</h2>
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
            <label className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-card border-2 p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink has-[:focus-visible]:ring-offset-2 md:p-5 ${inStore ? "border-ink bg-paper-2" : "border-line bg-card hover:border-ink/40"}`}>
              <input type="checkbox" checked={inStore} onChange={(e) => setInStore(e.target.checked)} className="sr-only" />
              <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-lg border-2 transition-colors ${inStore ? "border-ink bg-ink text-paper" : "border-ink/40 bg-card"}`}>
                {inStore && <Check className="size-5" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-snug">I&apos;m in-store now</span>
                <span lang="ar" className="block text-ink-2">أنا موجود داخل المحل الآن</span>
              </span>
              <Store className="size-6 shrink-0 text-muted" aria-hidden />
            </label>
            {inStore ? (
              <div className="grid gap-5 md:grid-cols-2 md:items-end">
                <p role="status" className="flex min-h-12 items-center gap-2.5 rounded-xl bg-ink px-4 py-3 font-semibold text-paper">
                  <span className="size-2 shrink-0 rounded-full bg-sand" aria-hidden /> Immediate — Preparing now (In-Store)
                </p>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium">Table number <span className="font-normal text-muted">(optional)</span></span>
                  <input value={seat} onChange={(e) => setSeat(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" autoComplete="off" placeholder="e.g. 4" className={`${field} tabular`} aria-invalid={!seatOk} />
                  {!seatOk && <span className="mt-1.5 block text-sm text-wine">Tables here go from 1 to {branch.tableCount}</span>}
                </label>
              </div>
            ) : (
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
            )}
          </section>
        )}

        <section aria-labelledby="pay-h">
          <h2 id="pay-h" className="mb-4 font-display text-2xl font-extrabold tracking-tight">Payment method</h2>
          {methods.length === 0 ? (
            <p className="rounded-card border border-line bg-paper-2 p-4 text-ink-2">Online payment isn&apos;t available right now. Please order in-store.</p>
          ) : (
            <div role="radiogroup" aria-labelledby="pay-h" className={`grid gap-3 ${["", "", "sm:grid-cols-2", "sm:grid-cols-3"][methods.length]}`}>
              {methods.map(({ id, label, table: tableHint, counter, Icon }) => (
                <button key={id} type="button" role="radio" aria-checked={method === id} onClick={() => setMethod(id)}
                  className={`flex min-h-16 flex-col items-start gap-1 rounded-card border p-4 text-start transition-colors ${method === id ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/40"}`}>
                  <span className="flex items-center gap-2 font-semibold"><Icon className="size-5" /> {label}</span>
                  <span className="text-sm text-muted">{dine ? tableHint : inStore && id === "cash" ? "Cash or card at the counter." : counter}</span>
                </button>
              ))}
            </div>
          )}

          {method === "cliq" && (
            <div className="mt-4 rounded-card border border-line bg-card">
              <div className="p-5 md:p-6">
                <p className="text-sm text-muted">Transfer exactly <span className="tabular font-semibold text-ink">{formatJOD(total)}</span> to the CliQ alias</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                  <p className="font-display text-3xl font-extrabold tracking-wide md:text-4xl">{branch.cliqAlias}</p>
                  <button type="button" onClick={copyAlias} className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line px-5 font-medium transition-[background-color,transform] hover:bg-paper-2 active:scale-95">
                    {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy alias"}
                  </button>
                </div>
                {branch.cliqName && <p className="mt-1 text-ink-2">{branch.cliqName}</p>}
              </div>
              <div className="border-t border-line p-5 md:p-6">
                <p className="font-semibold">Upload your transfer receipt</p>
                <div className="mt-3 grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
                  <label className="flex min-h-14 cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed border-ink/30 px-4 py-3 text-center font-medium transition-colors hover:border-ink hover:bg-paper-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink">
                    <input type="file" accept={RECEIPT_TYPES.join(",")} className="sr-only" onChange={(e) => { pickReceipt(e.target.files?.[0]); e.target.value = ""; }} />
                    {receipt ? <Check className="size-5 text-sage" /> : <Upload className="size-5" />}
                    {receipt ? "Receipt added · tap to change" : "Choose receipt screenshot"}
                  </label>
                  {receipt && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={receipt.preview} alt="Your CliQ receipt" className="max-h-48 w-full rounded-xl border border-line object-contain md:w-40" />
                  )}
                </div>
                {receiptError && <p role="alert" className="mt-2 flex items-center gap-2 text-sm text-wine"><AlertCircle className="size-4" /> {receiptError}</p>}
                <p className="mt-2 text-sm text-muted">JPG, PNG or WebP, up to 5MB. A screenshot of the completed transfer is fine.</p>
                <p className="mt-4 text-sm leading-relaxed text-ink-2">
                  <span className="font-semibold text-ink">The cashier checks the transfer, then your order goes to the kitchen.</span> You can follow it live on the next page.
                </p>
              </div>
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
              {payOnline ? (submitting ? "Redirecting to payment..." : "Pay by card") : submitting ? "Sending..." : needReceipt ? "Send order & receipt" : dine ? "Send order to the kitchen" : inStore ? "Send order now" : "Place pickup order"}
            </span>
            <span className="tabular whitespace-nowrap">{formatJOD(total)}</span>
          </button>
          {!ready && !submitting && (
            <p className="mt-3 text-center text-sm text-muted">
              {blocked ? "Remove the unavailable items to continue." : !nameOk || !phoneOk ? "Add your name and phone number." : !seatOk ? "Check the table number, or leave it empty." : needReceipt && !receipt ? "Upload your CliQ receipt to place the order." : ""}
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
