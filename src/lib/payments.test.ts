import assert from "node:assert/strict";
import { test } from "node:test";
import { jod3, signMockWebhook, verifyWebhook } from "./payments";

process.env.PAYMENT_MODE = "mock";

test("mock signature verifies", () => {
  const { raw, headers } = signMockWebhook("ord_1", true);
  const r = verifyWebhook(raw, headers);
  assert.equal(r?.orderId, "ord_1");
  assert.equal(r?.success, true);
});

test("tampered body fails", () => {
  const { raw, headers } = signMockWebhook("ord_1", false);
  assert.equal(verifyWebhook(raw.replace("false", "true"), headers), null);
});

test("JOD has 3 decimals", () => {
  assert.equal(jod3(4500), "4.500");
  assert.equal(jod3(326), "0.326");
});
