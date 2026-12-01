import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, type LanguageModelV1 } from "ai";
import { Chess } from "chess.js";
import { validateCoachResponseMoves } from "@/lib/chess/coach-validator";
import {
  buildAskCoachPrompt,
  buildExplainMovePrompt,
  buildHintPrompt,
  recommendStudyFromGame,
  type AskCoachPromptInput,
  type CoachGameReport,
  type ExplainMovePromptInput,
  type GameReportPromptInput,
  type HintPromptInput,
} from "./prompts";

/**
 * Verifies a single SAN move against `fen` via chess.js and returns the
 * canonical legal SAN (or null if illegal/unparseable).
 */
export function sanitizeLegalMoveSan(
  fen: string,
  san?: string | null
): string | null {
  if (!san || !san.trim()) return null;
  const cleaned = san.trim().replace(/[!?]+$/, "");
  try {
    const chess = new Chess(fen);
    const res = chess.move(cleaned);
    return res ? res.san : null;
  } catch {
    return null;
  }
}

/**
 * Replays a SAN variation ply-by-ply against `fen`, returning only the
 * verified legal prefix so illegal caller-supplied moves never enter prompts
 * or validator allowlists.
 */
export function sanitizeLegalPvSan(fen: string, pvSan: string[]): string[] {
  if (!pvSan || pvSan.length === 0) return [];
  const verified: string[] = [];
  try {
    const chess = new Chess(fen);
    for (const raw of pvSan) {
      const cleaned = raw.trim().replace(/[!?]+$/, "");
      if (!cleaned) break;
      const res = chess.move(cleaned);
      if (!res) break;
      verified.push(res.san);
    }
  } catch {
    // invalid FEN returns empty prefix
  }
  return verified;
}

/**
 * Verifies a UCI move against `fen` and returns it only if legal.
 */
function sanitizeLegalMoveUci(
  fen: string,
  uci?: string | null
): string | null {
  if (!uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const res = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length >= 5 ? uci[4] : undefined,
    });
    return res ? uci : null;
  } catch {
    return null;
  }
}

export type LlmProviderName =
  | "google"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "mock";

export interface ResolvedCoachProvider {
  provider: LlmProviderName;
  modelName: string;
  model: LanguageModelV1 | null;
}

const DEFAULT_MODELS: Record<LlmProviderName, string> = {
  google: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  openrouter: "google/gemini-2.5-flash",
  mock: "mock-grounded-v1",
};

/**
 * Resolves the active Vercel AI SDK provider strictly from environment variables.
 * Defaults cleanly to deterministic `mock` when `LLM_PROVIDER=mock` or when the
 * requested provider's API key is absent (100% hermetic CI & local dev).
 */
export function resolveCoachProvider(): ResolvedCoachProvider {
  const rawProvider = (process.env.LLM_PROVIDER ?? "mock")
    .trim()
    .toLowerCase();
  const provider: LlmProviderName =
    rawProvider === "google" ||
    rawProvider === "openai" ||
    rawProvider === "anthropic" ||
    rawProvider === "openrouter" ||
    rawProvider === "mock"
      ? rawProvider
      : "mock";

  const modelName =
    process.env.LLM_MODEL?.trim() || DEFAULT_MODELS[provider];

  if (provider === "google") {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
    if (apiKey) {
      const google = createGoogleGenerativeAI({ apiKey });
      return { provider, modelName, model: google(modelName) };
    }
  } else if (provider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (apiKey) {
      const openai = createOpenAI({ apiKey });
      return { provider, modelName, model: openai(modelName) };
    }
  } else if (provider === "anthropic") {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (apiKey) {
      const anthropic = createAnthropic({ apiKey });
      return { provider, modelName, model: anthropic(modelName) };
    }
  } else if (provider === "openrouter") {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();
    if (apiKey) {
      const openrouter = createOpenAI({
        apiKey,
        baseURL: "https://openrouter.ai/api/v1",
      });
      return { provider, modelName, model: openrouter(modelName) };
    }
  }

  return {
    provider: "mock",
    modelName: DEFAULT_MODELS.mock,
    model: null,
  };
}

/**
 * Deterministic grounded coach generator used in `LLM_PROVIDER=mock` mode and as
 * a verified fallback if a live LLM ever hallucinates illegal SAN moves.
 */
