import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import {
  FreePlayStudio,
  type RecentGameItem,
} from "@/components/play/FreePlayStudio";
import { getDb } from "@/db";
import { games } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PlayPage() {
  const db = getDb();
  const user = await getCurrentUser(db);

  if (!user) {
    return (
      <div className="mx-auto my-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
        <h1 className="text-lg font-bold text-white">
          Free Play &amp; PGN Review
        </h1>
        <p className="text-sm text-slate-300">
          Sign in to play calibrated Stockfish games or import your PGNs for
          move-by-move blunder analysis.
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

  const rows = await db
    .select()
    .from(games)
    .where(eq(games.userId, user.id))
    .orderBy(desc(games.createdAt))
    .limit(20);

  const initialGames: RecentGameItem[] = rows.map((row) => ({
    id: row.id,
    mode: row.mode as RecentGameItem["mode"],
    levelId: row.levelId,
    playerColor: (row.playerColor === "b" ? "b" : "w") as "w" | "b",
    botElo: row.botElo,
    result: row.result as RecentGameItem["result"],
    accuracyWhite: row.accuracyWhite,
    accuracyBlack: row.accuracyBlack,
    acpl: row.acpl,
    hasAnalysis: Boolean(row.analysisJson),
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  }));

  return (
    <FreePlayStudio
      initialGames={initialGames}
      userEstimatedElo={user.estimatedElo}
    />
  );
}
