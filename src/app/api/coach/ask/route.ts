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
import { logCoachExchange } from "@/lib/coach/cache";
import {
  coachAsk,
  sanitizeLegalMoveSan,
  sanitizeLegalPvSan,
} from "@/lib/coach/provider";

const AskBodySchema = z.object({
  fen: z.string().min(10),
  question: z.string().trim().min(2).max(400),
  levelId: z.number().int().min(1).max(8).optional().default(1),
  contextType: z
    .enum(["lesson", "puzzle", "sparring", "game_review"])
    .optional()
    .default("sparring"),
  contextId: z.string().min(1).max(120).optional().default("general"),
  bestMoveUci: z.string().min(4).max(5).nullable().optional(),
  bestMoveSan: z.string().min(1).max(20).nullable().optional(),
  pvUci: z.array(z.string()).optional().default([]),
  pvSan: z.array(z.string()).optional().default([]),
  candidateMoveSan: z.string().min(1).max(20).nullable().optional(),
  candidateEvalCp: z.number().nullable().optional(),
  candidateMate: z.number().int().nullable().optional(),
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

  const parsed = AskBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid ask payload", details: parsed.error.flatten() },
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
  const candidateMoveSan = sanitizeLegalMoveSan(
    data.fen,
    data.candidateMoveSan
  );

  const candidateEvalText =
    candidateMoveSan &&
    (data.candidateEvalCp !== undefined || data.candidateMate !== undefined)
      ? formatEvalScore({
          cp: data.candidateEvalCp ?? null,
          mate: data.candidateMate ?? null,
        })
      : null;

  const facts = extractPositionFacts(data.fen);
  const result = await coachAsk({
    fen: data.fen,
    question: data.question,
    levelId: data.levelId,
    facts,
    pvSan,
    bestMoveSan,
    candidateMoveSan,
    candidateEvalText,
  });

  await logCoachExchange(db, {
    userId: user.id,
    contextType: data.contextType,
    contextId: data.contextId,
    fen: data.fen,
    userQuestion: data.question,
    assistantAnswer: result.answer,
  });

  return NextResponse.json({
    ...result,
    bestMoveSan,
    pvSan,
  });
}
