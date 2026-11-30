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
      <div className="mx-auto my-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
        <p className="text-sm text-slate-300">
          Please sign in to take interactive lessons.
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
