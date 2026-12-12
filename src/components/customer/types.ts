import type { OrderSource, OrderStatus, PaymentMethod } from "@/types";

export interface BranchDTO {
  id: string;
  slug: string;
  name: string;
  address: string;
  phone: string;
  hours: string;
  isOpen: boolean;
  onlineOrderingEnabled: boolean;
  orderingPausedMessage: string;
  cashEnabled: boolean;
  cliqEnabled: boolean;
  cardEnabled: boolean;
  showMenuImages: boolean;
  cliqAlias: string;
  cliqName: string;
  tableCount: number;
}

export interface ModifierDTO {
  id: string;
  name: string;
  price: number;
}

export interface GroupDTO {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  modifiers: ModifierDTO[];
}

export interface VariantDTO {
  id: string;
  name: string;
  price: number;
  isDefault: boolean;
}

export interface ItemDTO {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  basePrice: number;
  isPopular: boolean;
  image: string | null;
  available: boolean;
  variants: VariantDTO[];
  groups: GroupDTO[];
}

export interface CategoryDTO {
  id: string;
  name: string;
  nameAr: string;
  station: string; // coffee | kitchen | pizza: the prep station of its items, used for ?section= menus
  items: ItemDTO[];
}

export interface OrderDTO {
  id: string;
  number: number;
  status: OrderStatus;
  source: OrderSource;
  paymentMethod: PaymentMethod;
  tableNumber: number | null;
  pickupTime: string | null;
  isInStore: boolean;
  rejectReason: string | null;
  total: number;
  branch: { name: string; phone: string; slug: string };
  items: { name: string; variantName: string | null; modifiers: string[]; quantity: number; lineTotal: number; notes: string | null }[];
}

// ?section= deep links (the counter QR codes in Admin > QR codes). Values are prep stations.
export const SECTIONS = [
  { id: "all", label: "All" },
  { id: "coffee", label: "Drinks" },
  { id: "kitchen", label: "Food" },
  { id: "pizza", label: "Pizza & Manakeesh" },
] as const;
export type Section = (typeof SECTIONS)[number]["id"];
export const toSection = (v: unknown): Section => SECTIONS.find((s) => s.id === v)?.id ?? "all";

/** The website takes orders only while the branch is open and online ordering is on (DB switches, Admin > Branches). */
export const canOrder = (b: BranchDTO) => b.isOpen && b.onlineOrderingEnabled;

export const TERMINAL_STATUSES: OrderStatus[] = ["completed", "rejected", "cancelled"];

export const defaultVariant = (item: ItemDTO) => item.variants.find((v) => v.isDefault) ?? item.variants[0];

export function fromPrice(item: ItemDTO) {
  if (!item.variants.length) return { price: item.basePrice, from: false };
  const prices = item.variants.map((v) => v.price);
  const min = Math.min(...prices);
  return { price: min, from: prices.some((p) => p !== min) };
}

export const isSimple = (item: ItemDTO) => item.variants.length <= 1 && item.groups.length === 0;
