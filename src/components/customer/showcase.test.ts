import assert from "node:assert/strict";
import { test } from "node:test";
import { photoFor } from "./showcase";

test("photoFor: uploaded image wins, look-alikes get a house shot, everything else none", () => {
  assert.equal(photoFor({ name: "Iced Americano", image: "/uploads/a.jpg" }), "/uploads/a.jpg");
  assert.equal(photoFor({ name: "Iced Spanish Latte" }), "/images/showcase/iced-latte.jpg");
  assert.equal(photoFor({ name: "Iced Salted Caramel" }), "/images/showcase/caramel-cloud.jpg");
  assert.equal(photoFor({ name: "Peach Ice tea" }), "/images/showcase/peach-iced-tea.jpg");
  assert.equal(photoFor({ name: "Americano" }), null); // hot drink: no iced photo
  assert.equal(photoFor({ name: "Margherita Pizza" }), null);
});
