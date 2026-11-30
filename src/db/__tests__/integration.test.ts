import { afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDbConnection } from "@/db";
import { ensureSchema } from "@/db/ensure-schema";
import { games } from "@/db/schema";
import { seedCurriculum } from "@/db/seed";
import { upsertLearnerInDb } from "@/lib/auth";
import {
  getLevelDetail,
  getLevelsOverview,
  getPuzzleQueue,
  recordLessonProgress,
  recordPuzzleAttempt,
  updateUserProfile,
} from "@/lib/curriculum-progress";

const tempFiles: string[] = [];

function makeTempDb() {
  const filePath = path.join(
    os.tmpdir(),
    `chess-tutor-int-${Date.now()}-${Math.random().toString(16).slice(2)}.db`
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
      // ignore cleanup errors
    }
  }
});

describe("Curriculum seed, SM-2 puzzle persistence & Mastery Gate integration", () => {
  it("seeds idempotently and enforces winning a sparring game to unlock Level 2", async () => {
    const { client, db } = makeTempDb();
    try {
      await ensureSchema(client);

      const firstSeed = await seedCurriculum(db);
      const secondSeed = await seedCurriculum(db);
      expect(firstSeed).toEqual({ levels: 8, lessons: 25, puzzles: 80 });
      expect(secondSeed).toEqual({ levels: 8, lessons: 25, puzzles: 80 });

      const user = await upsertLearnerInDb(db, {
        id: "learner-int-1",
        clerkId: "clerk_int_1",
        name: "Integration Tester",
      });

      // Initially only Level 1 is unlocked
      let overview = await getLevelsOverview(db, user);
      expect(overview.levels).toHaveLength(8);
      expect(overview.levels[0].unlocked).toBe(true);
      expect(overview.levels[1].unlocked).toBe(false);

      // Locked Level 2 content & progress endpoints must reject access
      const lockedQueue = await getPuzzleQueue(db, user, { levelId: 2 });
      expect(lockedQueue.locked).toBe(true);
      expect(lockedQueue.puzzles).toEqual([]);
      const lockedLessonRes = await recordLessonProgress(
        db,
        user,
        "l2-center-control",
        { currentStepIndex: 1, completed: true }
      );
      expect(lockedLessonRes).toEqual({ locked: true });
      const lockedAttemptRes = await recordPuzzleAttempt(db, user, "p2-1", {
        solved: true,
      });
      expect(lockedAttemptRes).toEqual({ locked: true });

      // Complete all 4 lessons in Level 1 (Castling, En Passant, Hanging Pieces, CCT)
      const level1Detail = await getLevelDetail(
        db,
        user,
        "level-1-special-moves-and-vision"
      );
      expect(level1Detail).not.toBeNull();
      expect(level1Detail!.lessons).toHaveLength(4);
      expect(level1Detail!.lessons[0].slug).toBe("mastering-castling");
      expect(level1Detail!.lessons[1].slug).toBe("en-passant-and-pawn-rules");

      for (const lesson of level1Detail!.lessons) {
        const res = await recordLessonProgress(db, user, lesson.id, {
          currentStepIndex: lesson.steps.length - 1,
          completed: true,
        });
        expect(res && !res.locked ? res.status : null).toBe("completed");
      }

      // Attempt 8 Level 1 puzzles: 7 solved (87.5% >= 75%), 1 failed
      const queue = await getPuzzleQueue(db, user, { levelId: 1 });
      expect(queue.puzzles).toHaveLength(10);

      for (let i = 0; i < 8; i++) {
        const solved = i !== 2;
        const attempt = await recordPuzzleAttempt(db, user, queue.puzzles[i].id, {
          solved,
          hintsUsed: 0,
          wrongMoves: solved ? 0 : 1,
        });
        expect(attempt).not.toBeNull();
        expect(attempt && !attempt.locked).toBe(true);
        if (attempt && !attempt.locked) {
          if (solved) {
            expect(attempt.srs.repetitions).toBe(1);
            expect(attempt.srs.intervalDays).toBe(1);
          } else {
            expect(attempt.srs.repetitions).toBe(0);
            expect(attempt.srs.intervalDays).toBe(1);
          }
        }
      }

      // Record a sparring LOSS and a sparring DRAW — Level 2 MUST stay locked!
      await db.insert(games).values([
        {
          id: "game-loss-1",
          userId: user.id,
          mode: "sparring",
          levelId: 1,
          playerColor: "w",
          botElo: 650,
          pgn: "1. f3 e5 2. g4 Qh4# 0-1",
          result: "loss",
        },
        {
          id: "game-draw-1",
          userId: user.id,
          mode: "sparring",
          levelId: 1,
          playerColor: "w",
          botElo: 650,
          pgn: "1. e4 e5 1/2-1/2",
          result: "draw",
        },
      ]);

      overview = await getLevelsOverview(db, user);
      expect(overview.levels[0].gateChecklist).toEqual({
        lessonsDone: true,
        puzzlesDone: true,
        sparringWon: false,
      });
      expect(overview.levels[0].mastered).toBe(false);
      expect(overview.levels[1].unlocked).toBe(false);

      // Now record a sparring WIN in Level 1 -> Level 2 unlocks!
      await db.insert(games).values({
        id: "game-win-1",
        userId: user.id,
        mode: "sparring",
        levelId: 1,
        playerColor: "w",
        botElo: 650,
        pgn: "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0",
        result: "win",
      });

      overview = await getLevelsOverview(db, user);
      expect(overview.levels[0].gateChecklist).toEqual({
        lessonsDone: true,
        puzzlesDone: true,
        sparringWon: true,
      });
      expect(overview.levels[0].mastered).toBe(true);
      expect(overview.levels[1].unlocked).toBe(true);
      expect(overview.levels[2].unlocked).toBe(false);

      // Enabling Unlock All Levels unlocks Levels 3..8 immediately
      const updatedUser = await updateUserProfile(db, user, {
        unlockAllLevels: true,
      });
      overview = await getLevelsOverview(db, updatedUser);
      expect(overview.levels.every((l) => l.unlocked)).toBe(true);
    } finally {
      client.close();
    }
  });
});
