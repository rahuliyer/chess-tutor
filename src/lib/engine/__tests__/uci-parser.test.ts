import { afterAll, describe, expect, it } from "vitest";
import { selectCalibratedCandidate } from "../stockfish-client";
import { StockfishNodeEngine } from "../stockfish-node";
import {
  collectFinalEval,
  parseUciBestMoveLine,
  parseUciInfoLine,
  parseUciTerminalScore,
  sideToMoveFromFen,
} from "../uci-parser";

describe("UCI parser & Stockfish 19 Node engine", () => {
  const engine = new StockfishNodeEngine();

  afterAll(async () => {
    await engine.quit();
  });

  it("parses UCI info lines and normalizes scores to White perspective", () => {
    const whiteLine = parseUciInfoLine(
      "info depth 14 seldepth 20 multipv 1 score cp 125 nodes 10000 pv e2e4 e7e5 g1f3",
      "w"
    );
    expect(whiteLine).toEqual({
      multipv: 1,
      depth: 14,
      score: { cp: 125, mate: null },
      pv: ["e2e4", "e7e5", "g1f3"],
    });

    // Black to move with +300cp means Black is winning -> -300cp from White's view
    const blackMate = parseUciInfoLine(
      "info depth 10 multipv 1 score mate 2 pv d8h4 g2g3 h4e4",
      "b"
    );
    expect(blackMate?.score).toEqual({ cp: null, mate: -2 });

    expect(parseUciBestMoveLine("bestmove e2e4 ponder e7e5")).toEqual({
      bestMove: "e2e4",
      ponder: "e7e5",
    });
    expect(
      sideToMoveFromFen("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1")
    ).toBe("b");
  });

  it("calibrates sub-1320 bot candidates safely without picking blunder outliers", () => {
    const lines = [
      { multipv: 1, depth: 6, score: { cp: 50, mate: null }, pv: ["e2e4"] },
      { multipv: 2, depth: 6, score: { cp: 10, mate: null }, pv: ["d2d4"] },
      { multipv: 3, depth: 6, score: { cp: -700, mate: null }, pv: ["f2f3"] },
    ];
    // Deterministic rng=0.9 forces sampling from plausible non-best lines (<= maxSlip)
    const picked = selectCalibratedCandidate(lines, 900, "w", () => 0.9);
    expect(picked).toBe("d2d4");
  });

  it("finds canonical Back-Rank Mate in 1 with Stockfish 19 Node engine", async () => {
    const mateIn1Fen = "6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1";
    const result = await engine.evaluatePosition(mateIn1Fen, {
      depth: 10,
      multiPv: 1,
    });
    expect(result.bestMove).toBe("e1e8");
    expect(result.score.mate).toBe(1);
  });

  it("finds canonical Royal Knight Fork with Stockfish 19 Node engine", async () => {
    // White Knight on b5 plays Nc7+ forking Black King on e8 and Black Queen on a8 (with R+N vs K winning)
    const forkFen = "q3k3/8/8/1N6/8/8/7R/4K3 w - - 0 1";
    const result = await engine.evaluatePosition(forkFen, {
      depth: 12,
      multiPv: 2,
    });
    expect(result.bestMove).toBe("b5c7");
    expect(result.score.cp ?? 1000).toBeGreaterThan(300);
  });

  it("preserves terminal checkmate scores without a PV", async () => {
    const terminalBlackMated = parseUciTerminalScore(
      "info depth 0 score mate 0",
      "b"
    );
    expect(terminalBlackMated).toEqual({ cp: null, mate: 1 });
    expect(
      collectFinalEval(new Map(), null, null, terminalBlackMated).score
    ).toEqual({ cp: null, mate: 1 });

    // Already checkmated position (Black king mated on g8 by Re8#)
    const matedFen = "4R1k1/5ppp/8/8/8/8/8/6K1 b - - 1 1";
    const result = await engine.evaluatePosition(matedFen, { depth: 8 });
    expect(result.bestMove).toBeNull();
    expect(result.score).toEqual({ cp: null, mate: 1 });
  });
});
