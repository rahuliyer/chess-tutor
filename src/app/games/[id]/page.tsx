import { and, eq } from "drizzle-orm";
import { ArrowLeft, RefreshCw, Trophy } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { games } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SavedGamePage({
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
        <p className="text-sm text-slate-300">Sign in to review your saved games.</p>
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

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/sparring"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Sparring</span>
        </Link>
        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-emerald-300">
          {game.mode === "sparring" ? "Guided Sparring" : game.mode} ·{" "}
          {game.result.toUpperCase()}
        </span>
      </div>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
        <div className="flex items-center gap-2 text-emerald-300">
          <Trophy className="h-5 w-5" aria-hidden="true" />
          <h1 className="text-xl font-bold text-white">Saved Game Record</h1>
        </div>
        <p className="mt-1 text-sm text-slate-300">
          Played as {game.playerColor === "w" ? "White" : "Black"}
          {game.botElo ? ` against ${game.botElo} Elo bot` : ""}.
        </p>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 whitespace-pre-wrap">
          {game.pgn}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/sparring"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Play Rematch</span>
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-700 bg-slate-800 px-4 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            Back to Roadmap
          </Link>
        </div>
      </section>
    </div>
  );
}
