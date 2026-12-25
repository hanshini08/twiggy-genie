import { readFileSync } from "node:fs";

export type Query = (sql: string, params?: unknown[]) => Promise<unknown>;
const load = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));

export async function seed(query: Query) {
  for (const [table, rows] of [["restaurants", load("restaurants")], ["dishes", load("dishes")]] as const) {
    await query(
      `INSERT INTO ${table} SELECT * FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(rows)],
    );
  }
}
