"use client";

import { Chess } from "chess.js";
import {
  classifyMove,
  computeCentipawnLoss,
  computeGameAccuracySummary,
  computeWinProbDrop,
  scoreToEffectiveCp,
  type EngineScore,
  type MoveClassification,
} from "@/lib/chess/eval-utils";
import {
  collectFinalEval,
  parseUciBestMoveLine,
  parseUciInfoLine,
  parseUciTerminalScore,
  sideToMoveFromFen,
  type UciEvalResult,
  type UciPvLine,
} from "./uci-parser";

export interface BrowserEvalOptions {
  depth?: number;
  multiPv?: number;
  movetimeMs?: number;
}

export interface AnalyzedPly {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EngineScore;
  evalAfter: EngineScore;
  bestMoveUci: string | null;
  bestPvUci: string[];
  cpl: number;
  winDrop: number;
  classification: MoveClassification;
}

export interface FullGameAnalysis {
  plies: AnalyzedPly[];
  accuracyWhite: number;
  accuracyBlack: number;
  acplWhite: number;
  acplBlack: number;
}

const WORKER_SCRIPT_URL = "/stockfish/stockfish-19-lite-single.js";

/**
 * Picks a human-like move from MultiPV candidates for Elo levels below
 * Stockfish's native 1320 UCI_Elo floor so beginners get realistic, winnable games.
 */
export function selectCalibratedCandidate(
  lines: UciPvLine[],
  targetElo: number,
  sideToMove: "w" | "b",
  rng: () => number = Math.random
): string | null {
  if (lines.length === 0) return null;
  const bestLine = lines[0]!;
  if (lines.length === 1 || targetElo >= 1320) {
    return bestLine.pv[0] ?? null;
  }

  const sign = sideToMove === "w" ? 1 : -1;
  const bestCp = scoreToEffectiveCp(bestLine.score) * sign;

  // Map Elo [650..1320] to max tolerated centipawn slip & best-move probability
  const t = Math.max(0, Math.min(1, (targetElo - 650) / (1320 - 650)));
  const playBestProb = 0.35 + t * 0.45; // 35% at 650 -> 80% at 1320
  const maxSlipCp = Math.round(320 - t * 240); // 320cp at 650 -> 80cp at 1320

  if (rng() < playBestProb) {
    return bestLine.pv[0] ?? null;
  }

  const plausible = lines.filter((line) => {
    const lineCp = scoreToEffectiveCp(line.score) * sign;
    const slip = bestCp - lineCp;
    return slip >= 0 && slip <= maxSlipCp && line.pv[0];
  });

  if (plausible.length <= 1) {
    return bestLine.pv[0] ?? null;
  }

  const nonBest = plausible.slice(1);
  const idx = Math.min(nonBest.length - 1, Math.floor(rng() * nonBest.length));
  return nonBest[idx]?.pv[0] ?? bestLine.pv[0] ?? null;
}

export class StockfishBrowserClient {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private listeners = new Set<(line: string) => void>();
  private activeRequestId = 0;
  private queue: Promise<unknown> = Promise.resolve();

  async init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    if (typeof window === "undefined" || typeof Worker === "undefined") {
      throw new Error("StockfishBrowserClient can only run in a browser");
    }

    this.readyPromise = new Promise<void>((resolve, reject) => {
      const worker = new Worker(WORKER_SCRIPT_URL);
      this.worker = worker;

      const onError = (err: ErrorEvent) => {
        worker.removeEventListener("error", onError);
        this.readyPromise = null;
        reject(new Error(`Stockfish Web Worker error: ${err.message}`));
      };
      worker.addEventListener("error", onError);

      worker.onmessage = (event: MessageEvent<string>) => {
        const data = typeof event.data === "string" ? event.data : String(event.data);
        for (const rawLine of data.split(/\r?\n/)) {
          const line = rawLine.trim();
          if (!line) continue;
          for (const listener of this.listeners) {
            listener(line);
          }
        }
      };

      const waitFor = (expected: string) =>
        new Promise<void>((res, rej) => {
          const timer = setTimeout(() => {
            this.listeners.delete(handler);
            rej(new Error(`Stockfish Web Worker timed out waiting for ${expected}`));
          }, 15000);
          const handler = (line: string) => {
            if (line === expected) {
              clearTimeout(timer);
              this.listeners.delete(handler);
              res();
            }
          };
          this.listeners.add(handler);
        });

      const uciDone = waitFor("uciok");
      worker.postMessage("uci");
      uciDone
        .then(() => {
          const readyDone = waitFor("readyok");
          worker.postMessage("isready");
          return readyDone;
        })
        .then(() => {
          worker.removeEventListener("error", onError);
          resolve();
        })
        .catch((err) => {
          this.readyPromise = null;
          reject(err);
        });
    });

