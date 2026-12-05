import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { RoadmapClient } from "@/components/curriculum/RoadmapClient";
import { getDb } from "@/db";
import { lessons, userLessonProgress } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getLevelsOverview } from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = getDb();
  const user = await getCurrentUser(db);

  if (!user) {
    return (
      <section className="mx-auto my-auto flex max-w-xl flex-col items-center gap-5 rounded-xl border border-line bg-surface p-6 text-center sm:p-8">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">
          Welcome to Chess Tutor
        </h1>
        <p className="text-sm text-ink-2">
          Sign in to track your 8-level mastery roadmap, SM-2 spaced repetition
          puzzles, and AI post-game reviews across phone, iPad, and desktop.
        </p>
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-6 text-sm font-semibold text-on-accent transition hover:bg-accent-strong"
        >
          Sign In to Start
        </Link>
      </section>
    );
  }

  const overview = await getLevelsOverview(db, user);

  // Determine the next incomplete lesson in the highest unlocked path
  const [allLessons, progressRows] = await Promise.all([
    db
      .select()
      .from(lessons)
      .orderBy(asc(lessons.levelId), asc(lessons.orderIndex)),
    db
      .select()
      .from(userLessonProgress)
      .where(eq(userLessonProgress.userId, user.id)),
  ]);

  const completedSet = new Set(
    progressRows.filter((p) => p.status === "completed").map((p) => p.lessonId),
  );
  const unlockedSet = new Set(
    overview.levels.filter((l) => l.unlocked).map((l) => l.id),
  );
  const levelSlugById = new Map(overview.levels.map((l) => [l.id, l.slug]));

  const nextLesson =
    allLessons.find(
      (l) => unlockedSet.has(l.levelId) && !completedSet.has(l.id),
    ) ?? allLessons[0];

  const continueLessonHref = nextLesson
    ? `/levels/${levelSlugById.get(nextLesson.levelId) ?? "level-1-special-moves-and-vision"}/lessons/${nextLesson.slug}`
    : "/levels/level-1-special-moves-and-vision";
  const continueLessonTitle = nextLesson?.title ?? "Mastering Castling";

  return (
    <RoadmapClient
      initialOverview={overview}
      continueLessonHref={continueLessonHref}
      continueLessonTitle={continueLessonTitle}
    />
  );
}
