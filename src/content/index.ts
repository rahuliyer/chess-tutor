import { LEVEL_1 } from "./levels/level-1";
import { LEVEL_2 } from "./levels/level-2";
import { LEVEL_3 } from "./levels/level-3";
import { LEVEL_4 } from "./levels/level-4";
import { LEVEL_5 } from "./levels/level-5";
import { LEVEL_6 } from "./levels/level-6";
import { LEVEL_7 } from "./levels/level-7";
import { LEVEL_8 } from "./levels/level-8";
import type { LessonDef, LevelDef, PuzzleDef } from "./types";

export const ALL_LEVELS: LevelDef[] = [
  LEVEL_1,
  LEVEL_2,
  LEVEL_3,
  LEVEL_4,
  LEVEL_5,
  LEVEL_6,
  LEVEL_7,
  LEVEL_8,
];

export const ALL_LESSONS: LessonDef[] = ALL_LEVELS.flatMap((l) => l.lessons);

export const ALL_PUZZLES: PuzzleDef[] = ALL_LEVELS.flatMap((l) => l.puzzles);

export function getLevelById(levelId: number): LevelDef | undefined {
  return ALL_LEVELS.find((l) => l.id === levelId);
}

export function getLevelBySlug(slug: string): LevelDef | undefined {
  return ALL_LEVELS.find((l) => l.slug === slug);
}

export function getLessonById(lessonId: string): LessonDef | undefined {
  return ALL_LESSONS.find((l) => l.id === lessonId);
}

export function getLessonBySlug(slug: string): LessonDef | undefined {
  return ALL_LESSONS.find((l) => l.slug === slug);
}

export function getPuzzleById(puzzleId: string): PuzzleDef | undefined {
  return ALL_PUZZLES.find((p) => p.id === puzzleId);
}

export function getPuzzlesByMotif(motif: string): PuzzleDef[] {
  const normalized = motif.toLowerCase();
  return ALL_PUZZLES.filter((p) =>
    p.motifs.some((m) => m.toLowerCase() === normalized)
  );
}