function synthesizeGroundedExplainMove(input: ExplainMovePromptInput): string {
  const { classification, moveSan, bestMoveSan, evalBeforeText, evalAfterText } =
    input;
  const hangingAfter = input.factsAfter.hangingPieces[0];
  const canCastleNow = input.factsBefore.legalCastleMoves.length > 0;

  if (classification === "best" || classification === "excellent") {
    return (
      `Strong choice! ${moveSan} keeps the position solid (${evalBeforeText} → ${evalAfterText}). ` +
      (hangingAfter
        ? `Keep an eye on the ${hangingAfter.pieceName} on ${hangingAfter.square} next turn.`
        : "Keep developing with purpose and watching your opponent's checks and captures.")
    );
  }

  if (classification === "good") {
    const alt =
      bestMoveSan && bestMoveSan !== moveSan
        ? ` Stockfish slightly preferred ${bestMoveSan}, but ${moveSan} is completely playable.`
        : "";
    return `${moveSan} is a reasonable move (${evalBeforeText} → ${evalAfterText}).${alt}`;
  }

  const severityLabel =
    classification === "blunder"
      ? "Blunder alert"
      : classification === "mistake"
        ? "Missed opportunity"
        : "Small inaccuracy";

  const bestClause =
    bestMoveSan && bestMoveSan !== moveSan
      ? ` Instead, ${bestMoveSan} kept much stronger control.`
      : "";

  let reasonClause = "";
  if (hangingAfter) {
    reasonClause = ` After ${moveSan}, the ${hangingAfter.pieceName} on ${hangingAfter.square} is outnumbered (${hangingAfter.attackers} vs ${hangingAfter.defenders}).`;
  } else if (canCastleNow && bestMoveSan && bestMoveSan.startsWith("O-O")) {
    reasonClause = ` Prioritizing king safety with ${bestMoveSan} gets your king out of danger first.`;
  } else {
    reasonClause = ` The evaluation shifted from ${evalBeforeText} to ${evalAfterText}.`;
  }

  return `${severityLabel}: ${moveSan} drops advantage.${reasonClause}${bestClause}`;
}

function synthesizeGroundedHint(input: HintPromptInput): string {
  const motifText =
    input.motifs.length > 0
      ? input.motifs.map((m) => m.replace(/_/g, " ")).join(", ")
      : "checks, captures, and undefended pieces";

  if (input.tier === 1) {
    const hanging = input.facts.hangingPieces[0];
    if (hanging) {
      return `Focus on board vision: scan for ${motifText} — one side has an under-defended piece waiting to be exploited.`;
    }
    return `Pause and run your CCT checklist (Checks, Captures, Threats). Think about ${motifText} in this position.`;
  }

  if (input.tier === 2) {
    const fromSq = input.bestMoveUci?.slice(0, 2);
    if (fromSq) {
      return `Look closely at the piece on ${fromSq} — moving it unlocks the key idea (${motifText}).`;
    }
    return `Look closely at your most active attacking piece to trigger ${motifText}.`;
  }

  if (input.bestMoveSan) {
    return `Play ${input.bestMoveSan}! It is the sharpest move here, capitalizing on ${motifText}.`;
  }
  return `Follow the highlighted arrow on the board to execute the strongest tactical idea (${motifText}).`;
}

function synthesizeGroundedAskAnswer(input: AskCoachPromptInput): string {
  const q = input.question.toLowerCase();
  const hanging = input.facts.hangingPieces[0];
  const bestClause = input.bestMoveSan
    ? `Stockfish's top move here is ${input.bestMoveSan}.`
    : "Focus on keeping every piece defended while improving your worst-placed piece.";

  if (input.candidateMoveSan) {
    const evalNote = input.candidateEvalText
      ? ` (evaluates to ${input.candidateEvalText})`
      : "";
    return `Comparing your idea ${input.candidateMoveSan}${evalNote}: ${bestClause} Always verify your opponent's sharpest check or capture before committing.`;
  }

  if (q.includes("threat") || q.includes("danger") || q.includes("attack")) {
    if (hanging) {
      return `Watch out for the ${hanging.pieceName} on ${hanging.square} (${hanging.attackers} attacker${hanging.attackers === 1 ? "" : "s"} vs ${hanging.defenders} defender${hanging.defenders === 1 ? "" : "s"}). ${bestClause}`;
    }
    return `No piece is immediately hanging right now, so stay alert for forcing checks and back-rank tactics. ${bestClause}`;
  }

  if (q.includes("plan") || q.includes("next") || q.includes("best")) {
    const castleHint =
      input.facts.legalCastleMoves.length > 0
        ? ` Getting your king castled (${input.facts.legalCastleMoves[0]}) is also a high-value goal.`
        : "";
    return `${bestClause}${castleHint} Count attackers vs. defenders before every trade.`;
  }

  return `${bestClause} ${
    hanging
      ? `Notice the loose ${hanging.pieceName} on ${hanging.square}.`
      : "Keep your king safe and coordinate your pieces toward the center."
  }`;
}

