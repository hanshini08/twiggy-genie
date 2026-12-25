import { test } from "node:test";
import assert from "node:assert";
import { rescore } from "./evalcore.js";

const row = (id: number, checks: object, violations: string[] = [], reply = "ok") =>
  ({ id, text: "", pass: false, checks, violations, reply, tools: 1, llmCalls: 1, ms: 1, waitedMs: 0, infeasible: false, tokensIn: 0, tokensOut: 0 });

test("rescore ignores the preview check but still fails real problems", () => {
  const r = rescore({ summary: { intents: 4 }, rows: [
    row(1, { reached_preview: false, diet_ok: true }),            // only our stricter check failed
    row(2, { reached_preview: true, no_allergen: false }),         // real failure
    row(3, { diet_ok: true }, ["added X: contains peanut"]),       // violation
    row(4, { diet_ok: true }, [], "Gemini error 429: quota"),      // infrastructure error
  ] });
  assert.deepEqual(r.rows.map((x: any) => x.pass), [true, false, false, false]);
  assert.equal(r.summary.previewApplicable, 2);
  assert.equal(r.summary.previewReached, 1);
});
