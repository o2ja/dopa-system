/**
 * The house photographs (public/images/house), shown whole in one frame ratio. Raw drops live in public/pics (gitignored).
 * Products on white are lifted cleanly onto pure white with a soft contact shadow: Margherita (IMG_8102, off terrazzo),
 * Mix Box (IMG_8104, off a baked-in checkerboard), Mango and Passion Fruit (off peach), Iced Matcha (off grey), and the four iced cups from the
 * branded showcase cards (card text dropped). The iced latte is the owner's unbranded IMG_7940. A new picture gets a new filename so no cache serves the old one.
 * Not used: IMG_8090 (baked-in transparency grid), IMG_8094 / 8095 (rough cut-outs), IMG_8103 (stock-site watermark).
 */
export const PICS = {
  "dynamite-box": { title: "Dynamite Box", note: "Loaded fries, dynamite sauce and a snow of parmesan." },
  "mix-box-bowl": { title: "Mix Box", note: "Built in the bowl, eaten on the walk to class." },
  "zaatar-cheese": { title: "Za’atar with Cheese", note: "Out of the oven, still blistering." },
  "mix-cheese-manakeesh": { title: "Mix Cheese", note: "On the board, still bubbling." },
  "pesto-sandwich": { title: "Pesto Sandwich", note: "Chicken, pesto and tomato, pressed." },
  "creamy-penne": { title: "Creamy Penne", note: "Chicken in a cream sauce, fresh herbs." },
  "margherita": { title: "Margherita Pizza", note: "Tomato, mozzarella and basil, stone-baked." },
  "blueberry-smoothie": { title: "Mix Berries", note: "Blended to order, a yoghurt swirl." },
  "mango-passion-white": { title: "Mango and Passion Fruit", note: "Thick, cold and bright." },
  "blueberry-bubble": { title: "Blueberry Bubble", note: "Pearls at the bottom, a scoop on top." },
  "iced-latte": { title: "Iced Latte", note: "Double shot over cold milk, cinnamon on the foam." },
  "iced-americano-white": { title: "Iced Americano", note: "Two shots over clear ice." },
  "caramel-cloud-white": { title: "Caramel Cloud", note: "Whipped cream, caramel and a dark drizzle." },
  "peach-iced-tea-white": { title: "Peach Iced Tea", note: "Brewed in house, fresh peach and mint." },
  "iced-matcha-white": { title: "Iced Matcha", note: "Matcha poured over cold milk." },
  "dopa-mojito": { title: "Dopa Mojito", note: "Mint, lime and crushed ice." },
  "strawberry-mojito": { title: "Strawberry Mojito", note: "Fresh strawberry, mint and lime." },
} as const;

export type DishSlug = keyof typeof PICS;

export const dishSrc = (slug: DishSlug) => `/images/house/${slug}.jpg`;

// [category, item name] → picture. Only items that really look like the photo; everything else gets no picture rather than a wrong one.
const MATCH: [RegExp, RegExp, string][] = [
  [/^boxes$/i, /^dynamite box/i, dishSrc("dynamite-box")],
  [/^boxes$/i, /^mix box/i, dishSrc("mix-box-bowl")],
  [/^pasta$/i, /^creamy penne/i, dishSrc("creamy-penne")],
  [/^sandwiches$/i, /^pesto sandwich/i, dishSrc("pesto-sandwich")],
  [/^pizza$/i, /^margherita/i, dishSrc("margherita")],
  [/^manakeesh$/i, /^za.?atar with cheese/i, dishSrc("zaatar-cheese")],
  [/^manakeesh$/i, /^mix cheese/i, dishSrc("mix-cheese-manakeesh")],
  [/^mojito$/i, /^dopa$/i, dishSrc("dopa-mojito")],
  [/^mojito$/i, /^stra?wberry$/i, dishSrc("strawberry-mojito")],
  [/^dopa bubble$/i, /^blueberry/i, dishSrc("blueberry-bubble")],
  [/^smoothies$/i, /^(blueberry|mix berries)/i, dishSrc("blueberry-smoothie")],
  [/^smoothies$/i, /^mango and passion/i, dishSrc("mango-passion-white")],
  [/^iced drinks$/i, /^iced matcha/i, dishSrc("iced-matcha-white")],
  [/^iced drinks$/i, /^iced americano/i, dishSrc("iced-americano-white")],
  [/^iced drinks$/i, /^iced (spanish )?latte$/i, dishSrc("iced-latte")],
  [/^iced drinks$/i, /^iced (caramel|salted caramel|frappuccino)/i, dishSrc("caramel-cloud-white")],
  [/^daily drinks$/i, /ice tea$/i, dishSrc("peach-iced-tea-white")],
];

/** An uploaded item photo wins; otherwise a matching house photo; otherwise null. */
export function photoFor(item: { name: string; image?: string | null }, category = "") {
  if (item.image) return item.image;
  const name = item.name.trim();
  const hit = MATCH.find(([c, re]) => (!category || c.test(category.trim())) && re.test(name));
  return hit ? hit[2] : null;
}

