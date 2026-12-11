// Imports the final menu workbook (dopa-corner-complete-menu-final-v4.xlsx):
//   "Full Menu (POS Ready)": # | Category (EN) | Category (AR) | POS Station | Item Name (EN) | Item Name (AR) | Size | Price (JOD) | Price (Fils) | ...
//   "Modifiers & Add-ons":   Group (EN) | Group (AR) | Option (EN) | Option (AR) | Applies To | Extra Price (JOD) | ...
//   npm run menu:import -- [file.xlsx] [--replace] [--dry-run]
// Safe to re-run: categories match by name, items by category + name, modifier groups by name, modifiers by group + name.
// Medium/Large rows become one item with sizes. Modifier prices are set on first import only (later edits in Admin win).
// --replace hides items that are not in the file (nothing is deleted: orders keep their history).
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import readXlsxFile from "read-excel-file/node";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--")) ?? "dopa-corner-complete-menu-final-v4.xlsx";
const STATIONS = ["coffee", "kitchen", "pizza"];
const SIZES = ["One Size", "Medium", "Large"];
const PIZZA_LARGE_EXTRA = 1500; // fils: every Large pizza is Medium + 1.50 JOD

// "Applies To" in the modifiers sheet -> menu categories. Breakfast sandwiches are left out of the meal upgrade on purpose.
const APPLIES_TO: Record<string, string[]> = {
  "Cold & Hot Drinks": ["Iced Coffee", "Hot Drinks", "Daily Drinks", "Frappe", "Matcha"],
  "Burgers & Sandwiches": ["Chicken Burgers", "Beef Burgers", "Sandwiches"],
};

// Best-sellers on the POS "Popular" tab, as "Category|Item". Applied when an item is first created only,
// so a re-import never overrides what was toggled in Admin > Menu.
export const POPULAR = new Set([
  "Iced Coffee|Iced Spanish Latte", "Iced Coffee|Iced Latte", "Iced Coffee|Iced Pistachio Latte", "Hot Drinks|Hot Spanish Latte",
  "Daily Drinks|Turkish Coffee", "Hot Drinks|Karak Tea", "Mojito|Dopa Mojito",
  "Pizza|Margherita Pizza", "Pizza|Pepperoni Pizza", "Pizza|Dopa Pizza",
  "Manakeesh|Zaatar & Cheese", "Manakeesh|Chicken & Kashkaval",
  "Sandwiches|Zinger Sandwich", "Beef Burgers|Dopa Smash Burger", "Appetizers|Cheese Fries",
]);

type Item = { category: string; categoryAr: string; name: string; nameAr: string; station: string; variants: { name: string; price: number }[]; price: number };
type Group = { name: string; maxSelect: number; categories: string[]; modifiers: { name: string; price: number }[] };

const cell = (c: unknown) => String(c ?? "").trim();
const fils = (jod: unknown, f: unknown) => (cell(f) ? Math.round(Number(f)) : Math.round(Number(jod) * 1000));

async function parse() {
  const sheets = await readXlsxFile(file);
  const sheet = (name: string) => {
    const s = sheets.find((x) => x.sheet === name);
    assert.ok(s, `sheet "${name}" is missing`);
    return s.data;
  };

  const [head, ...rows] = sheet("Full Menu (POS Ready)");
  assert.deepEqual(head.slice(1, 9).map(cell), ["Category (EN)", "Category (AR)", "POS Station", "Item Name (EN)", "Item Name (AR)", "Size", "Price (JOD)", "Price (Fils)"], "unexpected menu columns");
  const items = new Map<string, Item>();
  let rowCount = 0;
  rows.forEach((row, i) => {
    if (row.every((c) => cell(c) === "")) return;
    rowCount++;
    const [category, categoryAr, station, name, nameAr, size] = row.slice(1, 7).map(cell);
    const price = fils(row[7], row[8]);
    assert.ok(category && name && price > 0 && STATIONS.includes(station) && SIZES.includes(size), `row ${i + 2} is invalid: ${row.join(" | ")}`);
    const key = `${category}\n${name}`;
    const item = items.get(key) ?? { category, categoryAr, name, nameAr, station, variants: [], price };
    assert.ok(size !== "One Size" ? !item.variants.some((v) => v.name === size) : !items.has(key), `row ${i + 2}: duplicate ${name} (${size})`);
    if (size !== "One Size") item.variants.push({ name: size, price });
    item.price = Math.min(item.price, price);
    items.set(key, item);
  });

  const [, ...modRows] = sheet("Modifiers & Add-ons");
  const groups = new Map<string, Group>();
  modRows.forEach((row, i) => {
    if (row.every((c) => cell(c) === "")) return;
    const [group, , option, , appliesTo] = row.slice(0, 5).map(cell);
    const categories = APPLIES_TO[appliesTo];
    assert.ok(group && option && categories, `modifier row ${i + 2} is invalid: ${row.join(" | ")}`);
    const g = groups.get(group) ?? { name: group, maxSelect: 1, categories, modifiers: [] };
    g.modifiers.push({ name: option, price: fils(row[5], row[6]) });
    groups.set(group, g);
  });

  return { items: [...items.values()], groups: [...groups.values()], rowCount };
}

