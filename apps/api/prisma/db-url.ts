import "dotenv/config";
import { resolve } from "node:path";

/** Resolve TURSO_DATABASE_URL; relative file: URLs are resolved against apps/api. */
export function dbConfig() {
  const raw = process.env.TURSO_DATABASE_URL || "file:./prisma/dev.db";
  const url = raw.startsWith("file:") && !raw.startsWith("file:/")
    ? `file:${resolve(__dirname, "..", raw.slice(5))}`
    : raw;
  return { url, authToken: process.env.TURSO_AUTH_TOKEN || undefined };
}
