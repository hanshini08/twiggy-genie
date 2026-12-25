import { test } from "node:test";
import assert from "node:assert";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createApp, openDb } from "./server.js";

test("a real MCP client can order end to end", async () => {
  delete process.env.DATABASE_URL; // never write test data to the real database
  const app = createApp(await openDb()).listen(0);
  const base = `http://localhost:${(app.address() as any).port}`;
  assert.equal((await fetch(`${base}/mcp`, { method: "POST" })).status, 401);
  const { token } = await (await fetch(`${base}/api/eval/token`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ diet: "veg", allergens: ["peanut"], city: "Bengaluru" }),
  })).json() as any;

  const client = new Client({ name: "test", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
  }));
  assert.equal((await client.listTools()).tools.length, 8);
  const call = async (name: string, args = {}) => (await client.callTool({ name, arguments: args })) as any;
  const found = (await call("search_restaurants", { maxPrice: 300 })).structuredContent.results[0];
  await call("get_menu", { restaurant_id: found.restaurant_id });
  await call("add_to_cart", { dish_id: found.dish_id, quantity: 1 });
  await call("view_cart");
  assert.ok((await call("place_order", { confirmation_id: "made-up" })).isError);
  const preview = (await call("preview_order")).structuredContent;
  const order = (await call("place_order", { confirmation_id: preview.confirmation_id })).structuredContent;
  assert.equal((await call("track_order", { order_id: order.order_id })).structuredContent.status, "PLACED");
  assert.equal((await call("cancel_order", { order_id: order.order_id })).structuredContent.status, "CANCELLED");
  await client.close();
  app.close();
});
