import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { ORDERING_PAUSED_TEXT, type OrderStatus, type OrderSource, type PaymentMethod } from "@/types";
import type { BranchDTO, CategoryDTO, ItemDTO, OrderDTO } from "./types";

const branchDTO = (b: BranchDTO): BranchDTO => ({
  id: b.id,
  slug: b.slug,
  name: b.name,
  address: b.address,
  phone: b.phone,
  hours: b.hours,
  isOpen: b.isOpen,
  onlineOrderingEnabled: b.onlineOrderingEnabled,
  orderingPausedMessage: b.orderingPausedMessage || ORDERING_PAUSED_TEXT,
  cashEnabled: b.cashEnabled,
  cliqEnabled: b.cliqEnabled,
  cardEnabled: b.cardEnabled,
  showMenuImages: b.showMenuImages,
  cliqAlias: b.cliqAlias,
  cliqName: b.cliqName,
  tableCount: b.tableCount,
});

// Public menu + branch data is cached; every write that changes it (admin menu/branches, POS 86) calls menuChanged().
const MENU_TAG = "menu";
export const menuChanged = () => revalidateTag(MENU_TAG, { expire: 0 });

export async function getBranches() {
  "use cache";
  cacheTag(MENU_TAG);
  cacheLife("hours");
  const rows = await db.branch.findMany({ where: { isActive: true }, orderBy: { slug: "asc" } }); // unlaunched branches stay off the site
  return rows.map(branchDTO);
}

const itemInclude = {
  variants: { orderBy: { sortOrder: "asc" } },
  modifierGroups: { orderBy: { sortOrder: "asc" }, include: { modifiers: { where: { isAvailable: true }, orderBy: { id: "asc" } } } },
} as const;

const itemDTO = (
  m: {
    id: string; name: string; nameAr: string; description: string; basePrice: number; isPopular: boolean; image: string | null;
    variants: ItemDTO["variants"];
    modifierGroups: ItemDTO["groups"];
  },
  available: boolean,
): ItemDTO => ({
  id: m.id,
  name: m.name,
  nameAr: m.nameAr,
  description: /^one\s*size$/i.test(m.description.trim()) ? "" : m.description, // import placeholder, not copy
  basePrice: m.basePrice,
  isPopular: m.isPopular,
  image: m.image,
  available,
  variants: m.variants.map((v) => ({ id: v.id, name: v.name, price: v.price, isDefault: v.isDefault })),
  groups: m.modifierGroups.map((g) => ({
    id: g.id, name: g.name, minSelect: g.minSelect, maxSelect: g.maxSelect,
    modifiers: g.modifiers.map((x) => ({ id: x.id, name: x.name, price: x.price })),
  })),
});

export async function getMenu(slug: string) {
  "use cache";
  cacheTag(MENU_TAG);
  cacheLife("hours");
  const branch = await db.branch.findUnique({
    where: { slug, isActive: true },
    include: { availability: { where: { isAvailable: false } } },
  });
  if (!branch) return null;
  const soldOut = new Set(branch.availability.map((a) => a.itemId));
  const cats = await db.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { items: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, include: itemInclude } },
  });
  const categories: CategoryDTO[] = cats
    .filter((c) => c.items.length)
    .map((c) => ({ id: c.id, name: c.name, nameAr: c.nameAr, station: c.items[0].station, items: c.items.map((m) => itemDTO(m, !soldOut.has(m.id))) }));
  return { branch: branchDTO(branch), categories };
}

export async function getPopularItems() {
  const rows = await db.menuItem.findMany({
    where: { isActive: true, isPopular: true },
    orderBy: { sortOrder: "asc" },
    take: 8,
    include: itemInclude,
  });
  return rows.map((m) => itemDTO(m, true));
}

/** Customer-safe projection: no phone, name, receipt or internal ids beyond the order id itself. */
export async function getCustomerOrder(id: string): Promise<OrderDTO | null> {
  const o = await db.order.findUnique({ where: { id }, include: { items: true, branch: true } });
  if (!o) return null;
  return {
    id: o.id,
    number: o.number,
    status: o.status as OrderStatus,
    source: o.source as OrderSource,
    paymentMethod: o.paymentMethod as PaymentMethod,
    tableNumber: o.tableNumber,
    pickupTime: o.pickupTime?.toISOString() ?? null,
    isInStore: o.isInStore,
    rejectReason: o.rejectReason,
    total: o.total,
    branch: { name: o.branch.name, phone: o.branch.phone, slug: o.branch.slug },
    items: o.items.map((i) => ({
      name: i.name,
      variantName: i.variantName,
      modifiers: (JSON.parse(i.modifiers || "[]") as { name: string }[]).map((m) => m.name),
      quantity: i.quantity,
      lineTotal: i.lineTotal,
      notes: i.notes,
    })),
  };
}
