import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  GameReviewStudio,
  type GameReviewRecord,
} from "@/components/review/GameReviewStudio";
import { ALL_LEVELS } from "@/content";
import { getDb } from "@/db";
import { games } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SavedGameReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = getDb();
  const user = await getCurrentUser(db);

  if (!user) {
    return (
      <div className="mx-auto my-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
        <p className="text-sm text-slate-300">
          Sign in to review your saved games.
        </p>
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const [game] = await db
    .select()
    .from(games)
    .where(and(eq(games.id, id), eq(games.userId, user.id)))
    .limit(1);

  if (!game) {
    notFound();
  }

  const matchedLevel =
    game.levelId != null
      ? ALL_LEVELS.find((l) => l.id === game.levelId) ?? null
      : null;

  const record: GameReviewRecord = {
    id: game.id,
    mode: game.mode as GameReviewRecord["mode"],
    levelId: game.levelId,
    levelSlug: matchedLevel?.slug ?? null,
    playerColor: (game.playerColor === "b" ? "b" : "w") as "w" | "b",
    botElo: game.botElo,
    pgn: game.pgn,
    result: game.result as GameReviewRecord["result"],
    accuracyWhite: game.accuracyWhite,
    accuracyBlack: game.accuracyBlack,
    acpl: game.acpl,
    analysisJson: game.analysisJson,
    coachReportJson: game.coachReportJson,
  };

  return <GameReviewStudio game={record} />;
}
