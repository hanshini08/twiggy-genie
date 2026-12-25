import { readFileSync } from "node:fs";
import pg from "pg";
import { seed } from "./seed.js";

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
await db.query(readFileSync("db/schema.sql", "utf8"));
await seed((sql, params) => db.query(sql, params as unknown[]));
await db.end();
console.log("Seeded.");
