import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { formatEvalScore } from "@/lib/chess/eval-utils";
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
  coachExplainMove,
  resolveCoachProvider,
  sanitizeLegalMoveSan,
  sanitizeLegalPvSan,
} from "@/lib/coach/provider";

const ExplainMoveBodySchema = z.object({
  fenBefore: z.string().min(10),
  fenAfter: z.string().min(10),
  moveSan: z.string().min(1).max(20),
  bestMoveUci: z.string().min(4).max(5).nullable().optional(),
  bestMoveSan: z.string().min(1).max(20).nullable().optional(),
  classification: z.enum([
    "best",
    "excellent",
    "good",
    "inaccuracy",
    "mistake",
    "blunder",
  ]),
  evalBeforeCp: z.number().nullable().optional().default(0),
  evalAfterCp: z.number().nullable().optional().default(0),
  mateBefore: z.number().int().nullable().optional().default(null),
  mateAfter: z.number().int().nullable().optional().default(null),
  pvUci: z.array(z.string()).optional().default([]),
  pvSan: z.array(z.string()).optional().default([]),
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

  const parsed = ExplainMoveBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid explain-move payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  try {
    assertStrictlyLegalFen(data.fenBefore);
    assertStrictlyLegalFen(data.fenAfter);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 400 }
    );
  }

  const verifiedMoveSan = sanitizeLegalMoveSan(data.fenBefore, data.moveSan);
  if (!verifiedMoveSan) {
    return NextResponse.json(
      { error: `Illegal moveSan "${data.moveSan}" for fenBefore` },
      { status: 400 }
    );
  }

  const pvSan =
    data.pvSan.length > 0
      ? sanitizeLegalPvSan(data.fenBefore, data.pvSan)
      : uciLineToSan(data.fenBefore, data.pvUci);
  const bestMoveSan =
    sanitizeLegalMoveSan(data.fenBefore, data.bestMoveSan) ??
    (data.bestMoveUci
      ? uciLineToSan(data.fenBefore, [data.bestMoveUci])[0] ?? null
      : pvSan[0] ?? null);

  const evalBeforeText = formatEvalScore({
    cp: data.evalBeforeCp,
    mate: data.mateBefore,
  });
  const evalAfterText = formatEvalScore({
    cp: data.evalAfterCp,
    mate: data.mateAfter,
  });

  const resolved = resolveCoachProvider();
  const cacheKey = buildCoachCacheKey({
    route: "explain-move",
    provider: resolved.provider,
    model: resolved.modelName,
    fenBefore: data.fenBefore,
    fenAfter: data.fenAfter,
    moveSan: verifiedMoveSan,
    bestMoveSan,
    pvSan,
    evalBeforeText,
    evalAfterText,
    classification: data.classification,
    levelId: data.levelId,
  });

  const cached = await getCachedCoachResponse<{
    explanation: string;
    verified: boolean;
    provider: string;
    modelName: string;
    bestMoveSan: string | null;
    pvSan: string[];
  }>(db, cacheKey);

  if (cached) {
    return NextResponse.json({ ...cached, cached: true });
  }

  const factsBefore = extractPositionFacts(data.fenBefore);
  const factsAfter = extractPositionFacts(data.fenAfter);

  const result = await coachExplainMove({
    fenBefore: data.fenBefore,
    fenAfter: data.fenAfter,
    moveSan: verifiedMoveSan,
    bestMoveSan,
    classification: data.classification,
    evalBeforeText,
    evalAfterText,
    pvSan,
    levelId: data.levelId,
    factsBefore,
    factsAfter,
  });

  const payload = {
    ...result,
    bestMoveSan,
    pvSan,
  };
  await setCachedCoachResponse(db, cacheKey, payload);

  return NextResponse.json({ ...payload, cached: false });
}