    return this.readyPromise;
  }

  private post(cmd: string): void {
    this.worker?.postMessage(cmd);
  }

  private waitForLine(expected: string, timeoutMs = 10000): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.listeners.delete(handler);
        reject(new Error(`Timed out waiting for ${expected}`));
      }, timeoutMs);
      const handler = (line: string) => {
        if (line === expected) {
          clearTimeout(timer);
          this.listeners.delete(handler);
          resolve();
        }
      };
      this.listeners.add(handler);
    });
  }

  /** Cancels any in-flight evaluation so stale searches stop promptly. */
  cancelCurrent(): void {
    this.activeRequestId += 1;
    this.post("stop");
  }

  evaluatePosition(
    fen: string,
    options: BrowserEvalOptions = {}
  ): Promise<UciEvalResult> {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      return Promise.resolve({
        bestMove: null,
        ponder: null,
        depth: 0,
        score: { cp: null, mate: chess.turn() === "w" ? -1 : 1 },
        lines: [],
      });
    }
    if (chess.isDraw()) {
      return Promise.resolve({
        bestMove: null,
        ponder: null,
        depth: 0,
        score: { cp: 0, mate: null },
        lines: [],
      });
    }

    const requestId = ++this.activeRequestId;
    this.post("stop");

    const run = async (): Promise<UciEvalResult> => {
      await this.init();
      if (requestId !== this.activeRequestId) {
        return {
          bestMove: null,
          ponder: null,
          depth: 0,
          score: { cp: 0, mate: null },
          lines: [],
        };
      }

      const depth = options.depth ?? 12;
      const multiPv = options.multiPv ?? 1;
      const sideToMove = sideToMoveFromFen(fen);

      this.post("setoption name UCI_LimitStrength value false");
      this.post("setoption name Skill Level value 20");
      this.post(`setoption name MultiPV value ${multiPv}`);
      const ready = this.waitForLine("readyok");
      this.post("isready");
      await ready;

      if (requestId !== this.activeRequestId) {
        return {
          bestMove: null,
          ponder: null,
          depth: 0,
          score: { cp: 0, mate: null },
          lines: [],
        };
      }

      this.post(`position fen ${fen}`);
      const linesByRank = new Map<number, UciPvLine>();
      let terminalScore: EngineScore | null = null;

      return new Promise<UciEvalResult>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.listeners.delete(onLine);
          this.post("stop");
          reject(new Error("Stockfish browser evaluation timed out"));
        }, 25000);

        const onLine = (line: string) => {
          const parsedInfo = parseUciInfoLine(line, sideToMove);
          if (parsedInfo) {
            const existing = linesByRank.get(parsedInfo.multipv);
            if (!existing || parsedInfo.depth >= existing.depth) {
              linesByRank.set(parsedInfo.multipv, parsedInfo);
            }
            return;
          }
          const parsedTerminal = parseUciTerminalScore(line, sideToMove);
          if (parsedTerminal) {
            terminalScore = parsedTerminal;
            return;
          }
          const best = parseUciBestMoveLine(line);
          if (best) {
            clearTimeout(timer);
            this.listeners.delete(onLine);
            if (requestId !== this.activeRequestId) {
              resolve({
                bestMove: null,
                ponder: null,
                depth: 0,
                score: { cp: 0, mate: null },
                lines: [],
              });
              return;
            }
            resolve(
              collectFinalEval(linesByRank, best.bestMove, best.ponder, terminalScore)
            );
          }
        };

        this.listeners.add(onLine);
        if (options.movetimeMs) {
          this.post(`go movetime ${options.movetimeMs}`);
        } else {
          this.post(`go depth ${depth}`);
        }
      });
    };

    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /**
   * Computes a calibrated bot move for any target Elo in [600..2200].
   */
  async getCalibratedBotMove(
    fen: string,
    targetElo: number
  ): Promise<string | null> {
    const clampedElo = Math.max(600, Math.min(2200, Math.round(targetElo)));
    const sideToMove = sideToMoveFromFen(fen);

    if (clampedElo < 1320) {
      const depth = clampedElo < 850 ? 4 : clampedElo < 1100 ? 6 : 8;
      const result = await this.evaluatePosition(fen, { depth, multiPv: 4 });
      return selectCalibratedCandidate(result.lines, clampedElo, sideToMove);
    }

    const requestId = ++this.activeRequestId;
    this.post("stop");

    const run = async (): Promise<string | null> => {
      await this.init();
      if (requestId !== this.activeRequestId) {
        return null;
      }

      this.post("setoption name MultiPV value 1");
      this.post("setoption name UCI_LimitStrength value true");
      this.post(`setoption name UCI_Elo value ${clampedElo}`);
      const ready = this.waitForLine("readyok");
      this.post("isready");
      await ready;

      if (requestId !== this.activeRequestId) {
        return null;
      }

      this.post(`position fen ${fen}`);

      return new Promise<string | null>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.listeners.delete(onLine);
          this.post("stop");
          reject(new Error("Stockfish bot move timed out"));
        }, 15000);

        const onLine = (line: string) => {
          const best = parseUciBestMoveLine(line);
          if (best) {
            clearTimeout(timer);
            this.listeners.delete(onLine);
            if (requestId !== this.activeRequestId) {
              resolve(null);
              return;
            }
            resolve(best.bestMove);
          }
        };

        this.listeners.add(onLine);
        this.post("go movetime 350");
      });
    };

    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /**
   * Analyzes every ply in a PGN game sequentially, emitting progress callbacks.
   */
  async analyzeFullGame(
    pgn: string,
    options: {
      depth?: number;
      onProgress?: (done: number, total: number) => void;
      shouldCancel?: () => boolean;
    } = {}
  ): Promise<FullGameAnalysis> {
    const depth = options.depth ?? 10;
    const loader = new Chess();
    loader.loadPgn(pgn);
    const history = loader.history({ verbose: true });

    const replay = new Chess();
    const startHeaderFen = loader.header().FEN;
    if (startHeaderFen) {
      replay.load(startHeaderFen);
    }

    const totalPositions = history.length + 1;
    const positionEvals: Array<{
      fen: string;
      score: EngineScore;
      bestMove: string | null;
      pv: string[];
    }> = [];

    if (options.shouldCancel?.()) {
      throw new Error("Analysis cancelled");
    }

    // Evaluate starting position + every post-move position
    const startFen = replay.fen();
    const startEval = await this.evaluatePosition(startFen, { depth, multiPv: 1 });
    if (options.shouldCancel?.()) {
      throw new Error("Analysis cancelled");
    }
    positionEvals.push({
      fen: startFen,
      score: startEval.score,
      bestMove: startEval.bestMove,
      pv: startEval.lines[0]?.pv ?? [],
    });
    options.onProgress?.(1, totalPositions);

    for (let i = 0; i < history.length; i++) {
      if (options.shouldCancel?.()) {
        throw new Error("Analysis cancelled");
      }
      const m = history[i]!;
      replay.move({ from: m.from, to: m.to, promotion: m.promotion });
      const fen = replay.fen();
      let evalRes: UciEvalResult;
      if (replay.isCheckmate()) {
        // Side to move is checkmated -> the mover delivered mate
        evalRes = {
          bestMove: null,
          ponder: null,
          depth,
          score: { cp: null, mate: m.color === "w" ? 0 : 0 },
          lines: [],
        };
        positionEvals.push({
          fen,
          score: { cp: null, mate: m.color === "w" ? 1 : -1 },
          bestMove: null,
          pv: [],
        });
      } else if (replay.isDraw()) {
        positionEvals.push({
          fen,
          score: { cp: 0, mate: null },
          bestMove: null,
          pv: [],
        });
      } else {
        evalRes = await this.evaluatePosition(fen, { depth, multiPv: 1 });
        if (options.shouldCancel?.()) {
          throw new Error("Analysis cancelled");
        }
        positionEvals.push({
          fen,
          score: evalRes.score,
          bestMove: evalRes.bestMove,
          pv: evalRes.lines[0]?.pv ?? [],
        });
      }
      options.onProgress?.(i + 2, totalPositions);
    }

    const plies: AnalyzedPly[] = [];
    const whiteDrops: Array<{ winDrop: number; cpl: number }> = [];
    const blackDrops: Array<{ winDrop: number; cpl: number }> = [];

    for (let i = 0; i < history.length; i++) {
      const m = history[i]!;
      const before = positionEvals[i]!;
      const after = positionEvals[i + 1]!;
      const uci = `${m.from}${m.to}${m.promotion ?? ""}`;
      const cpl = computeCentipawnLoss(before.score, after.score, m.color);
      const winDrop = computeWinProbDrop(before.score, after.score, m.color);
      const classification = classifyMove(
        before.score,
        after.score,
        m.color,
        uci,
        before.bestMove ?? undefined
      );

      if (m.color === "w") {
        whiteDrops.push({ winDrop, cpl });
      } else {
        blackDrops.push({ winDrop, cpl });
      }

      plies.push({
        ply: i + 1,
        moveNumber: Math.floor(i / 2) + 1,
        color: m.color,
        san: m.san,
        uci,
        fenBefore: before.fen,
        fenAfter: after.fen,
        evalBefore: before.score,
        evalAfter: after.score,
        bestMoveUci: before.bestMove,
        bestPvUci: before.pv,
        cpl,
        winDrop,
        classification,
      });
    }

    const whiteSummary = computeGameAccuracySummary(whiteDrops);
    const blackSummary = computeGameAccuracySummary(blackDrops);

    return {
      plies,
      accuracyWhite: whiteSummary.accuracy,
      accuracyBlack: blackSummary.accuracy,
      acplWhite: whiteSummary.acpl,
      acplBlack: blackSummary.acpl,
    };
  }

  terminate(): void {
    this.worker?.terminate();
    this.worker = null;
    this.readyPromise = null;
    this.listeners.clear();
  }
}

let singletonClient: StockfishBrowserClient | null = null;

export function getStockfishClient(): StockfishBrowserClient {
  if (!singletonClient) {
    singletonClient = new StockfishBrowserClient();
  }
  return singletonClient;
}
