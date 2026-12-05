import { and, asc, eq, inArray } from "drizzle-orm";
import type {
  LessonStep,
  MasteryCriteria,
  SparringConfig,
} from "@/content/types";
import { ensureDbSchemaReady, type AppDatabase } from "@/db";
import {
  games,
  lessons,
  levels,
  puzzles,
  userLessonProgress,
  userPuzzleSrs,
  users,
  type UserRow,
} from "@/db/schema";
import { seedCurriculum } from "@/db/seed";
import {
  calculateNextReview,
  puzzleOutcomeToSrsQuality,
  type SrsCardState,
} from "@/lib/chess/srs";

export interface LevelProgressSummary {
  id: number;
  slug: string;
  orderIndex: number;
  title: string;
  eloMin: number;
  eloMax: number;
  description: string;
  objectives: string[];
  masteryCriteria: MasteryCriteria;
  sparringConfig: SparringConfig;
  unlocked: boolean;
  mastered: boolean;
  lessonsCompleted: number;
  lessonsTotal: number;
  puzzlesAttempted: number;
  puzzlesMastered: number;
  puzzlesTotal: number;
  puzzleAccuracy: number;
  sparringWins: number;
  gateChecklist: {
    lessonsDone: boolean;
    puzzlesDone: boolean;
    sparringWon: boolean;
  };
}

export interface LevelsOverviewPayload {
  user: {
    id: string;
    name: string;
    estimatedElo: number;
    currentLevelId: number;
    unlockAllLevels: boolean;
  };
  stats: {
    duePuzzlesCount: number;
    completedLessonsCount: number;
    totalLessonsCount: number;
    puzzlesSolvedTotal: number;
    sparringWinsTotal: number;
  };
  levels: LevelProgressSummary[];
}

export interface LessonWithProgress {
  id: string;
  levelId: number;
  orderIndex: number;
  slug: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  steps: LessonStep[];
  status: "not_started" | "in_progress" | "completed";
  currentStepIndex: number;
  completedAt: number | null;
}

export interface PuzzleQueueItem {
  id: string;
  levelId: number;
  title: string;
  fen: string;
  solutionMoves: string[];
  rating: number;
  motifs: string[];
  explanation: string;
  srs: {
    easeFactor: number;
    intervalDays: number;
    repetitions: number;
    nextReviewAt: number | null;
    attempts: number;
    solvedCount: number;
    lastResult: "solved" | "failed" | null;
    isDue: boolean;
  };
}

export async function ensureCurriculumSeeded(db: AppDatabase): Promise<void> {
  await ensureDbSchemaReady(db);
  const existing = await db.select({ id: levels.id }).from(levels);
  if (existing.length < 8) {
    await seedCurriculum(db);
  }
}

