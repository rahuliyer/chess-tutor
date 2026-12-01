import { ALL_LEVELS } from "@/content";
import type { MoveClassification } from "@/lib/chess/eval-utils";
import type { PositionFacts } from "@/lib/chess/position-facts";

export interface ExplainMovePromptInput {
  fenBefore: string;
  fenAfter: string;
  moveSan: string;
  bestMoveSan?: string | null;
  classification: MoveClassification;
  evalBeforeText: string;
  evalAfterText: string;
  pvSan: string[];
  levelId: number;
  factsBefore: PositionFacts;
  factsAfter: PositionFacts;
}

export interface HintPromptInput {
  fen: string;
  tier: 1 | 2 | 3;
  bestMoveSan?: string | null;
  bestMoveUci?: string | null;
  pvSan: string[];
  motifs: string[];
  levelId: number;
  facts: PositionFacts;
}

export interface AskCoachPromptInput {
  fen: string;
  question: string;
  levelId: number;
  facts: PositionFacts;
  pvSan: string[];
  candidateMoveSan?: string | null;
  candidateEvalText?: string | null;
  bestMoveSan?: string | null;
}

export interface TurningPointSummary {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  playedSan: string;
  bestMoveSan: string | null;
  classification: MoveClassification;
  cpl: number;
  fenBefore: string;
  evalBeforeText: string;
  evalAfterText: string;
  pvSan: string[];
}

export interface GameReportPromptInput {
  pgn: string;
  playerColor: "w" | "b";
  levelId: number;
  result: "win" | "loss" | "draw" | "in_progress";
  accuracyPlayer: number;
  acplPlayer: number;
  blunders: number;
  mistakes: number;
  inaccuracies: number;
  turningPoints: TurningPointSummary[];
}

export interface RecommendedStudyItem {
  kind: "lesson" | "puzzle";
  id: string;
  title: string;
  href: string;
  reason: string;
}

export interface CoachGameReport {
  headline: string;
  overallSummary: string;
  strengths: string[];
  improvements: string[];
  turningPointNotes: Array<{
    ply: number;
    moveNumber: number;
    playedSan: string;
    bestMoveSan: string | null;
    commentary: string;
  }>;
  recommendedStudy: RecommendedStudyItem[];
}

export function getLevelCoachingPersona(levelId: number): string {
  if (levelId <= 2) {
    return (
      "Learner level: 600–900 Elo. Use friendly, plain English. Focus on king safety (castling early), " +
      "en passant awareness, undefended (hanging) pieces, simple 1-move checks/captures, and central development. " +
      "Avoid dense grandmaster jargon; keep explanations under 3 concise sentences."
    );
  }
  if (levelId <= 5) {
    return (
      "Learner level: 900–1300 Elo. Focus on tactical patterns (forks, pins, skewers, discovered checks, " +
      "overloading, deflection) and core endgame principles (opposition, Rule of the Square, active rook). " +
      "Keep explanations concrete, encouraging, and under 4 sentences."
    );
  }
  return (
    "Learner level: 1300–1650+ Elo. Discuss outposts, weak squares, pawn breaks, prophylaxis, " +
    "good vs. bad bishops, open files, and concrete forcing-line calculation. Keep explanations crisp and actionable."
  );
}

export function formatFactsDigest(facts: PositionFacts): string {
  const sideName = facts.turn === "w" ? "White" : "Black";
  const hangingText =
    facts.hangingPieces.length > 0
      ? facts.hangingPieces
          .map(
            (h) =>
              `${h.color === "w" ? "White" : "Black"} ${h.pieceName} on ${h.square} (${h.attackers} att vs ${h.defenders} def)`
          )
          .join("; ")
      : "None";

  return [
    `Side to move: ${sideName} (Move ${facts.moveNumber})`,
    `In check: ${facts.inCheck ? "Yes" : "No"} | Material balance (W-B): ${facts.materialBalance >= 0 ? "+" : ""}${facts.materialBalance}`,
    `Hanging/outnumbered pieces: ${hangingText}`,
    `Legal castle moves: ${facts.legalCastleMoves.join(", ") || "None"} | Legal en passant: ${facts.enPassantMoves.join(", ") || "None"}`,
    `White king on ${facts.kingSafety.w.kingSquare ?? "?"} (castled=${facts.kingSafety.w.hasCastledLikely}, backRankRisk=${facts.kingSafety.w.backRankVulnerable})`,
    `Black king on ${facts.kingSafety.b.kingSquare ?? "?"} (castled=${facts.kingSafety.b.hasCastledLikely}, backRankRisk=${facts.kingSafety.b.backRankVulnerable})`,
  ].join("\n");
}

export function buildExplainMovePrompt(input: ExplainMovePromptInput): {
  system: string;
  prompt: string;
} {
  const system = [
    "You are Chess Tutor, an encouraging chess coach.",
    getLevelCoachingPersona(input.levelId),
    "STRICT GROUNDING RULE: Never invent moves, threats, or evaluations. Only cite moves from the verified played move, best move, or Stockfish PV provided below.",
  ].join("\n");

  const pvText = input.pvSan.length > 0 ? input.pvSan.slice(0, 5).join(" ") : "N/A";

  const prompt = [
    `Played move: ${input.moveSan} (classification: ${input.classification})`,
    `Evaluation: ${input.evalBeforeText} -> ${input.evalAfterText}`,
    `Engine best move before move: ${input.bestMoveSan ?? "N/A"}`,
    `Verified Stockfish line (SAN): ${pvText}`,
    "",
    "Verified facts BEFORE move:",
    formatFactsDigest(input.factsBefore),
    "",
    "Verified facts AFTER move:",
    formatFactsDigest(input.factsAfter),
    "",
    "Explain why this move worked or missed a stronger idea, and state one concrete takeaway the learner can apply next turn.",
  ].join("\n");

  return { system, prompt };
}

