"use client";

import { Check, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/store/cart";
import { ItemSheet } from "./ItemSheet";
import { canOrder, defaultVariant, isSimple, type BranchDTO, type ItemDTO } from "./types";

/** Quick-add + options sheet shared by the home picks and the /menu browser. Adds go to the branch's cart. */
export function useOrdering(branch: BranchDTO) {
  const add = useCart((s) => s.add);
  const [open, setOpen] = useState<ItemDTO | null>(null);

  const quickAdd = (item: ItemDTO) => {
    const v = defaultVariant(item);
    add(branch.slug, {
      menuItemId: item.id, variantId: v?.id ?? null, modifierIds: [], quantity: 1, notes: "",
      name: item.name, variantName: v?.name ?? null, modNames: [], unitPrice: v?.price ?? item.basePrice,
    });
  };

  const sheet = open && (
    <ItemSheet item={open} canOrder={canOrder(branch)} onAdd={(line) => add(branch.slug, line)} onClose={() => setOpen(null)} />
  );
  return { choose: (item: ItemDTO) => (isSimple(item) ? quickAdd(item) : setOpen(item)), sheet };
}

/** Add button that flips to "Added" briefly so the tap is acknowledged. Items with options open the sheet instead. */
export function AddButton({ item, onChoose }: { item: ItemDTO; onChoose: (i: ItemDTO) => void }) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const simple = isSimple(item);
  return (
    <button
      type="button"
      data-add
      aria-label={simple ? `Add ${item.name} to cart` : `Choose options for ${item.name}`}
      onClick={() => {
        onChoose(item);
        if (!simple) return;
        setDone(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setDone(false), 1200);
      }}
      className={`inline-flex min-h-11 min-w-24 items-center justify-center gap-1.5 rounded-full border ps-3 pe-4 text-sm font-semibold transition-[background-color,color,border-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy active:scale-95 ${done ? "border-navy bg-navy text-cream" : "border-espresso/20 hover:border-navy hover:bg-navy hover:text-cream"}`}
    >
      {done ? <Check className="size-4" /> : <Plus className="size-4" />}
      <span aria-live="polite">{done ? "Added" : simple ? "Add" : "Options"}</span>
    </button>
  );
}
