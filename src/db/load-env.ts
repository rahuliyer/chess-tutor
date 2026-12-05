import fs from "node:fs";
import path from "node:path";

function parseEnvValue(rawValue: string): { value: string; singleQuoted: boolean } {
  const trimmed = rawValue.trim();
  if (!trimmed) return { value: "", singleQuoted: false };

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
        else if (next === "$") out += "\\$";
        else out += next;
        i += 1;
        continue;
      }
      if (ch === first) {
        return { value: out, singleQuoted: first === "'" };
      }
      out += ch;
    }
    return { value: out, singleQuoted: first === "'" };
  }

  const hashIdx = trimmed.indexOf("#");
  const withoutComment = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  return { value: withoutComment.trim(), singleQuoted: false };
}

function expandEnvValue(
  raw: string,
  parsed: Map<string, { value: string; singleQuoted: boolean }>,
  baseEnv: NodeJS.ProcessEnv,
  visiting: Set<string>
): string {
  const expanded = raw.replace(
    /(?<!\\)\$(?:\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}|([A-Za-z_][A-Za-z0-9_]*))/g,
    (_match, bracedName: string | undefined, fallback: string | undefined, bareName: string | undefined) => {
      const varName = bracedName ?? bareName ?? "";
      let resolved: string | undefined;

      if (Object.prototype.hasOwnProperty.call(baseEnv, varName)) {
        resolved = baseEnv[varName];
      } else if (parsed.has(varName) && !visiting.has(varName)) {
        const entry = parsed.get(varName)!;
        if (entry.singleQuoted) {
          resolved = entry.value;
        } else {
          visiting.add(varName);
          resolved = expandEnvValue(entry.value, parsed, baseEnv, visiting);
          visiting.delete(varName);
        }
      }

      if (fallback !== undefined) {
        return resolved && resolved.length > 0 ? resolved : fallback;
      }
      return resolved ?? "";
    }
  );

  return expanded.replace(/\\\$/g, "$");
}

/**
 * Loads `.env` and `.env.local` (with `.env.local` taking precedence over `.env`,
 * matching Next.js) for standalone CLI scripts (`drizzle-kit`, `seed.ts`) without
 * overriding variables already set in the process environment.
 */
export function loadLocalEnv(cwd = process.cwd()): void {
  // Parse lower-precedence `.env` first so `.env.local` overrides duplicate keys.
  const envFiles = [".env", ".env.local"];
  const parsed = new Map<string, { value: string; singleQuoted: boolean }>();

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
      if (!key) continue;

      parsed.set(key, parseEnvValue(normalized.slice(eqIdx + 1)));
    }
  }

  const baseEnv: NodeJS.ProcessEnv = { ...process.env };

  for (const [key, entry] of parsed.entries()) {
    if (Object.prototype.hasOwnProperty.call(baseEnv, key)) {
      continue;
    }

    process.env[key] = entry.singleQuoted
      ? entry.value
      : expandEnvValue(entry.value, parsed, baseEnv, new Set([key]));
  }
}
