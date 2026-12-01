import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { coachGameReport } from "@/lib/coach/provider";

const TurningPointSchema = z.object({
  ply: z.number().int().min(1),
  moveNumber: z.number().int().min(1),
  color: z.enum(["w", "b"]),
  playedSan: z.string().min(1),
  bestMoveSan: z.string().nullable().default(null),
  classification: z.enum([
    "best",
    "excellent",
    "good",
    "inaccuracy",
    "mistake",
    "blunder",
  ]),
  cpl: z.number().min(0),
  fenBefore: z.string().min(10),
  evalBeforeText: z.string().min(1),
  evalAfterText: z.string().min(1),
  pvSan: z.array(z.string()).default([]),
});

const GameReportBodySchema = z.object({
  pgn: z.string().min(1),
  playerColor: z.enum(["w", "b"]).default("w"),
  levelId: z.number().int().min(1).max(8).optional().default(1),
  result: z.enum(["win", "loss", "draw", "in_progress"]).default("draw"),
  accuracyPlayer: z.number().min(0).max(100),
  acplPlayer: z.number().min(0),
  blunders: z.number().int().min(0).default(0),
  mistakes: z.number().int().min(0).default(0),
  inaccuracies: z.number().int().min(0).default(0),
  turningPoints: z.array(TurningPointSchema).default([]),
});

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

  const parsed = GameReportBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid game-report payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const result = await coachGameReport(parsed.data);
  return NextResponse.json(result);
}
