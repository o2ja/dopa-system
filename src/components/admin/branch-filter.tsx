import Link from "next/link";

/** "All branches | A | B" switch; keeps the other query params. Server component. */
export function BranchFilter({ base, branches, current, params = {} }: { base: string; branches: { id: string; name: string }[]; current?: string; params?: Record<string, string> }) {
  const href = (branch?: string) => {
    const q = new URLSearchParams({ ...params, ...(branch && { branch }) }).toString();
    return q ? `${base}?${q}` : base;
  };
  const opts = [[undefined, "All branches"], ...branches.map((b) => [b.id, b.name.replace(/^University of Jordan — /, "")])] as const;
  return (
    <div className="flex flex-wrap rounded-lg border border-line bg-card p-0.5 text-sm" role="group" aria-label="Branch">
      {opts.map(([id, label]) => (
        <Link
          key={id ?? "all"}
          href={href(id)}
          replace
          aria-current={current === id ? "true" : undefined}
          className={`flex min-h-10 items-center rounded-md px-4 transition-colors ${current === id ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
