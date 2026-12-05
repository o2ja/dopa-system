import Image from "next/image";
import { dishSrc, PICS, type DishSlug } from "./showcase";

const ROWS: { label: string; slugs: DishSlug[] }[] = [
  { label: "From the cold bar", slugs: ["dopa-mojito", "iced-latte", "iced-matcha-white", "mango-passion-white"] },
  { label: "From the kitchen", slugs: ["creamy-penne", "pesto-sandwich", "mix-box-bowl", "margherita"] },
];

/** The house series: four from the cold bar, four from the kitchen, each photograph whole in one frame ratio. No plates, no cut-outs, nothing over the pictures. */
export function HouseSeries() {
  return (
    <section aria-labelledby="house-h" data-reveal className="bg-cream-2 py-20 lg:py-28">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-8">
        <div className="mb-12 grid gap-6 md:grid-cols-2 md:items-end">
          <h2 id="house-h" data-r className="font-display text-[clamp(2.25rem,1.5rem+2.4vw,3.75rem)] leading-[0.98] font-extrabold tracking-[-0.04em]">The House Series</h2>
          <p data-r className="max-w-md text-lg leading-relaxed md:justify-self-end">
            Four from the cold bar, four from the kitchen. What leaves the counter most.
          </p>
        </div>

        <div className="space-y-12">
          {ROWS.map((row) => (
            <ul key={row.label} aria-label={row.label} className="grid grid-cols-2 gap-x-4 gap-y-8 md:gap-x-6 lg:grid-cols-4">
              {row.slugs.map((slug) => (
                <li key={slug} data-r>
                  <figure className="group">
                    <div className="relative aspect-[4/5] overflow-hidden bg-white">
                      <Image
                        src={dishSrc(slug)}
                        alt={PICS[slug].title}
                        fill
                        sizes="(min-width: 1024px) 22vw, 46vw"
                        className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover:scale-[1.03]"
                      />
                    </div>
                    <figcaption className="mt-3">
                      <p className="font-display text-lg leading-tight font-extrabold tracking-[-0.02em]">{PICS[slug].title}</p>
                      <p className="mt-1 text-espresso-2/80">{PICS[slug].note}</p>
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
