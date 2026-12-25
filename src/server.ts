import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import express from "express";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { seed } from "./seed.js";
import * as s from "./service.js";
import { webRoutes, limiter } from "./web.js";
import { geminiLlm } from "./gemini.js";
import type { Llm } from "./agent.js";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function openDb(): Promise<s.Db> {
  let db: s.Db, exec: (sql: string) => Promise<unknown>;
  if (process.env.DATABASE_URL) {
    const pg = (await import("pg")).default;
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    pool.on("error", (e) => console.error("idle db client error", e.message)); // e.g. Neon closing idle connections
    db = pool;
    exec = (q) => pool.query(q);
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const lite = new PGlite();
    db = lite as unknown as s.Db;
    exec = (q) => lite.exec(q);
    console.log("No DATABASE_URL: using a temporary in-memory database.");
  }
  await exec(readFileSync("db/schema.sql", "utf8")); // idempotent
  if (Number((await db.query("SELECT count(*) AS n FROM dishes")).rows[0].n) < 3000)
    await seed((q, p) => db.query(q, p as unknown[]));
  return db;
}

const str = z.string(), num = z.number();
const item = z.object({ dish_id: str, name: str, qty: num, price: num });
const cart = { items: z.array(item), total: num };
const dish = z.object({
  dish_id: str, name: str, restaurant_id: str, restaurant: str, cuisine: str, price: num,
  spice_level: num, rating: num, restaurant_rating: num, eta_minutes: num,
});
const menuItem = z.object({
  id: str, name: str, veg_type: str, jain_friendly: z.boolean(), allergens: z.array(str),
  price: num, spice_level: num, blocked_reason: str.nullable(),
});

export function mcp(db: s.Db, uid: string) {
  const server = new McpServer({ name: "twiggy", version: "1.0.0" });
  const tool = (name: string, description: string, inputSchema: z.ZodRawShape, outputSchema: z.ZodRawShape,
    run: (a: any) => Promise<object>) =>
    server.registerTool(name, { description, inputSchema, outputSchema }, (async (a: any) => {
      try {
        const out = JSON.parse(JSON.stringify(await run(a)));
        return { content: [{ type: "text" as const, text: JSON.stringify(out) }], structuredContent: out };
      } catch (e) {
        if (!(e instanceof s.Rule)) console.error(e);
        const text = e instanceof s.Rule ? e.message : "Internal error";
        return { content: [{ type: "text" as const, text }], isError: true };
      }
    }) as any);

  tool("search_restaurants", "Search dishes and restaurants in the user's city. Results already respect diet and allergens.",
    { q: str.describe("part of a dish NAME only, such as biryani or paneer. Never put mood or meal words here (spicy, light, dinner, dessert); use the other filters or leave it out").optional(), cuisine: str.describe("cuisine name").optional(),
      maxPrice: num.describe("max price in rupees").optional(), minRating: num.describe("min restaurant rating, 0-5").optional(),
      maxEta: num.describe("max delivery time in minutes").optional(), minSpice: num.describe("min spice level, 0-5 (spicy is 3+)").optional() },
    { results: z.array(dish) }, async (a) => ({ results: await s.search(db, uid, a) }));
  tool("get_menu", "Menu of one restaurant. A non-null blocked_reason means this user cannot order the dish.",
    { restaurant_id: str }, { items: z.array(menuItem) },
    async (a) => ({ items: await s.menu(db, uid, a.restaurant_id) }));
  tool("add_to_cart", "Set the quantity of a dish in the cart (0 removes it).",
    { dish_id: str, quantity: num.int().min(0).max(50) }, cart,
    (a) => s.setItem(db, uid, a.dish_id, a.quantity));
  tool("view_cart", "Show the cart.", {}, cart, () => s.viewCart(db, uid));
  tool("preview_order", "Preview the cart and get a confirmation_id. Show it to the user and wait for their yes.",
    {}, { confirmation_id: str, expires_at: str, ...cart, eta_minutes: num, high_value: z.boolean(), over_budget: z.boolean(), budget: num },
    () => s.previewOrder(db, uid));
  tool("place_order", "Place the order, only after the user says yes to the preview. Above ₹2000, or above the user's budget (over_budget in the preview), ask a second time and set confirm_high_value or confirm_over_budget.",
    { confirmation_id: str, confirm_high_value: z.boolean().optional(), confirm_over_budget: z.boolean().optional() },
    { order_id: str, status: str, total: num },
    (a) => s.placeOrder(db, uid, a.confirmation_id, a.confirm_high_value, a.confirm_over_budget));
  tool("track_order", "Status of an order.", { order_id: str },
    { id: str, status: str, total: num, items: z.array(item) }, (a) => s.trackOrder(db, uid, a.order_id));
  tool("cancel_order", "Cancel an order that is not yet being prepared.", { order_id: str },
    { id: str, status: str }, (a) => s.cancelOrder(db, uid, a.order_id));
  return server;
}

const Profile = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(str).default([]),
  city: str,
  budget: num.int().positive().default(500),
});

export function createApp(db: s.Db, opts: { llm?: Llm } = {}) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  const perIp = (max: number) => limiter(max, 60_000, (req) => req.ip ?? "?");
  app.use("/api/eval/token", perIp(300));
  app.use(["/api/auth/signup", "/api/auth/login"], perIp(30));

  // Open by design: the organisers' tests call it. It only ever creates new, empty users.
  app.post("/api/eval/token", async (req, res) => {
    const p = Profile.safeParse(req.body);
    if (!p.success) return void res.status(400).json({ error: p.error.issues });
    const { diet, allergens, city, budget } = p.data;
    const user = (await db.query(
      `INSERT INTO users (diet,allergens,city,lat,lng,budget)
       SELECT $1, ARRAY(SELECT jsonb_array_elements_text($2::jsonb)), city, avg(lat), avg(lng), $4
       FROM restaurants WHERE lower(city)=lower($3) GROUP BY city RETURNING id`,
      [diet, JSON.stringify(allergens), s.canonicalCity(city), budget])).rows[0];
    if (!user) return void res.status(400).json({ error: "Unsupported city" });
    const token = randomBytes(32).toString("hex");
    await db.query("INSERT INTO tokens VALUES ($1,$2, now() + interval '7 days')", [sha(token), user.id]);
    res.json({ token });
  });

  app.all("/mcp", async (req, res) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    const row = token && (await db.query(
      "SELECT user_id FROM tokens WHERE token_hash=$1 AND expires_at>now()", [sha(token)])).rows[0];
    if (!row) return void res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "Invalid token" });
    if (req.method !== "POST") return void res.status(405).end();
    const server = mcp(db, row.user_id);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => { void transport.close(); void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
  webRoutes(app, db, { mcp, llm: opts.llm ?? geminiLlm() });
  return app;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = await openDb();
  setInterval(() => s.tick(db).catch(console.error), 5000);
  const port = Number(process.env.PORT ?? 3000);
  createApp(db).listen(port, () => console.log(`MCP server: http://localhost:${port}/mcp`));
}
