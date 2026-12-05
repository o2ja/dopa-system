import assert from "node:assert/strict";
import { test } from "node:test";
import { photoFor } from "./showcase";

test("photoFor: uploaded image wins, look-alikes get a house photo, everything else none", () => {
  assert.equal(photoFor({ name: "Iced Americano", image: "/uploads/a.jpg" }, "Iced Drinks"), "/uploads/a.jpg");
  assert.equal(photoFor({ name: "Iced Spanish Latte" }, "Iced Drinks"), "/images/showcase/iced-latte.jpg");
  assert.equal(photoFor({ name: "Peach Ice tea" }, "Daily Drinks"), "/images/showcase/peach-iced-tea.jpg");
  assert.equal(photoFor({ name: "Americano" }, "Hot Drinks"), null);
  assert.equal(photoFor({ name: "Margherita Pizza" }, "Pizza"), "/images/menu/margherita-cut.webp");
  assert.equal(photoFor({ name: "Dopa Box" }, "Boxes"), "/images/menu/dopa-box-cut.webp");
  assert.equal(photoFor({ name: "Mix Box" }, "Boxes"), "/images/menu/mix-box.webp");
  assert.equal(photoFor({ name: "Za’atar with Cheese" }, "Manakeesh"), "/images/menu/zaatar-cheese.webp");
  assert.equal(photoFor({ name: "Mango and passion fruit" }, "Smoothies"), "/images/menu/mango-passion-smoothie-cut.webp");
  // same name, different section: the sugar-free mojito is not the smoothie, the blueberry mojito is not the smoothie
  assert.equal(photoFor({ name: "Mango and passion fruit" }, "Mojito Sugar Free, Gluten Free"), null);
  assert.equal(photoFor({ name: "Blueberry" }, "Mojito"), null);
});
