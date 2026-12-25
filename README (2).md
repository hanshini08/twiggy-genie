# Twiggy Genie

A food-delivery backend for six Indian cities, a remote **MCP server** that exposes it to any MCP-capable assistant, and **Genie**, Twiggy's own web chat agent that orders through the same MCP tools.

- Live app and MCP endpoint: `https://twiggy-genie-ma22.onrender.com` (MCP at `/mcp`)
- Design notes and walkthrough answers: [ARCHITECTURE.md](ARCHITECTURE.md)
- Eval results: [EVAL.md](EVAL.md) (run 1 kept in [EVAL-run1.md](EVAL-run1.md))

## Get a test token

```bash
curl -X POST https://twiggy-genie-ma22.onrender.com/api/eval/token \
  -H "content-type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
# {"token":"..."}
```

`diet` is `veg`, `jain`, `eggetarian` or `nonveg`. Every call creates a fresh user with that profile. Cities: Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune (common alternative names such as Bangalore also work). Use the token as `Authorization: Bearer <token>` against `/mcp`.

Try it with MCP Inspector (`npx @modelcontextprotocol/inspector`, transport **Streamable HTTP**, add the bearer header) or Cursor. Claude Desktop needs a bridge such as `mcp-remote` for bearer tokens.

## Feature status

| Item | Status |
|---|---|
| M1 Auth and profile | Done. Sign-up and login; profile (city, address, diet, allergens, budget) is set at sign-up. `PUT /api/profile` updates it, but there is no edit screen in the UI. Every cart and order belongs to one user. |
| M2 Commerce API | Done. Search filters (name, cuisine, price, rating, ETA, spice; diet and allergens come from the profile), menus, carts, order lifecycle with a simulator, closed restaurants rejected. |
| M3 MCP server | Done. 8 tools with typed schemas, per-user bearer auth, confirmation flow. Tested end to end with the official MCP TypeScript SDK client against the live server. MCP Inspector and Claude Desktop were not verified. |
| M4 Genie agent | Done. Multi-turn edits, one clarifying question when ambiguous, preview and a "yes" before ordering. |
| M5 Guardrails in code | Done (see below). |
| M6 Evals | Done. 40 sample intents, results below and in EVAL.md. |
| G1 Streaming and tool trace | Done. |
| G2 Preference memory | Not done. |
| G3 Live order tracking in chat | Not done (`track_order` and the simulator exist). |
| Bonus | None. |

## Test logins

**Web app** (`https://twiggy-genie-ma22.onrender.com`): a demo account is set up with a Bengaluru, vegetarian profile that avoids peanuts and has a ₹500 budget.

- Email: `demo@example.com`
- Password: `demo-pass-123`

You can also create your own account on the sign-up form. This is a demo account with a throwaway password; please don't reuse a real one anywhere.

**MCP and API**: get a bearer token for any profile from `POST /api/eval/token` (see above).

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

## AI usage log

- **Assistant used:** Claude (Anthropic), in a chat conversation, throughout the project.
- **What it did:** proposed the architecture and wrote most of the code (service layer, MCP server, Genie agent loop, eval harness, tests) and drafted this README and ARCHITECTURE.md.
- **What I did:** created the accounts and hosting (GitHub, Neon, Google AI Studio, Render, UptimeRobot), ran every test and eval on my own machine, deployed the app, tried the live app, and reported results and problems back. Problems found this way and fixed: Gemini rejecting tool schemas, the ₹184 dish added to a "under ₹150" request, and Genie searching eight times without answering a vague request.
- **How it was checked:** 14 automated tests; a 40-intent eval on the real model (EVAL.md); a run against a real Postgres server; and repeated runs of a script that places an order through the live MCP server.
- **Model inside the product:** Gemini (`gemini-3.5-flash-lite`) powers Genie.
