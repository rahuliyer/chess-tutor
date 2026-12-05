import { pathToFileURL } from "node:url";
import { ALL_LEVELS } from "@/content";
import { ensureSchema } from "./ensure-schema";
import { createDbConnection, type AppDatabase } from "./index";
import { loadLocalEnv } from "./load-env";
import { lessons, levels, puzzles } from "./schema";

export interface SeedSummary {
  levels: number;
  lessons: number;
  puzzles: number;
}

/**
 * Idempotently upserts all 8 curriculum levels, 25 lessons, and 80 puzzles into
 * Turso / local libSQL without disturbing user progress or saved games.
 */
export async function seedCurriculum(db: AppDatabase): Promise<SeedSummary> {
  let lessonCount = 0;
  let puzzleCount = 0;

  for (const level of ALL_LEVELS) {
    await db
      .insert(levels)
      .values({
        id: level.id,
        slug: level.slug,
        orderIndex: level.orderIndex,
        title: level.title,
        eloMin: level.eloMin,
        eloMax: level.eloMax,
        description: level.description,
        objectivesJson: JSON.stringify(level.objectives),
        masteryCriteriaJson: JSON.stringify(level.masteryCriteria),
        sparringConfigJson: JSON.stringify(level.sparringConfig),
      })
      .onConflictDoUpdate({
        target: levels.id,
        set: {
          slug: level.slug,
          orderIndex: level.orderIndex,
          title: level.title,
          eloMin: level.eloMin,
          eloMax: level.eloMax,
          description: level.description,
          objectivesJson: JSON.stringify(level.objectives),
          masteryCriteriaJson: JSON.stringify(level.masteryCriteria),
          sparringConfigJson: JSON.stringify(level.sparringConfig),
        },
      });

    for (const lesson of level.lessons) {
      lessonCount += 1;
      await db
        .insert(lessons)
        .values({
          id: lesson.id,
          levelId: lesson.levelId,
          orderIndex: lesson.orderIndex,
          slug: lesson.slug,
          title: lesson.title,
          summary: lesson.summary,
          estimatedMinutes: lesson.estimatedMinutes,
          stepsJson: JSON.stringify(lesson.steps),
        })
        .onConflictDoUpdate({
          target: lessons.id,
          set: {
            levelId: lesson.levelId,
            orderIndex: lesson.orderIndex,
            slug: lesson.slug,
            title: lesson.title,
            summary: lesson.summary,
            estimatedMinutes: lesson.estimatedMinutes,
            stepsJson: JSON.stringify(lesson.steps),
          },
        });
    }

    for (const puzzle of level.puzzles) {
      puzzleCount += 1;
      await db
        .insert(puzzles)
        .values({
          id: puzzle.id,
          levelId: puzzle.levelId,
          title: puzzle.title,
          fen: puzzle.fen,
          solutionMovesJson: JSON.stringify(puzzle.solutionMoves),
          rating: puzzle.rating,
          motifsJson: JSON.stringify(puzzle.motifs),
          explanation: puzzle.explanation,
        })
        .onConflictDoUpdate({
          target: puzzles.id,
          set: {
            levelId: puzzle.levelId,
            title: puzzle.title,
            fen: puzzle.fen,
            solutionMovesJson: JSON.stringify(puzzle.solutionMoves),
            rating: puzzle.rating,
            motifsJson: JSON.stringify(puzzle.motifs),
            explanation: puzzle.explanation,
          },
        });
    }
  }

  return {
    levels: ALL_LEVELS.length,
    lessons: lessonCount,
    puzzles: puzzleCount,
  };
}

async function main() {
  loadLocalEnv();
  const { client, db } = createDbConnection();
  try {
    await ensureSchema(client);
    const summary = await seedCurriculum(db);
    console.log(
      `Seeded Chess Tutor curriculum: ${summary.levels} levels, ${summary.lessons} lessons, ${summary.puzzles} puzzles.`
    );
  } finally {
    client.close();
  }
}

const isDirectExecution =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  main().catch((err) => {
    console.error("Failed to seed curriculum:", err);
    process.exit(1);
  });
}