export function synthesizeGroundedGameReport(
  input: GameReportPromptInput
): CoachGameReport {
  const accuracy = Math.round(input.accuracyPlayer);
  const acpl = Math.round(input.acplPlayer);
  const recommendedStudy = recommendStudyFromGame(input);

  const headline =
    input.result === "win"
      ? `Victory! ${accuracy}% accuracy (${acpl} ACPL)`
      : input.result === "draw"
        ? `Hard-fought draw — ${accuracy}% accuracy (${acpl} ACPL)`
        : `Valuable training game — ${accuracy}% accuracy (${acpl} ACPL)`;

  const overallSummary =
    input.blunders === 0
      ? `You played a disciplined game with zero major blunders and ${accuracy}% accuracy. Converting small edges cleanly will push your rating up quickly.`
      : `You averaged ${accuracy}% accuracy (${acpl} ACPL) with ${input.blunders} blunder${input.blunders === 1 ? "" : "s"} and ${input.mistakes} mistake${input.mistakes === 1 ? "" : "s"}. Eliminating just one major turning-point blunder per game will dramatically boost your win rate.`;

  const strengths: string[] = [];
  if (accuracy >= 75) {
    strengths.push(`Strong overall precision (${accuracy}% accuracy across the game).`);
  } else {
    strengths.push("Completed a full game and generated actionable engine insights.");
  }
  if (input.blunders === 0) {
    strengths.push("Zero major blunders — solid board vision throughout.");
  } else if (input.inaccuracies <= 2) {
    strengths.push("Steady positional choices between tactical moments.");
  }

  const improvements: string[] = [];
  if (input.blunders > 0) {
    improvements.push(
      `Run a quick blunder check (Checks, Captures, Hanging Pieces) before moving — ${input.blunders} major swing${input.blunders === 1 ? "" : "s"} cost material or mate.`
    );
  }
  if (input.mistakes > 0) {
    improvements.push(
      `Review your ${input.mistakes} mistake${input.mistakes === 1 ? "" : "s"} below and compare your move against Stockfish's best arrow.`
    );
  }
  if (improvements.length === 0) {
    improvements.push(
      "Push your calculation depth one ply deeper in sharp middlegame positions."
    );
  }

  const turningPointNotes = input.turningPoints.slice(0, 3).map((tp) => {
    const better = tp.bestMoveSan
      ? ` Playing ${tp.bestMoveSan} instead kept the position much stronger.`
      : "";
    return {
      ply: tp.ply,
      moveNumber: tp.moveNumber,
      playedSan: tp.playedSan,
      bestMoveSan: tp.bestMoveSan,
      commentary: `On move ${tp.moveNumber}, ${tp.playedSan} (${tp.classification}, ${tp.evalBeforeText} → ${tp.evalAfterText}) was a key turning point.${better}`,
    };
  });

  return {
    headline,
    overallSummary,
    strengths,
    improvements,
    turningPointNotes,
    recommendedStudy,
  };
}

