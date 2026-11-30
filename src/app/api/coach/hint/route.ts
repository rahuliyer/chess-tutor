import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import {
  assertStrictlyLegalFen,
  extractPositionFacts,
  uciLineToSan,
} from "@/lib/chess/position-facts";
import {
  buildCoachCacheKey,
  getCachedCoachResponse,
  setCachedCoachResponse,
} from "@/lib/coach/cache";
import {
  coachHint,
  resolveCoachProvider,
  sanitizeLegalMoveSan,
  sanitizeLegalPvSan,
} from "@/lib/coach/provider";

const HintBodySchema = z.object({
  fen: z.string().min(10),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  bestMoveUci: z.string().min(4).max(5).nullable().optional(),
  bestMoveSan: z.string().min(1).max(20).nullable().optional(),
  pvUci: z.array(z.string()).optional().default([]),
  pvSan: z.array(z.string()).optional().default([]),
  motifs: z.array(z.string()).optional().default([]),
  levelId: z.number().int().min(1).max(8).optional().default(1),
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

  const parsed = HintBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid hint payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  try {
    assertStrictlyLegalFen(data.fen);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 400 }
    );
  }

  const pvSan =
    data.pvSan.length > 0
      ? sanitizeLegalPvSan(data.fen, data.pvSan)
      : uciLineToSan(data.fen, data.pvUci);
  const bestMoveSan =
    sanitizeLegalMoveSan(data.fen, data.bestMoveSan) ??
    (data.bestMoveUci
      ? uciLineToSan(data.fen, [data.bestMoveUci])[0] ?? null
      : pvSan[0] ?? null);

  const resolved = resolveCoachProvider();
  const cacheKey = buildCoachCacheKey({
    route: "hint",
    provider: resolved.provider,
    model: resolved.modelName,
    fen: data.fen,
    tier: data.tier,
    bestMoveUci: data.bestMoveUci ?? null,
    bestMoveSan,
    pvSan,
    motifs: data.motifs,
    levelId: data.levelId,
  });

  const cached = await getCachedCoachResponse<{
    hint: string;
    tier: 1 | 2 | 3;
    verified: boolean;
    provider: string;
    modelName: string;
  }>(db, cacheKey);

  if (cached) {
    return NextResponse.json({ ...cached, cached: true });
  }

  const facts = extractPositionFacts(data.fen);
  const result = await coachHint({
    fen: data.fen,
    tier: data.tier,
    bestMoveSan,
    bestMoveUci: data.bestMoveUci ?? null,
    pvSan,
    motifs: data.motifs,
    levelId: data.levelId,
    facts,
  });

  await setCachedCoachResponse(db, cacheKey, result);
  return NextResponse.json({ ...result, cached: false });
}
