import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getPuzzleQueue } from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const levelIdParam = url.searchParams.get("levelId");
  const modeParam = url.searchParams.get("mode");

  let levelId: number | undefined;
  if (levelIdParam !== null) {
    const parsed = Number(levelIdParam);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 8) {
      return NextResponse.json(
        { error: "Invalid levelId parameter (must be 1..8)" },
        { status: 400 }
      );
    }
    levelId = parsed;
  }

  const mode = modeParam === "level" ? "level" : "due";
  const queue = await getPuzzleQueue(db, user, { levelId, mode });
  if (queue.locked) {
    return NextResponse.json(
      { error: "Level is locked. Master the previous level or enable Unlock All Levels." },
      { status: 403 }
    );
  }
  return NextResponse.json(queue);
}
