import assert from "node:assert/strict";
import { test } from "node:test";
import { addLine, replaceLine, type CartLine } from "./cart";

const line = (modifierIds: string[], quantity = 1): Omit<CartLine, "key"> => ({
  menuItemId: "latte", variantId: "large", modifierIds, quantity, notes: "", name: "Iced Latte", variantName: "Large", modNames: modifierIds, unitPrice: 2000,
});

test("editing a cart line swaps its add-ons in place, and merges when it now matches another line", () => {
  let lines = addLine([], line([]));
  lines = addLine(lines, line(["skim"]));
  lines = addLine(lines, line(["oat"], 2));
  assert.equal(lines.length, 3);
  const edited = replaceLine(lines, lines[0].key, line(["lactose-free"]));
  assert.deepEqual(edited.map((l) => l.modifierIds), [["lactose-free"], ["skim"], ["oat"]], "same position");
  const merged = replaceLine(lines, lines[0].key, line(["oat"]));
  assert.deepEqual(merged.map((l) => [l.modifierIds, l.quantity]), [[["skim"], 1], [["oat"], 3]], "merged into the matching line");
});
