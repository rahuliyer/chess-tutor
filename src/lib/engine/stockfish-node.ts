import { Chess } from "chess.js";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createRequire } from "node:module";
import readline from "node:readline";
import {
  collectFinalEval,
  parseUciBestMoveLine,
  parseUciInfoLine,
  sideToMoveFromFen,
  type UciEvalResult,
  type UciPvLine,
} from "./uci-parser";

const require = createRequire(import.meta.url);

export interface NodeEvalOptions {
  depth?: number;
  multiPv?: number;
  movetimeMs?: number;
}

/**
 * Node-side Stockfish 19 lite-single engine runner for CI tests and
 * curriculum puzzle optimality verification.
 */
export class StockfishNodeEngine {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private rl: readline.Interface | null = null;
  private listeners = new Set<(line: string) => void>();
  private initialized = false;
  private queue: Promise<unknown> = Promise.resolve();

  async init(): Promise<void> {
    if (this.initialized) return;

    const stockfishPkg = require("stockfish") as {
      findEngine: (flavor: string) => string;
    };
    const enginePath = stockfishPkg.findEngine("lite-single");

    const proc = spawn(process.execPath, [enginePath], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.proc = proc;

    const rl = readline.createInterface({ input: proc.stdout });
    this.rl = rl;
    rl.on("line", (line) => {
      for (const listener of this.listeners) {
        listener(line);
      }
    });

    await this.sendAndWait("uci", (line) => line === "uciok");
    await this.sendAndWait("isready", (line) => line === "readyok");
    this.initialized = true;
  }

  private send(command: string): void {
    if (!this.proc) {
      throw new Error("StockfishNodeEngine is not initialized");
    }
    this.proc.stdin.write(`${command}\n`);
  }

  private sendAndWait(
    command: string,
    predicate: (line: string) => boolean,
    timeoutMs = 15000
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.listeners.delete(onLine);
        reject(new Error(`Timed out waiting for Stockfish response to: ${command}`));
      }, timeoutMs);

      const onLine = (line: string) => {
        if (predicate(line)) {
          clearTimeout(timer);
          this.listeners.delete(onLine);
          resolve();
        }
      };

      this.listeners.add(onLine);
      this.send(command);
    });
  }

  evaluatePosition(
    fen: string,
    options: NodeEvalOptions = {}
  ): Promise<UciEvalResult> {
    // Fail fast on illegal FENs (e.g. opponent king already in check)
    new Chess(fen);

    const run = async (): Promise<UciEvalResult> => {
      await this.init();
      const depth = options.depth ?? 12;
      const multiPv = options.multiPv ?? 1;
      const sideToMove = sideToMoveFromFen(fen);

      this.send("ucinewgame");
      this.send(`setoption name MultiPV value ${multiPv}`);
      await this.sendAndWait("isready", (line) => line === "readyok");
      this.send(`position fen ${fen}`);

      const linesByRank = new Map<number, UciPvLine>();

      return new Promise<UciEvalResult>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.listeners.delete(onLine);
          this.send("stop");
          reject(new Error(`Stockfish evaluation timed out on FEN: ${fen}`));
        }, Math.max(20000, (options.movetimeMs ?? 5000) * 4));

        const onLine = (line: string) => {
          const parsedInfo = parseUciInfoLine(line, sideToMove);
          if (parsedInfo) {
            const existing = linesByRank.get(parsedInfo.multipv);
            if (!existing || parsedInfo.depth >= existing.depth) {
              linesByRank.set(parsedInfo.multipv, parsedInfo);
            }
            return;
          }

          const best = parseUciBestMoveLine(line);
          if (best) {
            clearTimeout(timer);
            this.listeners.delete(onLine);
            resolve(collectFinalEval(linesByRank, best.bestMove, best.ponder));
          }
        };

        this.listeners.add(onLine);
        if (options.movetimeMs) {
          this.send(`go movetime ${options.movetimeMs}`);
        } else {
          this.send(`go depth ${depth}`);
        }
      });
    };

    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  async quit(): Promise<void> {
    if (!this.proc) return;
    try {
      this.send("quit");
    } catch {
      // ignore write errors if already closed
    }
    this.rl?.close();
    this.proc.kill();
    this.proc = null;
    this.rl = null;
    this.listeners.clear();
    this.initialized = false;
  }
}
