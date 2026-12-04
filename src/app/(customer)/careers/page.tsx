import { ArrowDown, Clock, Coffee, HeartHandshake, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ROLES, ROLE_IDS, type RoleId } from "@/components/customer/careers";
import { CareersForm } from "@/components/customer/CareersForm";
import { getBranches, getMenu } from "@/components/customer/data";
import { LandingMotion } from "@/components/customer/LandingMotion";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";

export const metadata: Metadata = {
  title: "Careers",
  description: "Join Dopa at the University of Jordan: open roles for baristas, kitchen and pizza prep, and shift supervisors.",
};

const PERKS = [
  { Icon: Coffee, title: "Free drinks on shift", text: "And a staff meal from the kitchen every shift." },
  { Icon: Sparkles, title: "Real training", text: "Espresso, latte art, the oven and the POS, taught on the job." },
  { Icon: Clock, title: "Fair, posted rotas", text: "Shifts published a week ahead. Swaps are easy." },
  { Icon: HeartHandshake, title: "Room to grow", text: "Most of our shift leads started on the bar." },
];

export default function CareersPage({ searchParams }: PageProps<"/careers">) {
  return (
    <Suspense fallback={<div className="flex-1 bg-cream" aria-busy aria-label="Loading" />}>
      <Careers searchParams={searchParams} />
    </Suspense>
  );
}

async function Careers({ searchParams }: Pick<PageProps<"/careers">, "searchParams">) {
  await connection();
  const sp = await searchParams;
  const role = ROLE_IDS.find((r) => r === sp.role) as RoleId | undefined;
  const branches = await getBranches();
  const menu = branches[0] ? await getMenu(branches[0].slug) : null;

  return (
    <LandingMotion className="bg-cream">
      <SiteNav branch={menu?.branch ?? null} />
      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div aria-hidden className="doodles pointer-events-none absolute inset-0 opacity-[0.045] [mask-image:linear-gradient(to_bottom,black_55%,transparent)]" />
          <div className="relative mx-auto grid w-full max-w-7xl gap-12 px-4 pt-12 pb-20 md:px-8 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:pt-20 lg:pb-28">
            <div>
              <p data-hero className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-gold">Careers at Dopa</p>
              <h1 data-hero-title className="max-w-[12ch] font-display text-5xl font-medium leading-[1] tracking-[-0.03em] text-espresso-2 md:text-7xl">Make someone&rsquo;s day, every shift.</h1>
              <p data-hero className="mt-7 max-w-md text-lg leading-relaxed text-ink-2">
                We are a small team across two branches inside the University of Jordan. If you care about a good cup, a clean station and a warm hello, there is a corner for you here.
              </p>
              <a data-hero href="#roles" className="mt-9 inline-flex min-h-12 items-center gap-2 rounded-full bg-espresso px-7 font-semibold text-cream transition-colors hover:bg-espresso-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso">
                See {ROLES.length} open roles <ArrowDown className="size-4" />
              </a>
            </div>
            <div data-hero className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-t-full bg-espresso">
              <Image src="/images/showcase/iced-latte.jpg" alt="An iced Spanish latte in a Dopa cup" fill priority sizes="(min-width: 1024px) 24rem, 90vw" className="object-cover object-[50%_60%]" />
            </div>
          </div>
        </section>

        <section id="roles" aria-labelledby="roles-h" data-reveal className="scroll-mt-20 bg-cream-2/60 py-20 lg:py-28">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-8">
            <h2 id="roles-h" data-r className="mb-12 font-display text-4xl font-medium tracking-[-0.025em] md:text-5xl">Open roles</h2>
            <ul className="grid gap-5 lg:grid-cols-3">
              {ROLES.map((r, i) => (
                <li key={r.id} data-r className="flex flex-col rounded-card border border-espresso/10 bg-card p-7">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="tabular font-display text-3xl text-sand">{String(i + 1).padStart(2, "0")}</span>
                    <span className="rounded-full bg-cream-2 px-3 py-1 text-xs font-semibold text-espresso-2">{r.type}</span>
                  </div>
                  <h3 className="mt-6 font-display text-3xl font-medium tracking-tight">{r.title}</h3>
                  <p className="mt-2 text-ink-2">{r.pitch}</p>
                  <h4 className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-gold">What you will do</h4>
                  <ul className="mt-2 space-y-1.5 text-sm text-ink-2">{r.you.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-espresso" />{t}</li>)}</ul>
                  <h4 className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-gold">What we look for</h4>
                  <ul className="mt-2 space-y-1.5 text-sm text-ink-2">{r.need.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-espresso" />{t}</li>)}</ul>
                  <Link href={`/careers?role=${r.id}#apply`} scroll={false} className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full border border-espresso/25 font-semibold text-espresso-2 transition-colors hover:border-espresso hover:bg-cream-2 focus-visible:outline-2 focus-visible:outline-espresso">
                    Apply as {r.title.toLowerCase()}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="perks-h" data-reveal className="mx-auto w-full max-w-7xl px-4 py-20 md:px-8 lg:py-28">
          <h2 id="perks-h" data-r className="mb-12 font-display text-4xl font-medium tracking-[-0.025em] md:text-5xl">Why people stay</h2>
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {PERKS.map(({ Icon, title, text }) => (
              <li key={title} data-r>
                <span className="grid size-12 place-items-center rounded-full bg-espresso text-cream"><Icon className="size-5" /></span>
                <h3 className="mt-5 font-display text-2xl font-medium">{title}</h3>
                <p className="mt-1.5 text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="apply" aria-labelledby="apply-h" data-reveal className="scroll-mt-20 border-t border-espresso/10 py-20 lg:py-28">
          <div className="mx-auto grid w-full max-w-7xl gap-12 px-4 md:px-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div data-r>
              <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-gold">Apply</p>
              <h2 id="apply-h" className="font-display text-4xl font-medium tracking-[-0.025em] md:text-5xl">Tell us about you</h2>
              <p className="mt-5 max-w-sm text-ink-2">Two minutes, no CV needed. The branch manager reads every application and calls the ones that fit.</p>
            </div>
            <div data-r>
              <CareersForm key={role ?? "none"} branches={branches.map((b) => ({ slug: b.slug, name: b.name }))} defaultRole={role} />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter branches={branches} />
    </LandingMotion>
  );
}
