import { ArrowLeft, Lock } from "lucide-react";
import Link from "next/link";

interface LockedLevelNoticeProps {
  levelOrderIndex: number;
  levelTitle: string;
}

export function LockedLevelNotice({
  levelOrderIndex,
  levelTitle,
}: LockedLevelNoticeProps) {
  return (
    <section className="mx-auto my-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center sm:p-8">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800 text-amber-300">
        <Lock className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-xl font-bold text-white">
          Level {levelOrderIndex} Is Locked
        </h1>
        <p className="text-sm text-slate-300">
          Master Level {Math.max(1, levelOrderIndex - 1)} (lessons, puzzles, and
          a sparring win) — or toggle &ldquo;Unlock All Levels&rdquo; on the
          Roadmap — to access <strong>{levelTitle}</strong>.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Roadmap</span>
      </Link>
    </section>
  );
}
