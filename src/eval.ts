// Usage: npm run eval                 (all 40 intents)
//        npm run eval -- --n 5        (first 5)
//        npm run eval -- --ids 1,4,11
import { readFileSync, writeFileSync } from "node:fs";
import { openDb } from "./server.js";
import { geminiLlm } from "./gemini.js";
import { runEval, report, rescore } from "./evalcore.js";

const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
if (process.argv.includes("--rescore")) { // re-score eval-results.json without calling the model
  const r = rescore(JSON.parse(readFileSync("eval-results.json", "utf8")));
  writeFileSync("eval-results.json", JSON.stringify(r, null, 1));
  writeFileSync("EVAL.md", report(r as any, model));
  console.log(JSON.stringify(r.summary, null, 1) + "\n\nRe-scored. Saved EVAL.md and eval-results.json");
  process.exit(0);
}
if (!process.env.GEMINI_API_KEY) { console.error("GEMINI_API_KEY is not set (see .env)"); process.exit(1); }
delete process.env.DATABASE_URL; // evals always use a throwaway database
const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const all = Array.from({ length: 40 }, (_, i) => i + 1);
const ids = arg("--ids") ? arg("--ids")!.split(",").map(Number) : arg("--n") ? all.slice(0, Number(arg("--n"))) : undefined;

const result = await runEval({
  db: await openDb(), llm: geminiLlm(), ids, log: console.log,
  // List price for gemini-3.5-flash-lite (USD per 1M tokens, Dec 2026). Override with PRICE_IN_PER_M / PRICE_OUT_PER_M.
  priceIn: process.env.PRICE_IN_PER_M ? Number(process.env.PRICE_IN_PER_M) : model === "gemini-3.5-flash-lite" ? 0.3 : undefined,
  priceOut: process.env.PRICE_OUT_PER_M ? Number(process.env.PRICE_OUT_PER_M) : model === "gemini-3.5-flash-lite" ? 2.5 : undefined,
});
writeFileSync("eval-results.json", JSON.stringify(result, null, 1));
writeFileSync("EVAL.md", report(result, model));
console.log("\n" + JSON.stringify(result.summary, null, 1) + "\n\nSaved EVAL.md and eval-results.json");
