// Run with the server running: npm run try
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const base = process.env.BASE ?? "http://localhost:3000";
const { token } = (await (await fetch(`${base}/api/eval/token`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ diet: "veg", allergens: ["peanut"], city: "Bengaluru" }),
})).json()) as { token: string };

const client = new Client({ name: "try", version: "1" });
await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
  requestInit: { headers: { authorization: `Bearer ${token}` } },
}));
const call = async (name: string, args = {}) => ((await client.callTool({ name, arguments: args })) as any).structuredContent;

console.log("Tools:", (await client.listTools()).tools.map((t) => t.name).join(", "));
const { results } = await call("search_restaurants", { maxPrice: 300, minSpice: 3 });
console.log("\nSpicy veg dishes under 300, no peanuts:");
for (const r of results.slice(0, 5)) console.log(` ${r.dish_id}  ${r.name} - ${r.restaurant}  Rs${r.price}  ${r.eta_minutes} min`);
await call("add_to_cart", { dish_id: results[0].dish_id, quantity: 2 });
console.log("\nCart:", JSON.stringify(await call("view_cart")));
const preview = await call("preview_order");
console.log("\nPreview total:", preview.total, "ETA:", preview.eta_minutes, "min, confirmation id issued.");
const order = await call("place_order", { confirmation_id: preview.confirmation_id });
console.log("Order:", order.status, order.order_id);
await client.close();
