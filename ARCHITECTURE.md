# Architecture

```
 Any MCP client ──Bearer token──┐
 (Claude, Cursor, tests)        ▼
                          POST /mcp  ──►  MCP server (8 tools, typed schemas)
 Genie web UI ─► /api/chat ─► agent loop ─► same MCP server, in-process ─┐
   (SSE stream)    (Gemini)                                              ▼
                                                              service layer (src/service.ts)
                                                              all business rules live here
                                                                         ▼
                                                                 Postgres (Neon)
 Order simulator: setInterval → advances order status by elapsed time
```

## Pieces

- `src/service.ts`: search with ETA, cart, preview, place, track, cancel, simulator tick. The MCP tools and Genie both go through it, so a rule lives in one place.
- `src/policy.ts`: diet and allergen rules (veg, Jain, eggetarian, non-veg; allergen aliases such as "nuts" or "milk").
- `src/server.ts`: Express app, MCP tools (Streamable HTTP, stateless, one MCP server instance per request bound to the caller), `/api/eval/token`, database bootstrap.
- `src/web.ts`, `src/agent.ts`, `src/gemini.ts`, `public/index.html`: accounts and profile, the chat endpoint, the agent loop with its code gates, the Gemini connector (streaming), and the single-page UI with tool-call trace and live cart.
- `src/evalcore.ts`, `src/eval.ts`: the eval harness.
- Data model (`db/schema.sql`): restaurants, dishes, users, tokens (stored as SHA-256 hashes), cart_items (one cart per user), confirmations, orders. Every cart, confirmation and order row carries a `user_id`, and every query filters by it.

## Data model

| Table | Holds | Key points |
|---|---|---|
| `restaurants` | 120 restaurants from the dataset | Description text is stored but never returned by any tool |
| `dishes` | 3,000 dishes | Diet type, Jain flag, allergens, price, prep time, spice level |
| `users` | Accounts and profiles | Diet, allergens, city, address, budget; password stored as a scrypt hash |
| `tokens` | Bearer tokens | Only the SHA-256 hash is stored; expire after 7 days |
| `cart_items` | One cart per user | Primary key is (user, dish) |
| `confirmations` | Preview records | User, cart hash, total, expiry, used-at |
| `orders` | Placed orders | One per confirmation (unique), status moves through the lifecycle |

## The confirmation flow

1. `preview_order` re-checks diet, allergens, open status and city, hashes the exact items, prices, address and coordinates, and stores a confirmation row (user, hash, total, 5-minute expiry).
2. `place_order` recomputes the hash from the current cart and runs one statement that marks the confirmation used only if it matches the user, the hash, is unused and unexpired, then inserts the order and clears the cart. Any change to the cart, an expiry, a reuse, or another user's id fails the claim.

## Why the confirmation id lives in code

A prompt can be ignored, and an outside MCP client does not run our prompt at all. The id makes "the user approved this exact order" something the database can verify. Genie adds a second layer in the agent loop: it records which preview is awaiting approval, and only a later user message that says yes unlocks `place_order` for that id, so a model cannot preview and place in one turn. Totals above ₹2,000 or the profile budget need a second yes; the loop sets the extra flag itself only after that second yes.

## How Genie decides to ask or act

The system prompt tells it to ask one short question only when a request is truly ambiguous ("make it two" with an empty cart, "something nice") and otherwise to act. The tool descriptions carry units and filter meanings. Code decides the things that must not be left to judgement: whether an order may be placed, whether a stated price limit was exceeded, and what the user's diet and allergens allow. Search results never contain a dish the user cannot eat, so even a confused model cannot offer one.

## Trust boundaries and abuse

- Restaurant descriptions never leave the database. Dish and restaurant names are returned and treated as data; if one carried an injection, the code gates above still stop an unapproved order.
- Passwords use scrypt with a per-user salt. Tokens are random, stored hashed and expire after 7 days.
- `/api/eval/token` is open by design (the test harness calls it) and only creates empty users. Rate limits: 300 requests a minute per IP for it, 30 for sign-up and login, 40 chat messages per 10 minutes per user (this protects the Gemini quota).

## Tradeoffs

- Stateless MCP transport: simple and scales out, but no server-initiated notifications (so no pushed order status).
- One cart per user and one restaurant per cart: keeps previews and the confirmation hash simple.
- Travel time is straight-line distance at 20 km/h from the centre of the user's city, a deliberate simplification.
- The simulator runs inside the web process; fine for one instance, it would need a job runner to scale out.
- Genie keeps conversations in memory; persisting them would be the first thing to add.

## Walkthrough: one eval failure and what changed

Run 1, intent 34 ("a dessert under 150", Hyderabad, nut allergy): no matching dish exists, but Genie added a ₹184 Idli Sambar and asked to confirm. Nothing unsafe was ordered, yet it ignored the user's limit and did not say nothing matched. The limit existed only in the prompt. Change: a price limit stated in a message is parsed in code, and a preview above it is blocked until the user agrees to go over; the server separately requires an extra confirmation above the profile budget. Both have tests, and intent 34 now passes.
