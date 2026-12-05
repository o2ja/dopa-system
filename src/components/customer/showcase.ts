/** Branded Dopa product shots (public/images/showcase) and the house photographs (public/images/house). */
export const SHOTS = [
  { slug: "iced-latte", title: "Iced Spanish Latte", note: "Condensed milk, double shot, slow swirl." },
  { slug: "iced-americano", title: "Iced Americano", note: "Two shots over clear ice. Nothing to hide." },
  { slug: "caramel-cloud", title: "Caramel Cloud", note: "Whipped cream, caramel and a dark drizzle." },
  { slug: "peach-iced-tea", title: "Peach Iced Tea", note: "Brewed in house, fresh peach and mint." },
  { slug: "iced-cappuccino", title: "Iced Cappuccino", note: "Cold foam, cinnamon dust." },
  { slug: "matcha-cloud", title: "Matcha Cloud", note: "Seasonal: ceremonial matcha under cream." },
] as const;

export type ShotSlug = (typeof SHOTS)[number]["slug"];

/**
 * The house photographs (chosen from public/pics, copied to public/images/house), each shown whole in a frame of one ratio. No cut-outs anywhere.
 * Left out on purpose: IMG_8090 (fettuccine, a fake transparency grid baked in) and IMG_8089 / 8094 / 8095
 * (margherita, dopa box, buffalo box: rough cut-outs on white). Those items fall back to their name tile.
 */
export const PICS = {
  "dynamite-box": { title: "Dynamite Box", note: "Loaded fries, dynamite sauce and a snow of parmesan." },
  "mix-box": { title: "Mix Box", note: "Built in the bowl, eaten on the walk to class." },
  "zaatar-cheese": { title: "Za’atar with Cheese", note: "Out of the oven, still blistering." },
  "mix-cheese-manakeesh": { title: "Mix Cheese", note: "On the board, still bubbling." },
  "pesto-sandwich": { title: "Pesto Sandwich", note: "Chicken, pesto and tomato, pressed." },
  "creamy-penne": { title: "Creamy Penne", note: "Chicken in a cream sauce, fresh herbs." },
  "blueberry-smoothie": { title: "Mix Berries", note: "Blended to order, a yoghurt swirl." },
  "mango-passion-smoothie": { title: "Mango and Passion Fruit", note: "Thick, cold and bright." },
  "blueberry-bubble": { title: "Blueberry Bubble", note: "Pearls at the bottom, a scoop on top." },
  "iced-matcha": { title: "Iced Matcha", note: "Matcha poured over cold milk." },
  "dopa-mojito": { title: "Dopa Mojito", note: "Mint, lime and crushed ice." },
  "strawberry-mojito": { title: "Strawberry Mojito", note: "Fresh strawberry, mint and lime." },
} as const;

export type DishSlug = keyof typeof PICS;

export const dishSrc = (slug: DishSlug) => `/images/house/${slug}.jpg`;
export const shotSrc = (slug: ShotSlug) => `/images/showcase/${slug}.jpg`;

// [category, item name] → picture. Only items that really look like the photo; everything else gets no picture rather than a wrong one.
const MATCH: [RegExp, RegExp, string][] = [
  [/^boxes$/i, /^dynamite box/i, dishSrc("dynamite-box")],
  [/^boxes$/i, /^mix box/i, dishSrc("mix-box")],
  [/^pasta$/i, /^creamy penne/i, dishSrc("creamy-penne")],
  [/^sandwiches$/i, /^pesto sandwich/i, dishSrc("pesto-sandwich")],
  [/^manakeesh$/i, /^za.?atar with cheese/i, dishSrc("zaatar-cheese")],
  [/^manakeesh$/i, /^mix cheese/i, dishSrc("mix-cheese-manakeesh")],
  [/^mojito$/i, /^dopa$/i, dishSrc("dopa-mojito")],
  [/^mojito$/i, /^stra?wberry$/i, dishSrc("strawberry-mojito")],
  [/^dopa bubble$/i, /^blueberry/i, dishSrc("blueberry-bubble")],
  [/^smoothies$/i, /^(blueberry|mix berries)/i, dishSrc("blueberry-smoothie")],
  [/^smoothies$/i, /^mango and passion/i, dishSrc("mango-passion-smoothie")],
  [/^iced drinks$/i, /^iced matcha/i, dishSrc("iced-matcha")],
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

