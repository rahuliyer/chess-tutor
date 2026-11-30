import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  clerkId: text("clerk_id").unique(),
  name: text("name").notNull().default("Learner"),
  email: text("email"),
  estimatedElo: integer("estimated_elo").notNull().default(650),
  currentLevelId: integer("current_level_id").notNull().default(1),
  unlockAllLevels: integer("unlock_all_levels", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const levels = sqliteTable("levels", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  orderIndex: integer("order_index").notNull(),
  title: text("title").notNull(),
  eloMin: integer("elo_min").notNull(),
  eloMax: integer("elo_max").notNull(),
  description: text("description").notNull(),
  objectivesJson: text("objectives_json").notNull(),
  masteryCriteriaJson: text("mastery_criteria_json").notNull(),
  sparringConfigJson: text("sparring_config_json").notNull(),
});

export const lessons = sqliteTable("lessons", {
  id: text("id").primaryKey(),
  levelId: integer("level_id")
    .notNull()
    .references(() => levels.id, { onDelete: "cascade" }),
  orderIndex: integer("order_index").notNull(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  estimatedMinutes: integer("estimated_minutes").notNull().default(5),
  stepsJson: text("steps_json").notNull(),
});

export const userLessonProgress = sqliteTable(
  "user_lesson_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    status: text("status", {
      enum: ["not_started", "in_progress", "completed"],
    })
      .notNull()
      .default("not_started"),
    currentStepIndex: integer("current_step_index").notNull().default(0),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.lessonId] })]
);

export const puzzles = sqliteTable("puzzles", {
  id: text("id").primaryKey(),
  levelId: integer("level_id")
    .notNull()
    .references(() => levels.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  fen: text("fen").notNull(),
  solutionMovesJson: text("solution_moves_json").notNull(),
  rating: integer("rating").notNull().default(700),
  motifsJson: text("motifs_json").notNull(),
  explanation: text("explanation").notNull(),
});

export const userPuzzleSrs = sqliteTable(
  "user_puzzle_srs",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    puzzleId: text("puzzle_id")
      .notNull()
      .references(() => puzzles.id, { onDelete: "cascade" }),
    easeFactor: real("ease_factor").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(0),
    repetitions: integer("repetitions").notNull().default(0),
    nextReviewAt: integer("next_review_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    attempts: integer("attempts").notNull().default(0),
    solvedCount: integer("solved_count").notNull().default(0),
    lastResult: text("last_result", { enum: ["solved", "failed"] }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.puzzleId] })]
);

export const games = sqliteTable("games", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  mode: text("mode", { enum: ["sparring", "free_play", "imported"] }).notNull(),
  levelId: integer("level_id").references(() => levels.id, {
    onDelete: "set null",
  }),
  playerColor: text("player_color", { enum: ["w", "b"] })
    .notNull()
    .default("w"),
  botElo: integer("bot_elo"),
  pgn: text("pgn").notNull(),
  result: text("result", { enum: ["win", "loss", "draw", "in_progress"] })
    .notNull()
    .default("in_progress"),
  accuracyWhite: real("accuracy_white"),
  accuracyBlack: real("accuracy_black"),
  acpl: real("acpl"),
  analysisJson: text("analysis_json"),
  coachReportJson: text("coach_report_json"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const coachCache = sqliteTable("coach_cache", {
  cacheKey: text("cache_key").primaryKey(),
  responseJson: text("response_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const coachMessages = sqliteTable("coach_messages", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  contextType: text("context_type", {
    enum: ["lesson", "puzzle", "sparring", "game_review"],
  }).notNull(),
  contextId: text("context_id").notNull(),
  fen: text("fen").notNull(),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type UserRow = typeof users.$inferSelect;
export type LevelRow = typeof levels.$inferSelect;
export type LessonRow = typeof lessons.$inferSelect;
export type PuzzleRow = typeof puzzles.$inferSelect;
export type GameRow = typeof games.$inferSelect;