async function generateVerifiedText(params: {
  fenForValidation: string;
  allowedContextualSan: string[];
  system: string;
  prompt: string;
  fallbackText: string;
}): Promise<{
  text: string;
  verified: boolean;
  provider: LlmProviderName;
  modelName: string;
}> {
  const resolved = resolveCoachProvider();

  if (!resolved.model) {
    const check = validateCoachResponseMoves(
      params.fenForValidation,
      params.fallbackText,
      params.allowedContextualSan
    );
    return {
      text: params.fallbackText,
      verified: check.valid,
      provider: "mock",
      modelName: resolved.modelName,
    };
  }

  // Live LLM call with deterministic legal-move post-check & 1 retry
  let attemptPrompt = params.prompt;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { text } = await generateText({
        model: resolved.model,
        system: params.system,
        prompt: attemptPrompt,
        maxTokens: 260,
        temperature: 0.25,
      });

      const cleaned = text.trim();
      const validation = validateCoachResponseMoves(
        params.fenForValidation,
        cleaned,
        params.allowedContextualSan
      );
      if (validation.valid && cleaned.length > 0) {
        return {
          text: cleaned,
          verified: true,
          provider: resolved.provider,
          modelName: resolved.modelName,
        };
      }

      attemptPrompt =
        `${params.prompt}\n\nCORRECTION: Your previous draft cited illegal move(s): ` +
        `${[...validation.illegalMoves, ...validation.invalidVariations].join(", ")}. ` +
        "Rewrite using ONLY verified legal moves provided above.";
    } catch {
      break;
    }
  }

  // Verified deterministic fallback guarantees zero hallucinated illegal moves
  const fallbackCheck = validateCoachResponseMoves(
    params.fenForValidation,
    params.fallbackText,
    params.allowedContextualSan
  );
  return {
    text: params.fallbackText,
    verified: fallbackCheck.valid,
    provider: resolved.provider,
    modelName: resolved.modelName,
  };
}

export async function coachExplainMove(input: ExplainMovePromptInput) {
  const verifiedMoveSan = sanitizeLegalMoveSan(input.fenBefore, input.moveSan);
  const verifiedBestMoveSan = sanitizeLegalMoveSan(
    input.fenBefore,
    input.bestMoveSan
  );
  const verifiedPvSan = sanitizeLegalPvSan(input.fenBefore, input.pvSan);

  const sanitizedInput: ExplainMovePromptInput = {
    ...input,
    moveSan: verifiedMoveSan ?? "that move",
    bestMoveSan: verifiedBestMoveSan,
    pvSan: verifiedPvSan,
  };

  const { system, prompt } = buildExplainMovePrompt(sanitizedInput);
  const fallbackText = synthesizeGroundedExplainMove(sanitizedInput);
  const allowedContextualSan = [
    ...(verifiedMoveSan ? [verifiedMoveSan] : []),
    ...(verifiedBestMoveSan ? [verifiedBestMoveSan] : []),
    ...verifiedPvSan,
  ];

  const result = await generateVerifiedText({
    fenForValidation: input.fenBefore,
    allowedContextualSan,
    system,
    prompt,
    fallbackText,
  });

  return {
    explanation: result.text,
    verified: result.verified,
    provider: result.provider,
    modelName: result.modelName,
  };
}

export async function coachHint(input: HintPromptInput) {
  const verifiedBestMoveSan = sanitizeLegalMoveSan(
    input.fen,
    input.bestMoveSan
  );
  const verifiedBestMoveUci = sanitizeLegalMoveUci(
    input.fen,
    input.bestMoveUci
  );
  const verifiedPvSan = sanitizeLegalPvSan(input.fen, input.pvSan);

  const sanitizedInput: HintPromptInput = {
    ...input,
    bestMoveSan: verifiedBestMoveSan,
    bestMoveUci: verifiedBestMoveUci,
    pvSan: verifiedPvSan,
  };

  const { system, prompt } = buildHintPrompt(sanitizedInput);
  const fallbackText = synthesizeGroundedHint(sanitizedInput);
  const allowedContextualSan = [
    ...(verifiedBestMoveSan ? [verifiedBestMoveSan] : []),
    ...verifiedPvSan,
  ];

  const result = await generateVerifiedText({
    fenForValidation: input.fen,
    allowedContextualSan,
    system,
    prompt,
    fallbackText,
  });

  return {
    hint: result.text,
    tier: input.tier,
    verified: result.verified,
    provider: result.provider,
    modelName: result.modelName,
  };
}