async function main() {
  const { items, groups, rowCount } = await parse();
  const categories = [...new Set(items.map((i) => i.category))];

  // Self-checks against the workbook's own promises (Summary sheet: 218 rows, 187 items, 22 categories).
  const missing = [...POPULAR].filter((k) => !items.some((i) => `${i.category}|${i.name}` === k));
  assert.equal(missing.length, 0, `POPULAR names not in the sheet: ${missing.join(", ")}`);
  const pizzas = items.filter((i) => i.category === "Pizza");
  for (const p of pizzas) {
    const [m, l] = ["Medium", "Large"].map((n) => p.variants.find((v) => v.name === n)?.price);
    assert.ok(m && l === m + PIZZA_LARGE_EXTRA, `${p.name}: Large must be Medium + 1.50 JOD`);
  }
  for (const g of groups) for (const c of g.categories) assert.ok(categories.includes(c), `${g.name} applies to unknown category ${c}`);
  console.log(`${file}: ${rowCount} rows, ${categories.length} categories, ${items.length} items (${pizzas.length} pizzas), ${groups.length} modifier groups`);
  if (args.includes("--dry-run")) return;

  const db = new PrismaClient();
  try {
    await db.$transaction(
      async (tx) => {
        const groupIds = new Map<string, { id: string }[]>(); // category -> its modifier groups
        for (const [sortOrder, g] of groups.entries()) {
          const group = (await tx.modifierGroup.findFirst({ where: { name: g.name } })) ?? (await tx.modifierGroup.create({ data: { name: g.name, minSelect: 0, maxSelect: g.maxSelect, sortOrder } }));
          for (const m of g.modifiers)
            if (!(await tx.modifier.count({ where: { groupId: group.id, name: m.name } }))) await tx.modifier.create({ data: { ...m, groupId: group.id } });
          for (const c of g.categories) groupIds.set(c, [...(groupIds.get(c) ?? []), { id: group.id }]);
        }

        const kept: string[] = [];
        for (const [sortOrder, name] of categories.entries()) {
          const first = items.find((i) => i.category === name)!;
          const kind = first.station === "coffee" ? "coffee" : "restaurant";
          const category = await tx.category.upsert({ where: { name }, create: { name, nameAr: first.categoryAr, kind, sortOrder }, update: { nameAr: first.categoryAr, kind, sortOrder } });
          const set = groupIds.get(name) ?? [];
          for (const [order, i] of items.filter((x) => x.category === name).entries()) {
            const data = { nameAr: i.nameAr, station: i.station, basePrice: i.price, sortOrder: order, isActive: true };
            const existing = await tx.menuItem.findUnique({ where: { categoryId_name: { categoryId: category.id, name: i.name } }, select: { id: true } });
            // A new row for an item that lived under an old category name keeps its photo, description and popular flag.
            const prev = existing ? null : await tx.menuItem.findFirst({ where: { name: i.name }, orderBy: { createdAt: "desc" }, select: { image: true, description: true, isPopular: true } });
            const { id } = existing
              ? await tx.menuItem.update({ where: { id: existing.id }, data: { ...data, modifierGroups: { set } } })
              : await tx.menuItem.create({
                  data: {
                    ...data, modifierGroups: { connect: set }, categoryId: category.id, name: i.name, image: prev?.image ?? null, description: prev?.description ?? "",
                    isPopular: POPULAR.has(`${name}|${i.name}`) || !!prev?.isPopular,
                  },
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
      { timeout: 120_000 },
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
