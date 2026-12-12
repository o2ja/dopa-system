// Offline self-test: renders a coffee ticket, a kitchen ticket, a cash receipt and a drawer pulse
// into ./debug-receipts/ (.png shows the paper), checks the ESC/POS bytes and the local HTTP
// server. No printer needed.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { writeDebug } from "./printer.js";
import { money, renderJob } from "./receipt-renderer.js";
import { createServer } from "./server.js";

const base = {
  branchName: "University of Jordan — Faculty of Agriculture",
  orderNumber: 42,
  source: "qr",
  tableNumber: 5,
  customerName: null,
  createdAt: new Date().toISOString(),
  items: [
    { name: "Iced Latte", nameAr: "ايس لاتيه", variant: "Medium", modifiers: ["Oat milk", "Extra shot"], quantity: 2, notes: "No sugar", lineTotal: 6500 },
    { name: "Dopa Mix", nameAr: "دوبا ميكس", variant: null, modifiers: [], quantity: 1, notes: null, lineTotal: 1500 },
    { name: "Croissant", variant: null, modifiers: [], quantity: 1, notes: null, lineTotal: 1750 },
  ],
};

const jobs = [
  { id: "t-coffee", station: "coffee", jobType: "ticket", openCashDrawer: false, payload: { ...base, title: "COFFEE TICKET" } },
  { id: "t-kitchen", station: "kitchen", jobType: "ticket", openCashDrawer: false, payload: { ...base, title: "KITCHEN TICKET", reprint: true } },
  { id: "t-pizza", station: "pizza", jobType: "ticket", openCashDrawer: false, payload: { ...base, title: "PIZZA TICKET", isInStore: true, tableNumber: null } },
  {
    id: "t-card",
    station: "cashier",
    jobType: "receipt",
    openCashDrawer: false,
    payload: { ...base, title: "CUSTOMER RECEIPT", paymentMethod: "card", subtotal: 8250, total: 8250 },
  },
  {
    id: "t-receipt",
    station: "cashier",
    jobType: "receipt",
    openCashDrawer: true,
    payload: { ...base, title: "CUSTOMER RECEIPT", isInStore: true, paymentMethod: "cash", subtotal: 8250, total: 8250 },
  },
  {
    id: "t-zreport",
    station: "cashier",
    jobType: "z_report",
    openCashDrawer: false,
    payload: {
      title: "DOPA CORNER — END OF SHIFT (Z-REPORT)", branchName: "IT & Science", createdAt: base.createdAt, notes: "Till short one coin", variance: "SHORT -0.250", sign: ["Cashier Sign", "Manager/Owner"],
      sections: [
        { title: "SHIFT", rows: [{ k: "Cashier", v: "Sara" }] },
        { title: "SALES BY CATEGORY", head: ["Qty", "JOD"], rows: [{ k: "A category name long enough to wrap on the paper", q: "12", v: "1234.500" }, { k: "Total", q: "12", v: "1234.500", strong: true }] },
      ],
    },
  },
  { id: "t-drawer", station: "cashier", jobType: "open_drawer", openCashDrawer: true, payload: { title: "OPEN DRAWER", items: [] } },
];

for (const job of jobs) {
  const out = renderJob(job);
  const file = await writeDebug(job, out);
  assert.ok(existsSync(file), `missing ${file}`);
  assert.ok(existsSync(file.replace(/\.txt$/, ".bin")), "missing .bin");
  assert.deepEqual([...out.bytes.subarray(0, 2)], [0x1b, 0x40], "must start with ESC @");
  if (job.jobType === "open_drawer") {
    assert.ok(out.bytes.includes(Buffer.from([0x1b, 0x70, 0, 25, 250])), "drawer pulse missing");
    assert.ok(!out.bytes.includes(Buffer.from([0x1d, 0x56, 66, 0])), "drawer-only job must not cut");
  } else {
    assert.ok(out.bytes.includes(Buffer.from([0x1d, 0x56, 66, 0])), "cut missing");
    const cut = out.bytes.indexOf(Buffer.from([0x1d, 0x56, 66, 0]));
    const pulse = out.bytes.indexOf(Buffer.from([0x1b, 0x70, 0, 25, 250]));
    assert.equal(pulse > cut, job.openCashDrawer, "drawer pulse must follow the cut, and only when requested");
  }
  if (job.jobType !== "open_drawer") {
    assert.ok(out.bytes.includes(Buffer.from([0x1d, 0x76, 0x30, 0, 72, 0])), "576-dot raster missing");
    assert.equal(/\d\.\d{3}/.test(out.text), job.jobType !== "ticket", "no prices on prep tickets, 3 decimals");
  }
  assert.equal(/IN-STORE/.test(out.text), !!job.payload.isInStore, "IN-STORE box on in-store orders only");
  if (job.jobType === "z_report") {
    assert.match(out.text, /VARIANCE: SHORT -0\.250/);
    assert.match(out.text, /Manager\/Owner: _+/);
  }
  console.log("ok", file);
}
assert.equal(money(1500), "1.500");

const printed = [];
const server = createServer({ allowedOrigins: ["https://pos.example"], print: async (j) => printed.push(j) });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/print`;
const post = async (origin, body, type = "application/json") =>
  (await fetch(url, { method: "POST", headers: { origin, "content-type": type }, body })).status;
const good = JSON.stringify({ station: "cashier", jobType: "open_drawer" });
const preflight = await fetch(url, { method: "OPTIONS", headers: { origin: "https://pos.example", "access-control-request-private-network": "true" } });
assert.equal(preflight.status, 204);
assert.equal(preflight.headers.get("access-control-allow-origin"), "https://pos.example");
assert.equal(preflight.headers.get("access-control-allow-private-network"), "true");
assert.equal(await post("https://evil.example", good), 403, "foreign origin");
assert.equal(await post("https://pos.example", good, "text/plain"), 415, "must preflight");
assert.equal(await post("https://pos.example", "{"), 400);
assert.equal(await post("https://pos.example", JSON.stringify({ station: "x", jobType: "ticket" })), 400);
assert.equal(await post("https://pos.example", good), 200);
assert.equal(printed.length, 1, "only the allowed request printed");
server.close();
console.log("All render and server checks passed.");
