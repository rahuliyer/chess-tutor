import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { assertStrictlyLegalFen } from "@/lib/chess/position-facts";
import { ALL_LESSONS, ALL_LEVELS, ALL_PUZZLES } from "../index";
import { LevelDefSchema } from "../types";

function applyUciMove(chess: Chess, uci: string) {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  return chess.move({ from, to, promotion });
}

describe("8-level curriculum schema and chess.js legality", () => {
  it("contains 8 levels, 25 lessons (starting with Castling & En Passant), and >= 80 puzzles", () => {
    expect(ALL_LEVELS).toHaveLength(8);
    expect(ALL_LESSONS).toHaveLength(25);
    expect(ALL_PUZZLES.length).toBeGreaterThanOrEqual(80);

    const level1 = ALL_LEVELS[0]!;
    expect(level1.lessons[0]?.slug).toBe("mastering-castling");
    expect(level1.lessons[1]?.slug).toBe("en-passant-and-pawn-rules");
  });

  it("validates every level against LevelDefSchema with unique IDs and slugs", () => {
    const lessonIds = new Set<string>();
    const lessonSlugs = new Set<string>();
    const puzzleIds = new Set<string>();

    for (const level of ALL_LEVELS) {
      const parsed = LevelDefSchema.safeParse(level);
      expect(parsed.success, `Level ${level.id} schema failed`).toBe(true);

      for (const lesson of level.lessons) {
        expect(lessonIds.has(lesson.id)).toBe(false);
        expect(lessonSlugs.has(lesson.slug)).toBe(false);
        lessonIds.add(lesson.id);
        lessonSlugs.add(lesson.slug);
      }

      for (const puzzle of level.puzzles) {
        expect(puzzleIds.has(puzzle.id)).toBe(false);
        puzzleIds.add(puzzle.id);
      }
    }
  });

  it("executes every lesson FEN and expected move legally in chess.js", () => {
    const errors: string[] = [];
    for (const lesson of ALL_LESSONS) {
      for (const step of lesson.steps) {
        try {
          assertStrictlyLegalFen(step.fen);
        } catch (e) {
          errors.push(`${lesson.id}/${step.id}: ${(e as Error).message}`);
          continue;
        }

        if (step.type === "play_move" || step.type === "find_best") {
          if (!step.expectedMoves?.length) {
            errors.push(`${lesson.id}/${step.id}: missing expectedMoves`);
          }
          for (const uci of step.expectedMoves ?? []) {
            const sim = new Chess(step.fen);
            try {
              const result = applyUciMove(sim, uci);
              if (!result) errors.push(`${lesson.id}/${step.id}: illegal ${uci}`);
            } catch {
              errors.push(`${lesson.id}/${step.id}: illegal ${uci}`);
            }
          }
        }

        if (step.type === "quiz") {
          expect(step.quizOptions?.length ?? 0).toBeGreaterThanOrEqual(2);
          expect(step.correctOptionIndex).toBeDefined();
          expect(step.correctOptionIndex!).toBeLessThan(
            step.quizOptions!.length
          );
        }
      }
    }
    expect(errors).toEqual([]);
  });

  it("executes every puzzle solution line legally in chess.js", () => {
    const errors: string[] = [];
    for (const puzzle of ALL_PUZZLES) {
      let chess: Chess;
      try {
        chess = assertStrictlyLegalFen(puzzle.fen);
      } catch (e) {
        errors.push(`${puzzle.id}: ${(e as Error).message}`);
        continue;
      }
      for (let i = 0; i < puzzle.solutionMoves.length; i++) {
        const uci = puzzle.solutionMoves[i]!;
        try {
          const move = applyUciMove(chess, uci);
          if (!move) errors.push(`${puzzle.id} ply ${i + 1}: illegal ${uci}`);
        } catch {
          errors.push(`${puzzle.id} ply ${i + 1}: illegal ${uci}`);
          break;
        }
      }
    }
    expect(errors).toEqual([]);
  });

  it("validates every thematic sparring FEN legally in chess.js", () => {
    for (const level of ALL_LEVELS) {
      for (const preset of level.sparringConfig.thematicPositions) {
        const chess = assertStrictlyLegalFen(preset.fen);
        expect(chess.fen()).toBeTruthy();
      }
    }
  });

  it("verifies l1-castling-4 and l1-castling-5 genuinely disallow O-O while allowing O-O-O", () => {
    const castlingLesson = ALL_LESSONS.find((l) => l.id === "l1-castling");
    expect(castlingLesson).toBeDefined();
    for (const stepId of ["l1-castling-4", "l1-castling-5"]) {
      const step = castlingLesson!.steps.find((s) => s.id === stepId);
      expect(step).toBeDefined();
      const chess = new Chess(step!.fen);
      const legalSans = chess.moves();
      expect(legalSans).not.toContain("O-O");
      expect(legalSans).toContain("O-O-O");
    }
  });
});
