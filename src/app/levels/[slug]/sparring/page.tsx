import Link from "next/link";
import { notFound } from "next/navigation";
import { LockedLevelNotice } from "@/components/curriculum/LockedLevelNotice";
import { SparringArena } from "@/components/sparring/SparringArena";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getLevelsOverview } from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

export default async function LevelSparringPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = getDb();
  const user = await getCurrentUser(db);

  if (!user) {
    return (
      <div className="mx-auto my-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
        <p className="text-sm text-slate-300">
          Sign in to play level sparring games.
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

  const overview = await getLevelsOverview(db, user);
  const target = overview.levels.find((l) => l.slug === slug);
  if (!target) {
    notFound();
  }

  if (!target.unlocked) {
    return (
      <LockedLevelNotice
        levelOrderIndex={target.orderIndex}
        levelTitle={target.title}
      />
    );
  }

  return (
    <SparringArena levels={overview.levels} initialLevelId={target.id} />
  );
}
