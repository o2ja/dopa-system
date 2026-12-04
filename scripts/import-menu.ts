// Imports dopa_menu_pos.xlsx (columns: category, name_en, name_ar, price JOD, station, notes).
//   npm run menu:import -- [file.xlsx] [--replace] [--dry-run]
// Safe to re-run: items are matched by category + name. "X (Small)" / "X (Large)" rows become one item
// with sizes. --replace hides items that are not in the file (nothing is deleted).
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import readXlsxFile from "read-excel-file/node";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--")) ?? "dopa_menu_pos.xlsx";
const STATIONS = ["coffee", "kitchen", "pizza", "cashier"];
const MEAL_FILS = 1000; // notes column: "For Meal Add 1JD"
// The sheet has no Arabic category column; menu categories are bilingual on the site, POS and receipts.
const CATEGORY_AR: Record<string, string> = {
  "Iced Drinks": "مشروبات مثلجة", "Hot Drinks": "مشروبات ساخنة", Smoothies: "سموذي", "Daily Drinks": "مشروبات يومية",
  Mojito: "موهيتو", "Mojito Sugar Free, Gluten Free": "موهيتو خالٍ من السكر والغلوتين", "Energy Mix": "مشروبات الطاقة",
  "Dopa Bubble": "دوبا بابل", Juices: "عصائر", "Chicken Burger": "برغر دجاج", "Beef Burger": "برغر لحم", Boxes: "بوكسات",
  Sandwiches: "سندويشات", Breakfast: "فطور", Manakeesh: "مناقيش", Pizza: "بيتزا", Italian: "إيطالي", Salads: "سلطات",
  Pasta: "باستا", Appetizers: "مقبلات",
};

// Best-sellers shown on the POS "Popular" tab, as "Category|Item". Applied when an item is first created only,
// so a re-import never overrides what an owner toggled in Admin > Menu. Live DB was set to the same list on 2026-12-04.
export const POPULAR = new Set([
  "Iced Drinks|Iced Spanish Latte", "Iced Drinks|Iced Latte", "Iced Drinks|Iced Pistachio Latte", "Hot Drinks|Spanish Latte",
  "Daily Drinks|Turkish Coffee", "Daily Drinks|Karak Tea", "Mojito|Dopa",
  "Pizza|Margherita Pizza", "Pizza|Pepperoni Pizza", "Pizza|Dopa Pizza",
  "Manakeesh|Za’atar with Cheese", "Manakeesh|Chicken and Kashkawan",
  "Sandwiches|Zinger Sandwich", "Beef Burger|Dopa Smash Burger", "Appetizers|Cheese Fries",
]);

type Item = { category: string; name: string; nameAr: string; station: string; description: string; variants: { name: string; price: number }[]; price: number };

async function parse() {
  const [first] = await readXlsxFile(file);
  const [header, ...rows] = first.data;
  assert.deepEqual(header.slice(0, 6), ["category", "name_en", "name_ar", "price", "station", "notes"], "unexpected columns");

  const items = new Map<string, Item>();
  rows.forEach((row, i) => {
    if (row.every((c) => c == null || c === "")) return;
    const [category, en, ar, price, station, notes] = row.slice(0, 6).map((c) => String(c ?? "").trim());
    const fils = Math.round(Number(price) * 1000);
    assert.ok(category && en && fils > 0 && STATIONS.includes(station), `row ${i + 2} is invalid: ${row.join(" | ")}`);

    const size = en.match(/\s*\((Small|Medium|Large)\)$/);
    const name = size ? en.slice(0, size.index) : en;
    const key = `${category}\n${name}`;
    const item = items.get(key) ?? {
      category,
      name,
      nameAr: size ? ar.replace(/\s*\((صغير|وسط|كبير)\)$/, "") : ar,
      station,
      // the notes column repeats the size for sized rows ("Large (L)", "Small | Dark/White")
      description: size ? notes.replace(/^(Small|Medium|Large)(\s*\([SML]\))?(\s*\|\s*)?/, "") : notes,
      variants: [],
      price: fils,
    };
    assert.ok(size || !items.has(key), `row ${i + 2}: duplicate item ${en}`);
    if (size) item.variants.push({ name: size[1], price: fils });
    else if (/meal add/i.test(notes)) item.variants.push({ name: "Regular", price: fils }, { name: "Meal", price: fils + MEAL_FILS });
    item.price = Math.min(item.price, fils);
    items.set(key, item);
  });
  return [...items.values()];
}

async function main() {
  const items = await parse();
  const missing = [...POPULAR].filter((k) => !items.some((i) => `${i.category}|${i.name}` === k));
  assert.equal(missing.length, 0, `POPULAR names not in the sheet: ${missing.join(", ")}`);
  const categories = [...new Set(items.map((i) => i.category))];
  console.log(`${file}: ${categories.length} categories, ${items.length} items, ${items.reduce((n, i) => n + i.variants.length, 0)} sizes`);
  if (args.includes("--dry-run")) return;

  const db = new PrismaClient();
  try {
    await db.$transaction(
      async (tx) => {
        const kept: string[] = [];
        for (const [sortOrder, name] of categories.entries()) {
          const kind = items.find((i) => i.category === name)!.station === "coffee" ? "coffee" : "restaurant";
          const nameAr = CATEGORY_AR[name] ?? "";
          const category = await tx.category.upsert({ where: { name }, create: { name, nameAr, kind, sortOrder }, update: { nameAr, kind, sortOrder } });
          for (const [order, i] of items.filter((x) => x.category === name).entries()) {
            const data = { nameAr: i.nameAr, description: i.description, station: i.station, basePrice: i.price, sortOrder: order, isActive: true };
            const { id } = await tx.menuItem.upsert({
              where: { categoryId_name: { categoryId: category.id, name: i.name } },
              create: { ...data, categoryId: category.id, name: i.name, isPopular: POPULAR.has(`${name}|${i.name}`) },
              update: data,
            });
            kept.push(id);
            await tx.variant.deleteMany({ where: { itemId: id } });
            await tx.variant.createMany({ data: i.variants.map((v, n) => ({ ...v, itemId: id, sortOrder: n, isDefault: n === 0 })) });
          }
        }
        if (args.includes("--replace")) {
          const { count } = await tx.menuItem.updateMany({ where: { id: { notIn: kept }, isActive: true }, data: { isActive: false } });
          console.log(`hid ${count} items that are not in the file`);
        }
      },
      { timeout: 60_000 },
    );
    console.log("imported");
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
