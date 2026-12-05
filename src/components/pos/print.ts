import type { PrintPayload } from "@/types";
import { api } from "./api";

export interface LocalJob {
  id: string;
  station: string;
  jobType: string;
  openCashDrawer: boolean;
  payload: PrintPayload;
}

export const BRIDGE = "http://localhost:9110/print"; // print-bridge on this till (BRIDGE_HTTP_PORT)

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
