import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getLevelDetail } from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await context.params;
  const detail = await getLevelDetail(db, user, slug);
  if (!detail) {
    return NextResponse.json({ error: "Level not found" }, { status: 404 });
  }
  if (!detail.level.unlocked) {
    return NextResponse.json(
      { error: "Level is locked. Master the previous level or enable Unlock All Levels." },
      { status: 403 }
    );
  }

  return NextResponse.json(detail);
}
