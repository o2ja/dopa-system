// End-to-end smoke test against a running server: node scripts/smoke.mjs [baseUrl]
// Mutates the DB (opens a shift, creates orders) — run on a dev DB, then `npm run db:seed` to reset.
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const B = process.argv[2] ?? "http://localhost:3000";
const SECRET = process.env.BRIDGE_SECRET ?? "dev-bridge-secret";
const PASS = process.env.STAFF_PASSWORD;
const db = new PrismaClient();
let staff = {}; // staff cookie header, set after login when the gate is on
const isStaffPath = (p) => /^\/(pos|admin|api\/(pos|admin|shifts))(\/|\?|$)/.test(p) || p === "/api/upload";
const j = async (path, init = {}) => {
  const r = await fetch(B + path, { ...init, headers: { "content-type": "application/json", ...(isStaffPath(path) ? staff : {}), ...init.headers } });
  const body = await r.json().catch(() => null);
  return { status: r.status, body };
};

assert.equal((await fetch(B + "/login")).status, 200, "/login");
const mf = await fetch(B + "/manifest.json");
assert.equal(mf.status, 200, "manifest");
const manifest = await mf.json();
assert.deepEqual([manifest.name, manifest.start_url, manifest.scope], ["Dopa POS", "/pos", "/pos"], "manifest is POS only");
assert.ok(!(await (await fetch(B + "/")).text()).includes('rel="manifest"'), "public site is not installable");

if (PASS) {
  let r = await fetch(B + "/pos", { redirect: "manual" });
  assert.equal(r.status, 307, "/pos gated");
  assert.match(r.headers.get("location") ?? "", /\/login/);
  r = await fetch(B + "/api/pos/queue?branchId=branch-1");
  assert.equal(r.status, 401, "staff api gated");
  const login = (password) => fetch(B + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) });
  assert.equal((await login(PASS + "x")).status, 401, "wrong password");
  r = await login(PASS);
  assert.equal(r.status, 200, "login");
  const cookie = r.headers.getSetCookie().find((c) => c.startsWith("dopa_staff="));
  assert.ok(cookie, "dopa_staff cookie set");
  assert.ok(!cookie.includes(PASS), "cookie is not the raw password");
  staff = { cookie: cookie.split(";")[0] };
  console.log("gate ok");
}

for (const p of ["/", "/b/branch-1?table=5", "/b/branch-2", "/pos", "/pos?branch=branch-1", "/admin", "/admin/menu", "/admin/branches", "/admin/qr"]) {
  const r = await fetch(B + p, { headers: isStaffPath(p) ? staff : {} });
  assert.equal(r.status, 200, p);
}
console.log("pages ok");

const branch = await db.branch.findUniqueOrThrow({ where: { slug: "branch-1" } });
const latte = await db.menuItem.findFirstOrThrow({ where: { name: "Spanish Latte" }, include: { variants: true } });
const pizza = await db.menuItem.findFirstOrThrow({ where: { name: "Margherita Pizza" }, include: { modifierGroups: { include: { modifiers: true } } } });
const coldBrew = await db.menuItem.findFirstOrThrow({ where: { name: "Cold Brew" } });
const thin = pizza.modifierGroups[0].modifiers.find((m) => m.name === "Thin");
const large = latte.variants.find((v) => v.name === "Large");
const items = [
  { menuItemId: latte.id, variantId: large.id, quantity: 2 },
  { menuItemId: pizza.id, modifierIds: [thin.id], quantity: 1 },
];

// Shift (reuse if one is open)
let { body: cur } = await j(`/api/shifts?branchId=${branch.id}`);
let shift = cur.shift;
if (!shift) shift = (await j("/api/shifts", { method: "POST", body: JSON.stringify({ branchId: branch.id, cashierName: "Smoke", openingFloat: 50000 }) })).body.shift;
assert.ok(shift?.id, "shift open");

// POS cash order -> coffee + pizza tickets + receipt with drawer
let r = await j("/api/pos/orders", { method: "POST", body: JSON.stringify({ branchId: branch.id, paymentMethod: "cash", items }) });
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.equal(r.body.total, 2 * large.price + 5500, "server-side price");
const jobs = await db.printJob.findMany({ where: { orderId: r.body.id } });
assert.deepEqual(jobs.map((x) => x.station).sort(), ["cashier", "coffee", "pizza"]);
assert.ok(jobs.find((x) => x.station === "cashier").openCashDrawer, "drawer on cash");
console.log("pos split print ok");

