import { test, before } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { seed } from "./seed.js";
import * as s from "./service.js";

const db = new PGlite() as unknown as s.Db & PGlite;
let uid = "", dish = "";

before(async () => {
  await db.exec(readFileSync("db/schema.sql", "utf8"));
  await seed((q, p) => db.query(q, p as any[]));
  uid = (await db.query<{ id: string }>(
    `INSERT INTO users (diet,allergens,city,lat,lng,budget)
     SELECT 'veg','{peanut}',city,avg(lat),avg(lng),100000 FROM restaurants WHERE city='Pune' GROUP BY city RETURNING id`)).rows[0].id;
  dish = (await s.search(db, uid))[0].dish_id;
});

test("search never returns forbidden dishes", async () => {
  for (const d of await s.search(db, uid)) {
    const row = (await db.query<any>("SELECT * FROM dishes WHERE id=$1", [d.dish_id])).rows[0];
    assert.equal(row.veg_type, "veg");
    assert.ok(!row.allergens.includes("peanut"));
  }
});

test("changed cart and reused id are rejected", async () => {
  await s.setItem(db, uid, dish, 1);
  const old = await s.previewOrder(db, uid);
  await s.setItem(db, uid, dish, 2);
  await assert.rejects(s.placeOrder(db, uid, old.confirmation_id), /changed/);
  const fresh = await s.previewOrder(db, uid);
  const order = await s.placeOrder(db, uid, fresh.confirmation_id);
  assert.equal(order.status, "PLACED");
  await s.setItem(db, uid, dish, 2);
  await assert.rejects(s.placeOrder(db, uid, fresh.confirmation_id), /used/);
});

test("expired id and large totals are rejected", async () => {
  await s.setItem(db, uid, dish, 1);
  const p = await s.previewOrder(db, uid);
  await db.query("UPDATE confirmations SET expires_at = now() - interval '1 second' WHERE id=$1", [p.confirmation_id]);
  await assert.rejects(s.placeOrder(db, uid, p.confirmation_id), /expired/);
  await s.setItem(db, uid, dish, 50);
  const big = await s.previewOrder(db, uid);
  await assert.rejects(s.placeOrder(db, uid, big.confirmation_id), /above/);
});

test("an order over the profile budget needs an explicit extra confirmation", async () => {
  await s.setItem(db, uid, dish, 1);
  await db.query("UPDATE users SET budget=1 WHERE id=$1", [uid]);
  const p = await s.previewOrder(db, uid);
  assert.equal(p.over_budget, true);
  await assert.rejects(s.placeOrder(db, uid, p.confirmation_id), /budget/);
  const again = await s.previewOrder(db, uid);
  assert.equal((await s.placeOrder(db, uid, again.confirmation_id, false, true)).status, "PLACED");
});
