import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BranchFacts, StatusBadge } from "@/components/customer/Brand";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { getBranches, getMenu } from "@/components/customer/data";
import { LandingMotion } from "@/components/customer/LandingMotion";
import { SignaturePicks } from "@/components/customer/SignaturePicks";
import { SiteNav } from "@/components/customer/SiteNav";
import type { CategoryDTO } from "@/components/customer/types";

const btn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 font-semibold transition-[background-color,border-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.98]";
const primary = `${btn} bg-ink text-paper hover:bg-ink-2`;
const ghost = `${btn} border border-ink/20 text-ink hover:border-ink`;
const frame = "mx-auto w-full max-w-7xl px-4 md:px-8";
const h2 = "font-display text-4xl font-medium leading-[1.05] tracking-[-0.025em] md:text-5xl";
const eyebrow = "mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-gold";
const mapsUrl = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

const blurbs: [RegExp, string][] = [
  [/coffee|espresso|hot/i, "Espresso, flat whites and slow pours."],
  [/cold|iced/i, "Iced coffee and chilled drinks."],
  [/smoothie|juice/i, "Fresh-blended and squeezed to order."],
  [/sweet|bakery|dessert/i, "Baked sweets for the table."],
  [/breakfast/i, "Slow mornings, done properly."],
  [/pizza/i, "Stone-baked, straight from the oven."],
  [/burger|sandwich/i, "Hand-built and made to order."],
  [/pasta|salad/i, "Fresh from the kitchen."],
];
const blurb = (name: string) => blurbs.find(([re]) => re.test(name))?.[1] ?? "Made fresh to order.";

/** Popular items first; topped up with the first available item of each category so the grid is always full. */
function signaturePicks(categories: CategoryDTO[]) {
  const all = categories.flatMap((c) => c.items.filter((i) => i.available).map((i) => ({ ...i, category: c.name })));
  const picks = all.filter((i) => i.isPopular).slice(0, 6);
  for (const c of categories) {
    if (picks.length >= 6) break;
    const first = all.find((i) => i.category === c.name && !picks.some((p) => p.id === i.id));
    if (first) picks.push(first);
  }
  return picks;
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="flex-1" aria-busy aria-label="Loading" />}>
      <Home />
    </Suspense>
  );
}

// One card per main section (coffee, cold drinks, kitchen, pizza...), not just the first six drink categories.
const GATEWAY = [/hot (drinks|coffee)/i, /iced|cold/i, /burger|sandwich/i, /pizza/i, /breakfast/i, /smoothie|juice/i];
function gatewayCategories(categories: CategoryDTO[]) {
  const withItems = categories.filter((c) => c.items.length > 0);
  const picked = GATEWAY.map((re) => withItems.find((c) => re.test(c.name))).filter((c): c is CategoryDTO => !!c);
  const unique = [...new Set(picked)];
  return [...unique, ...withItems.filter((c) => !unique.includes(c))].slice(0, 6);
}

