import Link from "next/link";
import { notFound } from "next/navigation";
import { LockedLevelNotice } from "@/components/curriculum/LockedLevelNotice";
import { LessonStudio } from "@/components/lessons/LessonStudio";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getLessonDetail } from "@/lib/curriculum-progress";

export const dynamic = "force-dynamic";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ slug: string; lessonSlug: string }>;
}) {
  const { slug, lessonSlug } = await params;
  const db = getDb();
  const user = await getCurrentUser(db);

  if (!user) {
    return (
      <div className="mx-auto my-auto flex max-w-md flex-col items-center gap-4 rounded-xl border border-line bg-surface p-6 text-center">
        <p className="text-sm text-ink-2">
          Please sign in to take interactive lessons.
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

  const detail = await getLessonDetail(db, user, slug, lessonSlug);
  if (!detail) {
    notFound();
  }

  if (!detail.level.unlocked) {
    return (
      <LockedLevelNotice
        levelOrderIndex={detail.level.orderIndex}
        levelTitle={detail.level.title}
      />
    );
  }

  return (
    <LessonStudio
      level={detail.level}
      lesson={detail.lesson}
      prevLessonSlug={detail.prevLessonSlug}
      nextLessonSlug={detail.nextLessonSlug}
    />
  );
}