export async function getLevelsOverview(
  db: AppDatabase,
  user: UserRow,
  now = new Date()
): Promise<LevelsOverviewPayload> {
  await ensureCurriculumSeeded(db);

  const [
    levelRows,
    lessonRows,
    puzzleRows,
    lessonProgressRows,
    puzzleSrsRows,
    sparringGamesRows,
  ] = await Promise.all([
    db.select().from(levels).orderBy(asc(levels.orderIndex)),
    db.select().from(lessons).orderBy(asc(lessons.orderIndex)),
    db.select().from(puzzles),
    db
      .select()
      .from(userLessonProgress)
      .where(eq(userLessonProgress.userId, user.id)),
    db
      .select()
      .from(userPuzzleSrs)
      .where(eq(userPuzzleSrs.userId, user.id)),
    db
      .select()
      .from(games)
      .where(and(eq(games.userId, user.id), eq(games.mode, "sparring"))),
  ]);

  const lessonProgressMap = new Map(
    lessonProgressRows.map((row) => [row.lessonId, row])
  );
  const puzzleSrsMap = new Map(
    puzzleSrsRows.map((row) => [row.puzzleId, row])
  );

  let previousMastered = true;
  let completedLessonsCount = 0;
  let puzzlesSolvedTotal = 0;
  let sparringWinsTotal = 0;

  for (const srs of puzzleSrsRows) {
    if (srs.lastResult === "solved") {
      puzzlesSolvedTotal += 1;
    }
  }

  const levelSummaries: LevelProgressSummary[] = levelRows.map((levelRow) => {
    const objectives = JSON.parse(levelRow.objectivesJson) as string[];
    const masteryCriteria = JSON.parse(
      levelRow.masteryCriteriaJson
    ) as MasteryCriteria;
    const sparringConfig = JSON.parse(
      levelRow.sparringConfigJson
    ) as SparringConfig;

    const levelLessons = lessonRows.filter((l) => l.levelId === levelRow.id);
    const levelPuzzles = puzzleRows.filter((p) => p.levelId === levelRow.id);
    const levelSparringWins = sparringGamesRows.filter(
      (g) => g.levelId === levelRow.id && g.result === "win"
    ).length;

    sparringWinsTotal += levelSparringWins;

    const lessonsCompleted = levelLessons.filter(
      (l) => lessonProgressMap.get(l.id)?.status === "completed"
    ).length;
    completedLessonsCount += lessonsCompleted;

    let puzzlesAttempted = 0;
    let puzzlesMastered = 0;
    for (const puzzle of levelPuzzles) {
      const srs = puzzleSrsMap.get(puzzle.id);
      if (srs && srs.attempts > 0) {
        puzzlesAttempted += 1;
        if (srs.lastResult === "solved") {
          puzzlesMastered += 1;
        }
      }
    }

    const puzzleAccuracy =
      puzzlesAttempted > 0 ? puzzlesMastered / puzzlesAttempted : 0;

    const lessonsDone =
      levelLessons.length > 0 && lessonsCompleted >= levelLessons.length;
    const puzzlesDone =
      puzzlesAttempted >= masteryCriteria.minPuzzlesAttempted &&
      puzzleAccuracy >= masteryCriteria.minPuzzleAccuracy;
    const sparringWon = masteryCriteria.requireSparringWin
      ? levelSparringWins >= 1
      : true;

    const mastered = lessonsDone && puzzlesDone && sparringWon;
    const unlocked =
      levelRow.orderIndex === 1 || user.unlockAllLevels || previousMastered;

    previousMastered = mastered;

    return {
      id: levelRow.id,
      slug: levelRow.slug,
      orderIndex: levelRow.orderIndex,
      title: levelRow.title,
      eloMin: levelRow.eloMin,
      eloMax: levelRow.eloMax,
      description: levelRow.description,
      objectives,
      masteryCriteria,
      sparringConfig,
      unlocked,
      mastered,
      lessonsCompleted,
      lessonsTotal: levelLessons.length,
      puzzlesAttempted,
      puzzlesMastered,
      puzzlesTotal: levelPuzzles.length,
      puzzleAccuracy,
      sparringWins: levelSparringWins,
      gateChecklist: {
        lessonsDone,
        puzzlesDone,
        sparringWon,
      },
    };
  });

  const unlockedLevelIds = new Set(
    levelSummaries.filter((l) => l.unlocked).map((l) => l.id)
  );
  const nowMs = now.getTime();
  let duePuzzlesCount = 0;
  for (const puzzle of puzzleRows) {
    if (!unlockedLevelIds.has(puzzle.levelId)) continue;
    const srs = puzzleSrsMap.get(puzzle.id);
    if (srs && srs.nextReviewAt.getTime() <= nowMs) {
      duePuzzlesCount += 1;
    }
  }

  // Compute the highest unlocked level to keep currentLevelId accurate
  const highestUnlocked =
    levelSummaries.filter((l) => l.unlocked).at(-1)?.id ?? 1;

  return {
    user: {
      id: user.id,
      name: user.name,
      estimatedElo: user.estimatedElo,
      currentLevelId: Math.max(user.currentLevelId, highestUnlocked),
      unlockAllLevels: user.unlockAllLevels,
    },
    stats: {
      duePuzzlesCount,
      completedLessonsCount,
      totalLessonsCount: lessonRows.length,
      puzzlesSolvedTotal,
      sparringWinsTotal,
    },
    levels: levelSummaries,
  };
}

