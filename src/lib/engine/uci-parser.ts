import type { EngineScore } from "@/lib/chess/eval-utils";

export interface UciPvLine {
  multipv: number;
  depth: number;
  /** Score normalized to White's perspective (+ favors White, - favors Black). */
  score: EngineScore;
  /** Raw UCI move sequence from the evaluated position. */
  pv: string[];
}

export interface UciEvalResult {
  bestMove: string | null;
  ponder: string | null;
  depth: number;
  /** Top PV score normalized to White's perspective. */
  score: EngineScore;
  lines: UciPvLine[];
}

/**
 * Parses a single Stockfish UCI `info ...` line containing a score and pv.
 * Stockfish reports scores from the side-to-move's perspective; `sideToMove`
 * normalizes them to White's perspective.
 */
export function parseUciInfoLine(
  line: string,
  sideToMove: "w" | "b"
): UciPvLine | null {
  if (!line.startsWith("info ") || !line.includes(" pv ")) {
    return null;
  }

  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
  const scoreMatch = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
  const pvMatch = line.match(/\bpv\s+(.+)$/);

  if (!depthMatch || !scoreMatch || !pvMatch) {
    return null;
  }

  const depth = Number(depthMatch[1]);
  const multipv = multipvMatch ? Number(multipvMatch[1]) : 1;
  const scoreType = scoreMatch[1];
  const rawScore = Number(scoreMatch[2]);
  const sign = sideToMove === "w" ? 1 : -1;

  const score: EngineScore =
    scoreType === "mate"
      ? { cp: null, mate: rawScore * sign }
      : { cp: rawScore * sign, mate: null };

  const pv = pvMatch[1]!
    .trim()
    .split(/\s+/)
    .filter((tok) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(tok));

  if (pv.length === 0) {
    return null;
  }

  return {
    multipv,
    depth,
    score,
    pv,
  };
}

export function parseUciBestMoveLine(
  line: string
): { bestMove: string | null; ponder: string | null } | null {
  if (!line.startsWith("bestmove ")) {
    return null;
  }
  const parts = line.trim().split(/\s+/);
  const best = parts[1];
  if (!best || best === "(none)") {
    return { bestMove: null, ponder: null };
  }
  const ponderIdx = parts.indexOf("ponder");
  const ponder =
    ponderIdx !== -1 && parts[ponderIdx + 1] ? parts[ponderIdx + 1]! : null;
  return { bestMove: best, ponder };
}

/**
 * Extracts side-to-move ('w' | 'b') from a standard FEN string.
 */
export function sideToMoveFromFen(fen: string): "w" | "b" {
  const parts = fen.trim().split(/\s+/);
  return parts[1] === "b" ? "b" : "w";
}

/**
 * Aggregates streamed UCI `info` lines by multipv index, keeping the deepest
 * evaluation for each PV rank.
 */
export function collectFinalEval(
  linesByRank: Map<number, UciPvLine>,
  bestMove: string | null,
  ponder: string | null
): UciEvalResult {
  const sorted = Array.from(linesByRank.values()).sort(
    (a, b) => a.multipv - b.multipv
  );
  const top = sorted[0];

  return {
    bestMove: bestMove ?? top?.pv[0] ?? null,
    ponder,
    depth: top?.depth ?? 0,
    score: top?.score ?? { cp: 0, mate: null },
    lines: sorted,
  };
}
