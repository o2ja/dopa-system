/** Branded Dopa product shots (public/images/showcase) and which menu items they depict. */
export const SHOTS = [
  { slug: "iced-latte", title: "Iced Spanish Latte", note: "Condensed milk, double shot, slow swirl." },
  { slug: "iced-americano", title: "Iced Americano", note: "Two shots over clear ice. Nothing to hide." },
  { slug: "caramel-cloud", title: "Caramel Cloud", note: "Whipped cream, caramel and a dark drizzle." },
  { slug: "peach-iced-tea", title: "Peach Iced Tea", note: "Brewed in house, fresh peach and mint." },
  { slug: "iced-cappuccino", title: "Iced Cappuccino", note: "Cold foam, cinnamon dust." },
  { slug: "matcha-cloud", title: "Matcha Cloud", note: "Seasonal: ceremonial matcha under cream." },
] as const;

export type ShotSlug = (typeof SHOTS)[number]["slug"];

// Only items that actually look like the photo; everything else shows no picture rather than a wrong one.
const MATCH: [RegExp, ShotSlug][] = [
  [/^iced americano/i, "iced-americano"],
  [/^iced (spanish )?latte/i, "iced-latte"],
  [/^iced (caramel|salted caramel|frappuccino)/i, "caramel-cloud"],
  [/ice tea$/i, "peach-iced-tea"],
];

export const shotSrc = (slug: ShotSlug, cutout = false) => `/images/showcase/${slug}${cutout ? "-cutout.webp" : ".jpg"}`;

/** An uploaded item photo wins; otherwise a matching house shot; otherwise null. */
export function photoFor(item: { name: string; image?: string | null }) {
  if (item.image) return item.image;
  const hit = MATCH.find(([re]) => re.test(item.name.trim()));
  return hit ? shotSrc(hit[1]) : null;
}