export async function getLevelDetail(
  db: AppDatabase,
  user: UserRow,
  slug: string
) {
  const overview = await getLevelsOverview(db, user);
  const level = overview.levels.find((l) => l.slug === slug);
  if (!level) return null;

  const [lessonRows, progressRows] = await Promise.all([
    db
      .select()
      .from(lessons)
      .where(eq(lessons.levelId, level.id))
      .orderBy(asc(lessons.orderIndex)),
    db
      .select()
      .from(userLessonProgress)
      .where(eq(userLessonProgress.userId, user.id)),
  ]);

  const progressMap = new Map(progressRows.map((p) => [p.lessonId, p]));

  const levelLessons: LessonWithProgress[] = lessonRows.map((row) => {
    const progress = progressMap.get(row.id);
    return {
      id: row.id,
      levelId: row.levelId,
      orderIndex: row.orderIndex,
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      estimatedMinutes: row.estimatedMinutes,
      steps: JSON.parse(row.stepsJson) as LessonStep[],
      status: progress?.status ?? "not_started",
      currentStepIndex: progress?.currentStepIndex ?? 0,
      completedAt: progress?.completedAt ? progress.completedAt.getTime() : null,
    };
  });

  const nextLevel =
    overview.levels.find((l) => l.orderIndex === level.orderIndex + 1) ?? null;

  return {
    level,
    lessons: levelLessons,
    nextLevel: nextLevel
      ? {
          id: nextLevel.id,
          slug: nextLevel.slug,
          title: nextLevel.title,
          unlocked: nextLevel.unlocked,
        }
      : null,
  };
}

export async function getLessonDetail(
  db: AppDatabase,
  user: UserRow,
  levelSlug: string,
  lessonSlug: string
) {
  const levelDetail = await getLevelDetail(db, user, levelSlug);
  if (!levelDetail) return null;

  const index = levelDetail.lessons.findIndex((l) => l.slug === lessonSlug);
  if (index === -1) return null;

  return {
    level: levelDetail.level,
    lesson: levelDetail.lessons[index],
    prevLessonSlug: index > 0 ? levelDetail.lessons[index - 1].slug : null,
    nextLessonSlug:
      index < levelDetail.lessons.length - 1
        ? levelDetail.lessons[index + 1].slug
        : null,
  };
}

