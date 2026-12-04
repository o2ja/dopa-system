import { ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BranchFacts, StatusBadge } from "@/components/customer/Brand";
import { CategoryIndex, type CategoryCard } from "@/components/customer/CategoryIndex";
import { getBranches, getMenu } from "@/components/customer/data";
import { HeroCups } from "@/components/customer/HeroCups";
import { HouseGallery } from "@/components/customer/HouseGallery";
import { LandingMotion } from "@/components/customer/LandingMotion";
import { photoFor, type ShotSlug } from "@/components/customer/showcase";
import { SignaturePicks } from "@/components/customer/SignaturePicks";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";
import type { CategoryDTO } from "@/components/customer/types";

const btn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 font-semibold transition-[background-color,border-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso active:scale-[0.98]";
const primary = `${btn} bg-espresso text-cream hover:bg-espresso-2`;
const ghost = `${btn} border border-espresso/25 text-espresso-2 hover:border-espresso hover:bg-cream-2`;
const frame = "mx-auto w-full max-w-7xl px-4 md:px-8";
const h2 = "font-display text-4xl font-medium leading-[1.05] tracking-[-0.025em] md:text-5xl";
const eyebrow = "mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-gold";
const mapsUrl = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
const mapsEmbed = (address: string) => `https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=15&hl=en&output=embed`;

const blurbs: [RegExp, string, ShotSlug | null][] = [
  [/iced|cold/i, "Iced coffee and chilled drinks, built over clear ice.", "iced-latte"],
  [/hot|coffee|espresso/i, "Espresso, lattes and slow pours, pulled one cup at a time.", "iced-cappuccino"],
  [/daily/i, "Turkish coffee, karak, teas and the comfort classics.", "peach-iced-tea"],
  [/smoothie|juice|mojito|bubble|energy/i, "Fresh-blended, shaken and poured to order.", null],
  [/sweet|bakery|dessert/i, "Baked sweets for the table.", "caramel-cloud"],
  [/breakfast|manakeesh/i, "Slow mornings, warm bread, done properly.", null],
  [/pizza/i, "Stone-baked, straight from the oven.", null],
  [/burger|sandwich|box/i, "Hand-built and made to order.", null],
  [/pasta|salad|italian/i, "Fresh from the kitchen.", null],
];
const meta = (name: string) => blurbs.find(([re]) => re.test(name)) ?? [null, "Made fresh to order.", null] as const;

/** One item per distinct house shot first, then popular items, topped up with one per category so the grid is always full. */
function signaturePicks(categories: CategoryDTO[]) {
  const all = categories.flatMap((c) => c.items.filter((i) => i.available).map((i) => ({ ...i, category: c.name })));
  const picks: typeof all = [];
  const add = (i: (typeof all)[number] | undefined) => i && picks.length < 6 && !picks.some((p) => p.id === i.id) && picks.push(i);
  const shots = new Set<string>();
  for (const i of all) {
    const photo = photoFor(i);
    if (photo && !shots.has(photo)) { shots.add(photo); add(i); }
  }
  all.filter((i) => i.isPopular).forEach(add);
  for (const c of categories) add(all.find((i) => i.category === c.name));
  return picks;
}

// One row per main section (coffee, cold drinks, kitchen, pizza...), not just the first drink categories.
const GATEWAY = [/hot drinks|coffee/i, /iced|cold/i, /smoothie/i, /burger/i, /pizza/i, /breakfast/i, /manakeesh/i, /pasta/i];
function gatewayCategories(categories: CategoryDTO[]): CategoryCard[] {
  const withItems = categories.filter((c) => c.items.length > 0);
  const picked = [...new Set(GATEWAY.map((re) => withItems.find((c) => re.test(c.name))).filter((c): c is CategoryDTO => !!c))];
  return [...picked, ...withItems.filter((c) => !picked.includes(c))].slice(0, 7).map((c) => {
    const [, blurb, shot] = meta(c.name);
    return { id: c.id, name: c.name, count: c.items.length, blurb, shot };
  });
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="flex-1 bg-cream" aria-busy aria-label="Loading" />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  await connection(); // open/closed and sold-out state must be live, never baked at build time
  const branches = await getBranches();
  const menu = branches[0] ? await getMenu(branches[0].slug) : null;
  const categories = menu?.categories ?? [];
  const picks = signaturePicks(categories);
  const gateway = gatewayCategories(categories);
  const itemCount = categories.reduce((n, c) => n + c.items.length, 0);
  const openCount = branches.filter((b) => b.isOpen).length;

  return (
    <LandingMotion className="bg-cream">
      <SiteNav branch={menu?.branch ?? null} />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="doodles pointer-events-none absolute inset-0 opacity-[0.045] [mask-image:linear-gradient(to_bottom,black_55%,transparent)]" />
          <div className={`${frame} relative grid gap-12 pt-10 pb-20 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:pt-16 lg:pb-28`}>
            <div>
              <p data-hero className={eyebrow}>Coffee corner &amp; snacks · University of Jordan</p>
              <h1 data-hero-title className="max-w-[11ch] font-display text-[3rem] font-medium leading-[0.98] tracking-[-0.035em] text-espresso-2 sm:text-7xl xl:text-[5.75rem]">
                Your daily dose of good.
              </h1>
              <p data-hero className="mt-7 max-w-md text-lg leading-relaxed text-ink-2">
                Named for the molecule behind every good mood. Specialty coffee, a cold bar, an all-day kitchen and stone-baked pizza.
              </p>
              <div data-hero className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/menu" className={primary}>Explore the menu <ArrowRight className="size-4" /></Link>
                {menu && <Link href={`/b/${menu.branch.slug}`} className={ghost}>Order for pickup</Link>}
              </div>
              <dl data-hero className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-espresso/15 pt-6">
                {[
                  [String(branches.length), branches.length === 1 ? "Branch" : "Branches"],
                  [`${itemCount}+`, "Made to order"],
                  [`${openCount}/${branches.length}`, "Open now"],
                ].map(([v, l]) => (
                  <div key={l}>
                    <dt className="text-xs uppercase tracking-[0.14em] text-muted">{l}</dt>
                    <dd className="tabular mt-1 font-display text-3xl text-espresso-2">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div data-hero>
              <HeroCups />
            </div>
          </div>
        </section>

        {/* House series gallery */}
        <section aria-labelledby="gallery-h" data-reveal className={`${frame} pb-20 lg:pb-28`}>
          <HouseGallery />
        </section>

        {picks.length > 0 && menu && (
          <section aria-labelledby="picks-h" data-reveal className="bg-cream-2/60 py-20 lg:py-28">
            <div className={frame}>
              <div data-r className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className={eyebrow}>Signature picks</p>
                  <h2 id="picks-h" className={h2}>What the regulars order</h2>
                </div>
                <Link href="/menu" className="inline-flex min-h-11 items-center gap-2 font-semibold text-espresso-2 underline-offset-4 hover:underline">View full menu <ArrowRight className="size-4" /></Link>
              </div>
              <SignaturePicks branch={menu.branch} picks={picks} />
            </div>
          </section>
        )}

        {gateway.length > 0 && (
          <section aria-labelledby="cats-h" data-reveal className="relative overflow-hidden bg-espresso-2 py-20 text-cream lg:py-28">
            <div aria-hidden className="doodles-light pointer-events-none absolute inset-0 opacity-[0.04]" />
            <div className={`${frame} relative`}>
              <div data-r className="mb-12 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-sand">Browse by category</p>
                  <h2 id="cats-h" className={h2}>Pick your corner of the menu</h2>
                </div>
                <Link href="/menu" className="inline-flex min-h-11 items-center gap-2 font-semibold text-cream/80 underline-offset-4 hover:text-cream hover:underline">All {categories.length} sections <ArrowUpRight className="size-4" /></Link>
              </div>
              <CategoryIndex cards={gateway} />
            </div>
          </section>
        )}

        {/* Brand story */}
        <section id="story" aria-labelledby="story-h" data-reveal className="scroll-mt-20 py-20 lg:py-28">
          <div className={`${frame} grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-24`}>
            <div data-r className="relative mx-auto w-full max-w-md">
              <div className="relative aspect-square overflow-hidden rounded-full bg-cream-2">
                <div aria-hidden className="doodles absolute inset-0 opacity-[0.08]" />
                <Image src="/images/brand/logo-snacks-dark.png" alt="The Dopa logo: a coffee cup with a dopamine molecule" width={900} height={655} sizes="(min-width: 768px) 305px, 68vw" className="absolute inset-[16%] h-auto w-[68%] object-contain" />
              </div>
            </div>
            <div>
              <p data-r className={eyebrow}>Why Dopa</p>
              <h2 id="story-h" data-r className={h2}>Short for dopamine. Long on care.</h2>
              <div data-r className="mt-8 space-y-5 text-lg leading-relaxed text-ink-2">
                <p>Dopamine is the small molecule your brain sends out when something is genuinely good. We drew it into our cup and tucked it inside the O, because that is the whole idea.</p>
                <p>Every espresso is pulled fresh. The kitchen cooks to order, from manakeesh at breakfast to burgers, pasta and pizza that leaves the oven when you arrive.</p>
                <p>Stay for the afternoon, or order ahead and collect it ready. Either way, it is made for you.</p>
              </div>
            </div>
          </div>
        </section>

        <div aria-hidden className="overflow-hidden border-y border-espresso/10 bg-espresso py-4 text-cream">
          <div className="marquee-track flex w-max gap-10 whitespace-nowrap font-display text-2xl">
            {[0, 1].flatMap((n) =>
              ["Fresh espresso", "Made to order", "Pizza from the oven", "Cold bar", "Slow mornings", "Late kitchen"].map((t) => (
                <span key={`${n}-${t}`} className="flex gap-10">{t}<span className="text-sand">·</span></span>
              )),
            )}
          </div>
        </div>

        {/* Visit */}
        <section id="visit" aria-labelledby="visit-h" data-reveal className={`${frame} scroll-mt-20 py-20 lg:py-28`}>
          <div data-r className="mb-12">
            <p className={eyebrow}>Visit · Hours</p>
            <h2 id="visit-h" className={h2}>Two corners of the University of Jordan</h2>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {branches.map((b) => (
              <article key={b.id} data-r className="flex flex-col overflow-hidden rounded-card border border-espresso/10 bg-card">
                <iframe
                  title={`Map of ${b.name}`}
                  src={mapsEmbed(b.address)}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="aspect-[16/9] w-full border-0 bg-cream-2 grayscale-[35%] sepia-[15%]"
                />
                <div className="flex flex-1 flex-col gap-6 p-6 md:p-8">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h3 className="font-display text-3xl font-medium tracking-tight">{b.name}</h3>
                    <StatusBadge open={b.isOpen} />
                  </div>
                  <BranchFacts branch={b} />
                  <div className="mt-auto flex flex-wrap gap-3">
                    <Link href={`/b/${b.slug}`} className={primary}>Order from here <ArrowRight className="size-4" /></Link>
                    <a href={mapsUrl(b.address)} target="_blank" rel="noopener noreferrer" className={ghost}>Directions <ArrowUpRight className="size-4" /></a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Careers teaser */}
        <section data-reveal className={`${frame} pb-20 lg:pb-28`}>
          <Link data-r href="/careers" className="group relative flex flex-col gap-6 overflow-hidden rounded-card bg-charcoal p-8 text-cream focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-espresso md:flex-row md:items-center md:justify-between md:p-12">
            <div aria-hidden className="doodles-light pointer-events-none absolute inset-0 opacity-[0.05]" />
            <div className="relative">
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand">We are hiring</p>
              <p className="font-display text-3xl font-medium md:text-4xl">Baristas, kitchen and shift leads. Come make someone&rsquo;s day.</p>
            </div>
            <span className="relative inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-cream px-7 font-semibold text-espresso-2 transition-transform group-hover:translate-x-1">See open roles <ArrowRight className="size-4" /></span>
          </Link>
        </section>
      </main>

      <SiteFooter branches={branches} />
    </LandingMotion>
  );
}