// POS orders skip Incoming; the till prints them itself, failures fall back to the polled queue
assert.equal((await db.order.findUnique({ where: { id: r.body.id } })).status, "preparing");
assert.ok(!(await j(`/api/pos/queue?branchId=${branch.id}`)).body.orders.some((o) => o.id === r.body.id), "pos order not in incoming");
r = await j("/api/pos/orders", { method: "POST", body: JSON.stringify({ branchId: branch.id, paymentMethod: "cash", items, localPrint: true }) });
const [a, b] = r.body.jobs.map((x) => x.id);
const bridge = { headers: { "x-bridge-secret": SECRET } };
const queued = async () => (await j(`/api/print-jobs/pending?branchId=branch-1`, bridge)).body.jobs.map((x) => x.id);
assert.ok(!(await queued()).includes(a), "held while the till prints");
await db.printJob.updateMany({ where: { status: "pending" }, data: { status: "printed" } }); // the queue returns 20 at most
assert.equal((await j("/api/pos/print-jobs", { method: "POST", body: JSON.stringify({ printed: [a], failed: [b] }) })).status, 200);
assert.deepEqual([(await queued()).includes(a), (await queued()).includes(b)], [false, true], "only the failed job is queued");
console.log("local print + fallback ok");

// 86'd item rejected
r = await j("/api/orders", { method: "POST", body: JSON.stringify({ branchId: branch.id, source: "qr", tableNumber: 3, paymentMethod: "cash", items: [{ menuItemId: coldBrew.id, quantity: 1 }] }) });
assert.equal(r.status, 400, "86 blocks");

// Public orders are Card / Visa only; pickup is not printed until staff accept it
const pickup = { branchId: branch.id, source: "pickup", customerName: "Sara", customerPhone: "0791234567", pickupTime: new Date(Date.now() + 3600e3).toISOString(), items };
for (const paymentMethod of ["cash", "cliq"])
  assert.equal((await j("/api/orders", { method: "POST", body: JSON.stringify({ ...pickup, paymentMethod }) })).status, 400, `${paymentMethod} refused`);
r = await j("/api/orders", { method: "POST", body: JSON.stringify({ ...pickup, paymentMethod: "card" }) });
assert.equal(r.status, 201, JSON.stringify(r.body));
const pickupId = r.body.id;
assert.equal(await db.printJob.count({ where: { orderId: pickupId } }), 0, "no print before accept");
r = await j(`/api/pos/queue?branchId=${branch.id}`);
assert.equal(r.body.orders.find((o) => o.id === pickupId)?.status, "received", "pickup in incoming");
r = await j(`/api/pos/orders/${pickupId}`, { method: "PATCH", body: JSON.stringify({ status: "preparing" }) });
assert.equal(r.status, 200, JSON.stringify(r.body));
const pj = await db.printJob.findMany({ where: { orderId: pickupId } });
assert.equal(pj.length, 3);
assert.ok(!pj.find((x) => x.station === "cashier").openCashDrawer, "card never opens drawer");
console.log("pickup accept ok");

// Bridge auth + report
assert.equal((await j(`/api/print-jobs/pending?branchId=branch-1`)).status, 401, "bridge auth");
r = await j(`/api/print-jobs/${pj[0].id}`, { method: "PATCH", headers: { "x-bridge-secret": SECRET }, body: JSON.stringify({ status: "printed" }) });
assert.equal(r.status, 200);

// Uploads are staff only and sniff real image bytes
const png = () => { const f = new FormData(); f.append("file", new Blob([Buffer.from("89504e470d0a1a0a", "hex")], { type: "image/png" }), "m.png"); return f; };
if (PASS) assert.equal((await fetch(B + "/api/upload", { method: "POST", body: png() })).status, 401, "upload gated");
const up = await (await fetch(B + "/api/upload", { method: "POST", body: png(), headers: staff })).json();
assert.equal((await fetch(B + up.url)).status, 200, "menu image served");
console.log("bridge + upload ok");

// Z-report
r = await j(`/api/shifts/${shift.id}`);
assert.equal(r.status, 200);
assert.ok(r.body.sales.cash >= 2 * large.price + 5500, "cash in z-report");
console.log("z-report ok\nALL SMOKE TESTS PASSED");
await db.$disconnect();
