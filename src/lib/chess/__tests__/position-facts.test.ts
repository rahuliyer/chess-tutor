import { describe, expect, it } from "vitest";
import {
  detectMoveMotifs,
  extractPositionFacts,
  formatPvAsNumberedSan,
  uciLineToSan,
} from "../position-facts";

describe("position-facts", () => {
  it("detects undefended hanging pieces and attacker/defender counts", () => {
    // Black knight on e5 is attacked by White queen on e1 and undefended
    const fen = "4k3/8/8/4n3/8/8/8/4Q1K1 w - - 0 1";
    const facts = extractPositionFacts(fen);

    expect(facts.turn).toBe("w");
    expect(facts.materialWhite).toBe(9);
    expect(facts.materialBlack).toBe(3);
    expect(facts.materialBalance).toBe(6);

    const hangingKnight = facts.hangingPieces.find((p) => p.square === "e5");
    expect(hangingKnight).toBeDefined();
    expect(hangingKnight?.piece).toBe("n");
    expect(hangingKnight?.attackers).toBe(1);
    expect(hangingKnight?.defenders).toBe(0);
  });

  it("detects legal castling moves, castling blocked by check, and back-rank vulnerability", () => {
    // Black rook on a8 (not giving check) -> White can castle both ways
    const legalCastleFen = "r5k1/5ppp/8/8/8/8/5PPP/R3K2R w KQ - 0 1";
    const facts = extractPositionFacts(legalCastleFen);

    expect(facts.legalCastleMoves).toContain("O-O");
    expect(facts.legalCastleMoves).toContain("O-O-O");
    expect(facts.kingSafety.b.backRankVulnerable).toBe(true);
    expect(facts.kingSafety.w.canCastleKingside).toBe(true);

    // Black rook on e8 gives check -> castling out of check is illegal
    const inCheckFen = "4r1k1/5ppp/8/8/8/8/5PPP/R3K2R w KQ - 0 1";
    const checkFacts = extractPositionFacts(inCheckFen);
    expect(checkFacts.inCheck).toBe(true);
    expect(checkFacts.legalCastleMoves).toEqual([]);
  });

  it("detects en passant availability when immediately legal", () => {
    // After 1. e4 a6 2. e5 d5 -> White pawn on e5 can capture en passant on d6
    const fen = "rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3";
    const facts = extractPositionFacts(fen);

    expect(facts.enPassantMoves).toEqual(["exd6"]);
    expect(detectMoveMotifs(fen, "e5d6")).toContain("en_passant");
  });

  it("converts UCI PV lines into numbered SAN strings", () => {
    const startFen =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(uciLineToSan(startFen, ["e2e4", "e7e5", "g1f3"])).toEqual([
      "e4",
      "e5",
      "Nf3",
    ]);
    expect(formatPvAsNumberedSan(startFen, ["e2e4", "e7e5", "g1f3"])).toBe(
      "1. e4 e5 2. Nf3"
    );
  });

  it("detects castling, checkmate, and knight fork motifs", () => {
    const castleFen = "4k3/8/8/8/8/8/8/4K2R w K - 0 1";
    expect(detectMoveMotifs(castleFen, "e1g1")).toContain("castling");

    const mateFen = "6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1";
    expect(detectMoveMotifs(mateFen, "e1e8")).toContain("checkmate");

    const forkFen = "q3k3/8/8/1N6/8/8/8/4K3 w - - 0 1";
    const forkMotifs = detectMoveMotifs(forkFen, "b5c7");
    expect(forkMotifs).toContain("check");
    expect(forkMotifs).toContain("fork");
  });
});
