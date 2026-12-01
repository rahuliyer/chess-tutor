import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ALL_LEVELS } from "@/content";
import { createDbConnection } from "@/db";
import { ensureSchema } from "@/db/ensure-schema";
import { validateCoachResponseMoves } from "@/lib/chess/coach-validator";
import { extractPositionFacts } from "@/lib/chess/position-facts";
import {
  buildCoachCacheKey,
  getCachedCoachResponse,
  setCachedCoachResponse,
} from "@/lib/coach/cache";
import {
  coachAsk,
  coachExplainMove,
  coachGameReport,
  coachHint,
  resolveCoachProvider,
} from "@/lib/coach/provider";

const tempFiles: string[] = [];

function makeTempDb() {
  const filePath = path.join(
    os.tmpdir(),
    `chess-tutor-coach-${Date.now()}-${Math.random().toString(16).slice(2)}.db`
  );
  tempFiles.push(filePath);
  return createDbConnection(`file:${filePath}`);
}

afterEach(() => {
  while (tempFiles.length > 0) {
    const file = tempFiles.pop()!;
    try {
      fs.rmSync(file, { force: true });
    } catch {
      // ignore
    }
  }
});

describe("Swappable LLM Coach grounding, SAN validation & Turso caching", () => {
  it("resolves deterministic mock provider cleanly when LLM_PROVIDER=mock", () => {
    const prev = process.env.LLM_PROVIDER;
    process.env.LLM_PROVIDER = "mock";
    try {
      const resolved = resolveCoachProvider();
      expect(resolved.provider).toBe("mock");
      expect(resolved.model).toBeNull();
    } finally {
      process.env.LLM_PROVIDER = prev;
    }
  });

  it("explains a blunder accurately with zero illegal SAN citations", async () => {
    const fenBefore =
      "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2";
    const fenAfter =
      "rnbqkbnr/pppp2pp/5p2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3";

    const res = await coachExplainMove({
      fenBefore,
      fenAfter,
      moveSan: "f6",
      bestMoveSan: "Nc6",
      classification: "blunder",
      evalBeforeText: "+0.3",
      evalAfterText: "+3.2",
      pvSan: ["Nc6", "Bb5", "a6"],
      levelId: 1,
      factsBefore: extractPositionFacts(fenBefore),
      factsAfter: extractPositionFacts(fenAfter),
    });

    expect(res.verified).toBe(true);
    expect(res.explanation).toContain("f6");
    expect(res.explanation).toContain("Nc6");

    const check = validateCoachResponseMoves(fenBefore, res.explanation, [
      "f6",
      "Nc6",
      "Bb5",
      "a6",
    ]);
    expect(check.valid).toBe(true);
    expect(check.illegalMoves).toEqual([]);
  });

  it("delivers 3-tier Socratic hints without leaking the move on Tier 1", async () => {
    const fen = "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
    const facts = extractPositionFacts(fen);

    const h1 = await coachHint({
      fen,
      tier: 1,
      bestMoveSan: "Rd8#",
      bestMoveUci: "d1d8",
      pvSan: ["Rd8#"],
      motifs: ["back_rank_mate"],
      levelId: 1,
      facts,
    });
    const h2 = await coachHint({
      fen,
      tier: 2,
      bestMoveSan: "Rd8#",
      bestMoveUci: "d1d8",
      pvSan: ["Rd8#"],
      motifs: ["back_rank_mate"],
      levelId: 1,
      facts,
    });
    const h3 = await coachHint({
      fen,
      tier: 3,
      bestMoveSan: "Rd8#",
      bestMoveUci: "d1d8",
      pvSan: ["Rd8#"],
      motifs: ["back_rank_mate"],
      levelId: 1,
      facts,
    });

    expect(h1.verified).toBe(true);
    expect(h1.hint).not.toContain("Rd8");
    expect(h2.verified).toBe(true);
    expect(h2.hint).toContain("d1");
    expect(h2.hint).not.toContain("Rd8");
    expect(h3.verified).toBe(true);
    expect(h3.hint).toContain("Rd8#");
  });

  it("answers interactive Ask Coach questions grounded in Stockfish & PositionFacts", async () => {
    const fen = "rnbqkb1r/pppp1ppp/8/4n3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 5";
    const res = await coachAsk({
      fen,
      question: "What is the biggest threat or best move here?",
      levelId: 1,
      facts: extractPositionFacts(fen),
      pvSan: ["Nxe5"],
      bestMoveSan: "Nxe5",
    });

    expect(res.verified).toBe(true);
    expect(res.answer).toContain("Nxe5");
  });

  it("strips illegal caller-supplied bestMoveSan and pvSan so illegal moves are never recommended", async () => {
    const startFen =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const res = await coachAsk({
      fen: startFen,
      question: "What is my best move here?",
      levelId: 1,
      facts: extractPositionFacts(startFen),
      pvSan: ["Qh5", "Ke7"],
      bestMoveSan: "Qh5",
      candidateMoveSan: "Bxf7+",
    });

    expect(res.verified).toBe(true);
    expect(res.answer).not.toContain("Qh5");
    expect(res.answer).not.toContain("Bxf7");
  });

  it("generates a post-game report card with valid 1-click curriculum recommendations", async () => {
    const res = await coachGameReport({
      pgn: "1. e4 e5 2. Nf3 f6 3. Nxe5 fxe5 4. Qh5+ g6 5. Qxe5+ 1-0",
      playerColor: "b",
      levelId: 1,
      result: "loss",
      accuracyPlayer: 48.2,
      acplPlayer: 185,
      blunders: 2,
      mistakes: 1,
      inaccuracies: 0,
      turningPoints: [
        {
          ply: 4,
          moveNumber: 2,
          color: "b",
          playedSan: "f6",
          bestMoveSan: "Nc6",
          classification: "blunder",
          cpl: 320,
          fenBefore:
            "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
          evalBeforeText: "+0.3",
          evalAfterText: "+3.5",
          pvSan: ["Nc6", "Bb5"],
        },
      ],
    });

    expect(res.report.headline).toContain("48%");
    expect(res.report.improvements.length).toBeGreaterThanOrEqual(1);
    expect(res.report.turningPointNotes).toHaveLength(1);
    expect(res.report.recommendedStudy.length).toBeGreaterThanOrEqual(2);

    const validLevelSlugs = new Set(ALL_LEVELS.map((l) => l.slug));
    for (const item of res.report.recommendedStudy) {
      expect(item.href.startsWith("/levels/")).toBe(true);
      const slug = item.href.split("/")[2];
      expect(validLevelSlugs.has(slug!)).toBe(true);
    }

    // Illegal turning-point playedSan must be rejected, never echoed
    const forgedReport = await coachGameReport({
      pgn: "1. e4 e5 *",
      playerColor: "w",
      levelId: 1,
      result: "draw",
      accuracyPlayer: 80,
      acplPlayer: 30,
      blunders: 0,
      mistakes: 0,
      inaccuracies: 0,
      turningPoints: [
        {
          ply: 1,
          moveNumber: 1,
          color: "w",
          playedSan: "Qh5",
          bestMoveSan: "e4",
          classification: "blunder",
          cpl: 300,
          fenBefore:
            "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
          evalBeforeText: "+0.2",
          evalAfterText: "-3.0",
          pvSan: ["e4"],
        },
      ],
    });
    expect(forgedReport.report.turningPointNotes).toEqual([]);
  });

  it("caches and retrieves coach responses deterministically in Turso libSQL", async () => {
    const { client, db } = makeTempDb();
    try {
      await ensureSchema(client);
      const key = buildCoachCacheKey({
        route: "hint",
        fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
        tier: 1,
      });

      expect(await getCachedCoachResponse(db, key)).toBeNull();
      await setCachedCoachResponse(db, key, { hint: "Look at the back rank." });
      const hit = await getCachedCoachResponse<{ hint: string }>(db, key);
      expect(hit).toEqual({ hint: "Look at the back rank." });
    } finally {
      client.close();
    }
  });
});
