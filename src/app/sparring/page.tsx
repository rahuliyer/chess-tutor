import Link from "next/link";
import { SparringArena } from "@/components/sparring/SparringArena";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getLevelsOverview } from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

export default async function SparringPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const { level: levelSlug } = await searchParams;
  const db = getDb();
  const user = await getCurrentUser(db);

  if (!user) {
    return (
      <div className="mx-auto my-auto flex max-w-md flex-col items-center gap-4 rounded-xl border border-line bg-surface p-6 text-center">
        <p className="text-sm text-ink-2">
          Sign in to spar against level-calibrated Stockfish bots.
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

  const overview = await getLevelsOverview(db, user);
  const requested = levelSlug
    ? overview.levels.find((l) => l.slug === levelSlug && l.unlocked)
    : undefined;
  const highestUnlocked =
    overview.levels.filter((l) => l.unlocked).at(-1) ?? overview.levels[0]!;

  return (
    <SparringArena
      levels={overview.levels}
      initialLevelId={requested?.id ?? highestUnlocked.id}
    />
  );
}
