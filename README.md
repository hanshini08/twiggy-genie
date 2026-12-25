# Twiggy Genie

A food-delivery backend for six Indian cities, a remote **MCP server** that exposes it to any MCP-capable assistant, and **Genie**, Twiggy's own web chat agent that orders through the same MCP tools.

- Live app and MCP endpoint: `https://YOUR-APP.onrender.com` (MCP at `/mcp`)  ← replace after deploying
- Design notes and walkthrough answers: [ARCHITECTURE.md](ARCHITECTURE.md)
- Eval results: [EVAL.md](EVAL.md) (run 1 kept in [EVAL-run1.md](EVAL-run1.md))

## Get a test token

```bash
curl -X POST https://YOUR-APP.onrender.com/api/eval/token \
  -H "content-type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
# {"token":"..."}
```

`diet` is `veg`, `jain`, `eggetarian` or `nonveg`. Every call creates a fresh user with that profile. Cities: Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune (common alternative names such as Bangalore also work). Use the token as `Authorization: Bearer <token>` against `/mcp`.

Try it with MCP Inspector (`npx @modelcontextprotocol/inspector`, transport **Streamable HTTP**, add the bearer header) or Cursor. Claude Desktop needs a bridge such as `mcp-remote` for bearer tokens.

## MCP tools

All have typed input and output schemas. Tool errors come back with `isError: true` and a plain-language reason.

| Tool | What it does |
|---|---|
| `search_restaurants` | Dishes in the user's city, filtered by name, cuisine, max price, min rating, max ETA, min spice. Dishes that break the user's diet or allergens are never returned. |
| `get_menu` | A restaurant's menu; dishes the user cannot eat carry a `blocked_reason`. |
| `add_to_cart` | Sets a dish's quantity (0 removes). One restaurant per cart. |
| `view_cart` | Items and total. |
| `preview_order` | Re-checks everything and returns a single-use `confirmation_id` (5 minutes). |
| `place_order` | Needs a valid `confirmation_id` for exactly the current cart. |
| `track_order` / `cancel_order` | Status; cancel only while `PLACED` or `ACCEPTED`. |

Order lifecycle: `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, advanced by a simulator (one stage every 30 seconds). Delivery ETA = prep time + travel time (straight-line distance at 20 km/h).

## Guardrails (enforced in code)

- Diet and allergens are checked at search, `add_to_cart`, `preview_order` and `place_order`.
- `place_order` succeeds only with an unexpired, unused confirmation id for the same user and the same cart (items, prices and address are hashed). Claiming the id, creating the order and clearing the cart are one SQL statement.
- Totals above ₹2,000, or above the profile budget, need an extra explicit confirmation flag.
- Genie additionally refuses to call `place_order` until the user has said yes in a later message to that exact preview, and blocks a preview that exceeds a limit the user stated ("under ₹150").
- Restaurant descriptions (where the injections live) are never sent to the model: no tool returns them.
- Closed restaurants cannot be added to a cart or ordered from.

## Run locally

```bash
npm install
cp .env.example .env        # add GEMINI_API_KEY (Google AI Studio, free tier works)
npm start                   # http://localhost:3000 (chat UI) and /mcp
```

Without `DATABASE_URL` the server uses a throwaway in-memory Postgres. With one, it creates the schema and seeds the dataset on start.

```bash
npm test                    # 13 tests, no network needed
npm run eval -- --n 5       # first 5 sample intents; omit --n for all 40 (uses your Gemini key)
npm run eval -- --rescore   # re-score eval-results.json without calling the model
```

## Eval results

40 sample intents, each run end to end through Genie with a fresh user (`gemini-3.5-flash-lite`, free tier). Full per-intent tables are in EVAL.md.

| | Run 1 (before fixes) | Run 2 (after fixes) |
|---|---|---|
| Passed, first scoring rule | 38/40 | 38/40 |
| Constraint violations | 0 | 0 |
| Avg tool calls per intent | 3.5 | 2.9 |
| Latency avg / p50 / p95 | 15.2s / 11.8s / 40.8s (includes rate-limit waits) | 6.2s / 5.3s / 13.3s (excludes them) |
| Tokens in / out | 370,874 / 5,151 | 376,487 / 4,901 |
| Cost at list price ($0.30 / $2.50 per 1M) | about $0.12 | about $0.13 |

Billed cost was $0 on the free tier. Run 1 predates the latency accounting fix and cost reporting, so those figures are computed from its totals.

Things worth knowing:

- Failures differed between the runs (#21 and #34, then #20 and #37), so the model is not fully deterministic; treat one run as a sample.
- Run 1 #34 was a real bug: Genie added a ₹184 dish to "a dessert under ₹150". Fix: stated limits are now enforced in code. Run 1 #21 came from Genie putting "dinner" in the dish-name filter; fixed in the tool description and prompt.
- The first scoring rule also required Genie to reach an order preview, which the dataset does not ask for. The two failures in run 2 were honest answers (no dessert under ₹150 exists in Mumbai; a list of options for the user to choose from). The preview check is now reported separately: Genie reached a preview in 19 of the 21 intents where one was expected. Re-scoring run 2 under the dataset's own checks gives 40/40.
- Intent 6 ("Spice House 7") names a restaurant that is not in the dataset.

## Not done

- Bonus features (voice, Hinglish, group orders, weather suggestions).
- Preference memory from past orders (G2) and live order tracking pushed into the chat (G3). `track_order` and the simulator exist; the chat does not push status updates.
- Email verification and password reset. `open_hours` are not enforced (only `is_open`).
- Genie's conversation state is in server memory, so a restart clears it. On Render's free plan the server sleeps when idle, so the first request after a pause is slow.
