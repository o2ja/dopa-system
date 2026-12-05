import Link from "next/link";

export interface CategoryCard {
  id: string;
  name: string;
  count: number;
  blurb: string;
}

/** The menu as a poster on a navy field: one section per line, set large, its count and line at the right. Type only, nothing floats over it. */
export function CategoryIndex({ cards }: { cards: CategoryCard[] }) {
  return (
    <ul>
      {cards.map((c) => (
        <li key={c.id} data-r>
          <Link
            href={`/menu?category=${c.id}`}
            className="group grid items-baseline gap-x-8 gap-y-1 py-3 md:grid-cols-[1fr_minmax(14rem,22rem)]"
          >
            <span className="font-display text-[clamp(2rem,1.2rem+2.8vw,3.75rem)] leading-[1.05] font-extrabold tracking-[-0.04em] text-cream transition-[color,transform] duration-300 group-hover:text-stone group-focus-visible:underline motion-safe:group-hover:translate-x-3">
              {c.name}
            </span>
            <span className="pb-2 text-base text-cream/80 md:text-right">
              <span className="tabular font-semibold text-cream">{c.count} items</span> · {c.blurb}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
