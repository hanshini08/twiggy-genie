import { test } from "node:test";
import assert from "node:assert";
import { violation } from "./policy.js";

const dish = { veg_type: "veg" as const, jain_friendly: false, allergens: ["tree_nut"] };

test("allergen match tolerates spelling", () => {
  assert.match(violation({ diet: "veg", allergens: ["Tree Nuts"] }, dish)!, /tree_nut/);
});
test("diet rules", () => {
  assert.ok(violation({ diet: "jain", allergens: [] }, dish));
  assert.ok(violation({ diet: "veg", allergens: [] }, { ...dish, veg_type: "egg" }));
  assert.equal(violation({ diet: "eggetarian", allergens: [] }, { ...dish, veg_type: "egg" }), null);
});

test("common allergen words map to the dataset's allergens", () => {
  const d = (allergens: string[]) => ({ veg_type: "veg" as const, jain_friendly: true, allergens });
  assert.ok(violation({ diet: "veg", allergens: ["nuts"] }, d(["peanut"])));
  assert.ok(violation({ diet: "veg", allergens: ["nuts"] }, d(["tree_nut"])));
  assert.ok(violation({ diet: "veg", allergens: ["Milk"] }, d(["dairy"])));
  assert.ok(violation({ diet: "veg", allergens: ["wheat"] }, d(["gluten"])));
  assert.equal(violation({ diet: "veg", allergens: ["peanut"] }, d(["dairy"])), null);
});
