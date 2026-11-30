import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Lock,
  Puzzle,
  Swords,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LockedLevelNotice } from "@/components/curriculum/LockedLevelNotice";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getLevelDetail } from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

export default async function LevelHubPage({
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
          Please sign in to access your lessons.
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

  const detail = await getLevelDetail(db, user, slug);
  if (!detail) {
    notFound();
  }

  const { level, lessons, nextLevel } = detail;
  if (!level.unlocked) {
    return (
      <LockedLevelNotice
        levelOrderIndex={level.orderIndex}
        levelTitle={level.title}
      />
    );
  }
  const accuracyPct = Math.round(level.puzzleAccuracy * 100);

  return (
    <div className="flex flex-col gap-5">
      {/* Back breadcrumb */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Roadmap</span>
        </Link>

        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
          Level {level.orderIndex} · {level.eloMin}–{level.eloMax} Elo
        </span>
      </div>

      {/* Level Header & Objectives */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {level.title}
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              {level.description}
            </p>
            <ul className="grid grid-cols-1 gap-1.5 pt-1 text-sm text-slate-200 sm:grid-cols-2">
              {level.objectives.map((obj) => (
                <li key={obj} className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Mastery Gate Card */}
          <aside className="w-full shrink-0 rounded-xl border border-slate-800 bg-slate-950/70 p-4 lg:w-80">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Mastery Gate</h2>
              {level.mastered ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  Cleared
                </span>
              ) : (
                <span className="text-xs font-medium text-slate-400">
                  3 Requirements
                </span>
              )}
            </div>

            <div className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      level.gateChecklist.lessonsDone
                        ? "text-emerald-400"
                        : "text-slate-600"
                    }`}
                    aria-hidden="true"
                  />
                  Complete all lessons
                </span>
                <span className="font-semibold text-white">
                  {level.lessonsCompleted}/{level.lessonsTotal}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      level.gateChecklist.puzzlesDone
                        ? "text-emerald-400"
                        : "text-slate-600"
                    }`}
                    aria-hidden="true"
                  />
                  ≥{Math.round(level.masteryCriteria.minPuzzleAccuracy * 100)}%
                  on ≥{level.masteryCriteria.minPuzzlesAttempted} puzzles
                </span>
                <span className="font-semibold text-white">
                  {level.puzzlesAttempted}/{level.masteryCriteria.minPuzzlesAttempted}
                  {level.puzzlesAttempted > 0 ? ` (${accuracyPct}%)` : ""}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      level.gateChecklist.sparringWon
                        ? "text-emerald-400"
                        : "text-slate-600"
                    }`}
                    aria-hidden="true"
                  />
                  Win 1 sparring game ({level.sparringConfig.targetElo} Elo)
                </span>
                <span className="font-semibold text-white">
                  {level.sparringWins >= 1 ? "Won!" : "0/1"}
                </span>
              </div>
            </div>

            {nextLevel && (
              <div className="mt-4 border-t border-slate-800 pt-3">
                {nextLevel.unlocked ? (
                  <Link
                    href={`/levels/${nextLevel.slug}`}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                  >
                    <span>Next: {nextLevel.title}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <p className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Clear all 3 checks to unlock Level {nextLevel.id}</span>
                  </p>
                )}
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* Interactive Lessons List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">
            Interactive Lessons ({level.lessonsCompleted}/{level.lessonsTotal})
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {lessons.map((lesson) => {
            const isDone = lesson.status === "completed";
            const inProgress = lesson.status === "in_progress";
            return (
              <Link
                key={lesson.id}
                href={`/levels/${level.slug}/lessons/${lesson.slug}`}
                data-testid={`lesson-link-${lesson.slug}`}
                className="group flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition hover:border-emerald-500/40 hover:bg-slate-900 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                      isDone
                        ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                        : inProgress
                          ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40"
                          : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      lesson.orderIndex
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-white group-hover:text-emerald-300">
                        {lesson.title}
                      </h3>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {lesson.estimatedMinutes} min
                      </span>
                    </div>
                    <p className="text-sm text-slate-300">{lesson.summary}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      isDone
                        ? "bg-emerald-500/15 text-emerald-300"
                        : inProgress
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {isDone
                      ? "Completed"
                      : inProgress
                        ? `Step ${lesson.currentStepIndex + 1}/${lesson.steps.length}`
                        : `${lesson.steps.length} steps`}
                  </span>
                  <span className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-slate-800 text-slate-200 group-hover:bg-emerald-500 group-hover:text-slate-950">
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Practice & Mastery Gate CTAs */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href={`/levels/${level.slug}/puzzles`}
          className="flex min-h-24 items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition hover:border-sky-500/40"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sky-300">
              <Puzzle className="h-5 w-5" aria-hidden="true" />
              <h3 className="text-base font-bold text-white">
                Level {level.orderIndex} Puzzle Pack
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              {level.puzzlesTotal} Stockfish-verified puzzles ·{" "}
              {level.puzzlesMastered} mastered so far
            </p>
          </div>
          <BookOpen className="hidden" aria-hidden="true" />
          <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
        </Link>

        <Link
          href={`/sparring?level=${level.slug}`}
          className="flex min-h-24 items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition hover:border-amber-500/40"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-300">
              <Swords className="h-5 w-5" aria-hidden="true" />
              <h3 className="text-base font-bold text-white">
                Guided Sparring ({level.sparringConfig.targetElo} Elo)
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              Beat this level&apos;s bot to clear the sparring Mastery Gate and
              get a post-game review.
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
