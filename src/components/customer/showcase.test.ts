import assert from "node:assert/strict";
import { test } from "node:test";
import { photoFor } from "./showcase";

test("photoFor: uploaded image wins, look-alikes get a house photo, everything else none", () => {
  assert.equal(photoFor({ name: "Iced Americano", image: "/uploads/a.jpg" }, "Iced Drinks"), "/uploads/a.jpg");
  assert.equal(photoFor({ name: "Iced Spanish Latte" }, "Iced Drinks"), "/images/house/iced-latte.jpg");
  assert.equal(photoFor({ name: "Peach Ice tea" }, "Daily Drinks"), "/images/house/peach-iced-tea-white.jpg");
  assert.equal(photoFor({ name: "Americano" }, "Hot Drinks"), null);
  assert.equal(photoFor({ name: "Margherita Pizza" }, "Pizza"), "/images/house/margherita.jpg");
  assert.equal(photoFor({ name: "Margherita Pizza" }, "Pasta"), null);
  assert.equal(photoFor({ name: "Dopa Box" }, "Boxes"), null);
  assert.equal(photoFor({ name: "Mix Box" }, "Boxes"), "/images/house/mix-box-bowl.jpg");
  assert.equal(photoFor({ name: "Za’atar with Cheese" }, "Manakeesh"), "/images/house/zaatar-cheese.jpg");
  assert.equal(photoFor({ name: "Mango and passion fruit" }, "Smoothies"), "/images/house/mango-passion-white.jpg");
  // same name, different section: the sugar-free mojito is not the smoothie, the blueberry mojito is not the smoothie
  assert.equal(photoFor({ name: "Mango and passion fruit" }, "Mojito Sugar Free, Gluten Free"), null);
  assert.equal(photoFor({ name: "Blueberry" }, "Mojito"), null);
});
