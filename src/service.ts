import { createHash } from "node:crypto";
import { violation, CONFIRM_ABOVE, type Profile } from "./policy.js";

export type Db = { query(sql: string, params?: unknown[]): Promise<{ rows: any[] }> };
type User = Profile & { id: string; city: string; lat: number; lng: number; address: string | null; budget: number };
export class Rule extends Error {}

const CITY: Record<string, string> = { bangalore: "Bengaluru", bombay: "Mumbai", "new delhi": "Delhi", madras: "Chennai", poona: "Pune", hyd: "Hyderabad" };
export const canonicalCity = (c: string) => CITY[c.trim().toLowerCase()] ?? c.trim();

const TTL_MINUTES = 5;
const STAGE_SECONDS = 30;

function travelMinutes(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.ceil(12742 * Math.asin(Math.sqrt(h)) * 3); // 20 km/h
}

async function getUser(db: Db, id: string): Promise<User> {
  const u = (await db.query("SELECT * FROM users WHERE id=$1", [id])).rows[0];
  if (!u) throw new Rule("Unknown user");
  return u;
}

export type Filters = { q?: string; cuisine?: string; maxPrice?: number; minRating?: number; maxEta?: number; minSpice?: number };

/** Returns only dishes this user may eat, from open restaurants in their city. */
export async function search(db: Db, userId: string, f: Filters = {}) {
  const u = await getUser(db, userId);
  const { rows } = await db.query(
    `SELECT d.*, r.name AS restaurant, r.cuisine, r.lat, r.lng, r.rating AS restaurant_rating
     FROM dishes d JOIN restaurants r ON r.id=d.restaurant_id WHERE r.city=$1 AND r.is_open`, [u.city]);
  const has = (s: string, q?: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  return rows
    .filter((d) => !violation(u, d))
    .map((d) => ({
      dish_id: d.id, name: d.name, restaurant_id: d.restaurant_id, restaurant: d.restaurant, cuisine: d.cuisine,
      price: d.price, spice_level: d.spice_level, rating: d.rating, restaurant_rating: d.restaurant_rating,
      eta_minutes: d.prep_minutes + travelMinutes(d, u),
    }))
    .filter((d) => has(d.name, f.q) && has(d.cuisine, f.cuisine) &&
      d.price <= (f.maxPrice ?? Infinity) && d.restaurant_rating >= (f.minRating ?? 0) &&
      d.eta_minutes <= (f.maxEta ?? Infinity) && d.spice_level >= (f.minSpice ?? 0))
    .sort((a, b) => b.rating - a.rating || a.eta_minutes - b.eta_minutes)
    .slice(0, 20);
}

export async function menu(db: Db, userId: string, restaurantId: string) {
  const u = await getUser(db, userId);
  const { rows } = await db.query(
    "SELECT id,name,veg_type,jain_friendly,allergens,price,spice_level FROM dishes WHERE restaurant_id=$1 ORDER BY id", [restaurantId]);
  return rows.map((d) => ({ ...d, blocked_reason: violation(u, d) }));
}

async function cartRows(db: Db, userId: string) {
  return (await db.query(
    `SELECT c.dish_id, c.qty, d.name, d.price, d.veg_type, d.jain_friendly, d.allergens, d.prep_minutes,
            d.restaurant_id, r.is_open, r.city, r.lat, r.lng
     FROM cart_items c JOIN dishes d ON d.id=c.dish_id JOIN restaurants r ON r.id=d.restaurant_id
     WHERE c.user_id=$1 ORDER BY c.dish_id`, [userId])).rows;
}

export async function viewCart(db: Db, userId: string) {
  const rows = await cartRows(db, userId);
  return {
    items: rows.map((i) => ({ dish_id: i.dish_id, name: i.name, qty: i.qty, price: i.price })),
    total: rows.reduce((s, i) => s + i.price * i.qty, 0),
  };
}

/** Sets the quantity of a dish (0 removes it), so "make it two" is safe to repeat. */
export async function setItem(db: Db, userId: string, dishId: string, qty: number) {
  if (!Number.isInteger(qty) || qty < 0 || qty > 50) throw new Rule("Quantity must be 0 to 50");
  if (qty === 0) {
    await db.query("DELETE FROM cart_items WHERE user_id=$1 AND dish_id=$2", [userId, dishId]);
    return viewCart(db, userId);
  }
  const u = await getUser(db, userId);
  const d = (await db.query(
    "SELECT d.*, r.is_open, r.city FROM dishes d JOIN restaurants r ON r.id=d.restaurant_id WHERE d.id=$1", [dishId])).rows[0];
  if (!d) throw new Rule("No such dish");
  const why = violation(u, d);
  if (why) throw new Rule(`Blocked: ${d.name} ${why}`);
  if (!d.is_open) throw new Rule("Restaurant is closed");
  if (d.city !== u.city) throw new Rule("Restaurant does not deliver to your city");
  if ((await cartRows(db, userId)).some((i) => i.restaurant_id !== d.restaurant_id))
    throw new Rule("Cart has items from another restaurant; remove them first");
  await db.query(
    `INSERT INTO cart_items VALUES ($1,$2,$3) ON CONFLICT (user_id,dish_id) DO UPDATE SET qty=$3`, [userId, dishId, qty]);
  return viewCart(db, userId);
}

/** Re-checks every rule and fingerprints exactly what the user is being shown. */
async function quote(db: Db, userId: string) {
  const u = await getUser(db, userId);
  const rows = await cartRows(db, userId);
  if (!rows.length) throw new Rule("Cart is empty");
  for (const i of rows) {
    const why = violation(u, i);
    if (why) throw new Rule(`Blocked: ${i.name} ${why}`);
    if (!i.is_open) throw new Rule("Restaurant is closed");
    if (i.city !== u.city) throw new Rule("Restaurant does not deliver to your city");
  }
  const items = rows.map((i) => ({ dish_id: i.dish_id, name: i.name, qty: i.qty, price: i.price }));
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const hash = createHash("sha256").update(JSON.stringify([items, u.address, u.lat, u.lng])).digest("hex");
  const eta = Math.max(...rows.map((i) => i.prep_minutes)) + travelMinutes(rows[0], u);
  return { u, items, total, hash, eta, restaurantId: rows[0].restaurant_id as string };
}

export async function previewOrder(db: Db, userId: string) {
  const q = await quote(db, userId);
  const { rows } = await db.query(
    `INSERT INTO confirmations (user_id,cart_hash,total,expires_at)
     VALUES ($1,$2,$3, now() + make_interval(mins => $4)) RETURNING id, expires_at`,
    [userId, q.hash, q.total, TTL_MINUTES]);
  return { confirmation_id: rows[0].id, expires_at: rows[0].expires_at, items: q.items, total: q.total,
    eta_minutes: q.eta, high_value: q.total > CONFIRM_ABOVE, over_budget: q.total > q.u.budget, budget: q.u.budget };
}

export async function placeOrder(db: Db, userId: string, confirmationId: string, confirmHighValue = false, confirmOverBudget = false) {
  const q = await quote(db, userId);
  if (q.total > CONFIRM_ABOVE && !confirmHighValue)
    throw new Rule(`Total ₹${q.total} is above ₹${CONFIRM_ABOVE}. Ask the user again, then set confirm_high_value.`);
  if (q.total > q.u.budget && !confirmOverBudget)
    throw new Rule(`Total ₹${q.total} is over the user's budget of ₹${q.u.budget}. Ask the user to confirm the higher total, then set confirm_over_budget.`);
  // One statement: claim the id, create the order, empty the cart.
  const { rows } = await db.query(
    `WITH claim AS (
       UPDATE confirmations SET used_at=now()
       WHERE id::text=$1 AND user_id=$2 AND cart_hash=$3 AND used_at IS NULL AND expires_at>now() RETURNING id),
     placed AS (
       INSERT INTO orders (user_id,restaurant_id,confirmation_id,items,total,address)
       SELECT $2,$4,id,$5::jsonb,$6,$7 FROM claim RETURNING id,status,total),
     cleared AS (DELETE FROM cart_items WHERE user_id=$2 AND EXISTS (SELECT 1 FROM claim))
     SELECT * FROM placed`,
    [confirmationId, userId, q.hash, q.restaurantId, JSON.stringify(q.items), q.total, q.u.address]);
  if (!rows[0]) throw new Rule("Confirmation is invalid, expired, used, or the cart changed. Preview again.");
  return { order_id: rows[0].id, status: rows[0].status, total: rows[0].total };
}

export async function trackOrder(db: Db, userId: string, orderId: string) {
  const o = (await db.query("SELECT id,status,total,items FROM orders WHERE id::text=$1 AND user_id=$2", [orderId, userId])).rows[0];
  if (!o) throw new Rule("No such order");
  return o;
}

export async function cancelOrder(db: Db, userId: string, orderId: string) {
  const { rows } = await db.query(
    `UPDATE orders SET status='CANCELLED' WHERE id::text=$1 AND user_id=$2 AND status IN ('PLACED','ACCEPTED') RETURNING id,status`,
    [orderId, userId]);
  if (!rows[0]) throw new Rule("Order not found or too late to cancel");
  return rows[0];
}

/** Simulator: call every few seconds. */
export async function tick(db: Db) {
  await db.query(
    `UPDATE orders SET status = (ARRAY['PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED'])
       [LEAST(5, 1 + floor(extract(epoch FROM now()-created_at) / $1)::int)]
     WHERE status NOT IN ('DELIVERED','CANCELLED')`, [STAGE_SECONDS]);
}
