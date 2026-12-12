import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendToPrinter, writeDebug } from "./printer.js";
import { renderJob } from "./receipt-renderer.js";
import { createServer } from "./server.js";

const envFile = path.join(path.dirname(fileURLToPath(import.meta.url)), ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const { API_BASE_URL, BRANCH_ID, BRIDGE_SECRET } = process.env;
const DRY_RUN = process.env.DRY_RUN === "true";
const POLL_MS = 2000;
const MAX_BACKOFF_MS = 30_000;

if (!API_BASE_URL || !BRANCH_ID || !BRIDGE_SECRET) {
  console.error("Missing config. Copy .env.example to .env and set API_BASE_URL, BRANCH_ID and BRIDGE_SECRET.");
  process.exit(1);
}

const log = (...a) => console.log(new Date().toISOString(), ...a);
// x-branch-id scopes every call server-side: this PC only ever sees and reports its own branch's jobs.
// x-bridge-version 2 = can lay out the full Z-report; the server holds those back from older bridges.
const headers = { "x-bridge-secret": BRIDGE_SECRET, "x-branch-id": BRANCH_ID, "x-bridge-version": "2", "content-type": "application/json" };
const api = (p, init) => fetch(`${API_BASE_URL.replace(/\/+$/, "")}${p}`, { ...init, headers, signal: AbortSignal.timeout(8000) });

const ENV_IP = { coffee: process.env.COFFEE_PRINTER_IP, kitchen: process.env.KITCHEN_PRINTER_IP, pizza: process.env.PIZZA_PRINTER_IP, cashier: process.env.CASHIER_PRINTER_IP };
const printerIp = (station, branch) => ENV_IP[station] || branch[`${station}PrinterIp`] || "";

async function fetchPending() {
  const res = await api("/api/print-jobs/pending");
  if (res.status === 400) throw new Error(`Server does not know branch "${BRANCH_ID}": check BRANCH_ID in .env`);
  if (res.status === 401) throw new Error("401 from server: BRIDGE_SECRET does not match (or is unset on the server)");
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  return res.json();
}

async function report(id, status, errorMessage) {
  const res = await api(`/api/print-jobs/${id}`, { method: "PATCH", body: JSON.stringify({ status, errorMessage }) });
  if (!res.ok) throw new Error(`PATCH ${id} answered ${res.status}`);
}

// Jobs printed but whose "printed" report failed (API blip). Never print these twice.
const printedNotReported = new Set();

let branch = {}; // printer IPs from the last poll, used when .env leaves one empty

async function print(job) {
  const out = renderJob(job);
  if (DRY_RUN) return log(`DRY_RUN ${job.station}/${job.jobType} ->`, await writeDebug(job, out));
  const ip = printerIp(job.station, branch);
  if (!ip) throw new Error(`No IP set for the ${job.station} printer`);
  // MOCK_ORDER_TAG (simulator only): prefix the order number as text so the dashboard can label the job. Real printers would print it.
  const tag = process.env.MOCK_ORDER_TAG === "true" && job.payload?.orderNumber != null;
  await sendToPrinter(ip, tag ? Buffer.concat([Buffer.from(`#${job.payload.orderNumber}
`), out.bytes]) : out.bytes);
  log(`printed ${job.station}/${job.jobType} on ${ip}`);
}

async function handle(job) {
  try {
    if (!printedNotReported.has(job.id)) {
      await print(job);
      printedNotReported.add(job.id);
    }
    await report(job.id, "printed");
    printedNotReported.delete(job.id);
  } catch (err) {
    log(`job ${job.id} failed:`, err.message);
    if (printedNotReported.has(job.id)) throw err; // printed already, only the report failed: retry the report
    await report(job.id, "failed", err.message).catch((e) => log("could not report failure:", e.message));
  }
}

let running = true;
let wake;
const sleep = (ms) =>
  new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    wake = () => (clearTimeout(t), resolve());
  });

// A Windows service must never die on a Wi-Fi blip: log stray errors and keep polling.
process.on("unhandledRejection", (e) => log("unhandled rejection (ignored):", e?.message ?? e));
process.on("uncaughtException", (e) => log("uncaught exception (ignored):", e?.message ?? e));

process.on("SIGINT", () => {
  log("SIGINT: finishing the current job, then stopping...");
  running = false;
  wake?.();
});

log(`Print bridge for branch "${BRANCH_ID}" -> ${API_BASE_URL}${DRY_RUN ? " (DRY_RUN: nothing is sent to printers)" : ""}`);

const HTTP_PORT = Number(process.env.BRIDGE_HTTP_PORT || 9110);
const allowedOrigins = (process.env.ALLOWED_ORIGINS || API_BASE_URL)
  .split(",")
  .filter((s) => s.trim())
  .map((s) => new URL(s.trim()).origin);
const server = createServer({ allowedOrigins, print: (job) => print({ ...job, id: job.id ?? "local" }) });
server.on("error", (err) => log(`local HTTP server unavailable (${err.message}); polling continues`));
server.listen(HTTP_PORT, "127.0.0.1", () => log(`Local print endpoint http://localhost:${HTTP_PORT}/print for ${allowedOrigins.join(", ")}`));

let backoff = POLL_MS;
while (running) {
  try {
    const pending = await fetchPending();
    branch = pending.branch;
    const { jobs } = pending;
    backoff = POLL_MS;
    for (const job of jobs) {
      if (!running) break;
      await handle(job);
    }
    await sleep(POLL_MS);
  } catch (err) {
    // exponential backoff with jitter, capped at 30s; resets on the first good poll
    backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
    const wait = Math.round(backoff * (0.8 + Math.random() * 0.4));
    log(`API unreachable or erroring (${err.message}). Retrying in ${(wait / 1000).toFixed(1)}s`);
    await sleep(wait);
  }
}
server.close();
log("Stopped.");
