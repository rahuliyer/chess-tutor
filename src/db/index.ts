import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type AppDatabase = LibSQLDatabase<typeof schema>;

function ensureLocalParentDir(url: string) {
  if (!url.startsWith("file:")) return;
  const filePath = url.slice("file:".length);
  if (filePath === ":memory:" || !filePath) return;
  const resolvedDir = path.dirname(path.resolve(filePath));
  if (!fs.existsSync(resolvedDir)) {
    fs.mkdirSync(resolvedDir, { recursive: true });
  }
}

export function createDbConnection(
  url = process.env.TURSO_DATABASE_URL ?? "file:./local.db",
  authToken = process.env.TURSO_AUTH_TOKEN
): { client: Client; db: AppDatabase } {
  ensureLocalParentDir(url);
  const client = createClient({
    url,
    authToken: authToken || undefined,
  });
  const db = drizzle(client, { schema });
  return { client, db };
}

const globalForDb = globalThis as unknown as {
  __chessTutorClient?: Client;
  __chessTutorDb?: AppDatabase;
  __chessTutorUrl?: string;
};

export function getDbConnection(): { client: Client; db: AppDatabase } {
  const url = process.env.TURSO_DATABASE_URL ?? "file:./local.db";
  if (
    !globalForDb.__chessTutorClient ||
    !globalForDb.__chessTutorDb ||
    globalForDb.__chessTutorUrl !== url
  ) {
    const conn = createDbConnection(url, process.env.TURSO_AUTH_TOKEN);
    globalForDb.__chessTutorClient = conn.client;
    globalForDb.__chessTutorDb = conn.db;
    globalForDb.__chessTutorUrl = url;
  }
  return {
    client: globalForDb.__chessTutorClient,
    db: globalForDb.__chessTutorDb,
  };
}

export function getDb(): AppDatabase {
  return getDbConnection().db;
}

export async function checkDbHealth(): Promise<{
  ok: boolean;
  driver: "turso" | "sqlite";
}> {
  const url = process.env.TURSO_DATABASE_URL ?? "file:./local.db";
  const driver =
    url.startsWith("libsql://") || url.startsWith("https://")
      ? "turso"
      : "sqlite";
  const { client } = getDbConnection();
  await client.execute("SELECT 1");
  return { ok: true, driver };
}
