import fs from "node:fs";
import path from "node:path";

function parseEnvValue(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return "";

  const first = trimmed[0];
  if (first === '"' || first === "'") {
    let out = "";
    for (let i = 1; i < trimmed.length; i++) {
      const ch = trimmed[i]!;
      if (first === '"' && ch === "\\" && i + 1 < trimmed.length) {
        const next = trimmed[i + 1]!;
        if (next === "n") out += "\n";
        else if (next === "r") out += "\r";
        else if (next === "t") out += "\t";
        else out += next;
        i += 1;
        continue;
      }
      if (ch === first) {
        return out;
      }
      out += ch;
    }
    return out;
  }

  const hashIdx = trimmed.indexOf("#");
  const withoutComment = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  return withoutComment.trim();
}

/**
 * Loads `.env.local` and `.env` (matching Next.js precedence) for standalone CLI
 * scripts (`drizzle-kit`, `seed.ts`) without overriding variables already set in
 * the process environment.
 */
export function loadLocalEnv(cwd = process.cwd()): void {
  const envFiles = [".env.local", ".env"];

  for (const fileName of envFiles) {
    const filePath = path.join(cwd, fileName);
    if (!fs.existsSync(filePath)) continue;

    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const normalized = trimmed.startsWith("export ")
        ? trimmed.slice("export ".length).trim()
        : trimmed;
      const eqIdx = normalized.indexOf("=");
      if (eqIdx <= 0) continue;

      const key = normalized.slice(0, eqIdx).trim();
      if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) {
        continue;
      }

      process.env[key] = parseEnvValue(normalized.slice(eqIdx + 1));
    }
  }
}
