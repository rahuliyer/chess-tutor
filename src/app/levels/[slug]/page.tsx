import {
  ArrowLeft,
  ArrowRight,
  Check,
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
      <div className="mx-auto my-auto flex max-w-md flex-col items-center gap-4 rounded-xl border border-line bg-surface p-6 text-center">
        <p className="text-sm text-ink-2">
          Please sign in to access your lessons.
        </p>
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-on-accent"
        >
          Sign in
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

  const gates = [
    {
      label: "Complete every lesson",
      done: level.gateChecklist.lessonsDone,
      value: `${level.lessonsCompleted}/${level.lessonsTotal}`,
    },
    {
      label: `Score ${Math.round(level.masteryCriteria.minPuzzleAccuracy * 100)}% on ${level.masteryCriteria.minPuzzlesAttempted} puzzles`,
      done: level.gateChecklist.puzzlesDone,
      value: `${level.puzzlesAttempted}/${level.masteryCriteria.minPuzzlesAttempted}${
        level.puzzlesAttempted > 0 ? ` · ${accuracyPct}%` : ""
      }`,
    },
    {
      label: `Win a sparring game (${level.sparringConfig.targetElo} Elo)`,
      done: level.gateChecklist.sparringWon,
      value: level.sparringWins >= 1 ? "won" : "0/1",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-ink-3 transition hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Roadmap</span>
      </Link>

      {/* Chapter header */}
      <header className="-mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-14">
        <div className="space-y-4">
          <p className="eyebrow">
            Level {level.orderIndex} · {level.eloMin}–{level.eloMax} Elo
          </p>
          <h1 className="heading-fluid max-w-[22ch] text-ink">{level.title}</h1>
          <p className="prose-serif max-w-[58ch] text-ink-2">
            {level.description}
          </p>
          <div className="pt-2">
            <h2 className="eyebrow mb-2">You will learn to</h2>
            <ul className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm text-ink-2 sm:grid-cols-2">
              {level.objectives.map((obj) => (
                <li key={obj} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1 w-3 shrink-0 rounded-full bg-accent"
                  />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Mastery gate */}
        <aside className="h-fit rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg text-ink">Mastery gate</h2>
            {level.mastered ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                Cleared
              </span>
            ) : (
              <span className="tabular text-xs text-ink-3">
                {gates.filter((g) => g.done).length} of 3
              </span>
            )}
          </div>

          <ul className="mt-4 space-y-3 text-sm">
            {gates.map((gate) => (
              <li
                key={gate.label}
                className="flex items-start justify-between gap-3"
              >
                <span className="flex items-start gap-2.5 text-ink-2">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      gate.done
                        ? "border-accent bg-accent text-on-accent"
                        : "border-line-strong"
                    }`}
                  >
                    {gate.done && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  {gate.label}
                </span>
                <span className="tabular shrink-0 text-xs font-medium text-ink">
                  {gate.value}
                </span>
              </li>
            ))}
          </ul>

          {nextLevel && (
            <div className="mt-5 border-t border-line pt-4">
              {nextLevel.unlocked ? (
                <Link
                  href={`/levels/${nextLevel.slug}`}
                  className="inline-flex min-h-11 w-full items-center justify-between gap-2 text-sm font-semibold text-accent"
                >
                  <span className="truncate">Next: {nextLevel.title}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              ) : (
                <p className="flex items-center gap-2 text-xs text-ink-3">
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Clear all three to unlock level {nextLevel.id}</span>
                </p>
              )}
            </div>
          )}
        </aside>
      </header>

      {/* Lessons */}
      <section className="flex flex-col">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-2xl text-ink">Lessons</h2>
          <span className="tabular text-xs text-ink-3">
            {level.lessonsCompleted} of {level.lessonsTotal} complete
          </span>
        </div>

        <ol className="flex flex-col border-t border-ink/80">
          {lessons.map((lesson) => {
            const isDone = lesson.status === "completed";
            const inProgress = lesson.status === "in_progress";
            return (
              <li key={lesson.id} className="border-b border-line">
                <Link
                  href={`/levels/${level.slug}/lessons/${lesson.slug}`}
                  data-testid={`lesson-link-${lesson.slug}`}
                  className="group grid min-h-11 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-x-4 py-5 transition-colors sm:grid-cols-[3rem_minmax(0,1fr)_auto]"
                >
                  <span
                    className={`tabular font-serif text-2xl leading-none font-semibold sm:text-3xl ${
                      isDone
                        ? "text-accent"
                        : "text-ink-4 group-hover:text-ink-3"
                    }`}
                  >
                    {isDone ? (
                      <Check
                        className="h-6 w-6"
                        strokeWidth={2.5}
                        aria-label="Completed"
                      />
                    ) : (
                      lesson.orderIndex
                    )}
                  </span>
                  <span className="min-w-0 space-y-1">
                    <span className="block font-serif text-lg font-semibold leading-snug text-ink decoration-accent/60 decoration-2 underline-offset-4 group-hover:underline">
                      {lesson.title}
                    </span>
                    <span className="block text-sm text-ink-2">
                      {lesson.summary}
                    </span>
                    <span className="tabular flex flex-wrap items-center gap-x-3 pt-0.5 text-xs text-ink-3">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {lesson.estimatedMinutes} min
                      </span>
                      <span>
                        {isDone
                          ? "Completed"
                          : inProgress
                            ? `Step ${lesson.currentStepIndex + 1} of ${lesson.steps.length}`
                            : `${lesson.steps.length} steps`}
                      </span>
                      {inProgress && (
                        <span className="font-semibold text-warn">
                          In progress
                        </span>
                      )}
                    </span>
                  </span>
                  <ArrowRight
                    className="mt-1 h-5 w-5 text-ink-4 transition group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Practice */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href={`/levels/${level.slug}/puzzles`}
          className="group flex min-h-24 flex-col gap-2 rounded-lg border border-line bg-surface p-5 shadow-card transition hover:border-accent/50"
        >
          <span className="eyebrow inline-flex items-center gap-1.5">
            <Puzzle className="h-3.5 w-3.5" aria-hidden="true" />
            Practice
          </span>
          <span className="font-serif text-xl font-semibold text-ink">
            Level {level.orderIndex} puzzle pack
          </span>
          <span className="text-sm text-ink-2">
            {level.puzzlesTotal} engine-verified puzzles ·{" "}
            {level.puzzlesMastered} mastered so far
          </span>
        </Link>

        <Link
          href={`/sparring?level=${level.slug}`}
          className="group flex min-h-24 flex-col gap-2 rounded-lg border border-line bg-surface p-5 shadow-card transition hover:border-accent/50"
        >
          <span className="eyebrow inline-flex items-center gap-1.5">
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
            Sparring · {level.sparringConfig.targetElo} Elo
          </span>
          <span className="font-serif text-xl font-semibold text-ink">
            Play this level&apos;s sparring partner
          </span>
          <span className="text-sm text-ink-2">
            Win once to clear the gate, then review every move with the coach.
          </span>
        </Link>
      </section>
    </div>
  );
}
