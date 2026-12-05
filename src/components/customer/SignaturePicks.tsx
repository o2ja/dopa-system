"use client";

import Image from "next/image";
import { formatJOD } from "@/lib/money";
import { AddButton, useOrdering } from "./ordering";
import { isCutout, photoFor } from "./showcase";
import { fromPrice, type BranchDTO, type ItemDTO } from "./types";

// Each plate takes one of the three house colours, in turn, so the row reads as a set.
const PLATES = ["bg-stone", "bg-navy", "bg-cream-2", "bg-espresso", "bg-stone", "bg-navy-2"];

export function SignaturePicks({ branch, picks }: { branch: BranchDTO; picks: (ItemDTO & { category: string })[] }) {
  const { choose, sheet } = useOrdering(branch);
  return (
    <>
      <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {picks.map((item, i) => {
          const { price, from } = fromPrice(item);
          const photo = photoFor(item, item.category);
          const plate = PLATES[i % PLATES.length];
          const dark = /navy|espresso/.test(plate);
          return (
            <li key={item.id} data-r className="group flex flex-col">
              <div className={`relative aspect-[4/5] overflow-hidden ${plate}`}>
                {photo && isCutout(photo) ? (
                  <Image src={photo} alt="" fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="object-contain p-[12%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover:-translate-y-2 motion-safe:group-hover:scale-[1.04]" />
                ) : photo ? (
                  <Image src={photo} alt="" fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="object-cover object-[50%_80%] transition-transform duration-700 motion-safe:group-hover:scale-[1.04]" />
                ) : (
                  // No photograph: the item's name set as the picture, with the mark, in the plate's colours.
                  <div aria-hidden className="absolute inset-0 flex flex-col justify-between p-7">
                    <Image src={`/images/brand/logo-mark-${dark ? "light" : "dark"}.png`} alt="" width={56} height={58} className="w-12 opacity-90" />
                    <span className={`font-display text-[clamp(2.5rem,1.5rem+3vw,3.75rem)] leading-[0.9] font-extrabold tracking-[-0.045em] lowercase ${dark ? "text-cream" : "text-espresso"}`}>{item.name}</span>
                  </div>
                )}
                <span className={`absolute top-4 left-4 px-3 py-1.5 text-sm font-semibold ${dark ? "bg-cream text-navy" : "bg-navy text-cream"}`}>{item.category}</span>
              </div>
              <div className="flex flex-1 flex-col justify-between pt-5">
                <div>
                  <h3 className="font-display text-2xl font-extrabold leading-tight tracking-[-0.025em]">{item.name}</h3>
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
