"use client";

import { ArrowRight, Check, Lock, Puzzle, Swords, Unlock } from "lucide-react";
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

  const stats = [
    {
      label: "Estimated rating",
      value: overview.user.estimatedElo,
      suffix: null as string | null,
    },
    {
      label: "Lessons completed",
      value: overview.stats.completedLessonsCount,
      suffix: `/${overview.stats.totalLessonsCount}`,
    },
    {
      label: "Puzzles mastered",
      value: overview.stats.puzzlesSolvedTotal,
      suffix: null,
    },
    {
      label: "Sparring wins",
      value: overview.stats.sparringWinsTotal,
      suffix: null,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 sm:gap-14">
      {/* Masthead */}
      <section className="grid gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-end lg:gap-12">
        <div className="space-y-4">
          <p className="eyebrow">A course in eight levels · 600 → 1650 Elo</p>
          <h1 className="heading-fluid max-w-[18ch] text-ink">
            Your chess mastery roadmap
          </h1>
          <p className="prose-serif max-w-[52ch] text-ink-2">
            Begin with castling and en passant, sharpen your tactics with spaced
            repetition, and beat each level&apos;s sparring partner to turn the
            page to the next.
          </p>
        </div>

        <Link
          href={continueLessonHref}
          className="group flex min-h-11 flex-col gap-3 rounded-md border border-line bg-surface p-5 shadow-card transition hover:border-accent/50"
        >
          <span className="eyebrow">Up next</span>
          <span className="font-serif text-xl font-semibold leading-snug text-ink">
            {continueLessonTitle}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
            Continue lesson
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>
      </section>

      {/* Figures */}
      <dl className="grid grid-cols-2 border-y border-line sm:grid-cols-4">
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            className={`flex flex-col gap-1 px-1 py-4 sm:px-5 ${
              i % 2 === 1 ? "border-l border-line pl-4 sm:pl-5" : ""
            } ${i >= 2 ? "border-t border-line sm:border-t-0" : ""} ${
              i === 2 ? "sm:border-l" : ""
            } ${i === 0 ? "sm:pl-0" : ""}`}
          >
            <dt className="text-xs text-ink-3">{stat.label}</dt>
            <dd className="tabular font-serif text-3xl font-semibold leading-none text-ink">
              {stat.value}
              {stat.suffix && (
                <span className="text-lg font-normal text-ink-4">
                  {stat.suffix}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      {/* Table of contents */}
      <section aria-label="Curriculum Levels" className="flex flex-col">
        <div className="mb-3 flex items-end justify-between gap-4">
          <h2 className="text-2xl text-ink">Contents</h2>
          <button
            type="button"
            onClick={handleToggleUnlockAll}
            disabled={togglingUnlock}
            aria-pressed={overview.user.unlockAllLevels}
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-ink-3 underline decoration-line-strong underline-offset-4 transition hover:text-ink disabled:opacity-60"
          >
            {overview.user.unlockAllLevels ? (
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {overview.user.unlockAllLevels
                ? "All levels unlocked"
                : "Unlock all levels"}
            </span>
          </button>
        </div>

        <ol className="flex flex-col border-t border-ink/80">
          {overview.levels.map((level) => {
            const accuracyPct = Math.round(level.puzzleAccuracy * 100);
            const gates = [
              {
                label: "Lessons",
                done: level.gateChecklist.lessonsDone,
                value: `${level.lessonsCompleted}/${level.lessonsTotal}`,
              },
              {
                label: "Puzzles",
                done: level.gateChecklist.puzzlesDone,
                value: `${level.puzzlesAttempted}/${level.masteryCriteria.minPuzzlesAttempted}${
                  level.puzzlesAttempted > 0 ? ` · ${accuracyPct}%` : ""
                }`,
              },
              {
                label: "Sparring",
                done: level.gateChecklist.sparringWon,
                value: level.sparringWins >= 1 ? "won" : "0/1",
              },
            ];
            const isCurrent = level.unlocked && !level.mastered;
            return (
              <li
                key={level.id}
                data-testid={`level-card-${level.id}`}
                className={`grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 border-b border-line py-6 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:gap-x-6 ${
                  level.unlocked ? "" : "text-ink-3"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`tabular font-serif text-4xl leading-none font-semibold sm:text-5xl ${
                    level.mastered
                      ? "text-accent"
                      : level.unlocked
                        ? "text-ink"
                        : "text-ink-4"
                  }`}
                >
                  {level.orderIndex}
                </span>

                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="tabular text-ink-3">
                      {level.eloMin}–{level.eloMax} Elo
                    </span>
                    {level.mastered ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-accent">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Mastered
                      </span>
                    ) : isCurrent ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-accent">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-accent"
                          aria-hidden="true"
                        />
                        In progress
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-ink-4">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Locked
                      </span>
                    )}
                  </div>

                  <h3
                    className={`text-xl leading-snug sm:text-[1.4rem] ${
                      level.unlocked ? "text-ink" : "text-ink-3"
                    }`}
                  >
                    {level.unlocked ? (
                      <Link
                        href={`/levels/${level.slug}`}
                        className="decoration-accent/60 decoration-2 underline-offset-4 hover:underline"
                      >
                        {level.title}
                      </Link>
                    ) : (
                      level.title
                    )}
                  </h3>

                  <p
                    className={`max-w-[62ch] text-sm leading-relaxed ${
                      level.unlocked ? "text-ink-2" : "text-ink-3"
                    }`}
                  >
                    {level.description}
                  </p>

                  {/* Mastery gates */}
                  {level.unlocked && (
                    <ul className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-xs">
                      {gates.map((gate) => (
                        <li
                          key={gate.label}
                          className="inline-flex items-center gap-1.5"
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                              gate.done
                                ? "border-accent bg-accent text-on-accent"
                                : "border-line-strong"
                            }`}
                          >
                            {gate.done && (
                              <Check className="h-2.5 w-2.5" strokeWidth={3} />
                            )}
                          </span>
                          <span className="text-ink-3">{gate.label}</span>
                          <span className="tabular font-medium text-ink-2">
                            {gate.value}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {!level.unlocked && (
                    <p className="pt-1 text-xs italic text-ink-3">
                      Master level {level.orderIndex - 1}, including a sparring
                      win, to unlock.
                    </p>
                  )}
                </div>

                {level.unlocked && (
                  <div className="col-start-2 mt-4 flex flex-wrap items-center gap-2 sm:col-start-3 sm:row-start-1 sm:mt-0 sm:flex-col sm:items-stretch">
                    <Link
                      href={`/levels/${level.slug}`}
                      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md px-4 text-sm font-semibold transition ${
                        isCurrent
                          ? "bg-accent text-on-accent hover:bg-accent-strong"
                          : "border border-line-strong text-ink hover:bg-sunken"
                      }`}
                    >
                      <span>Open level</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <div className="flex gap-2">
                      <Link
                        href={`/levels/${level.slug}/puzzles`}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-line px-3 text-xs font-medium text-ink-2 transition hover:bg-sunken hover:text-ink"
                      >
                        <Puzzle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Puzzles</span>
                      </Link>
                      <Link
                        href={`/sparring?level=${level.slug}`}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-line px-3 text-xs font-medium text-ink-2 transition hover:bg-sunken hover:text-ink"
                      >
                        <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Spar</span>
                      </Link>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