async function Home() {
  await connection(); // open/closed and sold-out state must be live, never baked at build time
  const branches = await getBranches();
  const menu = branches[0] ? await getMenu(branches[0].slug) : null;
  const categories = menu?.categories ?? [];
  const picks = signaturePicks(categories);
  const gateway = gatewayCategories(categories);

  return (
    <LandingMotion>
      <SiteNav branch={menu?.branch ?? null} />

      <main className="flex-1">
        <section className={`${frame} grid gap-12 pt-14 pb-20 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-20 lg:pt-24 lg:pb-28`}>
          <div>
            <p data-hero className={eyebrow}>Amman, Jordan</p>
            <h1 data-hero-title className="max-w-[12ch] font-display text-[2.75rem] font-medium leading-[1.02] tracking-[-0.03em] sm:text-6xl xl:text-[5.25rem]">
              Crafted for the daily ritual.
            </h1>
            <p data-hero className="mt-7 max-w-md text-lg leading-relaxed text-ink-2">
              Specialty coffee, kitchen &amp; freshly baked pizza.
            </p>
            <div data-hero className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/menu" className={primary}>Explore Menu</Link>
              <Link href="/menu" className={ghost}>Order Now <ArrowRight className="size-4" /></Link>
            </div>
          </div>
          <div data-hero aria-hidden className="relative hidden aspect-[4/5] overflow-hidden rounded-card bg-navy lg:block">
            <div className="absolute inset-6 rounded-[0.6rem] border border-paper/15" />
            <p className="absolute top-10 start-10 text-sm uppercase tracking-[0.18em] text-sand">Coffee · Kitchen · Pizza</p>
            <p className="absolute bottom-10 start-10 font-display text-[9rem] font-medium leading-none tracking-[-0.04em] text-paper/90">Dopa</p>
          </div>
        </section>

        {picks.length > 0 && menu && (
          <section aria-labelledby="picks-h" data-reveal className={`${frame} pb-20 lg:pb-28`}>
            <div data-r className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className={eyebrow}>Signature picks</p>
                <h2 id="picks-h" className={h2}>What we are known for</h2>
              </div>
              <Link href="/menu" className="inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline">View full menu <ArrowRight className="size-4" /></Link>
            </div>
            <SignaturePicks branch={menu.branch} picks={picks} />
          </section>
        )}

        {categories.length > 0 && (
          <section aria-labelledby="cats-h" data-reveal className="bg-paper-2 py-20 lg:py-28">
            <div className={frame}>
              <h2 id="cats-h" data-r className={`${h2} mb-10`}>Browse by section</h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {gateway.map((c) => (
                  <li key={c.id} data-r>
                    <Link
                      href={`/menu?category=${c.id}`}
                      className="group flex h-full min-h-44 flex-col justify-between rounded-card border border-line bg-card p-6 transition-[border-color,transform,box-shadow] duration-300 hover:border-ink/40 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-safe:hover:-translate-y-1"
                    >
                      <span className="tabular text-sm text-muted">{c.items.length} {c.items.length === 1 ? "item" : "items"}</span>
                      <span>
                        <span className="block font-display text-2xl font-medium tracking-tight">{c.name}</span>
                        <span className="mt-1 block text-sm text-muted">{blurb(c.name)}</span>
                        <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold">Browse <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" /></span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section id="about" aria-labelledby="about-h" data-reveal className="scroll-mt-20 py-20 lg:py-28">
          <div className={`${frame} grid gap-12 lg:grid-cols-2 lg:gap-24`}>
            <div data-r>
              <p className={eyebrow}>The Dopa craft</p>
              <h2 id="about-h" className={h2}>Slow hands. Honest ingredients.</h2>
            </div>
            <div data-r className="space-y-6 text-lg leading-relaxed text-ink-2">
              <p>Every espresso is pulled fresh, one cup at a time, from beans we choose for how they taste, not how they travel.</p>
              <p>The kitchen cooks to order, from a full breakfast to burgers and pasta. Pizza comes out of the oven when you do, not before.</p>
              <p>Stay for the afternoon, or order ahead and collect it ready. Either way, it is made for you.</p>
            </div>
          </div>
        </section>

        <div aria-hidden className="overflow-hidden border-y border-line bg-navy py-4 text-paper">
          <div className="marquee-track flex w-max gap-10 whitespace-nowrap font-display text-2xl">
            {[0, 1].flatMap((n) =>
              ["Fresh espresso", "Made to order", "Pizza from the oven", "Baked daily", "Slow mornings", "Late kitchen"].map((t) => (
                <span key={`${n}-${t}`} className="flex gap-10">{t}<span className="text-sand">·</span></span>
              )),
            )}
          </div>
        </div>

        <section id="visit" aria-labelledby="visit-h" data-reveal className={`${frame} scroll-mt-20 py-20 lg:py-28`}>
          <h2 id="visit-h" data-r className={`${h2} mb-10`}>Visit us</h2>
          <div className="border-b border-line">
            {branches.map((b) => (
              <article key={b.id} data-r className="grid gap-6 border-t border-line py-9 md:grid-cols-[1fr_1.2fr_auto] md:items-start lg:gap-12">
                <div>
                  <h3 className="font-display text-3xl font-medium tracking-tight">{b.name}</h3>
                  <StatusBadge open={b.isOpen} className="mt-2" />
                  <div aria-hidden className="mt-5 grid h-28 place-items-center rounded-card border border-line bg-paper-2 [background-image:linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] [background-size:28px_28px]">
                    <MapPin className="size-6 text-navy" />
                  </div>
                </div>
                <BranchFacts branch={b} />
                <div className="flex flex-col items-start gap-3">
                  <a href={mapsUrl(b.address)} target="_blank" rel="noopener noreferrer" className={ghost}>Open in Google Maps</a>
                  <Link href={`/b/${b.slug}`} className={primary}>Order from this branch <ArrowRight className="size-4" /></Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </LandingMotion>
  );
}
