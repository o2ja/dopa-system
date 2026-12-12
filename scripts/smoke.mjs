// End-to-end smoke test against a running server: node scripts/smoke.mjs [baseUrl]
// Needs the seeded accounts (npm run db:seed). Mutates the DB (shifts, orders) — dev DB only, `npm run db:seed` to reset.
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const B = process.argv[2] ?? "http://localhost:3000";
const SECRET = process.env.BRIDGE_SECRET ?? "dev-bridge-secret";
const db = new PrismaClient();

const login = async (username, password, remember = true) => {
  const r = await fetch(B + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password, remember }) });
  const set = r.headers.getSetCookie().find((c) => c.startsWith("dopa_session="));
  return { status: r.status, set, cookie: set?.split(";")[0] };
};
const as = (s) => async (path, init = {}) => {
  const r = await fetch(B + path, { redirect: "manual", ...init, headers: { "content-type": "application/json", ...(s && { cookie: s.cookie }), ...init.headers } });
  return { status: r.status, location: r.headers.get("location"), body: await r.json().catch(() => null) };
};
const anon = as(null);

// ---- public + PWA
for (const p of ["/", "/menu", "/menu?branch=it-science", "/careers", "/b/it-science?table=5", "/b/it-science", "/b/it-science?section=pizza", "/login"]) assert.equal((await anon(p)).status, 200, p);
// streamed pages commit 200 before notFound() runs: the body is the 404 page (noindex), same as an unknown slug
for (const s of ["pizza", "coffee", "kitchen", "all"]) assert.match(await (await fetch(`${B}/b/it-science?section=${s}`)).text(), /Margherita Pizza/, `section ${s} renders the menu`);
assert.match(await (await fetch(B + "/b/agriculture")).text(), /NEXT_HTTP_ERROR_FALLBACK;404/, "unlaunched branch is off the site");
const manifest = await (await fetch(B + "/manifest.json")).json();
assert.deepEqual([manifest.start_url, manifest.scope], ["/pos", "/pos"], "manifest is POS only");
assert.ok(manifest.icons.every((i) => i.src.startsWith("/icons/")), "Dopa PNG icons");
assert.ok(!(await (await fetch(B + "/")).text()).includes('rel="manifest"'), "public site is not installable");
console.log("public ok");

// ---- auth + RBAC
assert.match((await anon("/pos")).location ?? "", /\/login/, "/pos gated");
assert.match((await anon("/admin")).location ?? "", /\/login/, "/admin gated");
assert.equal((await anon("/api/pos/queue?branchId=agriculture")).status, 401, "staff api gated");
assert.equal((await login("owner1", "wrong")).status, 401, "wrong password");
assert.equal((await login("nobody", "wrong")).status, 401, "unknown user");

const owner = await login("owner1", "Dopa-Owner1-2026!");
assert.match(owner.set, /HttpOnly/i);
assert.match(owner.set, /SameSite=lax/i);
assert.match(owner.set, /Max-Age=7776000/, "remember = 90-day cookie");
const short = await login("owner2", "Dopa-Owner2-2026!", false);
assert.ok(!/Max-Age/i.test(short.set), "no remember = browser-session cookie");
const superAdmin = await login("superadmin", process.env.SUPER_PASSWORD ?? "Dopa-Super-2026!");
assert.ok(superAdmin.cookie, "super admin signs in (set SUPER_PASSWORD when it differs from the seed)");
const agri = await login("cashier.agriculture", "Dopa-Agri-2026!");
const its = await login("cashier.itscience", "Dopa-ITSci-2026!");
const S = as(superAdmin), O = as(owner), CA = as(agri), CI = as(its);

