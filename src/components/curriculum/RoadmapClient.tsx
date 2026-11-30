"use client";

import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Lock,
  Puzzle,
  Sparkles,
  Swords,
  Trophy,
  Unlock,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { LevelsOverviewPayload } from "@/lib/curriculum-progress";

interface RoadmapClientProps {
  initialOverview: LevelsOverviewPayload;
  continueLessonHref: string;
  continueLessonTitle: string;
}

export function RoadmapClient({
  initialOverview,
  continueLessonHref,
  continueLessonTitle,
}: RoadmapClientProps) {
  const [overview, setOverview] = useState(initialOverview);
  const [togglingUnlock, setTogglingUnlock] = useState(false);

  const handleToggleUnlockAll = async () => {
    setTogglingUnlock(true);
    try {
      const nextVal = !overview.user.unlockAllLevels;
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unlockAllLevels: nextVal }),
      });
      if (!res.ok) return;
      const levelsRes = await fetch("/api/levels", { cache: "no-store" });
      if (levelsRes.ok) {
        const updated = (await levelsRes.json()) as LevelsOverviewPayload;
        setOverview(updated);
        window.dispatchEvent(new Event("chess-tutor:stats-updated"));
      }
    } finally {
      setTogglingUnlock(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Hero Summary Card */}
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>600 Elo → 1650+ Club Mastery</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Your Chess Mastery Roadmap
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Start with Castling &amp; En Passant, sharpen tactics with spaced
              repetition, and beat each level&apos;s sparring bot to unlock the
              next stage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={continueLessonHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-emerald-400 active:scale-[0.98]"
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[230px] sm:max-w-none">
                Continue: {continueLessonTitle}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={handleToggleUnlockAll}
              disabled={togglingUnlock}
              aria-pressed={overview.user.unlockAllLevels}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                overview.user.unlockAllLevels
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/20"
                  : "border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-600 hover:text-white"
              }`}
            >
              {overview.user.unlockAllLevels ? (
                <Unlock className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {overview.user.unlockAllLevels
                  ? "All Levels Unlocked"
                  : "Unlock All Levels"}
              </span>
            </button>
          </div>
        </div>

        {/* Compact Telemetry Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Estimated Elo
            </p>
            <p className="mt-0.5 text-xl font-bold text-emerald-300">
              {overview.user.estimatedElo}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Lessons Done
            </p>
            <p className="mt-0.5 text-xl font-bold text-white">
              {overview.stats.completedLessonsCount}
              <span className="text-sm font-normal text-slate-400">
                /{overview.stats.totalLessonsCount}
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Puzzles Mastered
            </p>
            <p className="mt-0.5 text-xl font-bold text-sky-300">
              {overview.stats.puzzlesSolvedTotal}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Sparring Wins
            </p>
            <p className="mt-0.5 text-xl font-bold text-amber-300">
              {overview.stats.sparringWinsTotal}
            </p>
          </div>
        </div>
      </section>

      {/* 8-Level Progression Grid */}
      <section aria-label="Curriculum Levels" className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {overview.levels.map((level) => {
          const accuracyPct = Math.round(level.puzzleAccuracy * 100);
          return (
            <article
              key={level.id}
              data-testid={`level-card-${level.id}`}
              className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:p-5 transition ${
                level.mastered
                  ? "border-emerald-500/40 bg-slate-900/90"
                  : level.unlocked
                    ? "border-slate-700/80 bg-slate-900/80 hover:border-emerald-500/40"
                    : "border-slate-800/70 bg-slate-950/50 opacity-80"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-200">
                        Level {level.orderIndex}
                      </span>
                      <span className="text-xs font-medium text-emerald-300">
                        {level.eloMin}–{level.eloMax} Elo
                      </span>
                    </div>
                    <h2 className="text-lg font-bold leading-snug text-white">
                      {level.title}
                    </h2>
                  </div>

                  {level.mastered ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                      Mastered
                    </span>
                  ) : level.unlocked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/30">
                      Active
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-400">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      Locked
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-slate-300">
                  {level.description}
                </p>

                {/* Mastery Gate Checklist */}
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5 text-xs">
                  <div className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-1 font-medium text-slate-400">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          level.gateChecklist.lessonsDone
                            ? "text-emerald-400"
                            : "text-slate-600"
                        }`}
                        aria-hidden="true"
                      />
                      Lessons
                    </span>
                    <span className="font-semibold text-slate-100">
                      {level.lessonsCompleted}/{level.lessonsTotal}
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-1 font-medium text-slate-400">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          level.gateChecklist.puzzlesDone
                            ? "text-emerald-400"
                            : "text-slate-600"
                        }`}
                        aria-hidden="true"
                      />
                      Puzzles
                    </span>
                    <span className="font-semibold text-slate-100">
                      {level.puzzlesAttempted}/{level.masteryCriteria.minPuzzlesAttempted}
                      {level.puzzlesAttempted > 0 ? ` (${accuracyPct}%)` : ""}
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-1 font-medium text-slate-400">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          level.gateChecklist.sparringWon
                            ? "text-emerald-400"
                            : "text-slate-600"
                        }`}
                        aria-hidden="true"
                      />
                      Win Bot
                    </span>
                    <span className="font-semibold text-slate-100">
                      {level.sparringWins >= 1 ? "Won!" : "0/1 win"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Row (>= 44px touch targets) */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {level.unlocked ? (
                  <>
                    <Link
                      href={`/levels/${level.slug}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 px-3.5 text-sm font-semibold text-emerald-300 ring-1 ring-emerald-500/35 transition hover:bg-emerald-500/25"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      <span>Open Level</span>
                    </Link>
                    <Link
                      href={`/levels/${level.slug}/puzzles`}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                    >
                      <Puzzle className="h-4 w-4" aria-hidden="true" />
                      <span>Puzzles</span>
                    </Link>
                    <Link
                      href={`/sparring?level=${level.slug}`}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                    >
                      <Swords className="h-4 w-4" aria-hidden="true" />
                      <span>Spar</span>
                    </Link>
                  </>
                ) : (
                  <p className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 text-xs font-medium text-slate-400">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Master Level {level.orderIndex - 1} (including a sparring
                      win) to unlock
                    </span>
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
