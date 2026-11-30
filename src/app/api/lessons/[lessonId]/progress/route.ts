import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { recordLessonProgress } from "@/lib/curriculum-progress";

const ProgressBodySchema = z.object({
  currentStepIndex: z.number().int().min(0),
  completed: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ lessonId: string }> }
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

  const parsed = ProgressBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid progress payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { lessonId } = await context.params;
  const result = await recordLessonProgress(db, user, lessonId, parsed.data);
  if (!result) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }
  if (result.locked) {
    return NextResponse.json(
      { error: "Level is locked. Master the previous level or enable Unlock All Levels." },
      { status: 403 }
    );
  }

  return NextResponse.json(result);
}
