/** Branded Dopa product shots (public/images/showcase) and the menu photography (public/images/menu). */
export const SHOTS = [
  { slug: "iced-latte", title: "Iced Spanish Latte", note: "Condensed milk, double shot, slow swirl." },
  { slug: "iced-americano", title: "Iced Americano", note: "Two shots over clear ice. Nothing to hide." },
  { slug: "caramel-cloud", title: "Caramel Cloud", note: "Whipped cream, caramel and a dark drizzle." },
  { slug: "peach-iced-tea", title: "Peach Iced Tea", note: "Brewed in house, fresh peach and mint." },
  { slug: "iced-cappuccino", title: "Iced Cappuccino", note: "Cold foam, cinnamon dust." },
  { slug: "matcha-cloud", title: "Matcha Cloud", note: "Seasonal: ceremonial matcha under cream." },
] as const;

export type ShotSlug = (typeof SHOTS)[number]["slug"];

/** Menu photography. `cut` = background removed (transparent webp); `scene` = keep the photo's own setting. */
export const DISHES = {
  "dopa-box": { cut: true, scene: false },
  "dynamite-box": { cut: true, scene: true },
  "buffalo-box": { cut: true, scene: false },
  "mix-box": { cut: false, scene: true },
  "margherita": { cut: true, scene: false },
  "fettuccine-alfredo": { cut: true, scene: false },
  "creamy-penne": { cut: true, scene: false },
  "pesto-sandwich": { cut: true, scene: false },
  "zaatar-cheese": { cut: false, scene: true },
  "mix-cheese-manakeesh": { cut: false, scene: true },
  "dopa-mojito": { cut: true, scene: false },
  "strawberry-mojito": { cut: true, scene: false },
  "blueberry-bubble": { cut: true, scene: false },
  "blueberry-smoothie": { cut: true, scene: false },
  "mango-passion-smoothie": { cut: true, scene: false },
  "iced-matcha": { cut: true, scene: false },
} as const;

export type DishSlug = keyof typeof DISHES;

/** Cut-out when there is one (sits on our own paper), otherwise the photo. */
export const dishSrc = (slug: DishSlug) => `/images/menu/${slug}${DISHES[slug].cut ? "-cut" : ""}.webp`;
export const scenePhoto = (slug: DishSlug) => `/images/menu/${slug}.webp`;
export const shotSrc = (slug: ShotSlug, cutout = false) => `/images/showcase/${slug}${cutout ? "-cutout.webp" : ".jpg"}`;

// [category, item name] → picture. Only items that really look like the photo; everything else gets no picture rather than a wrong one.
const MATCH: [RegExp, RegExp, string][] = [
  [/^boxes$/i, /^dopa box/i, dishSrc("dopa-box")],
  [/^boxes$/i, /^dynamite box/i, dishSrc("dynamite-box")],
  [/^boxes$/i, /^buffalo box/i, dishSrc("buffalo-box")],
  [/^boxes$/i, /^mix box/i, dishSrc("mix-box")],
  [/^pizza$/i, /^margherita/i, dishSrc("margherita")],
  [/^pasta$/i, /^fettuccine alfredo/i, dishSrc("fettuccine-alfredo")],
  [/^sandwiches$/i, /^pesto sandwich/i, dishSrc("pesto-sandwich")],
  [/^manakeesh$/i, /^za.?atar with cheese/i, dishSrc("zaatar-cheese")],
  [/^manakeesh$/i, /^mix cheese/i, dishSrc("mix-cheese-manakeesh")],
  [/^mojito$/i, /^dopa$/i, dishSrc("dopa-mojito")],
  [/^mojito$/i, /^stra?wberry$/i, dishSrc("strawberry-mojito")],
  [/^dopa bubble$/i, /^blueberry/i, dishSrc("blueberry-bubble")],
  [/^smoothies$/i, /^(blueberry|mix berries)/i, dishSrc("blueberry-smoothie")],
  [/^smoothies$/i, /^mango and passion/i, dishSrc("mango-passion-smoothie")],
  [/^iced drinks$/i, /^iced americano/i, shotSrc("iced-americano")],
  [/^iced drinks$/i, /^iced (spanish )?latte$/i, shotSrc("iced-latte")],
  [/^iced drinks$/i, /^iced (caramel|salted caramel|frappuccino)/i, shotSrc("caramel-cloud")],
  [/^daily drinks$/i, /ice tea$/i, shotSrc("peach-iced-tea")],
];

/** An uploaded item photo wins; otherwise a matching house photo; otherwise null. */
export function photoFor(item: { name: string; image?: string | null }, category = "") {
  if (item.image) return item.image;
  const name = item.name.trim();
  const hit = MATCH.find(([c, re]) => (!category || c.test(category.trim())) && re.test(name));
  return hit ? hit[2] : null;
}

/** True for the transparent cut-outs, which need a ground of our own instead of object-cover. */
export const isCutout = (src: string) => src.endsWith("-cut.webp") || src.endsWith("-cutout.webp");
