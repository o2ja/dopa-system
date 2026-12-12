import type { PrintPayload, ZReportPayload } from "@/types";
import { api } from "./api";

export interface LocalJob {
  id: string;
  station: string;
  jobType: string;
  openCashDrawer: boolean;
  payload: PrintPayload | ZReportPayload;
}

const BRIDGE = "http://localhost:9110/print"; // print-bridge on this till (BRIDGE_HTTP_PORT)

/**
 * Prints through the bridge on this machine. Whatever fails (no bridge here, e.g. an iPad, or a printer
 * error) is released to the server queue. Returns how many jobs fell back.
 * If this tab dies midway, the server releases the jobs by itself after a minute.
 */
export async function printNow(jobs: LocalJob[]) {
  const results = await Promise.all(
    jobs.map((job) =>
      fetch(BRIDGE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(job), signal: AbortSignal.timeout(15_000) }).then(
        (r) => r.ok,
        () => false,
      ),
    ),
  );
  const printed = jobs.filter((_, i) => results[i]).map((j) => j.id);
  const failed = jobs.filter((_, i) => !results[i]).map((j) => j.id);
  await api("/api/pos/print-jobs", { printed, failed }).catch(() => {});
  return failed.length;
}

/**
 * Z-report: this till's bridge, else the queue (an iPad: the branch PC picks it up within seconds).
 * False when nothing printed it in time; the job stays queued, so the paper still comes out once the bridge is back.
 */
export async function printZ(job: LocalJob) {
  if (!(await printNow([job]))) return true;
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const { status } = await api<{ status: string }>(`/api/pos/print-jobs?id=${job.id}`).catch(() => ({ status: "" }));
    if (status === "printed") return true;
    if (status === "failed") return false;
  }
  return false;
}
