import { ArrowRight, ArrowUpRight, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PHONE, PHONE_LABEL, placeOf, StatusBadge } from "@/components/customer/Brand";
import { CategoryIndex, type CategoryCard } from "@/components/customer/CategoryIndex";
import { getBranches, getMenu } from "@/components/customer/data";
import { HeroCup } from "@/components/customer/HeroCup";
import { hoursLabel } from "@/components/customer/hours";
import { HouseSeries } from "@/components/customer/HouseSeries";
import { LandingMotion } from "@/components/customer/LandingMotion";
import { dishSrc, shotSrc } from "@/components/customer/showcase";
import { SignaturePicks } from "@/components/customer/SignaturePicks";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";
import type { CategoryDTO } from "@/components/customer/types";

const btn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 font-semibold transition-[background-color,border-color,color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy active:scale-[0.98]";
const primary = `${btn} bg-navy text-cream hover:bg-navy-2`;
const ghost = `${btn} bg-cream-2 text-espresso-2 hover:bg-stone`;
const frame = "mx-auto w-full max-w-7xl px-4 md:px-8";
const h2 = "font-display text-[clamp(2.5rem,1.4rem+4vw,5rem)] font-extrabold leading-[0.92] tracking-[-0.045em]";

const blurbs: [RegExp, string, string | null][] = [
  [/iced|cold/i, "Built over clear ice.", shotSrc("iced-latte", true)],
  [/hot|coffee|espresso/i, "Pulled one cup at a time.", shotSrc("iced-cappuccino", true)],
  [/daily/i, "Turkish coffee, karak and teas.", shotSrc("peach-iced-tea", true)],
  [/smoothie/i, "Fresh fruit, blended to order.", dishSrc("mango-passion-smoothie")],
  [/^mojito$/i, "Mint, lime and crushed ice.", dishSrc("dopa-mojito")],
  [/bubble/i, "Pearls at the bottom.", dishSrc("blueberry-bubble")],
  [/juice|energy|mojito/i, "Shaken and poured to order.", dishSrc("strawberry-mojito")],
  [/box/i, "Loaded fries, built in the bowl.", dishSrc("dopa-box")],
  [/manakeesh/i, "Warm bread from the oven.", dishSrc("zaatar-cheese")],
  [/breakfast/i, "Slow mornings, done properly.", dishSrc("mix-cheese-manakeesh")],
  [/pizza/i, "Stone-baked, straight from the oven.", dishSrc("margherita")],
  [/sandwich/i, "Hand-built and pressed.", dishSrc("pesto-sandwich")],
  [/pasta|italian/i, "Cream, tomato or pesto.", dishSrc("fettuccine-alfredo")],
  [/salad/i, "Crisp and dressed to order.", dishSrc("creamy-penne")],
  [/burger/i, "Smashed or crispy, made to order.", null],
];
const meta = (name: string) => blurbs.find(([re]) => re.test(name)) ?? [null, "Made fresh to order.", null] as const;

// The six on the home page: one per corner of the kitchen and bar, each with a house photograph.
const FEATURED: [RegExp, RegExp][] = [
  [/^boxes$/i, /^dopa box/i], [/^pizza$/i, /^margherita/i], [/^iced drinks$/i, /^iced spanish latte/i],
  [/^smoothies$/i, /^mango and passion/i], [/^manakeesh$/i, /^za.?atar with cheese/i], [/^mojito$/i, /^dopa$/i],
];

/** The featured six when they are on the menu and available, topped up with popular items, then one per category. */
function signaturePicks(categories: CategoryDTO[]) {
  const all = categories.flatMap((c) => c.items.filter((i) => i.available).map((i) => ({ ...i, category: c.name })));
  const picks: typeof all = [];
  const add = (i: (typeof all)[number] | undefined) => i && picks.length < 6 && !picks.some((p) => p.id === i.id) && picks.push(i);
  for (const [c, n] of FEATURED) add(all.find((i) => c.test(i.category) && n.test(i.name)));
  all.filter((i) => i.isPopular).forEach(add);
  for (const c of categories) add(all.find((i) => i.category === c.name));
  return picks;
}

// One line per main section (coffee, cold bar, kitchen, pizza...), not just the first drink categories.
const GATEWAY = [/hot drinks|coffee/i, /iced|cold/i, /smoothie/i, /^mojito$/i, /boxes/i, /pizza/i, /manakeesh/i, /pasta/i];
function gatewayCategories(categories: CategoryDTO[]): CategoryCard[] {
  const withItems = categories.filter((c) => c.items.length > 0);
  const picked = [...new Set(GATEWAY.map((re) => withItems.find((c) => re.test(c.name))).filter((c): c is CategoryDTO => !!c))];
  return [...picked, ...withItems.filter((c) => !picked.includes(c))].slice(0, 8).map((c) => {
    const [, blurb, picture] = meta(c.name);
    return { id: c.id, name: c.name, count: c.items.length, blurb, picture };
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

  return (
    <LandingMotion>
      <SiteNav branch={menu?.branch ?? null} />

      <main className="flex-1">
        {/* Hero: the name as the monument; its O is the cup, in 3D */}
        <section className="relative flex min-h-[calc(100svh-4.25rem)] flex-col justify-between gap-10 overflow-hidden pt-8 md:pt-12">
          <div className={`${frame} grid gap-10 md:grid-cols-[1fr_auto] md:items-start`}>
            <div className="max-w-xl">
              <p data-hero className="font-display text-[clamp(2rem,1.3rem+2.6vw,3.25rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-espresso">Your daily dose of good.</p>
              <p data-hero className="mt-5 max-w-md text-lg leading-relaxed">
                Specialty coffee, a cold bar, loaded boxes and stone-baked pizza, at two corners of the University of Jordan. Order ahead and it&rsquo;s ready when you walk in.
              </p>
              <div data-hero className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/menu" className={primary}>See the menu <ArrowRight className="size-4" /></Link>
                {menu && <Link href={`/b/${menu.branch.slug}`} className={ghost}>Order for pickup</Link>}
              </div>
            </div>
            <ul data-hero aria-label="Branches" className="hidden space-y-4 md:block md:pt-2 md:text-right">
              {branches.map((b) => (
                <li key={b.id}>
                  <Link href={`/b/${b.slug}`} className="group inline-flex flex-col md:items-end">
                    <span className="font-semibold underline-offset-4 group-hover:underline">{placeOf(b).title}</span>
                    <StatusBadge open={b.isOpen} />
                  </Link>
                </li>
              ))}
              <li><a href={`tel:${PHONE}`} className="tabular inline-flex min-h-11 items-center gap-2 font-semibold text-navy"><Phone className="size-4" />{PHONE_LABEL}</a></li>
            </ul>
          </div>

          <h1 className="flex items-end justify-center px-2 font-display mt-auto text-[34vw] md:text-[min(28vw,24rem)] leading-[0.8] font-black tracking-[-0.065em] text-espresso">
            <span className="sr-only">Dopa coffee corner</span>
            <span aria-hidden data-hero-letter className="inline-block">D</span>
            <span aria-hidden data-hero-letter className="inline-flex self-end"><HeroCup /></span>
            <span aria-hidden data-hero-letter className="inline-block">P</span>
            <span aria-hidden data-hero-letter className="inline-block">A</span>
          </h1>
        </section>

        <HouseSeries />

        {picks.length > 0 && menu && (
          <section aria-labelledby="picks-h" data-reveal className="py-24 lg:py-36">
            <div className={frame}>
              <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
                <h2 id="picks-h" data-r className={h2}>What the regulars order</h2>
                <Link data-r href="/menu" className="inline-flex min-h-11 items-center gap-2 font-semibold text-navy underline-offset-4 hover:underline">The full menu, {itemCount} items <ArrowRight className="size-4" /></Link>
              </div>
              <SignaturePicks branch={menu.branch} picks={picks} />
            </div>
          </section>
        )}

        {gateway.length > 0 && (
          <section aria-labelledby="cats-h" data-reveal className="bg-navy py-24 text-cream lg:py-36">
            <div className={frame}>
              <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
                <h2 id="cats-h" data-r className={h2}>Pick your corner of the menu</h2>
                <Link data-r href="/menu" className="inline-flex min-h-11 items-center gap-2 font-semibold text-cream underline-offset-4 hover:underline">All {categories.length} sections <ArrowUpRight className="size-4" /></Link>
              </div>
              <CategoryIndex cards={gateway} />
            </div>
          </section>
        )}

        {/* Why Dopa */}
        <section id="story" aria-labelledby="story-h" data-reveal className="scroll-mt-20 py-24 lg:py-36">
          <div className={`${frame} grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-24`}>
            <figure data-r className="mx-auto w-full max-w-md">
              <Image src="/images/brand/logo-dark.png" alt="The Dopa logo: a coffee cup carrying a dopamine molecule, over the word DOPA" width={900} height={839} sizes="(min-width: 768px) 448px, 90vw" className="h-auto w-full" />
              <figcaption className="mt-6 flex justify-between gap-4 text-espresso/80">
                <span>Dopamine</span>
                <span className="tabular">C<sub>8</sub>H<sub>11</sub>NO<sub>2</sub></span>
              </figcaption>
            </figure>
            <div>
              <h2 id="story-h" data-r className={h2}>Short for dopamine.</h2>
              <div data-r className="mt-8 space-y-5 text-lg leading-relaxed">
                <p>Dopamine is the small molecule your brain sends out when something is genuinely good. We drew it into our cup and tucked it inside the O, because that is the whole idea.</p>
                <p>Every espresso is pulled fresh. The kitchen cooks to order, from manakeesh at breakfast to loaded boxes, pasta and pizza that leaves the oven when you arrive.</p>
                <p>Stay between lectures, or order ahead and collect it ready. Either way, it is made for you.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Visit: the branches set as display rows, no maps */}
        <section id="visit" aria-labelledby="visit-h" data-reveal className="scroll-mt-20">
          <div className={frame}>
            <h2 id="visit-h" data-r className={`${h2} mb-12`}>Find us on campus</h2>
          </div>
          {branches.map((b, i) => {
            const place = placeOf(b);
            return (
              <article key={b.id} data-r className={i % 2 ? "bg-stone" : "bg-cream-2"}>
                <div className={`${frame} grid gap-6 py-10 md:grid-cols-[1.2fr_1fr] md:items-end md:py-14`}>
                  <div>
                    <h3 className="font-display text-[clamp(2.25rem,1.2rem+3.8vw,4.75rem)] leading-[0.92] font-extrabold tracking-[-0.045em]">{place.title}</h3>
                    <p className="mt-4 max-w-lg text-lg leading-relaxed">{place.line}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-8 gap-y-4 md:justify-end">
                    <div>
                      <StatusBadge open={b.isOpen} />
                      <p className="tabular mt-1 text-lg font-semibold">{hoursLabel(b.hours)}</p>
                    </div>
                    <Link href={`/b/${b.slug}`} className={primary}>Order here <ArrowRight className="size-4" /></Link>
                  </div>
                </div>
              </article>
            );
          })}
          <a data-r href={`tel:${PHONE}`} className="group block bg-navy text-cream">
            <span className={`${frame} flex flex-wrap items-center justify-between gap-4 py-10 md:py-14`}>
              <span className="tabular font-display text-[clamp(2.25rem,1.2rem+3.8vw,4.75rem)] leading-[0.92] font-extrabold tracking-[-0.045em]">{PHONE_LABEL}</span>
              <span className="inline-flex size-16 items-center justify-center rounded-full bg-cream text-navy transition-transform duration-300 motion-safe:group-hover:rotate-[-12deg] motion-safe:group-hover:scale-105" aria-hidden><Phone className="size-6" /></span>
              <span className="sr-only">Call Dopa</span>
            </span>
          </a>
        </section>
      </main>

      <SiteFooter branches={branches} />
    </LandingMotion>
  );
}
