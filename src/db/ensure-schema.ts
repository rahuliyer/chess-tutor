import type { Client } from "@libsql/client";

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    clerk_id TEXT UNIQUE,
    name TEXT NOT NULL DEFAULT 'Learner',
    email TEXT,
    estimated_elo INTEGER NOT NULL DEFAULT 650,
    current_level_id INTEGER NOT NULL DEFAULT 1,
    unlock_all_levels INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS levels (
    id INTEGER PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    order_index INTEGER NOT NULL,
    title TEXT NOT NULL,
    elo_min INTEGER NOT NULL,
    elo_max INTEGER NOT NULL,
    description TEXT NOT NULL,
    objectives_json TEXT NOT NULL,
    mastery_criteria_json TEXT NOT NULL,
    sparring_config_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS lessons (
    id TEXT PRIMARY KEY NOT NULL,
    level_id INTEGER NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
    order_index INTEGER NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    estimated_minutes INTEGER NOT NULL DEFAULT 5,
    steps_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_lesson_progress (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'not_started',
    current_step_index INTEGER NOT NULL DEFAULT 0,
    completed_at INTEGER,
    PRIMARY KEY (user_id, lesson_id)
  )`,
  `CREATE TABLE IF NOT EXISTS puzzles (
    id TEXT PRIMARY KEY NOT NULL,
    level_id INTEGER NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    fen TEXT NOT NULL,
    solution_moves_json TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 700,
    motifs_json TEXT NOT NULL,
    explanation TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_puzzle_srs (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
    ease_factor REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    repetitions INTEGER NOT NULL DEFAULT 0,
    next_review_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    solved_count INTEGER NOT NULL DEFAULT 0,
    last_result TEXT,
    PRIMARY KEY (user_id, puzzle_id)
  )`,
  `CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    level_id INTEGER REFERENCES levels(id) ON DELETE SET NULL,
    player_color TEXT NOT NULL DEFAULT 'w',
    bot_elo INTEGER,
    pgn TEXT NOT NULL,
    result TEXT NOT NULL DEFAULT 'in_progress',
    accuracy_white REAL,
    accuracy_black REAL,
    acpl REAL,
    analysis_json TEXT,
    coach_report_json TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_cache (
    cache_key TEXT PRIMARY KEY NOT NULL,
    response_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_messages (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    context_type TEXT NOT NULL,
    context_id TEXT NOT NULL,
    fen TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
];

export async function ensureSchema(client: Client): Promise<void> {
  await client.execute("PRAGMA foreign_keys = ON");
  for (const sql of SCHEMA_STATEMENTS) {
    await client.execute(sql);
  }
}
