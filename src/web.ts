import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import express from "express";
import { z } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as s from "./service.js";
import { runTurn, systemPrompt, type Llm, type Session } from "./agent.js";

export function limiter(max: number, windowMs: number, key: (req: express.Request, res: express.Response) => string): express.RequestHandler {
  const hits = new Map<string, { n: number; reset: number }>();
  return (req, res, next) => {
    const k = key(req, res), now = Date.now();
    if (hits.size > 10_000) for (const [x, h] of hits) if (h.reset < now) hits.delete(x);
    const h = hits.get(k);
    if (!h || h.reset < now) { hits.set(k, { n: 1, reset: now + windowMs }); return next(); }
    if (++h.n > max) return void res.status(429).json({ error: "Too many requests, please slow down" });
    next();
  };
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const kdf = promisify(scrypt) as (p: string, salt: Buffer, n: number) => Promise<Buffer>;
const hashPw = async (pw: string) => { const salt = randomBytes(16); return `${salt.toString("hex")}:${(await kdf(pw, salt, 32)).toString("hex")}`; };
const checkPw = async (pw: string, stored: string) => {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(await kdf(pw, Buffer.from(salt, "hex"), 32), Buffer.from(hash, "hex"));
};

const Prefs = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string().trim().min(1)).max(20),
  city: z.string().min(1),
  address: z.string().max(300).optional(),
  budget: z.number().int().positive().max(100000),
});
const Signup = Prefs.extend({ email: z.string().email(), password: z.string().min(8).max(200) });

export function webRoutes(app: express.Express, db: s.Db, o: { mcp: (db: s.Db, uid: string) => McpServer; llm: Llm }) {
  const sessions = new Map<string, Session>();
  const issue = async (uid: string) => {
    const token = randomBytes(32).toString("hex");
    await db.query("INSERT INTO tokens VALUES ($1,$2, now() + interval '7 days')", [sha(token), uid]);
    return token;
  };
  const center = async (city: string) =>
    (await db.query("SELECT city, avg(lat) AS lat, avg(lng) AS lng FROM restaurants WHERE lower(city)=lower($1) GROUP BY city", [s.canonicalCity(city)])).rows[0];
  const profile = async (uid: string) =>
    (await db.query("SELECT email,diet,allergens,city,address,budget FROM users WHERE id=$1", [uid])).rows[0];

  const authed: express.RequestHandler = async (req, res, next) => {
    const t = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    const row = t && (await db.query("SELECT user_id FROM tokens WHERE token_hash=$1 AND expires_at>now()", [sha(t)])).rows[0];
    if (!row) return void res.status(401).json({ error: "Please log in" });
    res.locals.uid = row.user_id;
    next();
  };

  app.get("/api/cities", async (_q, res) =>
    res.json((await db.query("SELECT DISTINCT city FROM restaurants ORDER BY city")).rows.map((r) => r.city)));

  app.post("/api/auth/signup", async (req, res) => {
    const p = Signup.safeParse(req.body);
    if (!p.success) return void res.status(400).json({ error: p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
    const c = await center(p.data.city);
    if (!c) return void res.status(400).json({ error: "We don't deliver to that city yet" });
    try {
      const u = (await db.query(
        `INSERT INTO users (email,password_hash,diet,allergens,city,address,lat,lng,budget)
         VALUES (lower($1),$2,$3,ARRAY(SELECT jsonb_array_elements_text($4::jsonb)),$5,$6,$7,$8,$9) RETURNING id`,
        [p.data.email, await hashPw(p.data.password), p.data.diet, JSON.stringify(p.data.allergens), c.city,
         p.data.address ?? null, c.lat, c.lng, p.data.budget])).rows[0];
      res.json({ token: await issue(u.id) });
    } catch (e: any) {
      if (e?.code === "23505") return void res.status(409).json({ error: "That email is already registered" });
      throw e;
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const email = String(req.body?.email ?? "").toLowerCase(), pw = String(req.body?.password ?? "");
    const u = (await db.query("SELECT id,password_hash FROM users WHERE email=$1", [email])).rows[0];
    if (!u?.password_hash || !(await checkPw(pw, u.password_hash))) return void res.status(401).json({ error: "Wrong email or password" });
    res.json({ token: await issue(u.id) });
  });

  app.get("/api/profile", authed, async (_q, res) => res.json(await profile(res.locals.uid)));
  app.put("/api/profile", authed, async (req, res) => {
    const cur = await profile(res.locals.uid);
    const p = Prefs.safeParse({ ...cur, ...req.body });
    if (!p.success) return void res.status(400).json({ error: p.error.issues.map((i) => i.message).join("; ") });
    const c = await center(p.data.city);
    if (!c) return void res.status(400).json({ error: "We don't deliver to that city yet" });
    await db.query(
      `UPDATE users SET diet=$2, allergens=ARRAY(SELECT jsonb_array_elements_text($3::jsonb)), city=$4, address=$5, lat=$6, lng=$7, budget=$8 WHERE id=$1`,
      [res.locals.uid, p.data.diet, JSON.stringify(p.data.allergens), c.city, p.data.address ?? null, c.lat, c.lng, p.data.budget]);
    res.json(await profile(res.locals.uid));
  });

  app.get("/api/cart", authed, async (_q, res) => res.json(await s.viewCart(db, res.locals.uid)));

  app.post("/api/chat", authed, limiter(40, 600_000, (_q, res) => res.locals.uid), async (req, res) => {
    const uid: string = res.locals.uid;
    const text = String(req.body?.message ?? "").trim().slice(0, 1000);
    if (!text) return void res.status(400).json({ error: "Empty message" });
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
    const emit = (e: object) => res.write(`data: ${JSON.stringify(e)}\n\n`);
    const [ct, st] = InMemoryTransport.createLinkedPair();
    const server = o.mcp(db, uid), client = new Client({ name: "genie", version: "1" });
    try {
      await server.connect(st);
      await client.connect(ct);
      const tools = (await client.listTools()).tools.map((t) => ({ name: t.name, description: t.description, parameters: t.inputSchema }));
      const session = sessions.get(uid) ?? { history: [], pending: null };
      sessions.set(uid, session);
      await runTurn({
        llm: o.llm, tools, session, user: text, emit,
        system: systemPrompt(await profile(uid)),
        call: async (name, args) => {
          try {
            const r: any = await client.callTool({ name, arguments: args });
            return { ok: !r.isError, data: r.isError ? r.content?.[0]?.text : r.structuredContent };
          } catch (e: any) { return { ok: false, data: String(e?.message ?? e) }; }
        },
      });
    } catch (e: any) {
      console.error(e);
      emit({ type: "error", message: String(e?.message ?? e).slice(0, 300) });
    } finally {
      emit({ type: "done" });
      res.end();
      await client.close().catch(() => {});
      await server.close().catch(() => {});
    }
  });
  app.use(express.static("public"));
}
