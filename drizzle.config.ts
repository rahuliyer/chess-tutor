import { defineConfig } from "drizzle-kit";
import fs from "node:fs";
import path from "node:path";
import { loadLocalEnv } from "./src/db/load-env";

loadLocalEnv();

const dbUrl = process.env.TURSO_DATABASE_URL ?? "file:./local.db";
const isRemoteTurso =
  dbUrl.startsWith("libsql://") ||
  dbUrl.startsWith("https://") ||
  dbUrl.startsWith("http://");

if (!isRemoteTurso && dbUrl.startsWith("file:")) {
  const filePath = dbUrl.slice("file:".length);
  if (filePath && filePath !== ":memory:") {
    fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  }
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: isRemoteTurso ? "turso" : "sqlite",
  dbCredentials: isRemoteTurso
    ? {
        url: dbUrl,
        authToken: process.env.TURSO_AUTH_TOKEN,
      }
    : {
        url: dbUrl,
      },
});