export function buildHintPrompt(input: HintPromptInput): {
  system: string;
  prompt: string;
} {
  const tierRule =
    input.tier === 1
      ? "TIER 1 HINT: Give a high-level strategic or tactical theme nudge ONLY. Do NOT name the specific piece, square, or move."
      : input.tier === 2
        ? "TIER 2 HINT: Point the learner to the key piece or target square involved without giving away the exact destination move."
        : "TIER 3 HINT: Reveal the best move clearly and explain in 1–2 sentences why it works.";

  const system = [
    "You are Chess Tutor giving a Socratic chess hint.",
    getLevelCoachingPersona(input.levelId),
    tierRule,
    "STRICT GROUNDING RULE: Only cite moves verified in the Stockfish PV below.",
  ].join("\n");

  const prompt = [
    `Hint Tier: ${input.tier} of 3`,
    `Known motifs: ${input.motifs.join(", ") || "tactics"}`,
    `Best move (SAN): ${input.bestMoveSan ?? "N/A"} (UCI: ${input.bestMoveUci ?? "N/A"})`,
    `Verified PV (SAN): ${input.pvSan.slice(0, 4).join(" ") || "N/A"}`,
    "",
    "Verified position facts:",
    formatFactsDigest(input.facts),
  ].join("\n");

  return { system, prompt };
}

export function buildAskCoachPrompt(input: AskCoachPromptInput): {
  system: string;
  prompt: string;
} {
  const system = [
    "You are Chess Tutor answering a learner's chess question about a specific position.",
    getLevelCoachingPersona(input.levelId),
    "STRICT GROUNDING RULE: Never invent moves or tactical lines. Only reference legal moves present in the verified Stockfish PV, best move, or candidate move below.",
  ].join("\n");

  const prompt = [
    `Learner question: ${input.question}`,
    `Engine best move: ${input.bestMoveSan ?? "N/A"}`,
    `Verified Stockfish PV (SAN): ${input.pvSan.slice(0, 5).join(" ") || "N/A"}`,
    input.candidateMoveSan
      ? `Learner's candidate move evaluated by Stockfish: ${input.candidateMoveSan} -> ${input.candidateEvalText ?? "evaluated"}`
      : "",
    "",
    "Verified position facts:",
    formatFactsDigest(input.facts),
    "",
    "Answer the learner's question directly and concisely (2–4 sentences).",
  ]
    .filter(Boolean)
    .join("\n");

  return { system, prompt };
}

/**
 * Deterministically maps a game's accuracy, mistakes, and level to real lessons
 * and puzzle packs from the 8-level curriculum so every recommendation link is 100% valid.
 */
export function recommendStudyFromGame(
  input: GameReportPromptInput
): RecommendedStudyItem[] {
  const level =
    ALL_LEVELS.find((l) => l.id === input.levelId) ?? ALL_LEVELS[0]!;
  const items: RecommendedStudyItem[] = [];

  // 1. If blunders occurred, prioritize board vision / tactics / calculation lesson
  if (input.blunders > 0) {
    const blunderLesson =
      input.levelId <= 2
        ? ALL_LEVELS[0]!.lessons.find((l) => l.id === "l1-hanging-pieces") ??
          level.lessons[0]
        : level.lessons[0];
    if (blunderLesson) {
      const parentLevel =
        ALL_LEVELS.find((l) => l.id === blunderLesson.levelId) ?? level;
      items.push({
        kind: "lesson",
        id: blunderLesson.id,
        title: blunderLesson.title,
        href: `/levels/${parentLevel.slug}/lessons/${blunderLesson.slug}`,
        reason: `You had ${input.blunders} blunder${input.blunders === 1 ? "" : "s"} — sharpening your safety scan before every move will add Elo fastest.`,
      });
    }
  } else {
    const primaryLesson = level.lessons[0];
    if (primaryLesson) {
      items.push({
        kind: "lesson",
        id: primaryLesson.id,
        title: primaryLesson.title,
        href: `/levels/${level.slug}/lessons/${primaryLesson.slug}`,
        reason: `Build on your clean game by reinforcing Level ${level.orderIndex}'s core concepts.`,
      });
    }
  }

  // 2. Always pair with the level's Stockfish-verified puzzle pack
  items.push({
    kind: "puzzle",
    id: `level-${level.id}-puzzles`,
    title: `Level ${level.orderIndex} Tactical Puzzle Pack`,
    href: `/levels/${level.slug}/puzzles`,
    reason: `Drill ${level.puzzles.length} Stockfish-verified puzzles calibrated for ${level.eloMin}–${level.eloMax} Elo.`,
  });

  // 3. Optional secondary lesson from the current level
  const secondLesson = level.lessons.find(
    (l) => !items.some((item) => item.id === l.id)
  );
  if (secondLesson) {
    items.push({
      kind: "lesson",
      id: secondLesson.id,
      title: secondLesson.title,
      href: `/levels/${level.slug}/lessons/${secondLesson.slug}`,
      reason: secondLesson.summary,
    });
  }

  return items.slice(0, 3);
}