export async function recordLessonProgress(
  db: AppDatabase,
  user: UserRow,
  lessonId: string,
  input: { currentStepIndex: number; completed?: boolean }
) {
  await ensureCurriculumSeeded(db);

  const [lessonRow] = await db
    .select()
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  if (!lessonRow) {
    return null;
  }

  const preOverview = await getLevelsOverview(db, user);
  const targetLevel = preOverview.levels.find((l) => l.id === lessonRow.levelId);
  if (!targetLevel?.unlocked) {
    return { locked: true as const };
  }

  const steps = JSON.parse(lessonRow.stepsJson) as LessonStep[];
  const clampedStep = Math.max(
    0,
    Math.min(input.currentStepIndex, Math.max(0, steps.length - 1))
  );

  const [existing] = await db
    .select()
    .from(userLessonProgress)
    .where(
      and(
        eq(userLessonProgress.userId, user.id),
        eq(userLessonProgress.lessonId, lessonId)
      )
    )
    .limit(1);

  const isCompleted =
    Boolean(input.completed) || existing?.status === "completed";
  const nextStatus: "not_started" | "in_progress" | "completed" = isCompleted
    ? "completed"
    : clampedStep > 0 || existing
      ? "in_progress"
      : "not_started";
  const completedAt = isCompleted
    ? existing?.completedAt ?? new Date()
    : null;

  await db
    .insert(userLessonProgress)
    .values({
      userId: user.id,
      lessonId,
      status: nextStatus,
      currentStepIndex: Math.max(clampedStep, existing?.currentStepIndex ?? 0),
      completedAt,
    })
    .onConflictDoUpdate({
      target: [userLessonProgress.userId, userLessonProgress.lessonId],
      set: {
        status: nextStatus,
        currentStepIndex: Math.max(
          clampedStep,
          existing?.currentStepIndex ?? 0
        ),
        completedAt,
      },
    });

  // Gently reward first-time lesson completion without lowering ratings already above 1800
  if (isCompleted && existing?.status !== "completed") {
    const newElo = Math.max(
      user.estimatedElo,
      Math.min(1800, user.estimatedElo + 12)
    );
    if (newElo !== user.estimatedElo) {
      await db
        .update(users)
        .set({ estimatedElo: newElo })
        .where(eq(users.id, user.id));
    }
  }

  const [updatedUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  const overview = await getLevelsOverview(db, updatedUser ?? user);
  const levelProgress = overview.levels.find((l) => l.id === lessonRow.levelId);

  return {
    locked: false as const,
    lessonId,
    status: nextStatus,
    currentStepIndex: Math.max(clampedStep, existing?.currentStepIndex ?? 0),
    completedAt: completedAt ? completedAt.getTime() : null,
    levelProgress,
  };
}

export async function getPuzzleQueue(
  db: AppDatabase,
  user: UserRow,
  options: { levelId?: number; mode?: "due" | "level" } = {},
  now = new Date()
): Promise<{
  locked?: boolean;
  puzzles: PuzzleQueueItem[];
  dueCount: number;
  levelProgress?: LevelProgressSummary;
}> {
  const overview = await getLevelsOverview(db, user, now);
  const unlockedIds = overview.levels
    .filter((l) => l.unlocked)
    .map((l) => l.id);

  if (options.levelId !== undefined && !unlockedIds.includes(options.levelId)) {
    return {
      locked: true,
      puzzles: [],
      dueCount: 0,
      levelProgress: overview.levels.find((l) => l.id === options.levelId),
    };
  }

  const targetLevelIds =
    options.levelId !== undefined
      ? [options.levelId]
      : unlockedIds.length > 0
        ? unlockedIds
        : [1];

  const [puzzleRows, srsRows] = await Promise.all([
    db
      .select()
      .from(puzzles)
      .where(inArray(puzzles.levelId, targetLevelIds)),
    db
      .select()
      .from(userPuzzleSrs)
      .where(eq(userPuzzleSrs.userId, user.id)),
  ]);

  const srsMap = new Map(srsRows.map((row) => [row.puzzleId, row]));
  const nowMs = now.getTime();

  const items: PuzzleQueueItem[] = puzzleRows.map((row) => {
    const srs = srsMap.get(row.id);
    const isDue = srs ? srs.nextReviewAt.getTime() <= nowMs : false;
    return {
      id: row.id,
      levelId: row.levelId,
      title: row.title,
      fen: row.fen,
      solutionMoves: JSON.parse(row.solutionMovesJson) as string[],
      rating: row.rating,
      motifs: JSON.parse(row.motifsJson) as string[],
      explanation: row.explanation,
      srs: {
        easeFactor: srs?.easeFactor ?? 2.5,
        intervalDays: srs?.intervalDays ?? 0,
        repetitions: srs?.repetitions ?? 0,
        nextReviewAt: srs ? srs.nextReviewAt.getTime() : null,
        attempts: srs?.attempts ?? 0,
        solvedCount: srs?.solvedCount ?? 0,
        lastResult: srs?.lastResult ?? null,
        isDue,
      },
    };
  });

  // Sort: 1) due reviews (overdue first), 2) failed puzzles, 3) unseen puzzles, 4) mastered upcoming
  items.sort((a, b) => {
    const priority = (item: PuzzleQueueItem) => {
      if (item.srs.isDue) return 0;
      if (item.srs.lastResult === "failed") return 1;
      if (item.srs.attempts === 0) return 2;
      return 3;
    };
    const pa = priority(a);
    const pb = priority(b);
    if (pa !== pb) return pa - pb;
    if (pa === 0) {
      return (a.srs.nextReviewAt ?? 0) - (b.srs.nextReviewAt ?? 0);
    }
    if (a.levelId !== b.levelId) return a.levelId - b.levelId;
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });

  const dueCount = items.filter((item) => item.srs.isDue).length;
  const levelProgress =
    options.levelId !== undefined
      ? overview.levels.find((l) => l.id === options.levelId)
      : undefined;

  return {
    locked: false,
    puzzles: items,
    dueCount,
    levelProgress,
  };
}

export async function recordPuzzleAttempt(
  db: AppDatabase,
  user: UserRow,
  puzzleId: string,
  input: { solved: boolean; hintsUsed?: number; wrongMoves?: number },
  now = new Date()
) {
  await ensureCurriculumSeeded(db);

  const [puzzleRow] = await db
    .select()
    .from(puzzles)
    .where(eq(puzzles.id, puzzleId))
    .limit(1);

  if (!puzzleRow) return null;

  const preOverview = await getLevelsOverview(db, user, now);
  const targetLevel = preOverview.levels.find((l) => l.id === puzzleRow.levelId);
  if (!targetLevel?.unlocked) {
    return { locked: true as const };
  }

  const [existing] = await db
    .select()
    .from(userPuzzleSrs)
    .where(
      and(
        eq(userPuzzleSrs.userId, user.id),
        eq(userPuzzleSrs.puzzleId, puzzleId)
      )
    )
    .limit(1);

  const prevState: SrsCardState = {
    easeFactor: existing?.easeFactor ?? 2.5,
    intervalDays: existing?.intervalDays ?? 0,
    repetitions: existing?.repetitions ?? 0,
  };

  const quality = puzzleOutcomeToSrsQuality({
    solved: input.solved,
    hintsUsed: input.hintsUsed ?? 0,
    wrongAttempts: input.wrongMoves ?? 0,
  });

  const nextSrs = calculateNextReview(prevState, quality, now);
  const attempts = (existing?.attempts ?? 0) + 1;
  const solvedCount = (existing?.solvedCount ?? 0) + (input.solved ? 1 : 0);
  const lastResult: "solved" | "failed" = input.solved ? "solved" : "failed";

  await db
    .insert(userPuzzleSrs)
    .values({
      userId: user.id,
      puzzleId,
      easeFactor: nextSrs.easeFactor,
      intervalDays: nextSrs.intervalDays,
      repetitions: nextSrs.repetitions,
      nextReviewAt: nextSrs.nextReviewAt,
      attempts,
      solvedCount,
      lastResult,
    })
    .onConflictDoUpdate({
      target: [userPuzzleSrs.userId, userPuzzleSrs.puzzleId],
      set: {
        easeFactor: nextSrs.easeFactor,
        intervalDays: nextSrs.intervalDays,
        repetitions: nextSrs.repetitions,
        nextReviewAt: nextSrs.nextReviewAt,
        attempts,
        solvedCount,
        lastResult,
      },
    });

  // Gently adjust estimated Elo based on puzzle rating vs learner Elo
  const expectedScore =
    1 / (1 + Math.pow(10, (puzzleRow.rating - user.estimatedElo) / 400));
  const actualScore = input.solved ? 1 : 0;
  const delta = Math.round(16 * (actualScore - expectedScore));
  const nextElo = Math.max(500, Math.min(2000, user.estimatedElo + delta));

  if (nextElo !== user.estimatedElo) {
    await db
      .update(users)
      .set({ estimatedElo: nextElo })
      .where(eq(users.id, user.id));
  }

  const [updatedUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  const overview = await getLevelsOverview(db, updatedUser ?? user, now);
  const levelProgress = overview.levels.find(
    (l) => l.id === puzzleRow.levelId
  );

  return {
    locked: false as const,
    puzzleId,
    quality,
    srs: {
      easeFactor: nextSrs.easeFactor,
      intervalDays: nextSrs.intervalDays,
      repetitions: nextSrs.repetitions,
      nextReviewAt: nextSrs.nextReviewAt.getTime(),
      attempts,
      solvedCount,
      lastResult,
    },
    estimatedElo: updatedUser?.estimatedElo ?? nextElo,
    levelProgress,
  };
}

export async function updateUserProfile(
  db: AppDatabase,
  user: UserRow,
  input: { unlockAllLevels?: boolean; name?: string }
) {
  const updates: Partial<typeof users.$inferInsert> = {};
  if (typeof input.unlockAllLevels === "boolean") {
    updates.unlockAllLevels = input.unlockAllLevels;
  }
  if (typeof input.name === "string" && input.name.trim().length > 0) {
    updates.name = input.name.trim().slice(0, 80);
  }

  if (Object.keys(updates).length > 0) {
    await db.update(users).set(updates).where(eq(users.id, user.id));
  }

  const [updated] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  return updated ?? user;
}
