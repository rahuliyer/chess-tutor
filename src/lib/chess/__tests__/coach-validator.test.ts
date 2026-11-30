import { describe, expect, it } from "vitest";
import { validateCoachResponseMoves } from "../coach-validator";

describe("coach-validator deterministic SAN post-checker", () => {
  const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

  it("accepts legal single moves, valid annotated variations, and bare square prose references", () => {
    const response =
      "Developing with Nf3 fights for the center squares e5 and d4. A classic line is 1. e4! e5 2. Nf3 Nc6.";
    const result = validateCoachResponseMoves(startFen, response);

    expect(result.valid).toBe(true);
    expect(result.illegalMoves).toEqual([]);
    expect(result.invalidVariations).toEqual([]);
    expect(result.legalMoves).toContain("Nf3");
  });

  it("flags hallucinated illegal single moves and illegal variations", () => {
    const response =
      "Try playing Qh5 immediately to attack f7, or calculate 1. e4 e5 2. Qh5 Ke7 3. Qxe5#.";
    const result = validateCoachResponseMoves(startFen, response);

    expect(result.valid).toBe(false);
    expect(result.illegalMoves).toContain("Qh5");
  });

  it("validates castling and contextual moves from the current position", () => {
    const castleFen = "4k3/8/8/8/8/8/8/4K2R w K - 0 1";
    const result = validateCoachResponseMoves(
      castleFen,
      "Castling kingside with O-O tucks your king away safely.",
      []
    );
    expect(result.valid).toBe(true);
    expect(result.legalMoves).toContain("O-O");
  });

  it("flags illegal natural-language pawn move instructions while allowing legal ones", () => {
    const illegal = validateCoachResponseMoves(
      startFen,
      "Advance your pawn to e5 to take the center immediately."
    );
    expect(illegal.valid).toBe(false);
    expect(illegal.illegalMoves).toContain("e5");

    const legal = validateCoachResponseMoves(
      startFen,
      "Advance your pawn to e4 to claim the center."
    );
    expect(legal.valid).toBe(true);
    expect(legal.legalMoves).toContain("e4");
  });
});
