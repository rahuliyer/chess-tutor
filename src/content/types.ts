import { z } from "zod";

export const SquareSchema = z.string().regex(/^[a-h][1-8]$/);

export const UciMoveSchema = z
  .string()
  .regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/);

export const LessonArrowSchema = z.object({
  orig: SquareSchema,
  dest: SquareSchema.optional(),
  brush: z.enum(["green", "red", "blue", "yellow"]).default("green"),
});

export const LessonStepSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["explain", "play_move", "find_best", "quiz"]),
  title: z.string().min(1),
  instruction: z.string().min(1),
  fen: z.string().min(10),
  orientation: z.enum(["white", "black"]).default("white"),
  arrows: z.array(LessonArrowSchema).optional(),
  /** Legal UCI moves accepted for `play_move` or `find_best` steps. */
  expectedMoves: z.array(UciMoveSchema).optional(),
  wrongMoveHint: z.string().optional(),
  successMessage: z.string().optional(),
  /** Quiz fields for `quiz` steps. */
  quizOptions: z.array(z.string().min(1)).optional(),
  correctOptionIndex: z.number().int().min(0).optional(),
  explanation: z.string().min(1),
});

export const LessonDefSchema = z.object({
  id: z.string().min(1),
  levelId: z.number().int().min(1).max(8),
  orderIndex: z.number().int().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  estimatedMinutes: z.number().int().min(2).max(20).default(5),
  steps: z.array(LessonStepSchema).min(3),
});

export const PuzzleDefSchema = z.object({
  id: z.string().min(1),
  levelId: z.number().int().min(1).max(8),
  title: z.string().min(1),
  fen: z.string().min(10),
  /** Alternating player/opponent UCI moves starting with the solver's first move. */
  solutionMoves: z.array(UciMoveSchema).min(1),
  rating: z.number().int().min(500).max(2200),
  motifs: z.array(z.string().min(1)).min(1),
  explanation: z.string().min(1),
  /** Optional puzzle objective type used by the Stockfish auditor. */
  goal: z.enum(["win", "mate", "draw"]).default("win"),
});

export const MasteryCriteriaSchema = z.object({
  minPuzzleAccuracy: z.number().min(0.5).max(1).default(0.75),
  minPuzzlesAttempted: z.number().int().min(1).default(8),
  requireSparringWin: z.boolean().default(true),
});

export const SparringConfigSchema = z.object({
  targetElo: z.number().int().min(600).max(2000),
  thematicPositions: z
    .array(
      z.object({
        name: z.string().min(1),
        fen: z.string().min(10),
        playerColor: z.enum(["w", "b"]).default("w"),
        focus: z.string().min(1),
      })
    )
    .min(1),
  coachFocus: z.string().min(1),
});

export const LevelDefSchema = z.object({
  id: z.number().int().min(1).max(8),
  slug: z.string().min(1),
  orderIndex: z.number().int().min(1).max(8),
  title: z.string().min(1),
  eloMin: z.number().int().min(500),
  eloMax: z.number().int().min(600),
  description: z.string().min(1),
  objectives: z.array(z.string().min(1)).min(3),
  masteryCriteria: MasteryCriteriaSchema,
  sparringConfig: SparringConfigSchema,
  lessons: z.array(LessonDefSchema).min(3),
  puzzles: z.array(PuzzleDefSchema).min(10),
});

export type LessonArrow = z.infer<typeof LessonArrowSchema>;
export type LessonStep = z.infer<typeof LessonStepSchema>;
export type LessonDef = z.infer<typeof LessonDefSchema>;
export type PuzzleDef = z.infer<typeof PuzzleDefSchema>;
export type MasteryCriteria = z.infer<typeof MasteryCriteriaSchema>;
export type SparringConfig = z.infer<typeof SparringConfigSchema>;
export type LevelDef = z.infer<typeof LevelDefSchema>;
