import Link from "next/link";
import { PuzzleTrainer } from "@/components/puzzles/PuzzleTrainer";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getLevelsOverview, getPuzzleQueue } from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

export default async function PuzzlesPage() {
  const db = getDb();
  const user = await getCurrentUser(db);

  if (!user) {
    return (
      <div className="mx-auto my-auto flex max-w-md flex-col items-center gap-4 rounded-xl border border-line bg-surface p-6 text-center">
        <p className="text-sm text-ink-2">
          Sign in to train your spaced-repetition puzzle queue.
        </p>
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-on-accent"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const [overview, queue] = await Promise.all([
    getLevelsOverview(db, user),
    getPuzzleQueue(db, user, { mode: "due" }),
  ]);

  return (
    <PuzzleTrainer initialPuzzles={queue.puzzles} levels={overview.levels} />
  );
}
