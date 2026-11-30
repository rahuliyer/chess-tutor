import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function main() {
  const stockfishPkgPath = require.resolve("stockfish/package.json");
  const binDir = path.join(path.dirname(stockfishPkgPath), "bin");
  const targetDir = path.resolve(process.cwd(), "public/stockfish");

  fs.mkdirSync(targetDir, { recursive: true });

  const files = [
    "stockfish-19-lite-single.js",
    "stockfish-19-lite-single.wasm",
  ];

  for (const file of files) {
    const src = path.join(binDir, file);
    const dest = path.join(targetDir, file);
    if (!fs.existsSync(src)) {
      throw new Error(`Expected Stockfish asset not found: ${src}`);
    }
    fs.copyFileSync(src, dest);
  }

  console.log(`Copied Stockfish lite-single assets to ${targetDir}`);
}

main();
