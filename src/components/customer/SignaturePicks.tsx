"use client";

import Image from "next/image";
import { formatJOD } from "@/lib/money";
import { AddButton, useOrdering } from "./ordering";
import { photoFor } from "./showcase";
import { fromPrice, type BranchDTO, type ItemDTO } from "./types";

export function SignaturePicks({ branch, picks }: { branch: BranchDTO; picks: (ItemDTO & { category: string })[] }) {
  const { choose, sheet } = useOrdering(branch);
  return (
    <>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {picks.map((item, i) => {
          const { price, from } = fromPrice(item);
          const photo = photoFor(item);
          return (
            <li key={item.id} data-r className="group flex flex-col overflow-hidden rounded-card border border-espresso/10 bg-card transition-[box-shadow,transform] duration-300 hover:shadow-lift motion-safe:hover:-translate-y-1">
              <div className="relative aspect-[4/3] overflow-hidden bg-espresso">
                {photo ? (
                  <Image src={photo} alt="" fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="object-cover object-[50%_55%] transition-transform duration-700 motion-safe:group-hover:scale-[1.04]" />
                ) : (
                  <>
                    <div aria-hidden className="doodles-light absolute inset-0 opacity-[0.14]" />
                    <span aria-hidden className="absolute bottom-4 left-6 font-display text-7xl font-medium text-cream/90">{String(i + 1).padStart(2, "0")}</span>
                  </>
                )}
                <span className="absolute top-4 left-4 rounded-full bg-cream/90 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-espresso-2 backdrop-blur-sm">{item.category}</span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <h3 className="font-display text-2xl font-medium leading-tight tracking-tight">{item.name}</h3>
                  {item.description && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{item.description}</p>}
                </div>
                <div className="mt-6 flex items-center justify-between gap-3">
                  <span className="tabular font-semibold">{from && <span className="me-1.5 text-sm font-normal text-muted">from</span>}{formatJOD(price)}</span>
                  {branch.isOpen && <AddButton item={item} onChoose={choose} />}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {sheet}
    </>
  );
}