for (const p of ["/admin", "/admin/users", "/admin/audit", "/admin/menu", "/admin/branches", "/admin/qr", "/admin/shifts"]) assert.equal((await S(p)).status, 200, `super admin ${p}`);
for (const p of ["/admin", "/admin/users", "/admin/audit", "/admin/shifts", "/pos?branch=agriculture"]) assert.equal((await O(p)).status, 200, `owner ${p}`);
for (const p of ["/admin/menu", "/admin/branches", "/admin/qr"]) assert.equal(new URL((await O(p)).location ?? "/x", B).pathname, "/admin", `owner blocked ${p}`);
assert.equal((await O("/api/admin/items", { method: "POST", body: "{}" })).status, 403, "owner menu api blocked");
const superId = (await db.user.findUniqueOrThrow({ where: { username: "superadmin" } })).id;
assert.equal((await O(`/api/admin/users/${superId}`, { method: "PATCH", body: JSON.stringify({ isActive: false }) })).status, 404, "owner can't touch the super admin (answers like a missing user)");
assert.equal((await O("/api/admin/users", { method: "POST", body: JSON.stringify({ name: "X", username: "probe.x", password: "abcdefgh1", role: "SUPER_ADMIN" }) })).status, 400, "owner can't name the super admin role");
for (const page of ["/admin/users", "/admin/audit", "/admin"]) {
  const html = await (await fetch(B + page, { headers: { cookie: owner.cookie } })).text();
  assert.ok(!/super.?admin/i.test(html), `${page}: no trace of the super admin for owners`);
}
assert.equal(new URL((await CA("/admin")).location, B).pathname, "/pos", "cashier bounced from admin");
assert.equal((await CA("/api/admin/items", { method: "POST", body: "{}" })).status, 403);
assert.equal((await CA("/pos")).status, 200, "cashier pos");
assert.equal((await CA("/api/pos/queue?branchId=it-science")).status, 403, "cashier locked to own branch");
assert.equal((await CI("/api/pos/menu?branchId=agriculture")).status, 403, "cashier locked to own branch");
console.log("rbac ok");

// ---- orders on both branches
const pick = async (station) =>
  db.menuItem.findFirstOrThrow({ where: { isActive: true, station, modifierGroups: { none: { minSelect: { gt: 0 } } } }, orderBy: { sortOrder: "asc" } });
const items = [{ menuItemId: (await pick("coffee")).id, quantity: 2 }, { menuItemId: (await pick("kitchen")).id, quantity: 1 }];
const ids = {};
for (const [branchId, C] of [["agriculture", CA], ["it-science", CI]]) {
  let { body } = await C(`/api/shifts?branchId=${branchId}`);
  const shift = body.shift ?? (await C("/api/shifts", { method: "POST", body: JSON.stringify({ branchId, cashierName: "Smoke", openingFloat: 20000 }) })).body.shift;
  assert.ok(shift?.id, `shift ${branchId}`);
  ids[branchId] = [];
  for (const paymentMethod of ["cash", "card", "cliq"]) {
    const r = await C("/api/pos/orders", { method: "POST", body: JSON.stringify({ branchId, paymentMethod, items }) });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    ids[branchId].push(r.body.id);
  }
  const z = await C(`/api/shifts/${shift.id}`);
  assert.ok(z.body.sales.cash > 0 && z.body.sales.card > 0 && z.body.sales.cliq > 0, `z-report ${branchId}`);
  ids[branchId + ":shift"] = shift.id;
}
assert.equal((await CI(`/api/shifts/${ids["agriculture:shift"]}`)).status, 403, "cashier can't read other branch z-report");
assert.equal((await CI(`/api/pos/orders/${ids.agriculture[0]}`, { method: "PATCH", body: JSON.stringify({ status: "ready" }) })).status, 403, "cross-branch order update blocked");
console.log("pos cash/card/cliq ok on both branches");

// ---- print-bridge isolation
const bridge = (branch) => anon("/api/print-jobs/pending", { headers: { "x-bridge-secret": SECRET, ...(branch && { "x-branch-id": branch }) } });
assert.equal((await anon("/api/print-jobs/pending", { headers: { "x-branch-id": "agriculture" } })).status, 401, "bridge secret required");
assert.equal((await bridge(null)).status, 400, "BRANCH_ID required");
const jobOrders = async (b) => new Set((await bridge(b)).body.jobs.map((j) => j.id));
const agriJobs = await db.printJob.findMany({ where: { orderId: { in: ids.agriculture } } });
const itsJobs = await db.printJob.findMany({ where: { orderId: { in: ids["it-science"] } } });
assert.ok(agriJobs.length && itsJobs.length, "jobs created");
const seenAgri = await jobOrders("agriculture");
const seenIts = await jobOrders("it-science");
assert.ok(agriJobs.every((j) => seenAgri.has(j.id)) && !itsJobs.some((j) => seenAgri.has(j.id)), "agriculture bridge sees only agriculture");
assert.ok(itsJobs.every((j) => seenIts.has(j.id)) && !agriJobs.some((j) => seenIts.has(j.id)), "it-science bridge sees only it-science");
const patch = (id, branch) => anon(`/api/print-jobs/${id}`, { method: "PATCH", headers: { "x-bridge-secret": SECRET, "x-branch-id": branch }, body: JSON.stringify({ status: "printed" }) });
assert.equal((await patch(agriJobs[0].id, "it-science")).status, 404, "other branch can't claim the job");
assert.equal((await patch(agriJobs[0].id, "agriculture")).status, 200, "own branch claims the job");
console.log("print isolation ok");

