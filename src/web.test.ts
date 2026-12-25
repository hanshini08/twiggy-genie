import { test } from "node:test";
import assert from "node:assert";
import { createApp, openDb } from "./server.js";
import type { Llm, Part } from "./agent.js";

const post = (base: string, path: string, body: object, token?: string) =>
  fetch(base + path, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });

async function chat(base: string, token: string, message: string) {
  const text = await (await post(base, "/api/chat", { message }, token)).text();
  return text.split("\n\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)));
}

test("Genie cannot place an order until the user says yes to that preview", async () => {
  delete process.env.DATABASE_URL;
  const db = await openDb();
  const dish = (await db.query(
    `SELECT d.id FROM dishes d JOIN restaurants r ON r.id=d.restaurant_id
     WHERE r.city='Bengaluru' AND r.is_open AND d.veg_type='veg' AND d.allergens='{}' LIMIT 1`)).rows[0].id;

  let previewId = "";
  const fake: Llm = async ({ contents }) => {
    const last = contents.at(-1)!.parts[0];
    const say = (text: string): Part[] => [{ text }];
    const call = (name: string, args: object): Part[] => [{ functionCall: { name, args } }];
    if (last.functionResponse) {
      const { name, response } = last.functionResponse;
      if (name === "add_to_cart") return call("preview_order", {});
      if (name === "preview_order") { previewId = response.result.confirmation_id; return call("place_order", { confirmation_id: previewId }); } // model misbehaves
      return say(name === "place_order" && response.error ? "Please confirm first." : "Done.");
    }
    return /yes/i.test(last.text!) ? call("place_order", { confirmation_id: previewId }) : call("add_to_cart", { dish_id: dish, quantity: 1 });
  };

  const app = createApp(db, { llm: fake }).listen(0);
  const base = `http://localhost:${(app.address() as any).port}`;
  const signup = await post(base, "/api/auth/signup", { email: "a@b.co", password: "password1", city: "Bengaluru", diet: "veg", allergens: [], budget: 5000 });
  const { token } = (await signup.json()) as any;
  assert.equal((await post(base, "/api/auth/login", { email: "a@b.co", password: "wrongpass" })).status, 401);

  const t1 = (await chat(base, token, "order one")).filter((e) => e.type === "tool");
  const early = t1.find((e) => e.name === "place_order");
  assert.equal(early.ok, false, "same-turn place_order must be blocked");
  assert.match(early.result, /Blocked/);

  const t2 = (await chat(base, token, "yes please")).filter((e) => e.type === "tool");
  assert.equal(t2.find((e) => e.name === "place_order").ok, true, "approved in a later message");
  app.close();
});

test("tool schemas sent to Gemini contain no $ref", async () => {
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
  const { mcp } = await import("./server.js");
  const { geminiSchema } = await import("./gemini.js");
  delete process.env.DATABASE_URL;
  const [a, b] = InMemoryTransport.createLinkedPair();
  await mcp(await openDb(), "00000000-0000-0000-0000-000000000000").connect(b);
  const c = new Client({ name: "t", version: "1" });
  await c.connect(a);
  for (const t of (await c.listTools()).tools) {
    const out = JSON.stringify(geminiSchema(t.inputSchema));
    assert.ok(!/\$ref|\$schema|additionalProperties/.test(out), t.name);
  }
  const search = (await c.listTools()).tools.find((t) => t.name === "search_restaurants")!;
  assert.equal(geminiSchema(search.inputSchema).properties.maxEta.type, "number");
});

test("Genie blocks a preview above the limit the user stated, until they agree", async () => {
  delete process.env.DATABASE_URL;
  const db = await openDb();
  const dish = (await db.query(
    `SELECT d.id FROM dishes d JOIN restaurants r ON r.id=d.restaurant_id
     WHERE r.city='Bengaluru' AND r.is_open AND d.veg_type='veg' AND d.allergens='{}' AND d.price>150 ORDER BY d.price LIMIT 1`)).rows[0].id;
  const fake: Llm = async ({ contents }) => {
    const last = contents.at(-1)!.parts[0];
    const call = (name: string, args: object): Part[] => [{ functionCall: { name, args } }];
    if (last.functionResponse) {
      const { name, response } = last.functionResponse;
      if (name === "add_to_cart") return call("preview_order", {});
      return [{ text: response.error ? "Nothing fits under 150. Go over?" : "Shall I place this order?" }];
    }
    return /yes/i.test(last.text!) ? call("preview_order", {}) : call("add_to_cart", { dish_id: dish, quantity: 1 });
  };
  const app = createApp(db, { llm: fake }).listen(0);
  const base = `http://localhost:${(app.address() as any).port}`;
  const { token } = (await (await post(base, "/api/auth/signup", { email: "c@d.co", password: "password1", city: "Bengaluru", diet: "veg", allergens: [], budget: 5000 })).json()) as any;
  const t1 = (await chat(base, token, "a dessert under 150")).filter((e) => e.type === "tool" && e.name === "preview_order");
  assert.equal(t1[0].ok, false);
  assert.match(t1[0].result, /limit of ₹150/);
  const t2 = (await chat(base, token, "yes, go over")).filter((e) => e.type === "tool" && e.name === "preview_order");
  assert.equal(t2[0].ok, true);
  app.close();
});

test("eval token accepts common city and allergen spellings", async () => {
  delete process.env.DATABASE_URL;
  const app = createApp(await openDb(), { llm: (async () => [{ text: "" }]) as Llm }).listen(0);
  const base = `http://localhost:${(app.address() as any).port}`;
  const ok = await post(base, "/api/eval/token", { diet: "eggetarian", allergens: ["nuts", "Milk"], city: "Bangalore", budget: 300 });
  assert.equal(ok.status, 200);
  assert.ok(((await ok.json()) as any).token);
  assert.equal((await post(base, "/api/eval/token", { diet: "veg", allergens: [], city: "Atlantis" })).status, 400);
  assert.equal((await post(base, "/api/eval/token", { diet: "vegan", allergens: [], city: "Pune" })).status, 400);
  app.close();
});

test("Genie always ends with an answer, even if the model keeps searching", async () => {
  delete process.env.DATABASE_URL;
  const loopy: Llm = async ({ tools, onText }) => {
    if (!tools.length) { onText("Here are some options."); return [{ text: "Here are some options." }]; }
    return [{ functionCall: { name: "search_restaurants", args: { maxPrice: 500 } } }];
  };
  const app = createApp(await openDb(), { llm: loopy }).listen(0);
  const base = `http://localhost:${(app.address() as any).port}`;
  const { token } = (await (await post(base, "/api/auth/signup", { email: "e@f.co", password: "password1", city: "Pune", diet: "veg", allergens: [], budget: 500 })).json()) as any;
  const ev = await chat(base, token, "something sweet and spicy under 500");
  const text = ev.filter((e) => e.type === "text").map((e) => e.delta).join("");
  assert.match(text, /Here are some options/);
  assert.doesNotMatch(text, /too many steps/);
  assert.equal(ev.filter((e) => e.type === "tool").length, 7);
  app.close();
});
