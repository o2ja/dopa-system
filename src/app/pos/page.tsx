import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { openShift, posMenu } from "@/app/api/pos/_lib";
import BranchPicker from "@/components/pos/BranchPicker";
import PosApp from "@/components/pos/PosApp";

export default async function PosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/pos");
  const sp = await searchParams;
  const branches = await db.branch.findMany({ orderBy: { createdAt: "asc" } });

  // Cashiers are pinned to their own branch; owners and managers pick one.
  const locked = user.role === "CASHIER";
  const slug = locked ? branches.find((b) => b.id === user.branchId)?.slug : typeof sp.branch === "string" ? sp.branch : undefined;
  const branch = branches.find((b) => b.slug === slug);
  if (branch) {
    const [initialShift, initialMenu] = await Promise.all([openShift(branch.id), posMenu(branch.id)]);
    return (
      <PosApp
        userName={user.name}
        locked={locked}
        initialShift={initialShift}
        initialMenu={initialMenu}
        branch={{ id: branch.id, slug: branch.slug, name: branch.name, cliqAlias: branch.cliqAlias, cliqName: branch.cliqName, tableCount: branch.tableCount }}
      />
    );
  }
  if (locked) return <p className="grid h-full place-items-center p-6 text-center text-wine">This account has no branch assigned. Ask an owner to set one in Admin &gt; Users.</p>;
  return <BranchPicker auto={!sp.change} branches={branches.map((b) => ({ slug: b.slug, name: b.name, address: b.address }))} />;
}
