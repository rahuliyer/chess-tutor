import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import { ensureSchema } from "./ensure-schema";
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
  __chessTutorConnectionKey?: string;
  __chessTutorSchemaKey?: string;
  __chessTutorSchemaPromise?: Promise<void>;
};

export function getDbConnection(): { client: Client; db: AppDatabase } {
  const url = process.env.TURSO_DATABASE_URL ?? "file:./local.db";
  const authToken = process.env.TURSO_AUTH_TOKEN ?? "";
  const connectionKey = `${url}\0${authToken}`;

  if (
    !globalForDb.__chessTutorClient ||
    !globalForDb.__chessTutorDb ||
    globalForDb.__chessTutorConnectionKey !== connectionKey
  ) {
    const conn = createDbConnection(url, authToken || undefined);
    globalForDb.__chessTutorClient = conn.client;
    globalForDb.__chessTutorDb = conn.db;
    globalForDb.__chessTutorConnectionKey = connectionKey;
    globalForDb.__chessTutorSchemaKey = undefined;
    globalForDb.__chessTutorSchemaPromise = undefined;
  }
  return {
    client: globalForDb.__chessTutorClient,
    db: globalForDb.__chessTutorDb,
  };
}

export function getDb(): AppDatabase {
  return getDbConnection().db;
}

/**
 * Idempotently ensures all application tables exist on the active singleton
 * database connection (runs once per process/connection, retries on failure).
 * No-ops when called with a custom isolated test database instance.
 */
export async function ensureDbSchemaReady(db?: AppDatabase): Promise<void> {
  if (db && db !== globalForDb.__chessTutorDb) {
    return;
  }

  const { client } = getDbConnection();
  const key = globalForDb.__chessTutorConnectionKey;

  if (
    !globalForDb.__chessTutorSchemaPromise ||
    globalForDb.__chessTutorSchemaKey !== key
  ) {
    globalForDb.__chessTutorSchemaKey = key;
    const promise = ensureSchema(client).catch((err) => {
      if (globalForDb.__chessTutorSchemaPromise === promise) {
        globalForDb.__chessTutorSchemaPromise = undefined;
        globalForDb.__chessTutorSchemaKey = undefined;
      }
      throw err;
    });
    globalForDb.__chessTutorSchemaPromise = promise;
  }

  await globalForDb.__chessTutorSchemaPromise;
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
