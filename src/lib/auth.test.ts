import assert from "node:assert/strict";
import { test } from "node:test";
import { canManage, denyRedirect, hashPassword, verifyPassword } from "./auth";

test("passwords: scrypt round-trip, wrong password fails", async () => {
  const h = await hashPassword("Dopa-Test-2026!");
  assert.ok(h.startsWith("scrypt$") && !h.includes("Dopa-Test"));
  assert.equal(await verifyPassword("Dopa-Test-2026!", h), true);
  assert.equal(await verifyPassword("dopa-test-2026!", h), false);
  assert.equal(await verifyPassword("x", "garbage"), false);
});

test("roles: cashier POS only, manager no owner areas, owner everything", () => {
  for (const p of ["/pos", "/api/pos/queue", "/api/shifts", "/api/upload"]) for (const r of ["OWNER", "MANAGER", "CASHIER"] as const) assert.equal(denyRedirect(r, p), null, `${r} ${p}`);
  assert.equal(denyRedirect("CASHIER", "/admin"), "/pos");
  assert.equal(denyRedirect("CASHIER", "/api/admin/print-jobs/1/retry"), "/pos");
  assert.equal(denyRedirect("CASHIER", "/api/admin/users"), "/pos");
  assert.equal(denyRedirect("CASHIER", "/api/admin/shifts"), "/pos");
  for (const p of ["/admin", "/admin/shifts", "/admin/qr", "/admin/users", "/api/admin/users/1", "/api/admin/me", "/api/admin/shifts", "/api/admin/print-jobs/1/retry"]) assert.equal(denyRedirect("MANAGER", p), null, p);
  for (const p of ["/admin/audit", "/admin/menu", "/admin/branches", "/api/admin/items", "/api/admin/branches/x"]) {
    assert.equal(denyRedirect("MANAGER", p), "/admin", p);
    assert.equal(denyRedirect("OWNER", p), null, p);
  }
  assert.equal(denyRedirect("MANAGER", "/admin/menuish"), null, "prefix match is per path segment");
});

test("hierarchy: owner manages all, manager only cashiers, cashier nobody", () => {
  for (const t of ["OWNER", "MANAGER", "CASHIER"] as const) {
    assert.equal(canManage("OWNER", t), true, t);
    assert.equal(canManage("MANAGER", t), t === "CASHIER", t);
    assert.equal(canManage("CASHIER", t), false, t);
  }
});
