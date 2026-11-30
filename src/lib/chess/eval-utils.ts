export type MoveClassification =
  | "best"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export interface EngineScore {
  /** Centipawns from White's perspective (+ favors White, - favors Black). */
  cp: number | null;
  /** Moves to mate from White's perspective (+ White mates, - Black mates). */
  mate: number | null;
}

/**
 * Converts a Stockfish score (White perspective) into White's win probability
 * in [0, 100] using Lichess's standard logistic scaling curve.
 */
export function scoreToWinProbability(score: EngineScore): number {
  if (score.mate !== null) {
    if (score.mate > 0) return 100;
    if (score.mate < 0) return 0;
    return 50;
  }
  const cp = Math.max(-1500, Math.min(1500, score.cp ?? 0));
  const winProb = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  return Math.max(0, Math.min(100, winProb));
}

/**
 * Normalizes a score to a bounded centipawn value from White's perspective
 * suitable for plotting and centipawn-loss calculations.
 */
export function scoreToEffectiveCp(score: EngineScore): number {
  if (score.mate !== null) {
    return score.mate > 0 ? 1000 : -1000;
  }
  return Math.max(-1000, Math.min(1000, score.cp ?? 0));
}

/**
 * Computes centipawn loss (>= 0) for the player who moved from `before` to `after`.
 * Both scores must be normalized to White's perspective.
 */
export function computeCentipawnLoss(
  beforeWhite: EngineScore,
  afterWhite: EngineScore,
  moverColor: "w" | "b"
): number {
  const sign = moverColor === "w" ? 1 : -1;
  const beforeForMover = scoreToEffectiveCp(beforeWhite) * sign;
  const afterForMover = scoreToEffectiveCp(afterWhite) * sign;
  return Math.max(0, Math.round(beforeForMover - afterForMover));
}

/**
 * Computes win-probability drop (in percentage points, >= 0) for the mover.
 */
export function computeWinProbDrop(
  beforeWhite: EngineScore,
  afterWhite: EngineScore,
  moverColor: "w" | "b"
): number {
  const beforeWhiteProb = scoreToWinProbability(beforeWhite);
  const afterWhiteProb = scoreToWinProbability(afterWhite);
  const beforeMoverProb =
    moverColor === "w" ? beforeWhiteProb : 100 - beforeWhiteProb;
  const afterMoverProb =
    moverColor === "w" ? afterWhiteProb : 100 - afterWhiteProb;
  return Math.max(0, beforeMoverProb - afterMoverProb);
}

/**
 * Classifies a move using win-probability drop + centipawn loss thresholds.
 */
export function classifyMove(
  beforeWhite: EngineScore,
  afterWhite: EngineScore,
  moverColor: "w" | "b",
  playedUci?: string,
  bestUci?: string
): MoveClassification {
  if (playedUci && bestUci && playedUci === bestUci) {
    return "best";
  }

  const winDrop = computeWinProbDrop(beforeWhite, afterWhite, moverColor);
  const cpl = computeCentipawnLoss(beforeWhite, afterWhite, moverColor);

  if (winDrop >= 20 || cpl >= 250) return "blunder";
  if (winDrop >= 10 || cpl >= 120) return "mistake";
  if (winDrop >= 5 || cpl >= 60) return "inaccuracy";
  if (winDrop <= 1 && cpl <= 15) return "best";
  if (winDrop <= 2.5 && cpl <= 35) return "excellent";
  return "good";
}

/**
 * Per-move accuracy (0..100) using Lichess's win-probability drop curve.
 */
export function moveAccuracyFromWinDrop(winDropPercent: number): number {
  const clampedDrop = Math.max(0, winDropPercent);
  const raw = 103.1668 * Math.exp(-0.04354 * clampedDrop) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

/**
 * Computes overall player accuracy % (0..100) and ACPL across a list of ply drops.
 */
export function computeGameAccuracySummary(
  moves: Array<{ winDrop: number; cpl: number }>
): { accuracy: number; acpl: number } {
  if (moves.length === 0) {
    return { accuracy: 100, acpl: 0 };
  }
  const totalAcc = moves.reduce(
    (sum, m) => sum + moveAccuracyFromWinDrop(m.winDrop),
    0
  );
  const totalCpl = moves.reduce((sum, m) => sum + Math.max(0, m.cpl), 0);
  return {
    accuracy: Number((totalAcc / moves.length).toFixed(1)),
    acpl: Number((totalCpl / moves.length).toFixed(1)),
  };
}

/**
 * Formats an EngineScore (White perspective) for compact display (e.g. "+1.4", "-0.3", "M3", "-M2").
 */
export function formatEvalScore(score: EngineScore): string {
  if (score.mate !== null) {
    return score.mate > 0 ? `M${score.mate}` : `-M${Math.abs(score.mate)}`;
  }
  const tenths = Math.round((score.cp ?? 0) / 10);
  const pawns = tenths / 10;
  const sign = pawns > 0 ? "+" : "";
  return `${sign}${pawns.toFixed(1)}`;
}

export function classificationBadge(
  classification: MoveClassification
): { symbol: string; label: string; color: string } {
  switch (classification) {
    case "best":
      return { symbol: "★", label: "Best", color: "#10b981" };
    case "excellent":
      return { symbol: "!", label: "Excellent", color: "#34d399" };
    case "good":
      return { symbol: "✓", label: "Good", color: "#60a5fa" };
    case "inaccuracy":
      return { symbol: "?!", label: "Inaccuracy", color: "#f59e0b" };
    case "mistake":
      return { symbol: "?", label: "Mistake", color: "#f97316" };
    case "blunder":
      return { symbol: "??", label: "Blunder", color: "#ef4444" };
  }
}
