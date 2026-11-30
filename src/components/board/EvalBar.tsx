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
        className="relative flex h-full w-7 shrink-0 flex-col overflow-hidden rounded-lg border border-slate-700/80 bg-slate-900"
      >
        <div
          className="w-full transition-all duration-300"
          style={{
            height: `${100 - bottomPct}%`,
            backgroundColor: flipped ? "#f1f5f9" : "#1e293b",
          }}
        />
        <div
          className="w-full flex-1 transition-all duration-300"
          style={{
            backgroundColor: flipped ? "#1e293b" : "#f1f5f9",
          }}
        />
        <span
          className={`pointer-events-none absolute inset-x-0 text-center text-[10px] font-bold ${
            whiteAhead
              ? flipped
                ? "top-1.5 text-slate-950"
                : "bottom-1.5 text-slate-950"
              : flipped
                ? "bottom-1.5 text-slate-100"
                : "top-1.5 text-slate-100"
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
      className="relative flex h-6 w-full overflow-hidden rounded-lg border border-slate-700/80 bg-slate-800"
    >
      <div
        className="h-full bg-slate-100 transition-all duration-300"
        style={{ width: `${whitePct}%` }}
      />
      <div className="h-full flex-1 bg-slate-800" />
      <span
        className={`pointer-events-none absolute inset-y-0 flex items-center px-2 text-[11px] font-bold ${
          whiteAhead ? "left-0 text-slate-950" : "right-0 text-slate-100"
        }`}
      >
        {label}
      </span>
    </div>
  );
}
