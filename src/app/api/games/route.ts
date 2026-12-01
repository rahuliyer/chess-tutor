import crypto from "node:crypto";
import { Chess } from "chess.js";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { games, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  ensureCurriculumSeeded,
  getLevelsOverview,
} from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

const CreateGameSchema = z.object({
  mode: z.enum(["sparring", "free_play", "imported"]),
  levelId: z.number().int().min(1).max(8).nullable().optional(),
  playerColor: z.enum(["w", "b"]).default("w"),
  botElo: z.number().int().min(400).max(2600).nullable().optional(),
  pgn: z.string().trim().min(1).max(50000),
  result: z.enum(["win", "loss", "draw", "in_progress"]).default("in_progress"),
  accuracyWhite: z.number().min(0).max(100).nullable().optional(),
  accuracyBlack: z.number().min(0).max(100).nullable().optional(),
  acpl: z.number().min(0).nullable().optional(),
  analysisJson: z.string().nullable().optional(),
  coachReportJson: z.string().nullable().optional(),
});

export async function GET() {
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(games)
    .where(eq(games.userId, user.id))
    .orderBy(desc(games.createdAt))
    .limit(50);

  return NextResponse.json({ games: rows });
}

export async function POST(request: Request) {
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CreateGameSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid game payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Validate PGN syntactically and legally via chess.js
  try {
    const chess = new Chess();
    chess.loadPgn(data.pgn);
  } catch {
    return NextResponse.json(
      { error: "Invalid or illegal PGN provided" },
      { status: 400 }
    );
  }

  await ensureCurriculumSeeded(db);

  // Enforce level unlock state for sparring games tied to a level
  if (data.mode === "sparring" && data.levelId != null) {
    const overview = await getLevelsOverview(db, user);
    const target = overview.levels.find((l) => l.id === data.levelId);
    if (!target) {
      return NextResponse.json({ error: "Level not found" }, { status: 404 });
    }
    if (!target.unlocked) {
      return NextResponse.json(
        { error: "Level is locked. Master the previous level or enable Unlock All Levels." },
        { status: 403 }
      );
    }
  }

  const id = `gm_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

  await db.insert(games).values({
    id,
    userId: user.id,
    mode: data.mode,
    levelId: data.levelId ?? null,
    playerColor: data.playerColor,
    botElo: data.botElo ?? null,
    pgn: data.pgn,
    result: data.result,
    accuracyWhite: data.accuracyWhite ?? null,
    accuracyBlack: data.accuracyBlack ?? null,
    acpl: data.acpl ?? null,
    analysisJson: data.analysisJson ?? null,
    coachReportJson: data.coachReportJson ?? null,
  });

  // Gently adjust learner Elo on completed sparring/free-play wins
  if (
    (data.mode === "sparring" || data.mode === "free_play") &&
    data.result === "win" &&
    data.botElo
  ) {
    const expected =
      1 / (1 + Math.pow(10, (data.botElo - user.estimatedElo) / 400));
    const gain = Math.max(8, Math.round(28 * (1 - expected)));
    const nextElo = Math.min(2000, user.estimatedElo + gain);
    if (nextElo > user.estimatedElo) {
      await db
        .update(users)
        .set({ estimatedElo: nextElo })
        .where(eq(users.id, user.id));
    }
  }

  const [saved] = await db
    .select()
    .from(games)
    .where(eq(games.id, id))
    .limit(1);

  const [updatedUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  const updatedOverview = await getLevelsOverview(db, updatedUser ?? user);
  const levelProgress =
    data.levelId != null
      ? updatedOverview.levels.find((l) => l.id === data.levelId) ?? null
      : null;

  return NextResponse.json(
    {
      id,
      game: saved,
      levelProgress,
      estimatedElo: updatedUser?.estimatedElo ?? user.estimatedElo,
    },
    { status: 201 }
  );
}
