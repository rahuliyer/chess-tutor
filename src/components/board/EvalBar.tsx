"use client";

import {
  formatEvalScore,
  scoreToWinProbability,
  type EngineScore,
} from "@/lib/chess/eval-utils";

export interface EvalBarProps {
  score: EngineScore;
  orientation?: "horizontal" | "vertical";
  flipped?: boolean;
}

export function EvalBar({
  score,
  orientation = "horizontal",
  flipped = false,
}: EvalBarProps) {
  const whitePct = Math.max(4, Math.min(96, scoreToWinProbability(score)));
  const label = formatEvalScore(score);
  const whiteAhead =
    (score.mate !== null && score.mate > 0) ||
    (score.mate === null && (score.cp ?? 0) >= 0);

  if (orientation === "vertical") {
    const bottomPct = flipped ? 100 - whitePct : whitePct;
    return (
      <div
        data-testid="eval-bar-vertical"
        aria-label={`Engine evaluation ${label}`}
        className="relative flex h-full w-7 shrink-0 flex-col overflow-hidden rounded-md border border-line-strong bg-[var(--eval-black)]"
      >
        <div
          className="w-full transition-all duration-300"
          style={{
            height: `${100 - bottomPct}%`,
            backgroundColor: flipped
              ? "var(--eval-white)"
              : "var(--eval-black)",
          }}
        />
        <div
          className="w-full flex-1 transition-all duration-300"
          style={{
            backgroundColor: flipped
              ? "var(--eval-black)"
              : "var(--eval-white)",
          }}
        />
        <span
          className={`pointer-events-none absolute inset-x-0 text-center text-[10px] font-semibold tabular ${
            whiteAhead
              ? flipped
                ? "top-1.5 text-[var(--eval-black)]"
                : "bottom-1.5 text-[var(--eval-black)]"
              : flipped
                ? "bottom-1.5 text-[var(--eval-white)]"
                : "top-1.5 text-[var(--eval-white)]"
          }`}
        >
          {label}
        </span>
      </div>
    );
  }

  return (
    <div
      data-testid="eval-bar-horizontal"
      aria-label={`Engine evaluation ${label}`}
      className="relative flex h-6 w-full overflow-hidden rounded-md border border-line-strong bg-[var(--eval-black)]"
    >
      <div
        className="h-full bg-[var(--eval-white)] transition-all duration-300"
        style={{ width: `${whitePct}%` }}
      />
      <div className="h-full flex-1 bg-[var(--eval-black)]" />
      <span
        className={`pointer-events-none absolute inset-y-0 flex items-center px-2 text-[11px] font-semibold tabular ${
          whiteAhead
            ? "left-0 text-[var(--eval-black)]"
            : "right-0 text-[var(--eval-white)]"
        }`}
      >
        {label}
      </span>
    </div>
  );
}
