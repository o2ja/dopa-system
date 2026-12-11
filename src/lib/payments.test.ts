import assert from "node:assert/strict";
import { test } from "node:test";
import { branchEnvKey, jod3, signMockWebhook, verifyWebhook, webhookOrderId } from "./payments";

process.env.PAYMENT_MODE = "mock";

test("mock signature verifies with the order's branch", () => {
  const { raw, headers } = signMockWebhook("ord_1", true, "it-science");
  const r = verifyWebhook(raw, headers, "it-science");
  assert.equal(r?.orderId, "ord_1");
  assert.equal(r?.success, true);
  assert.equal(webhookOrderId(raw), "ord_1");
});

test("tampered body fails", () => {
  const { raw, headers } = signMockWebhook("ord_1", false, "it-science");
  assert.equal(verifyWebhook(raw.replace("false", "true"), headers, "it-science"), null);
});

test("branch secrets never cross: a webhook signed for one branch fails for the other", () => {
  process.env.PAYMENT_WEBHOOK_SECRET_IT_SCIENCE = "secret-its";
  process.env.PAYMENT_WEBHOOK_SECRET_AGRICULTURE = "secret-agri";
  const { raw, headers } = signMockWebhook("ord_2", true, "it-science");
  assert.ok(verifyWebhook(raw, headers, "it-science"));
  assert.equal(verifyWebhook(raw, headers, "agriculture"), null);
  assert.equal(branchEnvKey("PAYMENT_API_KEY", "it-science"), "PAYMENT_API_KEY_IT_SCIENCE");
});

test("JOD has 3 decimals", () => {
  assert.equal(jod3(4500), "4.500");
  assert.equal(jod3(326), "0.326");
});
