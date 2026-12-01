import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { coachCache, coachMessages } from "@/db/schema";

export function buildCoachCacheKey(parts: Record<string, unknown>): string {
  const canonical = JSON.stringify(parts, Object.keys(parts).sort());
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export async function getCachedCoachResponse<T>(
  db: AppDatabase,
  cacheKey: string
): Promise<T | null> {
  try {
    const [row] = await db
      .select()
      .from(coachCache)
      .where(eq(coachCache.cacheKey, cacheKey))
      .limit(1);
    if (!row) return null;
    return JSON.parse(row.responseJson) as T;
  } catch {
    return null;
  }
}

export async function setCachedCoachResponse(
  db: AppDatabase,
  cacheKey: string,
  payload: unknown
): Promise<void> {
  try {
    await db
      .insert(coachCache)
      .values({
        cacheKey,
        responseJson: JSON.stringify(payload),
      })
      .onConflictDoUpdate({
        target: coachCache.cacheKey,
        set: {
          responseJson: JSON.stringify(payload),
          createdAt: new Date(),
        },
      });
  } catch {
    // Non-fatal cache write failure
  }
}

export async function logCoachExchange(
  db: AppDatabase,
  input: {
    userId: string;
    contextType: "lesson" | "puzzle" | "sparring" | "game_review";
    contextId: string;
    fen: string;
    userQuestion: string;
    assistantAnswer: string;
  }
): Promise<void> {
  try {
    const now = Date.now();
    await db.insert(coachMessages).values([
      {
        id: `cm_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
        userId: input.userId,
        contextType: input.contextType,
        contextId: input.contextId,
        fen: input.fen,
        role: "user",
        content: input.userQuestion,
        createdAt: new Date(now),
      },
      {
        id: `cm_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
        userId: input.userId,
        contextType: input.contextType,
        contextId: input.contextId,
        fen: input.fen,
        role: "assistant",
        content: input.assistantAnswer,
        createdAt: new Date(now + 1),
      },
    ]);
  } catch {
    // Non-fatal logging error
  }
}
