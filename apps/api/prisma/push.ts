/**
 * Applies the Prisma schema to a libSQL database (local file or Turso).
 * Prisma Migrate can't talk to libsql:// URLs directly, so we render the schema
 * to SQL with `prisma migrate diff` and execute it via @libsql/client.
 * Statements are made idempotent (IF NOT EXISTS) so this is safe to re-run.
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { createClient } from "@libsql/client";
import { dbConfig } from "./db-url";

const prismaBin = require.resolve("prisma/build/index.js");
const sql = execFileSync(process.execPath, [
  prismaBin, "migrate", "diff", "--from-empty",
  "--to-schema-datamodel", resolve(__dirname, "schema.prisma"), "--script",
], { encoding: "utf8" })
  .replace(/CREATE TABLE "/g, 'CREATE TABLE IF NOT EXISTS "')
  .replace(/CREATE (UNIQUE )?INDEX "/g, (_m, u) => `CREATE ${u ?? ""}INDEX IF NOT EXISTS "`);

async function main() {
  const cfg = dbConfig();
  const client = createClient(cfg);
  const statements = sql.split(/;\s*\n/).map((s) => s.replace(/^--.*$/gm, "").trim()).filter(Boolean);
  await client.batch(statements, "write");
  // Additive columns on existing tables (CREATE TABLE IF NOT EXISTS skips them).
  for (const st of statements) {
    const m = st.match(/^CREATE TABLE IF NOT EXISTS "(\w+)" \(([\s\S]*)\)$/);
    if (!m) continue;
    const have = new Set((await client.execute(`PRAGMA table_info("${m[1]}")`)).rows.map((r) => String(r.name)));
    for (const line of m[2].split(/,\s*\n/).map((l) => l.trim())) {
      const col = line.match(/^"(\w+)"\s/)?.[1];
      if (!col || have.has(col) || (/NOT NULL/.test(line) && !/DEFAULT/.test(line))) continue;
      await client.execute(`ALTER TABLE "${m[1]}" ADD COLUMN ${line}`);
      console.log(`✓ added column ${m[1]}.${col}`);
    }
  }
  console.log(`✓ schema applied to ${cfg.url.replace(/\?.*$/, "")} (${statements.length} statements)`);
  client.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
