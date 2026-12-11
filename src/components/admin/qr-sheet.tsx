"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { Download, Printer } from "lucide-react";
import { btn, Field, inputCls } from "./ui";

interface QrBranch {
  id: string;
  slug: string;
  name: string;
  tableCount: number;
}

const noopSubscribe = () => () => {};

function Card({ url, branch, label, caption }: { url: string; branch: string; label: string; caption: string }) {
  return (
    <figure className="flex break-inside-avoid flex-col items-center gap-3 border border-dashed border-ink/40 bg-card px-3 py-6 text-center print:bg-white">
      <figcaption className="text-xs text-muted">{branch}</figcaption>
      <QRCodeSVG value={url} size={148} level="M" marginSize={0} fgColor="#2b1d14" bgColor="transparent" className="size-auto max-w-full" />
      <p className="text-2xl font-bold leading-none text-ink">{label}</p>
      <p className="text-xs text-ink-2">{caption}</p>
    </figure>
  );
}

// The four counter codes. `section` deep-links the branch menu (src/components/customer/Menu.tsx SECTIONS).
const MENU_CODES = [
  { section: "pizza", label: "Pizza Menu", caption: "Pizza & Manakeesh" },
  { section: "coffee", label: "Barista Menu", caption: "Coffee & drinks" },
  { section: "kitchen", label: "Restaurant Menu", caption: "Food from the kitchen" },
  { section: "all", label: "Full Menu", caption: "Everything, for the cashier counter" },
] as const;

/** Print-ready PNG: the code at 1024 px on white with its label underneath. */
function MenuCode({ url, label, caption, branch, file }: { url: string; label: string; caption: string; branch: string; file: string }) {
  const qr = useRef<HTMLCanvasElement>(null);
  const download = () => {
    const src = qr.current;
    if (!src) return;
    const out = document.createElement("canvas");
    out.width = 1200;
    out.height = 1480;
    const c = out.getContext("2d")!;
    const font = getComputedStyle(document.body).fontFamily;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, out.width, out.height);
    c.drawImage(src, 88, 88, 1024, 1024);
    c.fillStyle = "#2b1d14";
    c.textAlign = "center";
    c.font = `800 92px ${font}`;
    c.fillText(label, 600, 1250);
    c.font = `500 44px ${font}`;
    c.fillText(branch, 600, 1340);
    const a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = file;
    a.click();
  };
  return (
    <figure className="flex flex-col items-center gap-3 rounded-xl border border-line bg-card p-5 text-center">
      <QRCodeSVG value={url} size={160} level="M" marginSize={0} fgColor="#2b1d14" bgColor="transparent" className="size-auto max-w-full" />
      <QRCodeCanvas ref={qr} value={url} size={1024} level="M" marginSize={2} fgColor="#2b1d14" bgColor="#ffffff" className="hidden" aria-hidden />
      <figcaption>
        <p className="text-lg font-bold leading-tight text-ink">{label}</p>
        <p className="text-xs text-muted">{caption}</p>
      </figcaption>
      <a href={url} target="_blank" rel="noreferrer" className="max-w-full truncate text-xs text-ink-2 underline decoration-line underline-offset-2">
        {url.replace(/^https?:\/\//, "")}
      </a>
      <button className={btn("primary", "w-full")} onClick={download}>
        <Download className="size-4" strokeWidth={1.75} aria-hidden />
        Download PNG
      </button>
    </figure>
  );
}

export function QrSheet({ branches, hidden = [] }: { branches: QrBranch[]; hidden?: string[] }) {
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
  const [custom, setCustom] = useState<string | null>(null);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const base = (custom ?? origin).replace(/\/+$/, "");
  const branch = branches.find((b) => b.id === branchId);

  if (!branch) return <p className="text-sm text-muted">No launched branches yet. Switch one on in Branches &amp; settings.</p>;
  const root = `${base}/b/${branch.slug}`;

  return (
    <>
      <style>{`@media print { @page { size: A4; margin: 10mm } }`}</style>
      <div className="mb-8 grid gap-4 print:hidden sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-end">
        <Field label="Branch">
          <select className={`${inputCls} sm:min-w-44`} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Site address" hint="Encoded into every code. Set your real domain before printing.">
          <input className={inputCls} inputMode="url" value={custom ?? origin} onChange={(e) => setCustom(e.target.value)} placeholder="https://dopa.jo" />
        </Field>
        <button className={btn("primary", "max-lg:w-full sm:col-span-2 lg:col-span-1")} onClick={() => window.print()}>
          <Printer className="size-4" strokeWidth={1.75} aria-hidden />
          Print (A4)
        </button>
      </div>

      {base && (
        <section aria-labelledby="menu-codes" className="mb-12 print:hidden">
          <h2 id="menu-codes" className="text-lg font-semibold">Counter menu codes · {branch.name.replace(/^University of Jordan — /, "")}</h2>
          <p className="mb-4 mt-1 text-sm text-muted">
            Each code opens this branch&apos;s menu on one section; orders stay locked to this branch.
            {hidden.length > 0 && ` Not launched yet (no codes): ${hidden.join(", ")}.`}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {MENU_CODES.map((m) => (
              <MenuCode key={m.section} url={`${root}?section=${m.section}`} label={m.label} caption={m.caption} branch={branch.name} file={`dopa-${branch.slug}-${m.section}-menu-qr.png`} />
            ))}
          </div>
        </section>
      )}

      {base && (
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 print:grid-cols-3">
          <Card url={root} branch={branch.name} label="Menu & order" caption="Scan to browse the menu" />
          {Array.from({ length: branch.tableCount }, (_, i) => i + 1).map((n) => (
            <Card key={n} url={`${root}?table=${n}`} branch={branch.name} label={`Table ${n}`} caption="Scan to order from your table" />
          ))}
        </div>
      )}
    </>
  );
}
