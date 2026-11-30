import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import {
  getLevelsOverview,
  updateUserProfile,
} from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

const UpdateProfileSchema = z.object({
  unlockAllLevels: z.boolean().optional(),
  name: z.string().min(1).max(80).optional(),
});

export async function GET() {
  const db = getDb();
  const user = await getCurrentUser(db);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const overview = await getLevelsOverview(db, user);
  return NextResponse.json({
    user: overview.user,
    stats: overview.stats,
  });
}

export async function PATCH(request: Request) {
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

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updated = await updateUserProfile(db, user, parsed.data);
  const overview = await getLevelsOverview(db, updated);
  return NextResponse.json({
    user: overview.user,
    stats: overview.stats,
  });
}