// ---- customer: table QR + pickup paid at the counter, online card off
const pickup = { branchId: "it-science", source: "pickup", customerName: "Sara", customerPhone: "0791234567", pickupTime: new Date(Date.now() + 1800e3).toISOString(), items };
let r = await anon("/api/orders", { method: "POST", body: JSON.stringify({ ...pickup, paymentMethod: "cash" }) });
if (r.status === 400 && /closed|pickup time/i.test(r.body.error)) console.log(`pickup skipped: ${r.body.error}`);
else {
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.redirectUrl, `/order/${r.body.id}`, "no payment redirect");
  assert.equal((await db.order.findUnique({ where: { id: r.body.id } })).status, "received");
}
// in-store: no slot needed, made right away; only a real `true` skips the pickup-time check
const walkIn = { ...pickup, pickupTime: undefined };
r = await anon("/api/orders", { method: "POST", body: JSON.stringify({ ...walkIn, paymentMethod: "cash" }) });
assert.equal(r.status, 400, "ordering ahead still needs a pickup time");
r = await anon("/api/orders", { method: "POST", body: JSON.stringify({ ...walkIn, isInStore: true, tableNumber: 999, paymentMethod: "cash" }) });
assert.equal(r.status, 400, "in-store table number is checked");
r = await anon("/api/orders", { method: "POST", body: JSON.stringify({ ...walkIn, isInStore: true, paymentMethod: "cash" }) });
assert.equal(r.status, 201, JSON.stringify(r.body));
const walked = await db.order.findUnique({ where: { id: r.body.id }, include: { printJobs: true } });
assert.ok(walked.isInStore && Math.abs(walked.pickupTime - walked.createdAt) < 5000, "in-store order is for now");
assert.ok(walked.printJobs.length > 1 && walked.printJobs.every((j) => JSON.parse(j.payload).isInStore), "every ticket carries IN-STORE");
console.log("in-store ok");
r = await anon("/api/orders", { method: "POST", body: JSON.stringify({ branchId: "agriculture", source: "qr", tableNumber: 4, paymentMethod: "cash", items }) });
assert.equal(r.status, 404, "unlaunched branch takes no online orders");
// CliQ: receipt required, held for the cashier (no print), approve prints; card off by default; ordering pause
const qrCliq = { branchId: "it-science", source: "qr", tableNumber: 4, paymentMethod: "cliq", items };
r = await anon("/api/orders", { method: "POST", body: JSON.stringify(qrCliq) });
assert.equal(r.status, 400, "CliQ needs a receipt");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const sendReceipt = async (file) => {
  const fd = new FormData();
  fd.append("order", JSON.stringify(qrCliq));
  fd.append("receipt", file, "receipt.png");
  const res = await fetch(B + "/api/orders", { method: "POST", body: fd });
  return { status: res.status, body: await res.json() };
};
assert.equal((await sendReceipt(new Blob(["not an image"]))).status, 415, "receipt must be a real image");
r = await sendReceipt(new Blob([PNG], { type: "image/png" }));
assert.equal(r.status, 201, JSON.stringify(r.body));
let held = await db.order.findUnique({ where: { id: r.body.id }, include: { printJobs: true } });
assert.equal(held.status, "pending_verification");
assert.ok(held.receiptUrl?.startsWith("/api/upload/receipt-"), "receipt stored");
assert.equal(held.printJobs.length, 0, "CliQ order does not print before approval");
assert.equal((await CI(`/api/pos/orders/${held.id}/verify`, { method: "POST", body: JSON.stringify({ approve: true }) })).status, 200);
held = await db.order.findUnique({ where: { id: held.id }, include: { printJobs: true } });
assert.equal(held.paymentStatus, "paid");
assert.ok(held.printJobs.some((j) => j.jobType === "ticket"), "approval prints the station tickets");
r = await anon("/api/orders", { method: "POST", body: JSON.stringify({ ...qrCliq, paymentMethod: "card" }) });
assert.equal(r.status, 400, "online card is off by default");
await db.branch.update({ where: { id: "it-science" }, data: { onlineOrderingEnabled: false } });
try {
  r = await anon("/api/orders", { method: "POST", body: JSON.stringify({ ...qrCliq, paymentMethod: "cash" }) });
  assert.equal(r.status, 403, "paused online ordering is refused by the API");
} finally {
  await db.branch.update({ where: { id: "it-science" }, data: { onlineOrderingEnabled: true } });
}
console.log("CliQ approval + payment switches ok");
// modifiers: a latte with lactose-free milk prices and prints the add-on
const latte = await db.menuItem.findFirstOrThrow({ where: { isActive: true, name: "Iced Latte" }, include: { variants: true, modifierGroups: { include: { modifiers: true } } } });
const milk = latte.modifierGroups.flatMap((g) => g.modifiers).find((m) => m.name === "Lactose-Free Milk");
const large = latte.variants.find((v) => v.name === "Large");
r = await CI("/api/pos/orders", { method: "POST", body: JSON.stringify({ branchId: "it-science", paymentMethod: "cash", items: [{ menuItemId: latte.id, variantId: large.id, modifierIds: [milk.id], quantity: 1 }] }) });
assert.equal(r.status, 201, JSON.stringify(r.body));
const ticket = await db.printJob.findFirstOrThrow({ where: { orderId: r.body.id, station: "coffee" } });
assert.deepEqual(JSON.parse(ticket.payload).items[0].modifiers, ["Lactose-Free Milk"], "modifier on the barista ticket");
assert.equal(r.body.total, large.price + milk.price);
console.log("customer ok");

