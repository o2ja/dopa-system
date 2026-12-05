"use client";

import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { ROLES, SCHEDULE_LABEL, SCHEDULES, type RoleId } from "./careers";

const input = "h-12 w-full rounded-xl border border-espresso/15 bg-card px-4 outline-none transition-colors placeholder:text-muted focus:border-espresso";
const label = "mb-1.5 block text-sm font-medium text-ink-2";

export function CareersForm({ branches, defaultRole }: { branches: { slug: string; name: string }[]; defaultRole?: RoleId }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    setError("");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch("/api/careers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) return setState("done");
    setError(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Could not send. Check your connection and try again.");
    setState("idle");
  }

  if (state === "done") {
    return (
      <div role="status" className="rounded-card border border-espresso/15 bg-card p-8 text-center md:p-12">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-espresso text-cream"><Check className="size-7" /></span>
        <p className="mt-5 font-display text-3xl font-extrabold">Thank you, application received.</p>
        <p className="mx-auto mt-2 max-w-sm text-muted">The branch manager reads every one. If it is a fit, we will call you within a week.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="relative grid gap-5 rounded-card border border-espresso/10 bg-card/70 p-6 md:grid-cols-2 md:p-8">
      <div>
        <label htmlFor="ap-name" className={label}>Full name</label>
        <input id="ap-name" name="name" required maxLength={80} autoComplete="name" className={input} />
      </div>
      <div>
        <label htmlFor="ap-phone" className={label}>Phone</label>
        <input id="ap-phone" name="phone" type="tel" required maxLength={20} pattern="\+?[0-9 ()\-]{7,20}" autoComplete="tel" placeholder="07X XXX XXXX" className={`${input} tabular`} />
      </div>
      <div>
        <label htmlFor="ap-email" className={label}>Email <span className="font-normal text-muted">(optional)</span></label>
        <input id="ap-email" name="email" type="email" maxLength={120} autoComplete="email" className={input} />
      </div>
      <div>
        <label htmlFor="ap-role" className={label}>Role</label>
        <select id="ap-role" name="role" required defaultValue={defaultRole ?? ""} className={input}>
          <option value="" disabled>Choose a role</option>
          {ROLES.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="ap-branch" className={label}>Preferred branch</label>
        <select id="ap-branch" name="branch" defaultValue="" className={input}>
          <option value="">Either branch</option>
          {branches.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}
        </select>
      </div>
      <fieldset>
        <legend className={label}>Availability</legend>
        <div className="flex flex-wrap gap-2">
          {SCHEDULES.map((s, i) => (
            <label key={s} className="relative">
              <input type="radio" name="schedule" value={s} defaultChecked={i === 0} className="peer sr-only" />
              <span className="inline-flex min-h-12 cursor-pointer items-center rounded-full border border-espresso/15 px-4 text-sm font-medium transition-colors peer-checked:border-espresso peer-checked:bg-espresso peer-checked:text-cream peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-espresso">
                {SCHEDULE_LABEL[s]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="md:col-span-2">
        <label htmlFor="ap-exp" className={label}>Experience</label>
        <input id="ap-exp" name="experience" maxLength={300} placeholder="e.g. 2 years as a barista at …" className={input} />
      </div>
      <div className="md:col-span-2">
        <label htmlFor="ap-msg" className={label}>Anything else? <span className="font-normal text-muted">(optional)</span></label>
        <textarea id="ap-msg" name="message" rows={4} maxLength={1500} className={`${input} h-auto py-3`} />
      </div>
      {/* honeypot: hidden from people, irresistible to bots */}
      <div aria-hidden className="absolute -left-[9999px]">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="flex flex-wrap items-center gap-4 md:col-span-2">
        <button type="submit" disabled={state === "sending"} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-espresso px-8 font-semibold text-cream transition-[background-color,transform] hover:bg-espresso-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso active:scale-[0.98] disabled:opacity-70">
          {state === "sending" && <Loader2 className="size-4 animate-spin" />} Send application
        </button>
        {error && <p role="alert" className="text-sm font-medium text-wine">{error}</p>}
      </div>
    </form>
  );
}
