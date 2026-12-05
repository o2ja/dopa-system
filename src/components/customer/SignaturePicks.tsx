"use client";

import Image from "next/image";
import { formatJOD } from "@/lib/money";
import { AddButton, useOrdering } from "./ordering";
import { photoFor } from "./showcase";
import { fromPrice, type BranchDTO, type ItemDTO } from "./types";

// Items with no photograph get a name tile; the tiles take the house colours in turn so a row of them reads as a set.
const PLATES = ["bg-navy", "bg-cream-2", "bg-espresso-2"];

export function SignaturePicks({ branch, picks }: { branch: BranchDTO; picks: (ItemDTO & { category: string })[] }) {
  const { choose, sheet } = useOrdering(branch);
  return (
    <>
      <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {picks.map((item, i) => {
          const { price, from } = fromPrice(item);
          const photo = photoFor(item, item.category);
          const plate = PLATES[i % PLATES.length];
          const dark = plate !== "bg-cream-2";
          return (
            <li key={item.id} data-r className="group flex flex-col">
              <div className={`relative aspect-[4/3] overflow-hidden sm:aspect-square ${plate}`}>
                {photo ? (
                  <Image src={photo} alt="" fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover:scale-[1.03]" />
                ) : (
                  // No photograph: the cup mark alone on a house colour; the name is already right below.
                  <div aria-hidden className="absolute inset-0 grid place-items-center">
                    <Image src={`/images/brand/logo-mark-${dark ? "light" : "dark"}.png`} alt="" width={120} height={124} className="w-[28%] max-w-28 opacity-90" />
                  </div>
                )}
                <span className={`absolute top-4 left-4 px-2.5 py-1 text-[0.8125rem] font-semibold ${photo || !dark ? "bg-navy text-cream" : "bg-cream text-navy"}`}>{item.category}</span>
              </div>
              <div className="flex flex-1 flex-col justify-between pt-5">
                <div>
                  <h3 className="font-display text-xl font-extrabold leading-tight tracking-[-0.02em]">{item.name}</h3>
                  {item.description && <p className="mt-1.5 line-clamp-2 leading-relaxed text-espresso/80">{item.description}</p>}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="tabular text-lg font-semibold">{from && <span className="me-1.5 text-base font-normal text-espresso/70">from</span>}{formatJOD(price)}</span>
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