// ---- End Shift: the Z-report queues itself for that branch's cashier printer, reconciles, and reprints identically
const itsShift = ids["it-science:shift"];
const z = await CI(`/api/shifts/${itsShift}/close`, { method: "POST", body: JSON.stringify({ actualCash: 1000 }) });
assert.equal(z.status, 200, JSON.stringify(z.body));
const zJob = await db.printJob.findUniqueOrThrow({ where: { id: z.body.job.id } });
assert.deepEqual([zJob.branchId, zJob.station, zJob.jobType, zJob.status, zJob.openCashDrawer], ["it-science", "cashier", "z_report", "pending", false]);
const closed = await db.shift.findUniqueOrThrow({ where: { id: itsShift }, include: { orders: { include: { items: true } } } });
const sold = closed.orders.filter((o) => o.paymentStatus === "paid" && !["cancelled", "rejected", "voided"].includes(o.status));
assert.equal(sold.flatMap((o) => o.items).reduce((s, i) => s + i.lineTotal, 0) - closed.discountTotal, closed.cashSales + closed.cardSales + closed.cliqSales, "stations - discounts = payments = net");
const zSeen = async (branch, version) => (await anon("/api/print-jobs/pending", { headers: { "x-bridge-secret": SECRET, "x-branch-id": branch, ...(version && { "x-bridge-version": version }) } })).body.jobs.some((j) => j.id === zJob.id);
assert.deepEqual([await zSeen("it-science", "2"), await zSeen("it-science"), await zSeen("agriculture", "2")], [true, false, false], "only this branch's version 2 bridge gets the Z-report");
assert.equal((await CI(`/api/shifts/${itsShift}/close`, { method: "POST", body: JSON.stringify({ actualCash: 1 }) })).status, 409, "closing twice is refused");
assert.equal((await CA(`/api/shifts/${itsShift}/print`, { method: "POST", body: "{}" })).status, 403, "other branch can't reprint");
const again = (await CI(`/api/shifts/${itsShift}/print`, { method: "POST", body: "{}" })).body.job.payload;
assert.ok(again.reprint && JSON.stringify(again.sections) === JSON.stringify(JSON.parse(zJob.payload).sections), "reprint = frozen report");
console.log("z-report ok");

// ---- logout + revocation
await as(short)("/api/auth/logout", { method: "POST" });
assert.match((await as(short)("/admin")).location ?? "", /\/login/, "logged out session is dead");
assert.equal((await O("/api/admin/users/" + (await db.user.findUniqueOrThrow({ where: { username: "cashier.itscience" } })).id, { method: "PATCH", body: JSON.stringify({ revokeSessions: true }) })).status, 200);
assert.equal((await CI("/api/pos/queue?branchId=it-science")).status, 401, "revoked session is dead");
console.log("logout + revoke ok\nALL SMOKE TESTS PASSED");
await db.$disconnect();