export async function coachAsk(input: AskCoachPromptInput) {
  const verifiedBestMoveSan = sanitizeLegalMoveSan(
    input.fen,
    input.bestMoveSan
  );
  const verifiedCandidateMoveSan = sanitizeLegalMoveSan(
    input.fen,
    input.candidateMoveSan
  );
  const verifiedPvSan = sanitizeLegalPvSan(input.fen, input.pvSan);

  const sanitizedInput: AskCoachPromptInput = {
    ...input,
    bestMoveSan: verifiedBestMoveSan,
    candidateMoveSan: verifiedCandidateMoveSan,
    pvSan: verifiedPvSan,
  };

  const { system, prompt } = buildAskCoachPrompt(sanitizedInput);
  const fallbackText = synthesizeGroundedAskAnswer(sanitizedInput);
  const allowedContextualSan = [
    ...(verifiedBestMoveSan ? [verifiedBestMoveSan] : []),
    ...(verifiedCandidateMoveSan ? [verifiedCandidateMoveSan] : []),
    ...verifiedPvSan,
  ];

  const result = await generateVerifiedText({
    fenForValidation: input.fen,
    allowedContextualSan,
    system,
    prompt,
    fallbackText,
  });

  return {
    answer: result.text,
    verified: result.verified,
    provider: result.provider,
    modelName: result.modelName,
  };
}

export async function coachGameReport(input: GameReportPromptInput) {
  const resolved = resolveCoachProvider();

  // Strictly filter & sanitize turning points: discard any turning point with an illegal playedSan
  const sanitizedTurningPoints = input.turningPoints.flatMap((tp) => {
    const verifiedPlayed = sanitizeLegalMoveSan(tp.fenBefore, tp.playedSan);
    if (!verifiedPlayed) return [];
    const verifiedBest = sanitizeLegalMoveSan(tp.fenBefore, tp.bestMoveSan);
    const verifiedPv = sanitizeLegalPvSan(tp.fenBefore, tp.pvSan);
    return [
      {
        ...tp,
        playedSan: verifiedPlayed,
        bestMoveSan: verifiedBest,
        pvSan: verifiedPv,
      },
    ];
  });

  const sanitizedInput: GameReportPromptInput = {
    ...input,
    turningPoints: sanitizedTurningPoints,
  };
  const baseReport = synthesizeGroundedGameReport(sanitizedInput);

  if (!resolved.model) {
    return {
      report: baseReport,
      verified: true,
      provider: "mock" as LlmProviderName,
      modelName: resolved.modelName,
    };
  }

  // Collect verified legal SAN moves from the PGN and turning-point PVs for post-check
  const verifiedAllowlist = new Set<string>();
  try {
    const pgnChess = new Chess();
    pgnChess.loadPgn(input.pgn);
    for (const san of pgnChess.history()) {
      verifiedAllowlist.add(san);
    }
  } catch {
    // ignore unparseable PGN; turning-point verified moves still apply
  }

  for (const tp of sanitizedTurningPoints) {
    const playedLegal = sanitizeLegalMoveSan(tp.fenBefore, tp.playedSan);
    if (playedLegal) verifiedAllowlist.add(playedLegal);
    if (tp.bestMoveSan) verifiedAllowlist.add(tp.bestMoveSan);
    for (const pvMove of tp.pvSan) verifiedAllowlist.add(pvMove);
  }

  const anchorFen =
    sanitizedTurningPoints[0]?.fenBefore ??
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

  const turningText = sanitizedTurningPoints
    .slice(0, 3)
    .map(
      (tp) =>
        `Move ${tp.moveNumber} (FEN: ${tp.fenBefore}): played ${tp.playedSan} (${tp.classification}, ${tp.evalBeforeText} -> ${tp.evalAfterText}), best=${tp.bestMoveSan ?? "N/A"}, verified PV=${tp.pvSan.slice(0, 4).join(" ") || "N/A"}`
    )
    .join("\n");

  const system =
    "You are Chess Tutor writing a concise 2–3 sentence post-game improvement summary grounded STRICTLY in the verified Stockfish stats, FENs, and PVs below. Never invent moves or tactical lines.";
  const prompt = `Result: ${input.result} | Accuracy: ${Math.round(input.accuracyPlayer)}% | ACPL: ${Math.round(input.acplPlayer)} | Blunders: ${input.blunders}, Mistakes: ${input.mistakes}\nVerified turning points:\n${turningText || "None"}`;

  const verifiedSummary = await generateVerifiedText({
    fenForValidation: anchorFen,
    allowedContextualSan: Array.from(verifiedAllowlist),
    system,
    prompt,
    fallbackText: baseReport.overallSummary,
  });

  return {
    report: {
      ...baseReport,
      overallSummary:
        verifiedSummary.verified && verifiedSummary.text.length > 20
          ? verifiedSummary.text
          : baseReport.overallSummary,
    },
    verified: verifiedSummary.verified,
    provider: verifiedSummary.provider,
    modelName: verifiedSummary.modelName,
  };
}
