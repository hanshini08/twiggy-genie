export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";
export type Profile = { diet: Diet; allergens: string[] };
export type Dish = { veg_type: "veg" | "egg" | "nonveg"; jain_friendly: boolean; allergens: string[] };

export const CONFIRM_ABOVE = 2000;

const ALIASES: Record<string, string[]> = {
  nut: ["peanut", "tree_nut"], groundnut: ["peanut"], almond: ["tree_nut"], cashew: ["tree_nut"], walnut: ["tree_nut"],
  pistachio: ["tree_nut"], hazelnut: ["tree_nut"], milk: ["dairy"], lactose: ["dairy"], wheat: ["gluten"], soya: ["soy"],
  prawn: ["shellfish"], shrimp: ["shellfish"], seafood: ["shellfish"],
};

/** Returns why a dish is forbidden for this user, or null if it is allowed. */
export function violation(user: Profile, dish: Dish): string | null {
  const norm = (a: string) => a.trim().toLowerCase().replace(/[\s-]+/g, "_").replace(/s$/, "");
  const banned = new Set(user.allergens.flatMap((a) => [norm(a), ...(ALIASES[norm(a)] ?? [])]));
  const hit = dish.allergens.find((a) => banned.has(norm(a)));
  if (hit) return `contains ${hit}`;
  const ok = {
    veg: dish.veg_type === "veg",
    jain: dish.veg_type === "veg" && dish.jain_friendly,
    eggetarian: dish.veg_type !== "nonveg",
    nonveg: true,
  }[user.diet];
  return ok ? null : `not allowed for a ${user.diet} diet`;
}
