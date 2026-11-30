import Link from "next/link";

const links = [["/", "Home"], ["/menu", "Menu"], ["/#about", "About"], ["/#visit", "Visit"]];

export function SiteFooter() {
  return (
    <footer className="bg-navy text-paper">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-8 text-sm text-paper/70 md:px-8">
        <span className="font-display text-xl text-paper">Dopa Cafe</span>
        <span>Amman, Jordan</span>
        <nav aria-label="Footer" className="flex flex-wrap">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center px-3 hover:text-paper focus-visible:outline-2 focus-visible:outline-paper">{label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
