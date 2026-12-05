import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { PHONE, PHONE_LABEL, placeOf } from "./Brand";
import { hoursLabel } from "./hours";
import type { BranchDTO } from "./types";

const explore = [["/menu", "Menu"], ["/#story", "Our story"], ["/#visit", "Visit"], ["/careers", "Careers"]];
const link = "inline-flex min-h-10 items-center text-cream/80 transition-colors hover:text-cream focus-visible:outline-2 focus-visible:outline-cream";

/** The close: an invitation, the branches and links, then the name cropped by the bottom edge. */
export function SiteFooter({ branches = [] }: { branches?: BranchDTO[] }) {
  return (
    <footer className="relative overflow-hidden bg-espresso-2 text-cream">
      <div className="mx-auto grid w-full max-w-7xl gap-12 px-4 pt-20 pb-12 md:px-8 lg:grid-cols-[1.4fr_1fr_0.6fr] lg:pt-28">
        <div>
          <p className="max-w-[18ch] font-display text-[clamp(2.25rem,1.2rem+3.6vw,4.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">Come make someone&rsquo;s day.</p>
          <Link href="/careers" className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-cream px-7 font-semibold text-espresso-2 transition-[background-color,transform] hover:bg-stone active:scale-[0.98]">
            Baristas, kitchen &amp; shift leads <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="space-y-5">
          {branches.map((b) => (
            <div key={b.id}>
              <p className="font-semibold text-cream">{placeOf(b).title}</p>
              <p className="text-cream/75">{placeOf(b).line}</p>
              <p className="tabular text-cream/75">{hoursLabel(b.hours)}</p>
            </div>
          ))}
          <a href={`tel:${PHONE}`} className="tabular inline-flex min-h-10 items-center font-semibold text-cream underline-offset-4 hover:underline">{PHONE_LABEL}</a>
        </div>
        <nav aria-label="Footer">
          <ul>
            {explore.map(([href, label]) => (
              <li key={href}><Link href={href} className={link}>{label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="mx-auto flex w-full max-w-7xl flex-wrap justify-between gap-2 px-4 text-sm text-cream/60 md:px-8">
        <span>© {new Date().getFullYear()} Dopa Coffee Corner &amp; Snacks</span>
        <span>University of Jordan, Amman</span>
      </div>
      <p aria-hidden className="pointer-events-none -mb-[0.24em] mt-2 translate-y-[2%] text-center font-display text-[31vw] leading-[0.8] font-black tracking-[-0.06em] whitespace-nowrap text-cream/95 select-none">
        dopa
      </p>
    </footer>
  );
}
