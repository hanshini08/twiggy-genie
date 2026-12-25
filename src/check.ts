import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { seed } from "./seed.js";
const db = new PGlite();
await db.exec(readFileSync("db/schema.sql", "utf8"));
await seed((s, p) => db.query(s, p as any[]));
await seed((s, p) => db.query(s, p as any[]));
console.log((await db.query("select (select count(*) from restaurants) r,(select count(*) from dishes) d")).rows);
