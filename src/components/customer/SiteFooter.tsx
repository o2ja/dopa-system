import Image from "next/image";
import Link from "next/link";
import { hoursLabel } from "./hours";
import type { BranchDTO } from "./types";

const explore = [["/menu", "Menu"], ["/#story", "Our story"], ["/#visit", "Visit"], ["/careers", "Careers"]];
const link = "inline-flex min-h-10 items-center text-cream/70 transition-colors hover:text-cream focus-visible:outline-2 focus-visible:outline-cream";

export function SiteFooter({ branches = [] }: { branches?: BranchDTO[] }) {
  return (
    <footer className="relative overflow-hidden bg-charcoal text-cream">
      <div aria-hidden className="doodles-light pointer-events-none absolute inset-0 opacity-[0.05]" />
      <div className="relative mx-auto grid w-full max-w-7xl gap-12 px-4 pt-16 pb-10 md:grid-cols-[1.3fr_1fr_1fr] md:px-8">
        <div>
          <Image src="/images/brand/logo-snacks-light.png" alt="Dopa, coffee corner and snacks" width={154} height={112} className="h-28 w-auto" />
          <p className="mt-6 max-w-xs text-sm leading-relaxed text-cream/60">Specialty coffee, a cold bar and an all-day kitchen. Two cafés inside the University of Jordan, one daily dose.</p>
        </div>
        <div>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-sand">Find us</h2>
          <ul className="space-y-4 text-sm">
            {branches.map((b) => (
              <li key={b.id}>
                <p className="font-medium text-cream">{b.name}</p>
                <p className="text-cream/60">{b.address}</p>
                <p className="tabular text-cream/60">{hoursLabel(b.hours)}</p>
              </li>
            ))}
          </ul>
        </div>
        <nav aria-label="Footer">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-sand">Explore</h2>
          <ul className="text-sm">
            {explore.map(([href, label]) => (
              <li key={href}><Link href={href} className={link}>{label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="relative mx-auto flex w-full max-w-7xl flex-wrap justify-between gap-2 border-t border-cream/10 px-4 py-6 text-xs text-cream/45 md:px-8">
        <span>© {new Date().getFullYear()} Dopa Coffee Corner &amp; Snacks</span>
        <span>Amman, Jordan</span>
      </div>
    </footer>
  );
}
