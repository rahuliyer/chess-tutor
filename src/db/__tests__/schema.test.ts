import { eq } from "drizzle-orm";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getCurrentUser } from "@/lib/auth";
import { ensureSchema } from "../ensure-schema";
import { createDbConnection, ensureDbSchemaReady, getDb } from "../index";
import { loadLocalEnv } from "../load-env";
import {
  coachCache,
  games,
  lessons,
  levels,
  puzzles,
  userLessonProgress,
  userPuzzleSrs,
  users,
} from "../schema";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("Turso / Drizzle database schema", () => {
  it("creates all tables and persists relational learner progress", async () => {
    const { client, db } = createDbConnection("file::memory:");
    await ensureSchema(client);

    await db.insert(users).values({
      id: "user-1",
      clerkId: "clerk_1",
      name: "Test Player",
      email: "player@example.com",
      estimatedElo: 700,
      currentLevelId: 1,
      unlockAllLevels: false,
    });

    await db.insert(levels).values({
      id: 1,
      slug: "level-1-special-moves-and-vision",
      orderIndex: 1,
      title: "Special Moves, Board Vision & Blunder Prevention",
      eloMin: 600,
      eloMax: 750,
      description: "Castling, En Passant, and blunder prevention.",
      objectivesJson: JSON.stringify(["Master castling rules", "Use en passant"]),
      masteryCriteriaJson: JSON.stringify({
        minPuzzleAccuracy: 0.75,
        minPuzzlesAttempted: 8,
        requireSparringWin: true,
      }),
      sparringConfigJson: JSON.stringify({ targetElo: 700 }),
    });

    await db.insert(lessons).values({
      id: "l1-castling",
      levelId: 1,
      orderIndex: 1,
      slug: "mastering-castling",
      title: "Mastering Castling",
      summary: "Kingside, queenside, and castling legality edge cases.",
      estimatedMinutes: 5,
      stepsJson: JSON.stringify([]),
    });

    await db.insert(userLessonProgress).values({
      userId: "user-1",
      lessonId: "l1-castling",
      status: "completed",
      currentStepIndex: 4,
      completedAt: new Date(),
    });

    await db.insert(puzzles).values({
      id: "p1-1",
      levelId: 1,
      title: "Back Rank Mate",
      fen: "6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1",
      solutionMovesJson: JSON.stringify(["e1e8"]),
      rating: 650,
      motifsJson: JSON.stringify(["back_rank_mate"]),
      explanation: "Deliver checkmate on the 8th rank.",
    });

    await db.insert(userPuzzleSrs).values({
      userId: "user-1",
      puzzleId: "p1-1",
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 1,
      attempts: 1,
      solvedCount: 1,
      lastResult: "solved",
    });

    await db.insert(games).values({
      id: "g1",
      userId: "user-1",
      mode: "sparring",
      levelId: 1,
      playerColor: "w",
      botElo: 700,
      pgn: "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#",
      result: "win",
      accuracyWhite: 94.5,
      acpl: 18,
    });

    await db.insert(coachCache).values({
      cacheKey: "hint:1:test",
      responseJson: JSON.stringify({ text: "Look at the undefended back rank." }),
    });

    const [savedUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, "user-1"));
    const savedGames = await db
      .select()
      .from(games)
      .where(eq(games.userId, "user-1"));
    const [cached] = await db
      .select()
      .from(coachCache)
      .where(eq(coachCache.cacheKey, "hint:1:test"));

    expect(savedUser?.estimatedElo).toBe(700);
    expect(savedGames).toHaveLength(1);
    expect(savedGames[0]?.result).toBe("win");
    expect(cached?.responseJson).toContain("undefended back rank");

    client.close();
  });

  it("auto-initializes schema on a brand-new empty database during getCurrentUser", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "chess-tutor-db-"));
    try {
      const dbPath = path.join(tmpDir, "fresh.db");
      process.env.TURSO_DATABASE_URL = `file:${dbPath}`;
      delete process.env.TURSO_AUTH_TOKEN;
      delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
      delete process.env.CLERK_SECRET_KEY;
      process.env.ALLOW_TEST_AUTH_BYPASS = "true";

      const db = getDb();
      const user = await getCurrentUser(db);
      expect(user).not.toBeNull();
      expect(user?.estimatedElo).toBe(650);

      // Second call hits memoized ready state cleanly
      await ensureDbSchemaReady(db);
      const rows = await db.select().from(users);
      expect(rows).toHaveLength(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads .env.local over .env without overriding explicit process env vars", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "chess-tutor-env-"));
    try {
      fs.writeFileSync(
        path.join(tmpDir, ".env"),
        'TEST_LOAD_A="from-env"\nTEST_LOAD_B=from-env\nTEST_DB_FILE=learner.db\n',
        "utf8"
      );
      fs.writeFileSync(
        path.join(tmpDir, ".env.local"),
        [
          'export TEST_LOAD_A="from-env-local" # trailing comment',
          "TEST_LOAD_C='quoted#hash$literal' # another comment",
          "TEST_LOAD_D=file:./$TEST_DB_FILE # local development",
          'TEST_LOAD_E="${TEST_UNSET:-fallback}/\\$ok"',
        ].join("\n") + "\n",
        "utf8"
      );

      delete process.env.TEST_LOAD_A;
      process.env.TEST_LOAD_B = "from-shell";
      delete process.env.TEST_LOAD_C;
      delete process.env.TEST_LOAD_D;
      delete process.env.TEST_LOAD_E;
      delete process.env.TEST_DB_FILE;
      delete process.env.TEST_UNSET;

      loadLocalEnv(tmpDir);

      expect(process.env.TEST_LOAD_A).toBe("from-env-local");
      expect(process.env.TEST_LOAD_B).toBe("from-shell");
      expect(process.env.TEST_LOAD_C).toBe("quoted#hash$literal");
      expect(process.env.TEST_LOAD_D).toBe("file:./learner.db");
      expect(process.env.TEST_LOAD_E).toBe("fallback/$ok");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
