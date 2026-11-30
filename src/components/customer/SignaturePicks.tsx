"use client";

import { formatJOD } from "@/lib/money";
import { AddButton, useOrdering } from "./ordering";
import { fromPrice, type BranchDTO, type ItemDTO } from "./types";

export function SignaturePicks({ branch, picks }: { branch: BranchDTO; picks: (ItemDTO & { category: string })[] }) {
  const { choose, sheet } = useOrdering(branch);
  return (
    <>
      <ul className="grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {picks.map((item, i) => {
          const { price, from } = fromPrice(item);
          return (
            <li key={item.id} data-r className="flex min-h-64 flex-col justify-between bg-card p-6 transition-colors hover:bg-paper-2 md:p-8">
              <div>
                <div className="flex items-baseline justify-between gap-3 text-sm text-muted">
                  <span className="tabular font-display text-3xl text-sand">{String(i + 1).padStart(2, "0")}</span>
                  <span className="uppercase tracking-[0.14em]">{item.category}</span>
                </div>
                <h3 className="mt-6 font-display text-2xl font-medium leading-tight tracking-tight">{item.name}</h3>
                {item.description && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{item.description}</p>}
              </div>
              <div className="mt-6 flex items-center justify-between gap-3">
                <span className="tabular font-semibold">{from && <span className="me-1.5 text-sm font-normal text-muted">from</span>}{formatJOD(price)}</span>
                {branch.isOpen && <AddButton item={item} onChoose={choose} />}
              </div>
            </li>
          );
        })}
      </ul>
      {sheet}
    </>
  );
}
