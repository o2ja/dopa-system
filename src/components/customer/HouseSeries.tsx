import Image from "next/image";
import { dishSrc, scenePhoto } from "./showcase";

type Card = { src: string; title: string; note: string; cut?: string };

// One lead photograph and four smaller cards. Cut-outs sit on a plate in one of the house colours.
const LEAD: Card = { src: scenePhoto("dynamite-box"), title: "Dynamite Box", note: "Loaded fries, dynamite sauce and a snow of parmesan." };
const CARDS: Card[] = [
  { src: scenePhoto("mix-cheese-manakeesh"), title: "Mix Cheese", note: "Manakeesh on the board, still bubbling." },
  { src: dishSrc("pesto-sandwich"), title: "Pesto Sandwich", note: "Chicken, pesto and tomato, pressed.", cut: "bg-navy" },
  { src: dishSrc("blueberry-smoothie"), title: "Blueberry Smoothie", note: "Blended to order.", cut: "bg-stone" },
  { src: scenePhoto("mix-box"), title: "Mix Box", note: "Built in the bowl, eaten on the walk to class." },
];

function Photo({ c, sizes, className }: { c: Card; sizes: string; className: string }) {
  return (
    <div className={`relative overflow-hidden ${c.cut ?? "bg-cream"} ${className}`}>
      <Image
        src={c.src}
        alt={c.title}
        fill
        sizes={sizes}
        className={`transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${c.cut ? "object-contain p-[14%] motion-safe:group-hover:-translate-y-1.5 motion-safe:group-hover:scale-[1.04]" : "object-cover object-[50%_75%] motion-safe:group-hover:scale-[1.03]"}`}
      />
    </div>
  );
}

/** The house series: an editorial spread on stone paper, one lead dish and four supporting ones. */
export function HouseSeries() {
  return (
    <section aria-labelledby="house-h" data-reveal className="bg-cream-2 py-20 lg:py-28">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-8">
        <div className="mb-12 grid gap-6 md:grid-cols-2 md:items-end">
          <h2 id="house-h" data-r className="font-display text-[clamp(2.25rem,1.5rem+2.4vw,3.75rem)] leading-[0.98] font-extrabold tracking-[-0.04em]">The house series</h2>
          <p data-r className="max-w-md text-lg leading-relaxed md:justify-self-end">
            What leaves the counter most, photographed the way it arrives: loaded boxes, manakeesh from the oven and the cold bar&rsquo;s regulars.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <figure data-r className="group lg:col-span-6">
            <Photo c={LEAD} sizes="(min-width: 1024px) 45vw, 92vw" className="aspect-[4/5] lg:aspect-auto lg:h-[calc(100%-4.5rem)]" />
            <figcaption className="mt-4">
              <p className="font-display text-2xl font-extrabold tracking-[-0.025em]">{LEAD.title}</p>
              <p className="mt-1 text-espresso/80">{LEAD.note}</p>
            </figcaption>
          </figure>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-8 lg:col-span-6">
            {CARDS.map((c) => (
              <li key={c.title} data-r>
                <figure className="group">
                  <Photo c={c} sizes="(min-width: 1024px) 22vw, 45vw" className="aspect-[4/5]" />
                  <figcaption className="mt-3">
                    <p className="font-display text-lg font-extrabold tracking-[-0.02em]">{c.title}</p>
                    <p className="mt-0.5 text-espresso/80">{c.note}</p>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
