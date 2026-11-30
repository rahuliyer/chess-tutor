import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { games } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const UpdateGameSchema = z.object({
  result: z.enum(["win", "loss", "draw", "in_progress"]).optional(),
  accuracyWhite: z.number().min(0).max(100).nullable().optional(),
  accuracyBlack: z.number().min(0).max(100).nullable().optional(),
  acpl: z.number().min(0).nullable().optional(),
  analysisJson: z.string().nullable().optional(),
  coachReportJson: z.string().nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const [game] = await db
    .select()
    .from(games)
    .where(and(eq(games.id, id), eq(games.userId, user.id)))
    .limit(1);

  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  return NextResponse.json({ game });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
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

  const parsed = UpdateGameSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const [existing] = await db
    .select()
    .from(games)
    .where(and(eq(games.id, id), eq(games.userId, user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  const updates: Partial<typeof games.$inferInsert> = {};
  if (
    parsed.data.result !== undefined &&
    existing.result === "in_progress"
  ) {
    updates.result = parsed.data.result;
  }
  if (parsed.data.accuracyWhite !== undefined)
    updates.accuracyWhite = parsed.data.accuracyWhite;
  if (parsed.data.accuracyBlack !== undefined)
    updates.accuracyBlack = parsed.data.accuracyBlack;
  if (parsed.data.acpl !== undefined) updates.acpl = parsed.data.acpl;
  if (parsed.data.analysisJson !== undefined)
    updates.analysisJson = parsed.data.analysisJson;
  if (parsed.data.coachReportJson !== undefined)
    updates.coachReportJson = parsed.data.coachReportJson;

  if (Object.keys(updates).length > 0) {
    await db
      .update(games)
      .set(updates)
      .where(and(eq(games.id, id), eq(games.userId, user.id)));
  }

  const [updated] = await db
    .select()
    .from(games)
    .where(and(eq(games.id, id), eq(games.userId, user.id)))
    .limit(1);

  return NextResponse.json({ game: updated });
}
