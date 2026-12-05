import Image from "next/image";
import { scenePhoto, shotSrc } from "./showcase";

const PANELS = [
  { src: scenePhoto("dynamite-box"), title: "Dynamite Box", note: "Loaded fries, dynamite sauce, parmesan snow." },
  { src: shotSrc("iced-latte"), title: "Iced Spanish Latte", note: "Condensed milk, double shot, slow swirl." },
  { src: scenePhoto("zaatar-cheese"), title: "Za’atar & Cheese", note: "Straight off the oven floor." },
  { src: shotSrc("caramel-cloud"), title: "Caramel Cloud", note: "Whipped cream and a dark drizzle." },
  { src: scenePhoto("mix-box"), title: "Mix Box", note: "Built in the bowl, eaten on the walk to class." },
  { src: shotSrc("matcha-cloud"), title: "Matcha Cloud", note: "Ceremonial matcha under cream." },
];
const GROW = [5, 2, 3, 2, 3, 2];

/**
 * The house series: one folded band of photographs, edge to edge, in unequal slices.
 * Hover (or focus) a slice and it opens while the others give way; phones get unequal pairs instead.
 */
export function HouseSeries() {
  return (
    <section aria-labelledby="house-h" data-reveal className="bg-espresso-2 pt-24 pb-16 text-cream lg:pt-32 lg:pb-20">
      <div className="mx-auto mb-12 grid w-full max-w-7xl gap-6 px-4 md:grid-cols-[1fr_1fr] md:items-end md:px-8">
        <h2 id="house-h" data-r className="font-display text-[clamp(2.5rem,1.4rem+4vw,5rem)] font-extrabold leading-[0.92] tracking-[-0.045em]">The house series</h2>
        <p data-r className="max-w-md text-lg leading-relaxed text-cream/80 md:justify-self-end">
          What leaves the counter most, shot the way it arrives: loaded boxes, manakeesh from the oven and the cold bar&rsquo;s regulars.
        </p>
      </div>

      {/* Desktop: one band, flex-grow slices that open on hover */}
      <ul data-r className="group/band hidden h-[68svh] max-h-[46rem] min-h-[30rem] md:flex">
        {PANELS.map((p, i) => (
          <li
            key={p.title}
            tabIndex={0}
            style={{ flexGrow: GROW[i] }}
            className="group/p relative basis-0 overflow-hidden outline-none transition-[flex-grow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:!grow-[6] focus-visible:!grow-[6]"
          >
            <Image src={p.src} alt={p.title} fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover transition-transform duration-[1.2s] ease-out motion-safe:group-hover/p:scale-[1.04]" />
            <div className="absolute inset-x-0 bottom-0 bg-espresso-2/85 p-5 opacity-0 transition-opacity duration-500 group-hover/p:opacity-100 group-focus-visible/p:opacity-100">
              <p className="font-display text-xl font-extrabold tracking-tight">{p.title}</p>
              <p className="mt-1 text-sm text-cream/80">{p.note}</p>
            </div>
            {i === 0 && (
              <p className="absolute top-0 left-0 bg-navy px-5 py-4 font-display text-2xl leading-tight font-extrabold tracking-tight group-hover/band:opacity-0">
                Made here,<br />every day
              </p>
            )}
          </li>
        ))}
      </ul>

      {/* Phones: unequal pairs, 64/36 then 36/64 */}
      <ul className="flex flex-wrap md:hidden">
        {PANELS.map((p, i) => (
          <li key={p.title} className={`relative h-[30svh] overflow-hidden ${(i % 2 === 0) === (Math.floor(i / 2) % 2 === 0) ? "w-[64%]" : "w-[36%]"}`}>
            <Image src={p.src} alt={p.title} fill sizes="64vw" className="object-cover" />
            <p className="absolute inset-x-0 bottom-0 bg-espresso-2/80 px-4 py-2 text-sm font-semibold">{p.title}</p>
          </li>
        ))}
      </ul>

      <p className="mx-auto mt-5 w-full max-w-7xl px-4 text-cream/70 md:px-8">Six of the regulars. The full kitchen and cold bar are on the menu.</p>
    </section>
  );
}
