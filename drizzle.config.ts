import { defineConfig } from "drizzle-kit";

const dbUrl = process.env.TURSO_DATABASE_URL ?? "file:./local.db";
const isRemoteTurso =
  dbUrl.startsWith("libsql://") ||
  dbUrl.startsWith("https://") ||
  dbUrl.startsWith("http://");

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
