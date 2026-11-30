import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { recordPuzzleAttempt } from "@/lib/curriculum-progress";

const AttemptBodySchema = z.object({
  solved: z.boolean(),
  hintsUsed: z.number().int().min(0).optional().default(0),
  wrongMoves: z.number().int().min(0).optional().default(0),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ puzzleId: string }> }
) {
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

  const parsed = AttemptBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid attempt payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { puzzleId } = await context.params;
  const result = await recordPuzzleAttempt(db, user, puzzleId, parsed.data);
  if (!result) {
    return NextResponse.json({ error: "Puzzle not found" }, { status: 404 });
  }
  if (result.locked) {
    return NextResponse.json(
      { error: "Level is locked. Master the previous level or enable Unlock All Levels." },
      { status: 403 }
    );
  }

  return NextResponse.json(result);
}
