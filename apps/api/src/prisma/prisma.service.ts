import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { PrismaClient } from "@prisma/client";
import { resolve } from "node:path";

function dbConfig() {
  const raw = process.env.TURSO_DATABASE_URL || "file:./prisma/dev.db";
  // Relative file: URLs are resolved from the api package root (cwd for npm scripts).
  const url = raw.startsWith("file:") && !raw.startsWith("file:/") ? `file:${resolve(process.cwd(), raw.slice(5))}` : raw;
  return { url, authToken: process.env.TURSO_AUTH_TOKEN || undefined };
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ adapter: new PrismaLibSQL(dbConfig()) });
  }
  async onModuleInit() {
    await this.$connect();
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
